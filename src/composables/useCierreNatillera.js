/**
 * Composable para el cálculo de cierre de natillera.
 * Centraliza la lógica de distribución de utilidades por concepto (equitativa/proporcional)
 * según config_cierre y devuelve el resumen por socio.
 */
import { supabase } from '../lib/supabase'
import { calcularUtilidadesReales } from './useUtilidadesReales'

/**
 * Tipos de utilidad considerados en el cierre.
 *
 * - Los seis primeros se persisten en utilidades_clasificadas (registros generados
 *   por liquidación de actividades, intereses de préstamos y multas pagadas).
 * - 'utilidades_adicionales' es un tipo virtual: se calcula al vuelo a partir de
 *   movimientos_fondo con destino_ingreso/origen_egreso = 'utilidades' (es decir,
 *   los ingresos/egresos a utilidades registrados manualmente desde el Cuadre de
 *   Caja). No se almacena como fila aparte; el monto se obtiene como
 *   sum(ingresos) − sum(egresos) en el momento del cierre.
 */
export const TIPOS_UTILIDAD = ['prestamos', 'rifas', 'bingo', 'venta', 'evento', 'otro', 'sanciones', 'utilidades_adicionales']

/** Redondeo a 2 decimales */
function round2(n) {
  return Math.round(n * 100) / 100
}

// El épsilon evita que 1.525.500 guardado como 1525499.9999… baje a 1.525.400.
function centenasHaciaAbajo(n) {
  return Math.floor(n / 100 + 1e-9) * 100
}

/**
 * Obtiene el modo de distribución para un tipo de utilidad desde config_cierre.
 * @param {object} config - config_cierre de la natillera
 * @param {string} tipo - prestamos | sanciones | rifas | bingo | venta | evento | otro
 */
export function getModoDistribucion(config, tipo) {
  if (!config) return 'equitativa'
  if (tipo === 'prestamos') return config.prestamos || 'equitativa'
  if (tipo === 'sanciones') return config.sanciones || 'equitativa'
  if (tipo === 'utilidades_adicionales') return config.utilidades_adicionales || 'equitativa'
  const actividades = config.actividades || {}
  const modoActividades = config.modoActividades || 'general'
  if (modoActividades === 'general') return actividades.general || 'equitativa'
  // La configuración guarda la rifa como 'rifa' (singular, como `actividades.tipo`), pero
  // la utilidad se clasifica como 'rifas': sin esto el modo elegido para rifas se ignoraba.
  if (tipo === 'rifas') return actividades.rifas || actividades.rifa || 'equitativa'
  return actividades[tipo] || 'equitativa'
}

/**
 * Distribuye un monto entre socios: equitativa (partes iguales) o proporcional al ahorro.
 * Ajusta el último socio para que la suma coincida con totalMonto (evitar redondeos).
 */
function distribuirMonto(totalMonto, sociosConAhorro, modo, totalAhorro) {
  const N = sociosConAhorro.length
  if (N === 0) return {}
  const resultado = {}
  if (modo === 'equitativa') {
    const porSocio = round2(totalMonto / N)
    let suma = 0
    sociosConAhorro.forEach((sn, i) => {
      const id = sn.id
      if (i === N - 1) {
        resultado[id] = round2(totalMonto - suma)
      } else {
        resultado[id] = porSocio
        suma += porSocio
      }
    })
  } else {
    if (!totalAhorro || totalAhorro <= 0) {
      const porSocio = round2(totalMonto / N)
      sociosConAhorro.forEach((sn, i) => {
        resultado[sn.id] = i === N - 1 ? round2(totalMonto - (N - 1) * porSocio) : porSocio
      })
    } else {
      let suma = 0
      sociosConAhorro.forEach((sn, i) => {
        const parte = (sn.ahorro / totalAhorro) * totalMonto
        if (i === N - 1) {
          resultado[sn.id] = round2(totalMonto - suma)
        } else {
          resultado[sn.id] = round2(parte)
          suma += resultado[sn.id]
        }
      })
    }
  }
  return resultado
}

/**
 * Resta `monto` de los conceptos indicados en proporción a lo que vale cada uno, sin
 * tocar los demás. Devuelve lo que no alcanzó a restarse.
 */
