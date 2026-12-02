/*
 * Comprobante de varias cuotas: una tarjeta por periodo del socio (cada quincena si es
 * quincenal, cada mes si es mensual) y, dentro de ella, un renglón por concepto. Solo cambia cómo se muestra: los totales son la
 * suma de los mismos renglones.
 */

// Un concepto que falte aquí se ordenaría antes de la cuota (indexOf da -1)
const ORDEN = ['cuota', 'ahorro_adicional', 'sancion', 'actividades', 'prestamos', 'mora', 'gmf']

// La mora de préstamo comparte tipo (y color) con el préstamo, pero es otro concepto: sumada
// con él, el socio creería que todo fue a pagar sus cuotas.
function conceptoDe(linea) {
  return linea.tipo === 'prestamos' && /^mora\b/i.test(linea.nombre || '') ? 'mora' : linea.tipo
}

function nombreUnido(concepto, lineas) {
  if (lineas.length === 1) return lineas[0].nombre
  switch (concepto) {
    // Cada cuota trae un solo renglón de estos dos: el conteo es el de cuotas
    case 'cuota': return `Cuotas (${lineas.length})`
    case 'sancion': return `Sanciones (${lineas.length})`
    // La misma actividad pagada en varios abonos conserva su nombre
    case 'actividades': return lineas.every(l => l.nombre === lineas[0].nombre) ? lineas[0].nombre : 'Actividades'
    case 'prestamos': return 'Pagos de préstamo'
    case 'mora': return 'Mora de préstamo'
    default: return lineas[0].nombre
  }
}

/** Un renglón por concepto, con la suma. Un concepto con un solo renglón conserva su nombre. */
export function unificarPorConcepto(lineas) {
  const grupos = new Map()
  for (const linea of lineas) {
    const concepto = conceptoDe(linea)
    if (!grupos.has(concepto)) grupos.set(concepto, [])
    grupos.get(concepto).push(linea)
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => ORDEN.indexOf(a) - ORDEN.indexOf(b))
    .map(([concepto, grupo]) => ({
      nombre: nombreUnido(concepto, grupo),
      tipo: grupo[0].tipo,
      valor: grupo.reduce((s, l) => s + l.valor, 0)
    }))
}

/*
 * El pendiente es el saldo actual de cada cosa, no algo propio del pago: una actividad
 * abonada en las dos quincenas sale en ambas con el mismo saldo, y sumarla dos veces
 * cobraría el doble.
 */
export function pendientesUnicos(pendientes) {
  const vistos = new Set()
  return pendientes.filter(p => {
    if (!p.clave) return true
    if (vistos.has(p.clave)) return false
    vistos.add(p.clave)
    return true
  })
}

/**
 * @param periodos cuotas elegidas, ya ordenadas por fecha
 * @param {object} o
 * @param {string|null} o.periodicidad - la del SOCIO, no la de la natillera: en una natillera
 *   quincenal hay socios mensuales. Sin ella se agrupa por quincena, que no mezcla nada.
 * @param {Function} o.textoMes - (periodo) => nombre del mes, para las tarjetas que unen varias cuotas
 */
export function agruparPagosPorPeriodo(periodos, { periodicidad = null, textoMes }) {
  // Con una sola cuota no hay nada que unir: se conserva todo el detalle.
  if (periodos.length < 2) return periodos

  const porMes = periodicidad === 'mensual'
  const grupos = new Map()
  for (const p of periodos) {
    // Las cuotas mensuales no tienen quincena (null o 0)
    const clave = porMes ? `${p.anio}-${p.mes}` : `${p.anio}-${p.mes}-${p.quincena || 0}`
    if (!grupos.has(clave)) grupos.set(clave, [])
    grupos.get(clave).push(p)
  }

  return [...grupos.entries()].map(([clave, grupo]) => {
    // Socio mensual con cuotas de cuando era quincenal: el mes reúne sus dos quincenas
    const variasCuotas = porMes && grupo.length > 1
    const pendientes = pendientesUnicos(grupo.flatMap(p => p.pendientes.map(pend => {
      // Si solo una quincena quedó debiendo, la tarjeta del mes tiene que decir cuál.
      const diceQuincena = variasCuotas && pend.tipo === 'cuota' && (p.quincena === 1 || p.quincena === 2)
      return diceQuincena ? { ...pend, nombre: `${pend.nombre} · ${p.quincena === 1 ? '1ra' : '2da'} quincena` } : pend
    })))
    return {
      clave,
      // Una cuota sola conserva su periodo, con la quincena si la tiene
      periodo: variasCuotas ? textoMes(grupo[0]) : grupo[0].periodo,
      lineas: unificarPorConcepto(grupo.flatMap(p => p.lineas)),
      total: grupo.reduce((s, p) => s + p.total, 0),
      pendientes: unificarPorConcepto(pendientes),
      pendiente: pendientes.reduce((s, p) => s + p.valor, 0)
    }
  })
}
