/*
 * ÚNICO cálculo de la sanción por mora de una cuota. Lo usan la lista de Cuotas, el pago
 * normal, el pago de varias cuotas, la carga rápida, el registro del pago y el panel.
 *
 * No escribir esta fórmula en otro sitio. Hubo varias copias con distinto redondeo y distinto
 * primer día de mora: una cuota cobrada con $6.000 se guardaba con $6.500, y el socio quedaba
 * debiendo $500 que nadie le había cobrado.
 *
 *   sanción = base + intereses
 *     base       simple/escalonada: la guardada en la cuota (`valor_multa_base`), que se asigna
 *                una vez y no se recalcula · diaria: valor por día × días del tramo
 *     intereses  por cada N días COMPLETOS del tramo se suma un valor fijo
 *
 * Los días van por tramos: cada cuota cuenta hasta que empieza a correr la siguiente en mora
 * del socio, para no cobrar los mismos días dos veces.
 */

const MS_DIA = 86400000

/** Fecha o timestamp → Date local a medianoche; null si no es una fecha. */
export function fechaSoloDia(valor) {
  if (!valor) return null
  if (valor instanceof Date) {
    const f = new Date(valor)
    if (Number.isNaN(f.getTime())) return null
    f.setHours(0, 0, 0, 0)
    return f
  }
  const str = String(valor)
  // Un timestamp con hora (fecha_pago se guarda en UTC) se pasa a día LOCAL:
  // un pago anotado a las 8 pm en Colombia es la 1 am del día siguiente en
  // UTC, y recortando los 10 primeros caracteres saldría «tarde» un día.
  if (/[T ]\d{2}:\d{2}/.test(str)) {
    // Postgres separa con espacio y Safari solo entiende la «T»
    const f = new Date(str.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'))
    if (Number.isNaN(f.getTime())) return null
    f.setHours(0, 0, 0, 0)
    return f
  }
  const [a, m, d] = str.substring(0, 10).split('-').map(Number)
  if (!a || !m || !d) return null
  return new Date(a, m - 1, d)
}

function sumarDias(fecha, dias) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias)
}

