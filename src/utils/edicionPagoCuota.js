/*
 * «Editar pago» muestra un solo total, pero de él solo se puede cambiar el ahorro: sanción,
 * actividades y préstamos viven en otras tablas. Mostrar y guardar tienen que usar los MISMOS
 * montos de esos conceptos. Cuando cada lado los calculaba por su cuenta, la rifa pagada en
 * la otra quincena entraba en el total y no se restaba al guardar: cada edición le sumaba
 * $20.000 al ahorro.
 */

const aEntero = v => Math.max(0, Math.round(Number(v) || 0))

/**
 * Lo pagado con esta cuota además del ahorro de la cuota. Préstamos no tiene columna: sale
 * del historial. El ahorro adicional (lo pagado por encima de la cuota) tampoco se cambia
 * aquí: si no estuviera en el total, al guardar sin tocar nada se iría al ahorro de la cuota.
 */
export function otrosConceptosDeCuota(cuota, historial = []) {
  const sancion = aEntero(cuota?.valor_pagado_sancion)
  const actividades = aEntero(cuota?.valor_pagado_actividades)
  const prestamos = historial.reduce((s, h) => s + aEntero(h.valor_cuotas_prestamo), 0)
  const ahorroAdicional = aEntero(cuota?.valor_ahorro_adicional)
  return { sancion, actividades, prestamos, ahorroAdicional, total: sancion + actividades + prestamos + ahorroAdicional }
}

/**
 * Qué parte del total editado es ahorro.
 * @returns {{ ok: boolean, ahorro?: number, minimo: number, maximo: number }}
 */
export function repartirEdicionPago({ total, valorCuota, otros }) {
  const minimo = otros
  const maximo = aEntero(valorCuota) + otros
  const valor = aEntero(total)
  if (valor < minimo || valor > maximo) return { ok: false, minimo, maximo }
  return { ok: true, ahorro: valor - otros, minimo, maximo }
}
