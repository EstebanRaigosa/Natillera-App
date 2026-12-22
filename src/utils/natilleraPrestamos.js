/**
 * Préstamos desactivados explícitamente (reglas_interes.activo === false al crear la natillera).
 * Sin reglas_interes o sin objeto → no se bloquea (natilleras anteriores al flag).
 */
export function natilleraPrestamosDeshabilitados(natillera) {
  if (!natillera || typeof natillera !== 'object') return false
  const r = natillera.reglas_interes
  if (r == null || typeof r !== 'object') return false
  return r.activo === false
}

export function natilleraPermitePrestamos(natillera) {
  return !natilleraPrestamosDeshabilitados(natillera)
}

/**
 * Rangos de interés según el monto: [{ hasta, porcentaje }], de menor a mayor.
 *
 * Solo se guarda el tope: cada rango empieza donde termina el anterior, así no puede
 * haber huecos ni cruces. El tope es inclusivo ($100.000 exactos caen en «hasta 100.000»)
 * y el último lleva `hasta: null` («en adelante») para que todo monto tenga tasa.
 *
 * Devuelve el mensaje del primer problema, o null si la lista es válida.
 */
export function errorRangosInteres(rangos) {
  if (!Array.isArray(rangos) || rangos.length === 0) return 'Agrega al menos un rango de interés.'
  let topeAnterior = 0
  for (let i = 0; i < rangos.length; i++) {
    const { hasta, porcentaje } = rangos[i] || {}
    // '' y null valdrían 0 al pasarlos por Number(): un campo vacío no es «0 %»
    const pct = porcentaje === '' || porcentaje == null ? NaN : Number(porcentaje)
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return `Rango ${i + 1}: el interés debe estar entre 0 y 100 %.`
    }
    if (i === rangos.length - 1) {
      if (hasta != null) return 'El último rango debe quedar abierto («en adelante»).'
      break
    }
    const tope = Number(hasta)
    if (!Number.isFinite(tope) || tope <= topeAnterior) {
      return `Rango ${i + 1}: el valor «hasta» debe ser mayor que $${new Intl.NumberFormat('es-CO').format(topeAnterior)}.`
    }
    topeAnterior = tope
  }
  return null
}

/** Con qué arranca la tabla al encenderla: dos rangos a la tasa única, para no cambiar ninguna. */
export function rangosInteresIniciales(porcentaje) {
  return [
    { hasta: 100000, porcentaje },
    { hasta: null, porcentaje }
  ]
}

/** Copia limpia de los rangos; lista vacía si lo guardado no es válido. */
export function normalizarRangosInteres(rangos) {
  if (errorRangosInteres(rangos)) return []
  return rangos.map((r) => ({
    hasta: r.hasta == null ? null : Number(r.hasta),
    porcentaje: Number(r.porcentaje)
  }))
}

/**
 * Tasa mensual (%) que la configuración propone para un monto. La tasa del rango se
 * aplica a TODO el préstamo, no por tramos: $300.000 en el rango del 5 % paga 5 % sobre
 * los $300.000. Sin rangos activos es el porcentaje único de siempre.
 */
export function tasaSegunMonto(reglas, monto) {
  if (!reglas?.rangos_activo || !reglas.rangos?.length) return reglas?.porcentaje ?? 0
  const valor = Number(monto) || 0
  return reglas.rangos.find((r) => r.hasta == null || valor <= r.hasta).porcentaje
}

/**
 * Normaliza las reglas de préstamo (reglas_interes) a un objeto consistente.
 * - activo: si false, préstamos deshabilitados.
 * - porcentaje: interés mensual pactado del préstamo (%).
 * - rangos_activo / rangos: interés según el monto prestado (ver `errorRangosInteres`).
 *   Encendido, manda sobre `porcentaje`. Rangos inválidos → se ignora y queda `porcentaje`.
 * - plazo_maximo: nº máximo de cuotas.
 * - tasa_mora: interés de mora mensual (%). Default 0 → sin mora hasta que el admin la configure
 *   (evita cobros retroactivos en natilleras existentes).
 * - dias_gracia_activo / dias_gracia: días después del vencimiento de una cuota del préstamo
 *   en los que todavía no corre mora. El valor es propio de préstamos, pero mientras no se
 *   haya guardado uno HEREDA el de las cuotas (`diasGraciaCuotas`): así una natillera que
 *   nunca configuró préstamos no tiene dos números distintos que explicar. Desactivado por
 *   defecto, igual que `tasa_mora` en 0: activar gracia cambia la mora de todos los préstamos
 *   vivos, y eso lo decide el admin, no una migración.
 */
export function parseReglasInteresPrestamo(raw, { diasGraciaCuotas = 3 } = {}) {
  const graciaCuotas = Number(diasGraciaCuotas)
  const heredado = Number.isFinite(graciaCuotas) && graciaCuotas >= 0 ? Math.floor(graciaCuotas) : 3
  const fallback = {
    activo: false, porcentaje: 2, plazo_maximo: 36, tasa_mora: 0,
    dias_gracia_activo: false, dias_gracia: heredado,
    rangos_activo: false, rangos: []
  }
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const plazo = Number(raw.plazo_maximo)
  const pct = Number(raw.porcentaje)
  const mora = Number(raw.tasa_mora)
  const gracia = Number(raw.dias_gracia)
  const rangos = normalizarRangosInteres(raw.rangos)
  return {
    activo: raw.activo !== false,
    porcentaje: Number.isFinite(pct) && pct >= 0 ? pct : fallback.porcentaje,
    plazo_maximo: Number.isFinite(plazo) && plazo >= 1 ? Math.floor(plazo) : fallback.plazo_maximo,
    tasa_mora: Number.isFinite(mora) && mora >= 0 ? mora : fallback.tasa_mora,
    dias_gracia_activo: raw.dias_gracia_activo === true,
    // `raw.dias_gracia` ausente o inválido → se hereda el de cuotas, no se pone 0.
    dias_gracia: Number.isFinite(gracia) && gracia >= 0 ? Math.floor(gracia) : heredado,
    rangos_activo: raw.rangos_activo === true && rangos.length > 0,
    rangos
  }
}

/**
 * Días de gracia que de verdad se aplican a las cuotas de un préstamo: 0 si la regla
 * está desactivada. Es el único sitio donde se lee el par activo/valor, para que el
 * cálculo de mora no tenga que conocer el interruptor.
 */
export function diasGraciaPrestamo(reglas) {
  if (!reglas || reglas.dias_gracia_activo !== true) return 0
  const dias = Number(reglas.dias_gracia)
  return Number.isFinite(dias) && dias > 0 ? Math.floor(dias) : 0
}
