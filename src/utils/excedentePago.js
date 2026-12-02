/*
 * Pago de cuota por encima de lo que se debe. La cuota es el mínimo; lo que sobra se abona
 * a las cuotas siguientes del socio o entra a su ahorro adicional (cuotas.valor_ahorro_adicional).
 * Aquí solo está la cuenta, sin Supabase, para poder probarla.
 */

const aEntero = v => Math.max(0, Math.round(Number(v) || 0))

// Quincena null (cuota mensual) va antes que la 1: mismo orden que el resto de la app
const ordenPeriodo = c => (Number(c.anio) || 0) * 1000 + (Number(c.mes) || 0) * 10 + (Number(c.quincena) || 0)

/** Lo que pasa de lo que se debe en este pago. */
export function excedenteDePago(valor, obligacion) {
  return Math.max(0, aEntero(valor) - aEntero(obligacion))
}

/** Cuotas del mismo socio posteriores a la que se cobra, de la más antigua a la más nueva. */
export function cuotasSiguientes(cuotaActual, cuotas) {
  if (!cuotaActual) return []
  const desde = ordenPeriodo(cuotaActual)
  return (cuotas || [])
    .filter(c => c.id !== cuotaActual.id
      && c.socio_natillera_id === cuotaActual.socio_natillera_id
      && ordenPeriodo(c) > desde)
    .sort((a, b) => ordenPeriodo(a) - ordenPeriodo(b))
}

/**
 * Reparte el excedente en orden: completa una cuota y lo que sobra pasa a la que sigue.
 * @param {number} excedente
 * @param {Array<{ pendiente: number }>} cuotas - ya ordenadas; `pendiente` incluye su sanción
 * @returns {{ abonos: Array<{ cuota: object, valor: number, completa: boolean }>, sobrante: number }}
 */
export function repartirEnCuotasSiguientes(excedente, cuotas) {
  let resto = aEntero(excedente)
  const abonos = []
  for (const cuota of cuotas || []) {
    if (resto <= 0) break
    const pendiente = aEntero(cuota.pendiente)
    if (pendiente <= 0) continue
    const valor = Math.min(resto, pendiente)
    abonos.push({ cuota, valor, completa: valor >= pendiente })
    resto -= valor
  }
  return { abonos, sobrante: resto }
}

/**
 * 4×1000 de cada parte de una transferencia. Se calcula sobre el total y la diferencia de
 * redondeo va a la última parte: así lo que se cobra al socio es el 4×1000 de lo que
 * consignó, no la suma de varios redondeos.
 */
export function repartirImpuesto(partes, impuestoDe) {
  const total = partes.reduce((s, p) => s + aEntero(p), 0)
  const impuestoTotal = aEntero(impuestoDe(total))
  const porParte = partes.map(p => aEntero(impuestoDe(aEntero(p))))
  if (porParte.length > 0) {
    const resto = impuestoTotal - porParte.reduce((s, v) => s + v, 0)
    porParte[porParte.length - 1] = Math.max(0, porParte[porParte.length - 1] + resto)
  }
  return porParte
}