function restarDeConceptos(conceptos, tipos, monto) {
  const fuentes = tipos.filter(tipo => (conceptos[tipo] || 0) > 0)
  const disponible = round2(fuentes.reduce((s, tipo) => s + conceptos[tipo], 0))
  if (monto <= 0 || disponible <= 0) return monto
  if (monto >= disponible) {
    fuentes.forEach(tipo => { conceptos[tipo] = 0 })
    return round2(monto - disponible)
  }
  const objetivo = round2(disponible - monto)
  const factor = objetivo / disponible
  fuentes.forEach(tipo => { conceptos[tipo] = round2(conceptos[tipo] * factor) })
  // Los centavos que deja el redondeo los absorbe el mayor, para que la resta sea exacta.
  const suma = round2(fuentes.reduce((s, tipo) => s + conceptos[tipo], 0))
  const mayor = [...fuentes].sort((a, b) => conceptos[b] - conceptos[a])[0]
  conceptos[mayor] = round2(conceptos[mayor] + objetivo - suma)
  return 0
}

/**
 * Lo que el socio recibe de cada cosa con la administración ya descontada.
 *
 * Toda la administración sale de las utilidades, aunque se calcule sobre ahorro +
 * utilidades: el socio ve su ahorro completo y unas utilidades que ya vienen netas, de
 * modo que ahorro + utilidades = total a entregar sin una resta aparte.
 *
 * Sale PRIMERO de los conceptos proporcionales. La administración de cada socio depende
 * de su ahorro, así que si se restaba de todos los conceptos por igual, una rifa
 * configurada como equitativa le salía distinta a cada socio (en «Ahorro seguro», con el
 * 2 % sobre el total). Los proporcionales ya varían por socio; los equitativos solo se
 * tocan si aquellos no alcanzan.
 *
 * Solo si la administración supera sus utilidades, el faltante se toma del ahorro: unas
 * utilidades negativas no se entenderían en el comprobante y el total debe seguir exacto.
 */
function valoresNetosDeAdministracion({ ahorro, utilidadesPorConcepto, utilidadesTotal, aporteAdministracion, tiposEquitativos = [] }) {
  if (!aporteAdministracion) return { ahorro, utilidadesPorConcepto, utilidadesTotal }
  const conceptos = { ...(utilidadesPorConcepto || {}) }
  const tipos = Object.keys(conceptos)
  const proporcionales = tipos.filter(tipo => !tiposEquitativos.includes(tipo))
  const equitativos = tipos.filter(tipo => tiposEquitativos.includes(tipo))
  let faltante = restarDeConceptos(conceptos, proporcionales, aporteAdministracion)
  faltante = restarDeConceptos(conceptos, equitativos, faltante)
  const netas = round2(Object.values(conceptos).reduce((s, v) => s + v, 0))
  const ahorroNeto = round2(ahorro - faltante)
  if (netas >= 0) return { ahorro: ahorroNeto, utilidadesPorConcepto: conceptos, utilidadesTotal: netas }
  // Quedan solo conceptos negativos (gastos): se cruzan con el ahorro para no mostrar
  // utilidades negativas.
  const conceptosEnCero = Object.fromEntries(tipos.map(tipo => [tipo, 0]))
  return {
    ahorro: round2(ahorroNeto + netas),
    utilidadesPorConcepto: conceptosEnCero,
    utilidadesTotal: 0
  }
}

/**
 * Calcula el cierre de la natillera: ahorro por socio, utilidades por concepto, totales.
 * @param {string} natilleraId - UUID de la natillera
 * @param {object} options - { configCierre?, fechaCorte? } (configCierre si ya se tiene; si no, se obtiene de la natillera)
 * @returns {Promise<{ socios: array, totalAhorro, utilidadesPorTipo, participantesCierre, error?: string }>}
 */