function aISO(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`
}

function contarDias(desde, hasta) {
  return Math.max(0, Math.round((hasta - desde) / MS_DIA) + 1)
}

function menor(a, b) {
  return b && b < a ? b : a
}

export function capitalCuotaCompleto(cuota) {
  const valorCuota = parseFloat(cuota?.valor_cuota) || 0
  const valorPagado = parseFloat(cuota?.valor_pagado) || 0
  return valorCuota > 0 && valorPagado >= valorCuota
}

/** Capital completo y entregado a más tardar el día del vencimiento: sin mora. */
export function cuotaPagadaDentroDePlazo(cuota) {
  if (!capitalCuotaCompleto(cuota)) return false
  // El perdón manual equivale a haber pagado a tiempo, aunque la fecha real
  // todavía no se haya ajustado (cuotas perdonadas antes de este cambio).
  if (cuota.no_calcular_multa === true) return true
  const pago = fechaSoloDia(cuota.fecha_pago)
  const venc = fechaSoloDia(cuota.fecha_vencimiento) || fechaSoloDia(cuota.fecha_limite)
  if (!pago || !venc) return false
  return pago.getTime() <= venc.getTime()
}

function vencimientoDe(cuota, diasGracia) {
  const venc = fechaSoloDia(cuota?.fecha_vencimiento)
  if (venc) return venc
  const limite = fechaSoloDia(cuota?.fecha_limite)
  return limite ? sumarDias(limite, diasGracia) : null
}

function esMensualEnQuincenal(cuota, periodicidad) {
  return periodicidad === 'quincenal' && (cuota?.quincena == null || Number(cuota.quincena) === 0)
}

/** Primer día en mora ('YYYY-MM-DD'): el registrado en la cuota o, si no hay, el de las reglas. */
export function inicioMoraCuota(cuota, diasGracia = 3, periodicidad = 'mensual') {
  const registrado = fechaSoloDia(cuota?.fecha_inicio_mora)
  if (registrado) return aISO(registrado)
  const limite = fechaSoloDia(cuota?.fecha_limite)
  // Mensual en natillera quincenal: su plazo es el fin de mes (fecha_limite) más la gracia,
  // nunca la primera quincena.
  if (esMensualEnQuincenal(cuota, periodicidad)) return limite ? aISO(sumarDias(limite, diasGracia + 1)) : null
  const venc = vencimientoDe(cuota, diasGracia)
  return venc ? aISO(sumarDias(venc, 1)) : null
}

/** Base de simple o escalonada para un lugar en la racha (1 = la más antigua). */
export function valorSancionPorPosicion(config, posicion) {
  if (!config?.activa) return 0
  if (config.tipo === 'simple') return Number(config.valorFijo) || 0
  if (config.tipo !== 'escalonada') return 0
  const niveles = [...(config.niveles || [])].sort((a, b) => a.cuotas - b.cuotas)
  if (niveles.length === 0) return 0
  return Number((niveles.find(n => posicion <= n.cuotas) || niveles[niveles.length - 1]).valor) || 0
}

function leerIntereses(config) {
  let i = config.interesesAdicionales ?? config.intereses_adicionales
  if (i == null) {
    const clave = Object.keys(config).find(k => /interes/i.test(k))
    if (clave) i = config[clave]
  }
  i = i && typeof i === 'object' ? i : {}
  return {
    activo: i.activo === true || i.activo === 'true' || i.activo === 1,
    dias: Math.max(1, Number(i.dias) || 2),
    valor: Number(i.valor) || 0
  }
}

/** Cuotas en mora del socio, de la más antigua a la más nueva. */
export function rachaMoraSocio(cuotas, socioNatilleraId, diasGracia = 3) {
  const hoy = fechaSoloDia(new Date())
  const orden = c => fechaSoloDia(c.fecha_limite || c.fecha_vencimiento)?.getTime() || 0
  const vistas = new Set()
  return (cuotas || [])
    .filter(c => {
      // Una cuota repetida en la lista se tomaría como «la siguiente» de sí misma
      if (!c || vistas.has(c.id)) return false
      vistas.add(c.id)
      if (c.socio_natillera_id !== socioNatilleraId || c.no_calcular_multa || cuotaPagadaDentroDePlazo(c)) return false
      if (c.estado === 'mora') return true
      // El estado guardado puede estar viejo (p. ej. «parcial»): mandan las fechas
      const venc = vencimientoDe(c, diasGracia)
      return !capitalCuotaCompleto(c) && (parseFloat(c.valor_cuota) || 0) > 0 && !!venc && hoy > venc
    })
    .sort((a, b) => orden(a) - orden(b))
}

/**
 * Sanción TOTAL de la cuota a una fecha, sin descontar lo pagado.
 *
 * @param {object} cuota
 * @param {object} o
 * @param {object} o.config - reglas_multas.sanciones
 * @param {number} o.diasGracia
 * @param {string} o.periodicidad - la de la natillera
 * @param {Array} o.cuotas - cuotas del socio (o de toda la natillera), para armar la racha
 * @param {string|Date} [o.fecha] - hasta cuándo medir; por defecto, hoy
 * @returns {{ total: number, base: number, intereses: number, inicioMora: string|null, moraOrden: number|null }}
 */
export function calcularSancion(cuota, { config, diasGracia = 3, periodicidad = 'mensual', cuotas = [], fecha = new Date() }) {
  const nada = { total: 0, base: 0, intereses: 0, inicioMora: null, moraOrden: null }
  if (!cuota || !config?.activa || cuota.no_calcular_multa || cuotaPagadaDentroDePlazo(cuota)) return nada

  let corte = fechaSoloDia(fecha)
  if (!corte) return nada
  // Con el capital ya pagado, la sanción queda congelada al día del pago.
  if (capitalCuotaCompleto(cuota)) corte = menor(corte, fechaSoloDia(cuota.fecha_pago))

  // Hasta el día del vencimiento, incluido, no hay mora.
  const vencimiento = vencimientoDe(cuota, diasGracia)
  const inicioISO = inicioMoraCuota(cuota, diasGracia, periodicidad)
  if (!vencimiento || !inicioISO || corte <= vencimiento) return nada
  const inicio = fechaSoloDia(inicioISO)

  const racha = rachaMoraSocio(cuotas, cuota.socio_natillera_id, diasGracia)
  const limite = fechaSoloDia(cuota.fecha_limite || cuota.fecha_vencimiento)
  const indice = racha.findIndex(c => c.id === cuota.id)
  // Si la cuota no está en la racha, el tramo se cierra igual con la primera posterior: perder
  // ese corte sería volver a cobrar los días de las siguientes.
  const siguiente = indice !== -1
    ? racha[indice + 1]
    : racha.find(c => fechaSoloDia(c.fecha_limite || c.fecha_vencimiento) > limite)

  const diasHasta = fin => contarDias(inicio, fin < inicio ? inicio : fin)

  const reglaIntereses = leerIntereses(config)
  const vencSiguiente = siguiente ? vencimientoDe(siguiente, diasGracia) : null
  const diasIntereses = diasHasta(menor(corte, vencSiguiente && sumarDias(vencSiguiente, -1)))
  // Solo periodos completos: con periodos de 2 días, 9 días son 4 periodos, no 4,5.
  const intereses = reglaIntereses.activo
    ? Math.floor(diasIntereses / reglaIntereses.dias) * reglaIntereses.valor
    : 0

  if (config.tipo === 'diaria') {
    const inicioSiguiente = siguiente ? fechaSoloDia(inicioMoraCuota(siguiente, diasGracia, periodicidad)) : null
    const dias = diasHasta(menor(corte, inicioSiguiente && sumarDias(inicioSiguiente, -1)))
    const base = (Number(config.valorPorDia) || 0) * dias
    return { total: base + intereses, base, intereses, inicioMora: inicioISO, moraOrden: Number(cuota.mora_orden) || null }
  }

  // Una cuota mensual en natillera quincenal vale por dos: ocupa dos lugares de la racha.
  const lugares = c => (esMensualEnQuincenal(c, periodicidad) ? 2 : 1)
  const anteriores = indice !== -1
    ? racha.slice(0, indice)
    : racha.filter(c => fechaSoloDia(c.fecha_limite || c.fecha_vencimiento) < limite)
  const moraOrden = Number(cuota.mora_orden) || anteriores.reduce((s, c) => s + lugares(c), 1)

  let base = Number(cuota.valor_multa_base) || 0
  if (base <= 0) {
    for (let i = 0; i < lugares(cuota); i++) base += valorSancionPorPosicion(config, moraOrden + i)
  }
  return { total: base + intereses, base, intereses, inicioMora: inicioISO, moraOrden }
}

/** Multa guardada en la cuota (total, o base + intereses en filas antiguas). */
export function multaGuardada(cuota) {
  return Number(cuota?.valor_multa) ||
    ((Number(cuota?.valor_multa_base) || 0) + (Number(cuota?.valor_multa_intereses) || 0))
}

/**
 * Lo que falta por pagar de la sanción a una fecha: lo que debe mostrar y cobrar cualquier
 * pantalla de pago. Con el capital ya pagado, la multa quedó fija y se usa la guardada.
 */
export function sancionPendiente(cuota, opciones) {
  if (!cuota || !opciones.config?.activa || cuota.no_calcular_multa || cuotaPagadaDentroDePlazo(cuota)) return 0
  const total = capitalCuotaCompleto(cuota) ? multaGuardada(cuota) : calcularSancion(cuota, opciones).total
  return Math.max(0, Math.round(total - (Number(cuota.valor_pagado_sancion) || 0)))
}

/**
 * `valor_multa` (la sanción TOTAL) que debe quedar guardado tras un pago. Sale de lo que se
 * cobró, nunca de otro cálculo: recalcular aquí es lo que creaba deudas después de pagar.
 *
 * @param {object} p
 * @param {number} p.pendienteAntes - sanción pendiente que se cobró en este pago
 * @param {number} p.pagadaAntes - sanción abonada antes de este pago
 * @param {number} p.pagadaAhora - sanción abonada en este pago
 * @param {boolean} p.cuotaPagada - si la cuota quedó en estado «pagada»
 */
export function multaTrasPago({ pendienteAntes, pagadaAntes, pagadaAhora, cuotaPagada }) {
  if (cuotaPagada && pagadaAhora >= pendienteAntes) return 0
  return pagadaAntes + pendienteAntes
}