export async function calcularCierreNatillera(natilleraId, options = {}) {
  const { configCierre: configCierrePasado, fechaCorte } = options

  try {
    const socioNatilleraIdsRes = await supabase
      .from('socios_natillera')
      .select('id, valor_cuota_individual, socio:socios(id, nombre, telefono, avatar_seed, avatar_style)')
      .eq('natillera_id', natilleraId)
      .eq('estado', 'activo')

    if (socioNatilleraIdsRes.error) throw socioNatilleraIdsRes.error
    const sociosNatillera = socioNatilleraIdsRes.data || []
    const ids = sociosNatillera.map(s => s.id)
    if (ids.length === 0) {
      return { socios: [], totalAhorro: 0, utilidadesPorTipo: {} }
    }

    const [cuotasRes, utilidadesRes, prestamosRes, movimientosUtilRes, natilleraRes, actividadesRes] = await Promise.all([
      supabase
        .from('cuotas')
        .select('socio_natillera_id, estado, valor_cuota, valor_pagado, valor_multa, fecha_pago, valor_ahorro_adicional')
        .in('socio_natillera_id', ids),
      supabase
        .from('utilidades_clasificadas')
        .select('tipo, monto')
        .eq('natillera_id', natilleraId)
        .is('fecha_cierre', null),
      supabase
        .from('prestamos')
        .select('id, socio_natillera_id, saldo_actual, interes_anticipado, interes_total')
        .in('socio_natillera_id', ids)
        .in('estado', ['activo', 'pendiente']),
      supabase
        .from('movimientos_fondo')
        .select('tipo, monto, fecha, destino_ingreso, origen_egreso')
        .eq('natillera_id', natilleraId)
        .or('destino_ingreso.eq.utilidades,origen_egreso.eq.utilidades'),
      configCierrePasado ? Promise.resolve({ data: null }) : supabase.from('natilleras').select('config_cierre').eq('id', natilleraId).maybeSingle(),
      // Actividades que el socio aún debe (rifas, bingos…): se le descuentan al liquidar.
      supabase
        .from('socios_actividad')
        .select('socio_natillera_id, estado, valor_asignado, valor_pagado, fecha_limite_pago, actividad:actividades(descripcion, fecha_limite_pago)')
        .in('socio_natillera_id', ids)
        .in('estado', ['pendiente', 'parcial', 'mora'])
    ])

    if (cuotasRes.error) throw cuotasRes.error
    if (utilidadesRes.error) throw utilidadesRes.error
    if (prestamosRes.error) throw prestamosRes.error
    if (movimientosUtilRes.error) throw movimientosUtilRes.error
    if (actividadesRes.error) throw actividadesRes.error
    if (natilleraRes && natilleraRes.error) throw natilleraRes.error

    const cuotas = cuotasRes.data || []
    const utilidadesFilas = utilidadesRes.data || []
    const prestamos = prestamosRes.data || []
    const movimientosUtilidades = movimientosUtilRes.data || []

    const configCierre = configCierrePasado || (natilleraRes?.data?.config_cierre || {})
    const actividades = configCierre.actividades || {}
    if (!configCierre.sanciones) configCierre.sanciones = 'equitativa'

    const fechaCorteObj = fechaCorte ? new Date(fechaCorte) : null

    const ahorroPorSocio = {}
    // La parte del ahorro que el socio puso por encima de sus cuotas (ya incluida en
    // ahorroPorSocio). Aparte porque la natillera decide si pesa en el reparto proporcional.
    const adicionalPorSocio = {}
    const cuotasPorSocio = {}
    sociosNatillera.forEach(sn => {
      ahorroPorSocio[sn.id] = 0
      adicionalPorSocio[sn.id] = 0
      cuotasPorSocio[sn.id] = { pagadas: [], deuda: [] }
    })

    /*
     * El ahorro de cada socio es lo que ha puesto, no lo que ha terminado de pagar.
     *
     * Antes solo sumaban las cuotas COMPLETAS: quien había abonado parte de una cuota
     * perdía ese dinero en el cierre —no se le acreditaba— y encima se le descontaba lo
     * que faltaba. Ahora el abono suma al ahorro, y lo que falta no se descuenta (ver
     * `descuentos` más abajo): solo se informa.
     *
     * Las cuotas `programada` (periodos futuros) no son deuda todavía, pero si alguien
     * pagó por adelantado ese dinero está en la caja y es suyo: se le acredita igual.
     */
    cuotas.forEach(c => {
      const snId = c.socio_natillera_id
      if (!cuotasPorSocio[snId]) return
      const valorCuota = parseFloat(c.valor_cuota) || 0
      const valorPagado = parseFloat(c.valor_pagado) || 0
      const pagada = c.estado === 'pagada' || valorPagado >= valorCuota
      if (fechaCorteObj && c.fecha_pago) {
        const fechaPago = new Date(c.fecha_pago)
        if (fechaPago > fechaCorteObj) return
      }
      // El ahorro adicional se le devuelve siempre, esté la cuota pagada o no
      const adicional = parseFloat(c.valor_ahorro_adicional) || 0
      if (adicional > 0) {
        ahorroPorSocio[snId] += adicional
        adicionalPorSocio[snId] += adicional
      }
      if (pagada) {
        cuotasPorSocio[snId].pagadas.push(c)
        ahorroPorSocio[snId] += valorCuota
        return
      }
      // Abono parcial: entra al ahorro lo abonado, nunca más que el valor de la cuota.
      if (valorPagado > 0) ahorroPorSocio[snId] += Math.min(valorPagado, valorCuota)
      if (c.estado !== 'programada') cuotasPorSocio[snId].deuda.push(c)
    })

    const totalAhorro = Object.values(ahorroPorSocio).reduce((s, v) => s + v, 0)
    // Sin la clave (natilleras de antes) cuenta: es ahorro como cualquier otro.
    const adicionalEnReparto = configCierre.ahorro_adicional_en_reparto !== false
    const sociosConAhorroParaDist = sociosNatillera.map(sn => ({
      id: sn.id,
      ahorro: (ahorroPorSocio[sn.id] || 0) - (adicionalEnReparto ? 0 : (adicionalPorSocio[sn.id] || 0))
    }))
    // El peso de cada socio en el reparto proporcional sale de la misma base que su parte
    const totalAhorroReparto = sociosConAhorroParaDist.reduce((s, sn) => s + sn.ahorro, 0)
    const participantesCierre = sociosNatillera.length

    /*
     * Las utilidades se CALCULAN desde la fuente, no se leen del acumulador.
     *
     * `utilidades_clasificadas` se desvía con el tiempo (ver `useUtilidadesReales`), y el
     * cierre se hace una vez y no se puede deshacer: es justo el momento de calcular bien
     * en vez de confiar en un número que nadie ha podido auditar en meses. `registrado` se
     * devuelve junto al cálculo para que la pantalla pueda enseñar la diferencia.
     *
     * Sin filtrar por socios activos: las sanciones e intereses que pagó quien se retiró
     * se quedaron en el fondo y se reparten entre los que siguen.
     */
    const utilidadesReales = await calcularUtilidadesReales(natilleraId)
    const montosPorTipo = {}
    TIPOS_UTILIDAD.forEach(t => { montosPorTipo[t] = utilidadesReales.porTipo?.[t] || 0 })
    const utilidadesRegistradas = utilidadesFilas.reduce((s, row) => s + (parseFloat(row.monto) || 0), 0)

    /*
     * Interés corriente que el cierre cobra y antes no repartía.
     *
     * En un préstamo de interés corriente, `saldo_actual` es capital + interés − abonos,
     * y ese saldo entero se le descuenta al socio al cerrar. Pero como utilidad solo
     * contaba el interés de las cuotas del plan ya pagadas: el resto se cobraba y no le
     * llegaba a nadie (en una natillera real, $36.250 de un préstamo de $500.000). Al
     * cierre, todo el interés del préstamo queda cobrado —abonado o descontado—, igual
     * que el anticipado, que ya entraba completo.
     */
    const corrientesActivos = prestamos.filter(p => !p.interes_anticipado && (parseFloat(p.saldo_actual) || 0) > 0)
    if (corrientesActivos.length) {
      const { data: planPagado, error: errPlan } = await supabase
        .from('plan_pagos_prestamo')
        .select('prestamo_id, interes')
        .in('prestamo_id', corrientesActivos.map(p => p.id))
        .eq('pagada', true)
      if (errPlan) throw errPlan
      const interesContado = {}
      ;(planPagado || []).forEach(c => {
        interesContado[c.prestamo_id] = (interesContado[c.prestamo_id] || 0) + (parseFloat(c.interes) || 0)
      })
      const interesPorCausar = corrientesActivos.reduce((s, p) =>
        s + Math.max(0, (parseFloat(p.interes_total) || 0) - (interesContado[p.id] || 0)), 0)
      montosPorTipo.prestamos = round2(montosPorTipo.prestamos + interesPorCausar)
    }

    /*
     * Utilidades adicionales: ya vienen en el cálculo, pero ahí no se filtran por fecha de
     * corte. Si el cierre se hace a una fecha pasada, se recalculan aquí acotando.
     *
     * El neto se aplica también en NEGATIVO. Antes solo se guardaba `if (neto > 0)`, así
     * que los gastos pagados con utilidades desaparecían y el fondo repartía plata ya
     * gastada.
     */
    if (fechaCorteObj) {
      let netoUtilidadesAdicionales = 0
      movimientosUtilidades.forEach(m => {
        if (m.fecha && new Date(m.fecha) > fechaCorteObj) return
        const monto = parseFloat(m.monto) || 0
        if (monto <= 0) return
        if (m.tipo === 'entrada' && m.destino_ingreso === 'utilidades') netoUtilidadesAdicionales += monto
        else if (m.tipo === 'salida' && m.origen_egreso === 'utilidades') netoUtilidadesAdicionales -= monto
      })
      montosPorTipo.utilidades_adicionales = netoUtilidadesAdicionales
    }

    /*
     * Administración: el porcentaje que el reglamento le reconoce a quien administra.
     *
     * La base es configurable porque no todos los reglamentos dicen lo mismo:
     *
     *   · 'total' (por defecto) — un porcentaje de todo lo recogido, ahorros incluidos.
     *     Es lo que suele decir el reglamento para cubrir los gastos de gestión.
     *   · 'utilidades' — solo sobre lo que el fondo ganó.
     *
     * NO se saca de las utilidades antes de repartirlas: cada concepto se reparte
     * completo entre los socios activos —una rifa de $2.620.000 entre 30 da $87.333 a
     * cada uno, que es la cuenta que hace el grupo— y la administración va aparte, como
     * una línea más de cada socio: el porcentaje sobre su propia base (ahorro +
     * utilidades, o solo utilidades). La suma da lo mismo que el porcentaje sobre el
     * total. Antes se escalaba cada concepto y la rifa salía a $72.939 sin que se viera
     * por qué.
     */
    const administracionCfg = configCierre.administracion || {}
    const porcentajeAdministracion = Math.max(0, Math.min(100, parseFloat(administracionCfg.porcentaje) || 0))
    // Por defecto, «todo lo recogido»: es lo que dice el reglamento tipo («sobre el total
    // recogido al final del año, ahorros + utilidades»). Con porcentaje 0 da igual.
    const baseAdministracion = administracionCfg.base === 'utilidades' ? 'utilidades' : 'total'

    const totalUtilidadesBruto = Object.values(montosPorTipo).reduce((acc, v) => acc + v, 0)
    const montosPorTipoBruto = { ...montosPorTipo }
    const montoBase = baseAdministracion === 'total'
      ? totalAhorro + totalUtilidadesBruto
      : totalUtilidadesBruto
    const montoAdministracion = porcentajeAdministracion > 0
      ? round2(Math.max(0, montoBase) * porcentajeAdministracion / 100)
      : 0

    const utilidadesPorConceptoPorSocio = {}
    sociosNatillera.forEach(sn => {
      utilidadesPorConceptoPorSocio[sn.id] = {}
      TIPOS_UTILIDAD.forEach(t => { utilidadesPorConceptoPorSocio[sn.id][t] = 0 })
    })

    /*
     * También se reparten los netos negativos (p. ej. gastos pagados con utilidades que
     * superan lo que entró como utilidad adicional). Antes se saltaban con `monto <= 0`:
     * el total de utilidades sí los restaba, pero a cada socio no, y se repartía de más.
     */
    TIPOS_UTILIDAD.forEach(tipo => {
      const monto = montosPorTipo[tipo]
      if (!monto) return
      const modo = getModoDistribucion(configCierre, tipo)
      const dist = distribuirMonto(monto, sociosConAhorroParaDist, modo, totalAhorroReparto)
      Object.keys(dist).forEach(snId => {
        utilidadesPorConceptoPorSocio[snId][tipo] = dist[snId]
      })
    })

    // Administración de cada socio sobre su propia base; el último absorbe el redondeo
    // para que la suma sea exactamente `montoAdministracion`.
    const administracionPorSocio = {}
    if (montoAdministracion > 0) {
      let suma = 0
      sociosNatillera.forEach((sn, i) => {
        if (i === sociosNatillera.length - 1) {
          administracionPorSocio[sn.id] = round2(montoAdministracion - suma)
          return
        }
        const utilidadesSocio = Object.values(utilidadesPorConceptoPorSocio[sn.id]).reduce((acc, v) => acc + v, 0)
        const baseSocio = baseAdministracion === 'total' ? (ahorroPorSocio[sn.id] || 0) + utilidadesSocio : utilidadesSocio
        administracionPorSocio[sn.id] = round2(Math.max(0, baseSocio) * porcentajeAdministracion / 100)
        suma += administracionPorSocio[sn.id]
      })
    }

    const prestamosPorSocio = {}
    prestamos.forEach(p => {
      if (!prestamosPorSocio[p.socio_natillera_id]) prestamosPorSocio[p.socio_natillera_id] = []
      prestamosPorSocio[p.socio_natillera_id].push(p)
    })

    /*
     * Todas las actividades que el socio aún debe (pendientes, parciales o en mora), cada
     * una con su nombre y saldo, para que el comprobante diga qué se le descontó.
     */
    const actividadesPendientesPorSocio = {}
    ;(actividadesRes.data || []).forEach(sa => {
      const saldo = round2(Math.max(0, (parseFloat(sa.valor_asignado) || 0) - (parseFloat(sa.valor_pagado) || 0)))
      if (saldo <= 0) return
      if (!actividadesPendientesPorSocio[sa.socio_natillera_id]) actividadesPendientesPorSocio[sa.socio_natillera_id] = []
      actividadesPendientesPorSocio[sa.socio_natillera_id].push({ nombre: sa.actividad?.descripcion || 'Actividad', valor: saldo })
    })

    // Conceptos que deben verse iguales para todos: la administración y el redondeo los evitan.
    const tiposEquitativos = TIPOS_UTILIDAD.filter(tipo => getModoDistribucion(configCierre, tipo) === 'equitativa')
    const redondeoDeAhorroPorSocio = {}
    const socios = sociosNatillera.map(sn => {
      const ahorro = round2(ahorroPorSocio[sn.id] || 0)
      const aporteAdministracion = administracionPorSocio[sn.id] || 0
      const utilidadesPorConcepto = utilidadesPorConceptoPorSocio[sn.id] || {}
      const utilidadesTotal = round2(Object.values(utilidadesPorConcepto).reduce((s, v) => s + v, 0))
      const totalAEntregarExacto = round2(ahorro + utilidadesTotal - aporteAdministracion)
      const netoExacto = valoresNetosDeAdministracion({ ahorro, utilidadesPorConcepto, utilidadesTotal, aporteAdministracion, tiposEquitativos })
      const prestamosSocio = prestamosPorSocio[sn.id] || []
      const totalPrestamosPendientes = round2(prestamosSocio.reduce((s, p) => s + (parseFloat(p.saldo_actual) || 0), 0))
      /*
       * Las cuotas sin pagar NO se descuentan. El ahorro ya es solo lo que el socio puso;
       * descontarle además lo que no puso lo cobraba dos veces, y esa plata —que nunca
       * entró a la caja— se quedaba sin dueño: el total entregado no cuadraba con lo
       * recogido (en una natillera real, $1.338.000 de 32 cuotas en mora). Quien no pagó
       * una cuota simplemente no tiene ese ahorro. Se sigue informando cuánto le falta.
       */
      const cuotasDeuda = cuotasPorSocio[sn.id]?.deuda || []
      const valorCuotasDeuda = round2(cuotasDeuda.reduce((s, c) => s + Math.max(0, (parseFloat(c.valor_cuota) || 0) - (parseFloat(c.valor_pagado) || 0)), 0))
      /*
       * Las actividades pendientes SÍ se descuentan, a diferencia de las cuotas: no son
       * ahorro que el socio dejó de poner, sino una deuda con la natillera (la boleta de
       * rifa que recibió y no pagó). Se le cruza con lo que va a recibir, como un préstamo.
       */
      const actividadesPendientes = actividadesPendientesPorSocio[sn.id] || []
      const totalActividadesPendientes = round2(actividadesPendientes.reduce((s, a) => s + a.valor, 0))
      // Un renglón por préstamo con saldo: el socio ve cuánto le queda de cada uno.
      const prestamosDetalle = prestamosSocio
        .map(p => round2(parseFloat(p.saldo_actual) || 0))
        .filter(v => v > 0)
        .map((valor, i, lista) => ({ nombre: lista.length > 1 ? `Saldo préstamo ${i + 1}` : 'Saldo del préstamo', valor }))
      const descuentos = round2(totalPrestamosPendientes + totalActividadesPendientes)
      /*
       * Lo que el socio recibe se redondea hacia abajo a centenas ($1.525.461 → $1.525.400):
       * se entrega en billetes y monedas grandes. Los pesos que sobran se quedan en la caja
       * y salen de sus utilidades (del ahorro solo si no tiene), igual que la administración,
       * para que ahorro + utilidades − descuentos siga dando exacto el total. A quien debe
       * no se le redondea: subirle la deuda no sería justo.
       */
      const totalExacto = round2(totalAEntregarExacto - descuentos)
      const redondeo = totalExacto > 0 ? round2(totalExacto - centenasHaciaAbajo(totalExacto)) : 0
      const neto = redondeo
        ? valoresNetosDeAdministracion({ ...netoExacto, aporteAdministracion: redondeo, tiposEquitativos })
        : netoExacto
      redondeoDeAhorroPorSocio[sn.id] = round2(netoExacto.ahorro - neto.ahorro)
      const totalAEntregar = round2(totalAEntregarExacto - redondeo)
      const totalFinal = round2(totalExacto - redondeo)
      const pagadas = cuotasPorSocio[sn.id]?.pagadas || []
      const deuda = cuotasPorSocio[sn.id]?.deuda || []

      return {
        socioNatillera: sn,
        socio: sn.socio,
        ahorro,
        // Incluido en `ahorro`; el comprobante lo nombra para que «x cuotas de x» cuadre
        ahorroAdicional: round2(adicionalPorSocio[sn.id] || 0),
        utilidadesPorConcepto,
        utilidadesTotal,
        aporteAdministracion,
        neto,
        // Pesos que se dejan de entregar por redondear a centenas; ya descontados de `neto`.
        redondeo,
        totalAEntregar,
        descuentos,
        descuentosDesglose: {
          prestamosPendientes: totalPrestamosPendientes,
          actividadesPendientes: totalActividadesPendientes,
          // Qué compone cada descuento, renglón por renglón (nombre y valor).
          prestamosDetalle,
          actividadesDetalle: actividadesPendientes,
          // Ya no se descuentan (ver arriba); en cero, las pantallas no pintan la línea.
          cuotasSinPagar: 0
        },
        valorCuotasSinPagar: valorCuotasDeuda,
        totalFinal,
        cantidadCuotasPagadas: pagadas.length,
        cantidadCuotasDeuda: deuda.length,
        montoAhorradoMensual: parseFloat(sn.valor_cuota_individual) || 0
      }
    })

    const totalUtilidades = Object.values(montosPorTipo).reduce((s, v) => s + v, 0)
    const totalUtilidadesNetas = round2(socios.reduce((s, fila) => s + fila.neto.utilidadesTotal, 0))
    // Lo que el redondeo tomó del ahorro no es administración: se resta para no inflarla.
    const administracionDeAhorro = round2(socios.reduce((s, fila) =>
      s + (fila.ahorro - fila.neto.ahorro) - (redondeoDeAhorroPorSocio[fila.socioNatillera.id] || 0), 0))
    const totalRedondeo = round2(socios.reduce((s, fila) => s + fila.redondeo, 0))

    return {
      socios,
      totalAhorro,
      utilidadesPorTipo: montosPorTipo,
      utilidadesPorTipoBruto: montosPorTipoBruto,
      totalUtilidades,
      totalUtilidadesBruto: round2(totalUtilidadesBruto),
      totalUtilidadesNetas,
      // Suma de lo que se queda en la caja por redondear cada entrega a centenas.
      totalRedondeo,
      participantesCierre,
      // Lo que el acumulador decía frente a lo que de verdad se recaudó: si difieren,
      // conviene verlo antes de cerrar y no después.
      utilidadesRegistradas,
      diferenciaUtilidades: round2(totalUtilidades - utilidadesRegistradas),
      administracion: {
        porcentaje: porcentajeAdministracion,
        base: baseAdministracion,
        monto: montoAdministracion,
        // Se reparte por socio y sale de sus utilidades; del ahorro solo si no le alcanzan.
        deUtilidades: round2(montoAdministracion - administracionDeAhorro),
        deAhorro: administracionDeAhorro
      }
    }
  } catch (err) {
    console.error('calcularCierreNatillera error:', err)
    return { socios: [], error: err.message }
  }
}

export function useCierreNatillera() {
  return {
    calcularCierreNatillera,
    getModoDistribucion,
    TIPOS_UTILIDAD
  }
}
