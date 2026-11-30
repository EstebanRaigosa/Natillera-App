import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '../lib/supabase'
import { useNatillerasStore } from './natilleras'
import { useAuditoria, registrarAuditoriaEnSegundoPlano } from '../composables/useAuditoria'
import { fechaPagoAIso } from '../utils/formatDate'
import { registrarMoraCobradaEnFondoNegativa } from '../composables/usePagoPrestamo'
import { aplicarRecaudoRifaLiquidada } from '../composables/useRecaudoRifaLiquidada'

/**
 * Misma lógica que calcularEstadoRealCuota en Cuotas.vue.
 * Necesaria para que las cuotas con pago parcial (estado BD "parcial") pero ya en mora por fecha
 * entren en calcularSancionesTotales; antes solo se filtraba c.estado === "mora".
 */
/*
 * Dos preguntas que el módulo se hacía mal, y por las que una cuota pagada
 * podía acabar «en mora» con una sanción que crecía sin fin (caso real: cuota
 * pagada el mismo día del vencimiento que a los cinco meses figuraba con
 * $41.500 de multa):
 *
 *  · «¿Está pagada?» se respondía con `valor_pagado >= valor_cuota + valor_multa`.
 *    Bastaba una multa fantasma para que la cuota dejara de ser «pagada», el
 *    calendario la mandara a mora y la multa volviera a crecer: bucle.
 *  · «¿Hasta cuándo corren los intereses?» se respondía «hasta hoy» aunque la
 *    cuota llevara meses pagada.
 *
 * Aquí se fija el criterio: el CAPITAL manda. Con el capital completo, la
 * cuota no vuelve a mora por calendario; y si además se pagó dentro del plazo,
 * no debe sanción alguna.
 */
function fechaSoloDia(valor) {
  if (!valor) return null
  const str = String(valor)
  // Un timestamp con hora (fecha_pago se guarda en UTC) se pasa a día LOCAL:
  // un pago anotado a las 8 pm en Colombia es la 1 am del día siguiente en
  // UTC, y recortando los 10 primeros caracteres saldría «tarde» un día.
  if (/[T ]\d{2}:\d{2}/.test(str)) {
    const f = new Date(str)
    if (Number.isNaN(f.getTime())) return null
    f.setHours(0, 0, 0, 0)
    return f
  }
  const [a, m, d] = str.substring(0, 10).split('-').map(Number)
  if (Number.isNaN(a) || Number.isNaN(m) || Number.isNaN(d)) return null
  const f = new Date(a, m - 1, d)
  f.setHours(0, 0, 0, 0)
  return f
}

export function capitalCuotaCompleto(cuota) {
  const valorCuota = parseFloat(cuota?.valor_cuota) || 0
  const valorPagado = parseFloat(cuota?.valor_pagado) || 0
  return valorCuota > 0 && valorPagado >= valorCuota
}

/**
 * Fecha de pago «perdonada»: el día del vencimiento, a mediodía local. Es lo
 * que se escribe en `fecha_pago` cuando el admin marca «no calcular multa» en
 * una cuota pagada tarde: la mora se decide por fechas, así que el perdón se
 * expresa moviendo la fecha, no parcheando la multa. Mediodía y no medianoche
 * para que, guardada en UTC, siga cayendo en el mismo día en Colombia.
 */
export function fechaPagoPerdonada(cuota) {
  const venc = fechaSoloDia(cuota?.fecha_vencimiento) || fechaSoloDia(cuota?.fecha_limite)
  if (!venc) return null
  return new Date(venc.getFullYear(), venc.getMonth(), venc.getDate(), 12, 0, 0).toISOString()
}

/** Sanción totalmente abonada (lo pagado a sanción cubre la multa vigente). */
export function sancionSaldada(cuota) {
  const multa = parseFloat(cuota?.valor_multa) || 0
  const pagada = parseFloat(cuota?.valor_pagado_sancion) || 0
  return multa <= 0 || pagada >= multa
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

function calcularEstadoRealCuotaStore(cuota, diasGraciaVal) {
  const valorCuota = cuota.valor_cuota || 0
  const valorPagado = cuota.valor_pagado || 0
  if (valorPagado >= valorCuota) return 'pagada'
  if (!cuota.fecha_limite) return cuota.estado || 'programada'

  const fechaActual = new Date()
  fechaActual.setHours(0, 0, 0, 0)

  let fechaLimite
  if (typeof cuota.fecha_limite === 'string' && cuota.fecha_limite.includes('-')) {
    const [anio, mes, dia] = cuota.fecha_limite.split('-').map(Number)
    fechaLimite = new Date(anio, mes - 1, dia)
  } else {
    fechaLimite = new Date(cuota.fecha_limite)
  }
  fechaLimite.setHours(0, 0, 0, 0)

  let fechaVencimiento
  if (cuota.fecha_vencimiento) {
    if (typeof cuota.fecha_vencimiento === 'string' && cuota.fecha_vencimiento.includes('-')) {
      const [anio, mes, dia] = cuota.fecha_vencimiento.split('-').map(Number)
      fechaVencimiento = new Date(anio, mes - 1, dia)
    } else {
      fechaVencimiento = new Date(cuota.fecha_vencimiento)
    }
  } else {
    const dg = diasGraciaVal !== undefined ? diasGraciaVal : 3
    fechaVencimiento = new Date(fechaLimite)
    fechaVencimiento.setDate(fechaVencimiento.getDate() + dg)
  }
  fechaVencimiento.setHours(0, 0, 0, 0)

  if (fechaActual < fechaLimite) return 'programada'
  if (fechaActual >= fechaLimite && fechaActual <= fechaVencimiento) return 'pendiente'
  if (fechaActual > fechaVencimiento) return 'mora'
  return cuota.estado || 'programada'
}

/**
 * El pago quedó bien en `cuotas`, pero su transacción no: hay que decirlo. Sin la fila de
 * `historial_pagos_cuota` el abono no se puede reenviar en el comprobante ni eliminar solo.
 */
async function notificarFalloHistorialPago(detalle) {
  try {
    const { useNotificationStore } = await import('./notifications')
    useNotificationStore().warning(
      'El pago se registró, pero no se pudo guardar su detalle. No podrás reenviarlo en el comprobante ni eliminarlo por separado.',
      'Revisar'
    )
  } catch {
    console.warn('No se pudo avisar del fallo del historial de pago:', detalle)
  }
}

export const useCuotasStore = defineStore('cuotas', () => {
  const cuotas = ref([])
  const sociosNatillera = ref([])
  const loading = ref(false)
  const error = ref(null)
  const lastFetchedNatilleraId = ref(null)
  
  // Mapa para rastrear qué natilleras están generando cuotas (evitar ejecuciones paralelas)
  const generandoCuotasPorNatillera = new Map()

  // Memo del último cálculo de sanciones (ver calcularSancionesTotales). Guarda la firma de
  // los datos con los que se calculó y el resultado devuelto, para no repetir el cálculo NI
  // sus escrituras cuando nada que influya en el resultado ha cambiado —el caso típico es
  // cambiar de mes en la vista de Cuotas, que recalcula sobre las mismas cuotas en mora.
  let sancionesUltimaFirma = null
  let sancionesUltimoResultado = null

  function invalidarMemoSanciones() {
    sancionesUltimaFirma = null
    sancionesUltimoResultado = null
  }

  /**
   * Huella de todo lo que influye en el resultado de calcularSancionesTotales: la natillera,
   * el día de hoy (los intereses se acumulan por días), la configuración de sanciones y el
   * estado de cada cuota en mora que entra en el cálculo.
   *
   * Se ordena por id para que la huella no dependa del orden en que la vista arme la lista
   * (al cambiar de mes las cuotas llegan en otro orden, pero el conjunto es el mismo).
   *
   * Al derivarse de los datos vivos, cualquier cambio real —un pago, una cuota nueva, una
   * cuota que entra en mora, el cambio de día— produce otra huella y fuerza el recálculo.
   * Por eso no hace falta invalidar a mano desde cada operación que toca cuotas.
   */
  function firmaCalculoSanciones(natilleraId, cuotasMoraLista, configSanciones, interesesConfig) {
    const hoy = new Date()
    const diaActual = `${hoy.getFullYear()}-${hoy.getMonth() + 1}-${hoy.getDate()}`
    const porCuota = cuotasMoraLista
      .map(c => [
        c.id,
        c.estado ?? '',
        c.valor_pagado ?? '',
        c.valor_pagado_sancion ?? '',
        c.valor_cuota ?? '',
        c.fecha_limite ?? '',
        c.fecha_vencimiento ?? '',
        c.quincena ?? '',
        c.no_calcular_multa ? 1 : 0,
        c.mora_orden ?? '',
        c.valor_multa ?? '',
        c.valor_multa_base ?? '',
        c.valor_multa_intereses ?? '',
        c.fecha_inicio_mora ? String(c.fecha_inicio_mora).substring(0, 10) : ''
      ].join('|'))
      .sort()
    return [
      natilleraId ?? '',
      diaActual,
      JSON.stringify(configSanciones ?? null),
      JSON.stringify(interesesConfig ?? null),
      porCuota.length,
      porCuota.join(';')
    ].join('::')
  }

  function hasCuotasForNatillera(natilleraId) {
    return lastFetchedNatilleraId.value === natilleraId && cuotas.value.length > 0
  }

  // Función para actualizar la referencia de socio_natillera en las cuotas ya cargadas
  function actualizarSocioNatilleraEnCuotas(socioNatilleraId, datosActualizados) {
    cuotas.value.forEach(cuota => {
      if (cuota.socio_natillera?.id === socioNatilleraId) {
        if (cuota.socio_natillera) {
          Object.assign(cuota.socio_natillera, datosActualizados)
        }
      }
    })
  }

  /**
   * Rellena el store de cuotas a partir de socios_natillera + cuotas ya cargados por fetchNatillera,
   * sin repetir consultas a Supabase (misma forma que fetchCuotasNatillera).
   */
  function aplicarCuotasDesdeCargaNatillera(sociosNatillera, cuotasData) {
    const socios = sociosNatillera || []
    const sociosMap = new Map(socios.map(s => [s.id, s]))
    const cuotasConSocio = (cuotasData || []).map((cuota) => {
      return { ...cuota, socio_natillera: sociosMap.get(cuota.socio_natillera_id) }
    })
    cuotas.value = cuotasConSocio
    return cuotasConSocio
  }

  // Opción skipMoraUpdate para cargas rápidas cuando solo necesitamos los datos
  // sin recalcular mora/multas (útil después de generar cuotas nuevas)
  async function fetchCuotasNatillera(natilleraId, opciones = {}) {
    // `silencioso`: revalidación por detrás de datos ya pintados. No toca `loading`
    // porque las vistas lo usan para mostrar el skeleton y la lista parpadearía.
    const { skipMoraUpdate = false, silencioso = false } = opciones
    
    try {
      if (!silencioso) loading.value = true
      error.value = null

      /*
       * Las dos consultas salen A LA VEZ.
       *
       * Antes iban en fila porque la segunda necesitaba los ids de la primera
       * (`.in('socio_natillera_id', [...30 uuids])`). Filtrando por la natillera
       * a través de la relación —`socios_natillera!inner`— la dependencia
       * desaparece y se ahorra una ida y vuelta completa del camino crítico, que
       * en móvil son cientos de milisegundos.
       *
       * Comprobado en la base que el JOIN devuelve exactamente las mismas filas
       * que el `.in()` en las 38 natilleras, y que no hay cuotas colgando de un
       * socio inexistente que el JOIN se dejaría fuera.
       */
      const [sociosRes, cuotasRes] = await Promise.all([
        supabase
          .from('socios_natillera')
          .select('id, valor_cuota_individual, periodicidad, estado, socio:socios(id, nombre, telefono, avatar_seed, avatar_style)')
          .eq('natillera_id', natilleraId),
        supabase
          .from('cuotas')
          .select('*, sn_filtro:socios_natillera!inner(natillera_id)')
          .eq('sn_filtro.natillera_id', natilleraId)
          .order('fecha_limite', { ascending: true })
      ])

      const { data: sociosNatilleraData, error: sociosError } = sociosRes
      if (sociosError) throw sociosError

      if (!sociosNatilleraData || sociosNatilleraData.length === 0) {
        cuotas.value = []
        sociosNatillera.value = []
        lastFetchedNatilleraId.value = natilleraId
        return []
      }

      sociosNatillera.value = sociosNatilleraData

      /*
       * Red de seguridad: si el filtro por la relación falla o vuelve vacío
       * habiendo socios, se repite por el camino de siempre. Vale más pagar una
       * consulta extra que pintarle al usuario una lista de cuotas incompleta.
       */
      let data = cuotasRes.data
      if (cuotasRes.error || !data || data.length === 0) {
        if (cuotasRes.error) {
          console.warn('Consulta de cuotas por relación falló, reintentando por ids:', cuotasRes.error.message)
        }
        const socioNatilleraIds = sociosNatilleraData.map(s => s.id)
        const { data: respaldo, error: fetchError } = await supabase
          .from('cuotas')
          .select('*')
          .in('socio_natillera_id', socioNatilleraIds)
          .order('fecha_limite', { ascending: true })

        if (fetchError) throw fetchError
        data = respaldo
      }

      const sociosMap = new Map(sociosNatilleraData.map(s => [s.id, s]))
      const cuotasConSocio = (data || []).map(({ sn_filtro, ...cuota }) => ({
        ...cuota,
        socio_natillera: sociosMap.get(cuota.socio_natillera_id)
      }))

      cuotas.value = cuotasConSocio
      lastFetchedNatilleraId.value = natilleraId
      
      if (!skipMoraUpdate) {
        await actualizarEstadoMoraAutomatico(cuotasConSocio, natilleraId)
        await recalcularMultasCuotasMora(natilleraId)
      }
      
      return cuotasConSocio
    } catch (e) {
      error.value = e.message
      console.error('Error cargando cuotas:', e)
      return []
    } finally {
      if (!silencioso) loading.value = false
    }
  }

  // Función para calcular la multa según la configuración de sanciones
  function calcularMulta(configSanciones, cantidadCuotasMora = 1) {
    if (!configSanciones || !configSanciones.activa) {
      return 0
    }

    let multa = 0

    if (configSanciones.tipo === 'simple') {
      // Multa fija simple
      multa = configSanciones.valorFijo || 0
    } else if (configSanciones.tipo === 'escalonada') {
      // Multa escalonada según cantidad de cuotas en mora
      const niveles = configSanciones.niveles || []
      
      // Ordenar niveles por cantidad de cuotas (descendente) para encontrar el nivel aplicable
      const nivelesOrdenados = [...niveles].sort((a, b) => b.cuotas - a.cuotas)
      
      // Buscar el nivel que corresponde a la cantidad de cuotas en mora
      for (const nivel of nivelesOrdenados) {
        if (cantidadCuotasMora >= nivel.cuotas) {
          multa = nivel.valor || 0
          break
        }
      }
      
      // Si no encontró nivel, usar el primer nivel (menor)
      if (multa === 0 && niveles.length > 0) {
        multa = niveles[0].valor || 0
      }
    }

    return multa
  }

  // Función para obtener el valor de sanción para una posición específica (escalonada acumulativa)
  function obtenerValorSancionPorPosicion(configSanciones, posicion) {
    if (!configSanciones || !configSanciones.activa) {
      return 0
    }

    if (configSanciones.tipo === 'simple') {
      return configSanciones.valorFijo || 0
    } else if (configSanciones.tipo === 'escalonada') {
      const niveles = configSanciones.niveles || []
      if (niveles.length === 0) return 0

      // Ordenar niveles por cantidad de cuotas (ascendente)
      const nivelesOrdenados = [...niveles].sort((a, b) => a.cuotas - b.cuotas)
      
      // Buscar el nivel que corresponde exactamente a la posición
      for (const nivel of nivelesOrdenados) {
        if (posicion <= nivel.cuotas) {
          return nivel.valor || 0
        }
      }
      
      // Si la posición es mayor que todos los niveles, usar el último nivel
      return nivelesOrdenados[nivelesOrdenados.length - 1]?.valor || 0
    }
    // tipo 'diaria' se calcula por días en calcularMultaDinamica / calcularSancionesTotales
    return 0
  }

  // Multa de una cuota medida HASTA UNA FECHA (por defecto, hoy).
  //
  // `fechaReferencia` (Date o 'YYYY-MM-DD') permite preguntar «¿cuánta sanción debía este socio el
  // día que entregó el dinero?», que es lo que decide cuánto se le cobra al registrar un pago con
  // fecha retroactiva, y lo que el modal de pago muestra en vivo al cambiarla.
  function calcularMultaDinamica(cuota, configSanciones, cantidadCuotasMoraSocio = 1, fechaReferencia = null) {
    if (!configSanciones || !configSanciones.activa) {
      return 0
    }

    if (cuota.estado !== 'mora') {
      return 0
    }

    // Calcular días en mora (desde fecha_limite o fecha_inicio_mora)
    const fechaLimiteStr = cuota.fecha_limite
    if (!fechaLimiteStr) {
      console.warn('Cuota sin fecha_limite:', cuota.id)
      if (configSanciones.tipo === 'diaria') return 0
      return calcularMulta(configSanciones, cantidadCuotasMoraSocio)
    }

    // Parsear fecha correctamente (YYYY-MM-DD)
    const [anio, mes, dia] = fechaLimiteStr.split('-').map(Number)
    const fechaLimite = new Date(anio, mes - 1, dia)
    fechaLimite.setHours(0, 0, 0, 0)
    
    // El corte del cálculo: la fecha indicada o, si no viene, hoy.
    let hoy
    if (fechaReferencia instanceof Date) {
      hoy = new Date(fechaReferencia)
    } else if (typeof fechaReferencia === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fechaReferencia)) {
      const [rAnio, rMes, rDia] = fechaReferencia.substring(0, 10).split('-').map(Number)
      hoy = new Date(rAnio, rMes - 1, rDia)
    } else {
      hoy = new Date()
    }
    hoy.setHours(0, 0, 0, 0)

    // Si el corte cae antes de que empezara la mora, ese día no había nada que cobrar.
    // La mora arranca DESPUÉS del vencimiento (fecha límite + días de gracia).
    const vencimientoStrMulta = cuota.fecha_vencimiento
      ? String(cuota.fecha_vencimiento).substring(0, 10)
      : null
    if (vencimientoStrMulta) {
      const [vA, vM, vD] = vencimientoStrMulta.split('-').map(Number)
      if (!Number.isNaN(vA) && !Number.isNaN(vM) && !Number.isNaN(vD)) {
        const venc = new Date(vA, vM - 1, vD)
        venc.setHours(0, 0, 0, 0)
        if (hoy.getTime() <= venc.getTime()) return 0
      }
    } else if (hoy.getTime() < fechaLimite.getTime()) {
      return 0
    }

    // Sanción diaria: valorPorDia * días desde primer día en mora + intereses adicionales (si están configurados)
    if (configSanciones.tipo === 'diaria') {
      const valorPorDia = configSanciones.valorPorDia || 0
      const fechaInicioMoraStr = cuota.fecha_inicio_mora ? String(cuota.fecha_inicio_mora).substring(0, 10) : null
      let inicioMora = fechaInicioMoraStr
        ? (() => { const [a, m, d] = fechaInicioMoraStr.split('-').map(Number); const d2 = new Date(a, m - 1, d); d2.setHours(0, 0, 0, 0); return d2; })()
        : (() => { const d2 = new Date(fechaLimite); d2.setDate(d2.getDate() + 1); return d2; })()
      const diasEnMora = Math.max(0, Math.floor((hoy - inicioMora) / (1000 * 60 * 60 * 24)) + 1)
      let multaBaseDiaria = valorPorDia * diasEnMora
      let interesesDiaria = 0
      const interesesConfigDiaria = configSanciones.interesesAdicionales || configSanciones.intereses_adicionales
      if (interesesConfigDiaria && (interesesConfigDiaria.activo === true || interesesConfigDiaria.activo === 'true' || interesesConfigDiaria.activo === 1)) {
        const diasParaInteres = interesesConfigDiaria.dias || 2
        const valorInteres = Number(interesesConfigDiaria.valor) || 0
        if (diasEnMora > 0 && diasParaInteres > 0 && valorInteres > 0) {
          interesesDiaria = Math.floor(diasEnMora / diasParaInteres) * valorInteres
        }
      }
      return multaBaseDiaria + interesesDiaria
    }

    // Calcular multa base según el tipo de sanción (simple / escalonada)
    // Para escalonada: usar la POSICIÓN de la cuota (mora_orden), no el total de cuotas en mora,
    // para que la 1ª cuota vencida tenga $4000, la 2ª $4500, etc., y no todas el nivel máximo.
    let multaBase = 0
    if (configSanciones.tipo === 'escalonada') {
      const posicion = (cuota.mora_orden != null && cuota.mora_orden !== '')
        ? Math.min(Number(cuota.mora_orden), 999)
        : cantidadCuotasMoraSocio
      multaBase = obtenerValorSancionPorPosicion(configSanciones, posicion)
    } else {
      multaBase = calcularMulta(configSanciones, cantidadCuotasMoraSocio)
    }

    const diasEnMora = Math.floor((hoy - fechaLimite) / (1000 * 60 * 60 * 24))

    // Calcular intereses adicionales por días de mora
    let interesesAdicionales = 0
    const interesesConfig = configSanciones.interesesAdicionales
    
    if (interesesConfig && interesesConfig.activo) {
      const diasParaInteres = interesesConfig.dias || 2
      const valorInteres = interesesConfig.valor || 0

      // Calcular cuántos períodos de interés adicional han pasado
      if (diasEnMora > 0 && diasParaInteres > 0 && valorInteres > 0) {
        const periodosInteres = Math.floor(diasEnMora / diasParaInteres)
        interesesAdicionales = periodosInteres * valorInteres
      }
    }

    return multaBase + interesesAdicionales
  }

  /**
   * Cuotas en mora del socio, de la más antigua a la más nueva: la «racha» sobre la que
   * `calcularSancionesTotales` reparte los intereses por tramos. Mismo filtro que allí, para que
   * el cálculo a una fecha vea exactamente las mismas cuotas que el cálculo que persiste.
   *
   * @param {object} cuota - cuota de referencia (aporta el socio)
   * @param {number} diasGraciaVal
   * @param {Array|null} lista - cuotas donde buscar; por defecto las cargadas en el store
   */
  function cuotasRachaMoraSocio(cuota, diasGraciaVal, lista = null) {
    const origen = lista || cuotas.value || []
    return origen
      .filter(c =>
        c &&
        c.socio_natillera_id === cuota.socio_natillera_id &&
        !c.no_calcular_multa &&
        !cuotaPagadaDentroDePlazo(c) &&
        (c.estado === 'mora' || calcularEstadoRealCuotaStore(c, diasGraciaVal) === 'mora')
      )
      .sort((a, b) => {
        const fa = new Date(a.fecha_limite || a.fecha_vencimiento || 0)
        const fb = new Date(b.fecha_limite || b.fecha_vencimiento || 0)
        return fa - fb
      })
  }

  /**
   * Sanción TOTAL de una cuota medida hasta una fecha dada, siguiendo el mismo modelo que
   * `calcularSancionesTotales`:
   *
   *   sanción = valor_multa_base (SNAPSHOT, asignado una sola vez según mora_orden y que
   *             NUNCA se recalcula)  +  intereses (que sí dependen de los días transcurridos)
   *
   * Por eso mover la fecha no cambia la base de una sanción simple o escalonada: solo mueve los
   * intereses. En el tipo `diaria` no hay snapshot — la propia base son días — y se recalcula.
   *
   * Se usa para responder «¿cuánta multa debía este socio el día que entregó el dinero?» sin
   * tocar la base ya asignada, que es el error que produce cifras infladas.
   *
   * @param {object} cuota
   * @param {object} configSanciones - reglas_multas.sanciones
   * Los días NO se cuentan de corrido hasta la fecha: se cortan por tramos contra la siguiente
   * cuota en mora del socio, igual que en `calcularSancionesTotales`. Ver el bloque de intereses
   * más abajo.
   *
   * @param {string} fechaISO - 'YYYY-MM-DD' hasta la que medir
   * @param {number} diasGraciaVal
   * @param {Array|null} cuotasSocioLista - cuotas donde buscar la racha del socio (por defecto, las del store)
   * @returns {number} sanción total a esa fecha (sin descontar lo ya pagado)
   */
  function calcularSancionCuotaAFecha(cuota, configSanciones, fechaISO, diasGraciaVal = 3, cuotasSocioLista = null) {
    if (!cuota || !configSanciones?.activa || cuota.no_calcular_multa) return 0
    if (!fechaISO) return 0

    const [fA, fM, fD] = String(fechaISO).substring(0, 10).split('-').map(Number)
    if (Number.isNaN(fA) || Number.isNaN(fM) || Number.isNaN(fD)) return 0
    const corte = new Date(fA, fM - 1, fD)
    corte.setHours(0, 0, 0, 0)

    // Primer día en mora: el siguiente al vencimiento; si no hay vencimiento, límite + gracia + 1.
    const parse = (v) => {
      if (!v) return null
      const [a, m, d] = String(v).substring(0, 10).split('-').map(Number)
      if (Number.isNaN(a) || Number.isNaN(m) || Number.isNaN(d)) return null
      const x = new Date(a, m - 1, d)
      x.setHours(0, 0, 0, 0)
      return x
    }

    const inicioMoraDe = (c) => {
      const registrada = parse(c?.fecha_inicio_mora)
      if (registrada) return registrada
      const venc = parse(c?.fecha_vencimiento)
      if (venc) {
        const x = new Date(venc)
        x.setDate(x.getDate() + 1)
        return x
      }
      const lim = parse(c?.fecha_limite)
      if (!lim) return null
      const x = new Date(lim)
      x.setDate(x.getDate() + (diasGraciaVal || 0) + 1)
      return x
    }

    const inicioMora = inicioMoraDe(cuota)
    if (!inicioMora) return 0

    // Antes del primer día en mora no se debía nada.
    if (corte.getTime() < inicioMora.getTime()) return 0

    // Los días se reparten POR TRAMOS entre las cuotas en mora del socio: cada cuota solo cobra
    // hasta que empieza a correr la siguiente. Sin este corte, el modal de pago le cargaba a la
    // cuota más antigua todos los días hasta la fecha del pago —volviendo a cobrar los días que
    // ya pagan las cuotas posteriores— y mostraba una cifra distinta de la que `calcularSancionesTotales`
    // tiene guardada en la cuota.
    const racha = cuotasRachaMoraSocio(cuota, diasGraciaVal, cuotasSocioLista)
    const indiceEnRacha = racha.findIndex(c => c.id === cuota.id)
    // Si la cuota no está en la lista consultada (vista parcial, o ya marcada como pagada al
    // recalcular tras el pago), el tramo se cierra igual con la primera cuota posterior de la
    // racha: perder el corte sería volver a cobrar los días de las siguientes.
    const siguienteEnMora = indiceEnRacha !== -1
      ? racha[indiceEnRacha + 1]
      : racha.find(c => {
          const fc = parse(c.fecha_limite || c.fecha_vencimiento)
          const fEsta = parse(cuota.fecha_limite || cuota.fecha_vencimiento)
          return fc && fEsta && fc.getTime() > fEsta.getTime()
        }) || null

    // Fin del tramo de INTERESES: día anterior al vencimiento de la siguiente cuota en mora.
    let finIntereses = corte
    if (siguienteEnMora) {
      let limiteSig = null
      const vencSig = parse(siguienteEnMora.fecha_vencimiento)
      if (vencSig) {
        limiteSig = new Date(vencSig)
        limiteSig.setDate(limiteSig.getDate() - 1)
      } else {
        const flSig = parse(siguienteEnMora.fecha_limite)
        if (flSig) {
          limiteSig = new Date(flSig)
          limiteSig.setDate(limiteSig.getDate() + (diasGraciaVal || 0) - 1)
        }
      }
      if (limiteSig && limiteSig.getTime() < finIntereses.getTime()) finIntereses = limiteSig
    }
    if (finIntereses.getTime() < inicioMora.getTime()) finIntereses = new Date(inicioMora)

    const diasIntereses = Math.floor((finIntereses.getTime() - inicioMora.getTime()) / 86400000) + 1

    let interesesConfig = configSanciones.interesesAdicionales ?? configSanciones.intereses_adicionales
    interesesConfig = interesesConfig && typeof interesesConfig === 'object' ? interesesConfig : {}
    const interesesActivo = interesesConfig.activo === true || interesesConfig.activo === 'true' || interesesConfig.activo === 1
    const interesesDias = Math.max(1, Number(interesesConfig.dias) || 2)
    const interesesValor = Number(interesesConfig.valor) || 0
    const intereses = (interesesActivo && interesesValor > 0)
      ? Math.floor(diasIntereses / interesesDias) * interesesValor
      : 0

    if (configSanciones.tipo === 'diaria') {
      // La base diaria también va por tramos, pero su corte es el día anterior al PRIMER DÍA EN
      // MORA de la siguiente (un día más que el de intereses): es la regla que ya aplica el
      // cálculo que persiste la sanción, y copiarla es lo que hace que ambas cifras coincidan.
      let finDiaria = corte
      if (siguienteEnMora) {
        const inicioSig = inicioMoraDe(siguienteEnMora)
        if (inicioSig) {
          const previo = new Date(inicioSig)
          previo.setDate(previo.getDate() - 1)
          if (previo.getTime() < finDiaria.getTime()) finDiaria = previo
        }
      }
      if (finDiaria.getTime() < inicioMora.getTime()) finDiaria = new Date(inicioMora)
      const diasDiaria = Math.floor((finDiaria.getTime() - inicioMora.getTime()) / 86400000) + 1
      return (Number(configSanciones.valorPorDia) || 0) * diasDiaria + intereses
    }

    // Simple / escalonada: la base es el snapshot ya asignado a la cuota. Solo si no existe todavía
    // se deduce del tipo, sin inventar una posición distinta a la que la cuota ya tiene.
    let base = Number(cuota.valor_multa_base) || 0
    if (base <= 0) {
      const posicion = Number(cuota.mora_orden) > 0 ? Number(cuota.mora_orden) : 1
      base = configSanciones.tipo === 'escalonada'
        ? obtenerValorSancionPorPosicion(configSanciones, posicion)
        : (Number(configSanciones.valorFijo) || 0)
    }

    return base + intereses
  }

  // Función para calcular el total de sanciones de un conjunto de cuotas
  async function calcularSancionesTotales(natilleraId, cuotasLista = null, configNatilleraCache = null, opciones = {}) {
    const { forzar = false } = opciones
    try {
      let reglasMultas, periodicidadNatillera

      if (configNatilleraCache?.reglas_multas != null) {
        reglasMultas = configNatilleraCache.reglas_multas
        if (typeof reglasMultas === 'string') {
          try { reglasMultas = JSON.parse(reglasMultas) } catch (_) { reglasMultas = null }
        }
        periodicidadNatillera = configNatilleraCache.periodicidad || 'mensual'
      } else {
        // Por la caché compartida del store de natilleras: al abrir la vista de
        // cuotas esta misma fila la piden también la vista y la carga del
        // detalle. Antes eran tres viajes para el mismo dato.
        const natillera = await useNatillerasStore().getConfigNatillera(natilleraId)
        reglasMultas = natillera?.reglas_multas
        if (typeof reglasMultas === 'string') {
          try { reglasMultas = JSON.parse(reglasMultas) } catch (_) { reglasMultas = null }
        }
        periodicidadNatillera = natillera?.periodicidad || 'mensual'
      }

      const configSanciones = reglasMultas?.sanciones || null
      const diasGracia = reglasMultas?.dias_gracia ?? 3

      // Buscar intereses adicionales en cualquier clave que lo contenga (interesesAdicionales, intereses_adicionales, etc.)
      let interesesConfig = configSanciones?.interesesAdicionales ?? configSanciones?.intereses_adicionales
      if (interesesConfig == null && configSanciones && typeof configSanciones === 'object') {
        const key = Object.keys(configSanciones).find(k => /interes/i.test(k))
        if (key) interesesConfig = configSanciones[key]
      }
      interesesConfig = interesesConfig && typeof interesesConfig === 'object' ? interesesConfig : {}
      const interesesActivo = interesesConfig.activo === true || interesesConfig.activo === 'true' || interesesConfig.activo === 1
      const interesesDias = Math.max(1, Number(interesesConfig.dias) || 2)
      const interesesValor = Number(interesesConfig.valor) || 0

      if (!configSanciones?.activa) {
        return { 
          success: true, 
          sanciones: {},
          configActiva: false 
        }
      }

      const lista = cuotasLista || cuotas.value
      const cuotasMora = lista.filter(c =>
        // Pagada dentro del plazo: no es mora aunque el estado guardado diga
        // otra cosa. Se limpia más abajo en vez de dejar que se recalcule.
        !cuotaPagadaDentroDePlazo(c) &&
        (c.estado === 'mora' || calcularEstadoRealCuotaStore(c, diasGracia) === 'mora')
      )

      // Cuotas que quedaron marcadas en mora con multa pese a haberse pagado a
      // tiempo: se les quita la sanción y se devuelven a «pagada». Es el arreglo
      // del bucle, no una excepción puntual.
      const pagadasATiempoConMultaFantasma = lista.filter(c =>
        cuotaPagadaDentroDePlazo(c) && (
          c.estado === 'mora' ||
          (parseFloat(c.valor_multa) || 0) > 0 ||
          // Residuos de una mora que ya no es: la base o el orden de racha
          // guardados hacen que la vista pinte «sanción $4.000» en una cuota
          // pagada el día del vencimiento.
          (parseFloat(c.valor_multa_base) || 0) > 0 ||
          c.mora_orden != null || c.fecha_inicio_mora != null || c.fecha_mora != null
        )
      )
      if (pagadasATiempoConMultaFantasma.length > 0) {
        const ids = pagadasATiempoConMultaFantasma.map(c => c.id)
        const { error: errLimpieza } = await supabase
          .from('cuotas')
          .update({ estado: 'pagada', valor_multa: 0, valor_multa_base: 0, valor_multa_intereses: 0, mora_orden: null, fecha_inicio_mora: null, fecha_mora: null })
          .in('id', ids)
        if (errLimpieza) console.warn('📋 [Sanciones] No se pudo limpiar la multa de cuotas pagadas a tiempo:', errLimpieza)
        else pagadasATiempoConMultaFantasma.forEach(c => {
          c.estado = 'pagada'; c.valor_multa = 0; c.valor_multa_base = 0; c.valor_multa_intereses = 0
          c.mora_orden = null; c.fecha_inicio_mora = null; c.fecha_mora = null
        })
      }

      // Atajo: si las cuotas en mora, la configuración y el día son exactamente los mismos que
      // en el último cálculo, el resultado también lo sería. Devolver el anterior evita repetir
      // el cálculo y, sobre todo, las escrituras a BD que persisten los mismos valores.
      // La huella se toma solo sobre las cuotas en mora: las demás no intervienen en el cálculo,
      // así que cambiar de mes en la vista no invalida el memo.
      const firmaEntrada = firmaCalculoSanciones(natilleraId, cuotasMora, configSanciones, interesesConfig)
      if (!forzar && sancionesUltimoResultado && sancionesUltimaFirma === firmaEntrada) {
        return sancionesUltimoResultado
      }

      // Excluir cuotas marcadas con no_calcular_multa (no aplicar sanciones a esa cuota)
      const cuotasMoraConMulta = cuotasMora.filter(c => !c.no_calcular_multa)
      const cuotasMoraSinMulta = cuotasMora.filter(c => c.no_calcular_multa)

      // Si alguna escritura falla, el estado en BD queda a medias: no se memoriza el cálculo
      // para que el siguiente intento vuelva a ejecutarlo y termine de persistirlo.
      let huboErroresEscritura = false

      // Poner a 0 las sanciones de las cuotas en mora con no_calcular_multa (batch con .in)
      if (cuotasMoraSinMulta.length > 0) {
        const idsSinMulta = cuotasMoraSinMulta.map(c => c.id)
        const { error: errCero } = await supabase
          .from('cuotas')
          .update({ valor_multa: 0, valor_multa_base: 0, valor_multa_intereses: 0 })
          .in('id', idsSinMulta)
        if (errCero) {
          huboErroresEscritura = true
          console.warn('📋 [Sanciones] Error poniendo a 0 cuotas no_calcular_multa:', errCero)
        }
        cuotasMoraSinMulta.forEach(c => {
          c.valor_multa = 0
          c.valor_multa_base = 0
          c.valor_multa_intereses = 0
        })
      }

      // Agrupar cuotas en mora por socio y ordenarlas por fecha de vencimiento
      const cuotasPorSocio = {}
      cuotasMoraConMulta.forEach(c => {
        if (!cuotasPorSocio[c.socio_natillera_id]) {
          cuotasPorSocio[c.socio_natillera_id] = []
        }
        cuotasPorSocio[c.socio_natillera_id].push(c)
      })

      // Ordenar cuotas de cada socio por fecha_limite (más antigua primero)
      Object.keys(cuotasPorSocio).forEach(socioId => {
        cuotasPorSocio[socioId].sort((a, b) => {
          const fechaA = new Date(a.fecha_limite || a.fecha_vencimiento || 0)
          const fechaB = new Date(b.fecha_limite || b.fecha_vencimiento || 0)
          return fechaA - fechaB
        })
      })

      // Modelo por racha: la BASE (valor_multa_base) se asigna UNA vez según mora_orden y NUNCA se recalcula.
      // mora_orden = orden en que la cuota entró en mora dentro de la racha. Solo se reinicia cuando el socio queda con cero cuotas en mora.
      const sanciones = {}
      const sancionesBases = {} // Solo cuotas a las que hay que guardar valor_multa_base por primera vez
      const sancionesIntereses = {} // valor_multa_intereses por cuota (recalculado cada vez)
      const nuevosMoraOrden = {} // mora_orden para cuotas nuevas en mora (persistir)
      const nuevasFechasInicioMora = {} // fecha_inicio_mora para cuotas nuevas en mora (persistir)

      function obtenerFechaInicioMora(cuota, diasGraciaVal) {
        // Cuota mensual en natillera quincenal: la mora se cuenta desde el vencimiento de la
        // SEGUNDA quincena (fin de mes = fecha_limite) + días de gracia + 1. El plazo real de una
        // cuota mensual vence a fin de mes, no a mitad (antes se anclaba en la Q1 virtual del día 15,
        // lo que adelantaba la mora ~15 días e inflaba los intereses).
        const esMensualEnQuincenal = periodicidadNatillera === 'quincenal' &&
          (cuota.quincena === 0 || cuota.quincena == null)
        if (esMensualEnQuincenal) {
          const fl = cuota.fecha_limite
          if (!fl) return null
          const str = String(fl).substring(0, 10)
          const [anio, mes, dia] = str.split('-').map(Number)
          if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
          const fechaMora = new Date(anio, mes - 1, dia)
          fechaMora.setDate(fechaMora.getDate() + (diasGraciaVal || 0) + 1)
          fechaMora.setHours(0, 0, 0, 0)
          return fechaMora.toISOString().split('T')[0]
        }
        if (cuota.fecha_vencimiento) {
          const str = String(cuota.fecha_vencimiento).substring(0, 10)
          const [anio, mes, dia] = str.split('-').map(Number)
          if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
          const fechaVenc = new Date(anio, mes - 1, dia)
          fechaVenc.setDate(fechaVenc.getDate() + 1) // primer día en mora = día siguiente al vencimiento
          fechaVenc.setHours(0, 0, 0, 0)
          return fechaVenc.toISOString().split('T')[0]
        }
        const fl = cuota.fecha_limite
        if (!fl) return null
        const str = String(fl).substring(0, 10)
        const [anio, mes, dia] = str.split('-').map(Number)
        if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
        const fechaVenc = new Date(anio, mes - 1, dia)
        fechaVenc.setDate(fechaVenc.getDate() + (diasGraciaVal || 0) + 1) // fecha_limite + dias_gracia + 1 = primer día en mora
        fechaVenc.setHours(0, 0, 0, 0)
        return fechaVenc.toISOString().split('T')[0]
      }

      Object.keys(cuotasPorSocio).forEach(socioId => {
        const cuotasSocio = cuotasPorSocio[socioId]
        // Ordenar por fecha_limite para asignar mora_orden de forma estable (más antigua primero)
        cuotasSocio.sort((a, b) => {
          const fa = new Date(a.fecha_limite || a.fecha_vencimiento || 0)
          const fb = new Date(b.fecha_limite || b.fecha_vencimiento || 0)
          return fa - fb
        })

        // Posición acumulada en la racha: una cuota mensual en natillera quincenal ocupa 2 slots
        // (porque su sanción base equivale a 2 quincenas).
        let posicionAcumulada = 0
        cuotasSocio.forEach((cuota, indexEnSocio) => {
          const tieneMoraOrden = cuota.mora_orden != null && cuota.mora_orden !== ''
          const tieneBasePersistida = cuota.valor_multa_base != null &&
            cuota.valor_multa_base !== '' &&
            Number(cuota.valor_multa_base) > 0

          const esMensualEnQuincenal = periodicidadNatillera === 'quincenal' &&
            (cuota.quincena === 0 || cuota.quincena == null)
          const slotsCuota = esMensualEnQuincenal ? 2 : 1
          const posicionInicio = posicionAcumulada + 1

          // BASE (snapshot): si ya tiene mora_orden/valor_multa_base, usarlos y NUNCA recalcular. Diaria: siempre por días.
          let multaBase = 0
          let moraOrdenCuota = tieneMoraOrden ? Number(cuota.mora_orden) : null
          let fechaInicioMoraCuota = cuota.fecha_inicio_mora ? String(cuota.fecha_inicio_mora).substring(0, 10) : null

          if (configSanciones.tipo === 'diaria') {
            // Sanción diaria por TRAMO: cada cuota solo acumula días desde su primer día en mora hasta el día anterior al primer día en mora de la siguiente (o hasta hoy si es la última).
            fechaInicioMoraCuota = fechaInicioMoraCuota || obtenerFechaInicioMora(cuota, diasGracia)
            if (!cuota.fecha_inicio_mora && fechaInicioMoraCuota) nuevasFechasInicioMora[cuota.id] = fechaInicioMoraCuota
            if (fechaInicioMoraCuota) {
              const [a, m, d] = fechaInicioMoraCuota.split('-').map(Number)
              const inicioTramo = new Date(a, m - 1, d)
              inicioTramo.setHours(0, 0, 0, 0)
              const hoy = new Date()
              hoy.setHours(0, 0, 0, 0)
              let finTramo = hoy
              const siguienteCuota = cuotasSocio[indexEnSocio + 1]
              if (siguienteCuota) {
                const sigInicioMora = obtenerFechaInicioMora(siguienteCuota, diasGracia)
                if (sigInicioMora) {
                  const [aS, mS, dS] = sigInicioMora.split('-').map(Number)
                  finTramo = new Date(aS, mS - 1, dS)
                  finTramo.setDate(finTramo.getDate() - 1) // día anterior al primer día en mora de la siguiente
                  finTramo.setHours(0, 0, 0, 0)
                }
              }
              if (finTramo.getTime() < inicioTramo.getTime()) finTramo = new Date(inicioTramo)
              const diasEnTramo = Math.max(0, Math.floor((finTramo.getTime() - inicioTramo.getTime()) / (1000 * 60 * 60 * 24)) + 1)
              multaBase = (configSanciones.valorPorDia || 0) * diasEnTramo
              if (multaBase > 0) sancionesBases[cuota.id] = multaBase
            }
          } else if (tieneBasePersistida && tieneMoraOrden) {
            // Para simple y escalonada: respetar la BASE guardada (snapshot) y no recalcularla,
            // así la cuota que fue 2ª en la racha mantiene siempre su nivel (p.ej. $4.500)
            // aunque se pague la 1ª cuota y cambie la cantidad de cuotas en mora.
            multaBase = Number(cuota.valor_multa_base)
          } else {
            // Cuota nueva en mora: asignar mora_orden por racha (por fecha_limite, más antigua primero).
            // Una cuota mensual en natillera quincenal cuenta como 2 slots: la base es la suma de
            // 2 sanciones quincenales (escalonada → 2 posiciones consecutivas; simple → valorFijo × 2).
            const posicionEnRacha = posicionInicio
            moraOrdenCuota = posicionEnRacha
            cuota.mora_orden = moraOrdenCuota
            if (configSanciones.tipo === 'simple') {
              multaBase = (configSanciones.valorFijo || 0) * slotsCuota
            } else if (configSanciones.tipo === 'escalonada') {
              if (slotsCuota === 2) {
                const sancionPos1 = obtenerValorSancionPorPosicion(configSanciones, posicionEnRacha)
                const sancionPos2 = obtenerValorSancionPorPosicion(configSanciones, posicionEnRacha + 1)
                multaBase = sancionPos1 + sancionPos2
              } else {
                multaBase = obtenerValorSancionPorPosicion(configSanciones, posicionEnRacha)
              }
            }
            if (multaBase > 0) {
              sancionesBases[cuota.id] = multaBase
              nuevosMoraOrden[cuota.id] = moraOrdenCuota
              fechaInicioMoraCuota = obtenerFechaInicioMora(cuota, diasGracia) || fechaInicioMoraCuota
              if (fechaInicioMoraCuota) nuevasFechasInicioMora[cuota.id] = fechaInicioMoraCuota
            }
          }

          // Sanción por días POR TRAMOS: cada cuota solo acumula días desde su inicio de mora hasta el día anterior al vencimiento de la siguiente.
          // Aplica a simple, escalonada Y diaria (intereses adicionales por día se suman también cuando el tipo es diaria).
          // Cuota 1: desde vencimiento cuota 1 hasta (día antes vencimiento cuota 2). Última cuota: hasta hoy.
          let interesesAdicionales = 0
          const fechaInicioMoraParaDias = fechaInicioMoraCuota || obtenerFechaInicioMora(cuota, diasGracia)
          if (fechaInicioMoraParaDias && interesesActivo && interesesDias > 0 && interesesValor > 0) {
            const [a, m, d] = fechaInicioMoraParaDias.split('-').map(Number)
            const inicioTramo = new Date(a, m - 1, d)
            inicioTramo.setHours(0, 0, 0, 0)
            const hoy = new Date()
            hoy.setHours(0, 0, 0, 0)
            // Con el capital ya pagado, la sanción queda congelada al día del
            // pago: seguir sumando intereses «hasta hoy» a una cuota saldada
            // era lo que hacía crecer la multa mes a mes después de pagarla.
            let finTramo = hoy
            const siguienteCuota = cuotasSocio[indexEnSocio + 1]
            if (siguienteCuota) {
              // Día anterior al vencimiento de la siguiente cuota (vencimiento = fecha_vencimiento o fecha_limite + dias_gracia)
              const fvSig = siguienteCuota.fecha_vencimiento
              const flSig = siguienteCuota.fecha_limite
              if (fvSig) {
                const strSig = String(fvSig).substring(0, 10)
                const [aS, mS, dS] = strSig.split('-').map(Number)
                if (!Number.isNaN(aS) && !Number.isNaN(mS) && !Number.isNaN(dS)) {
                  finTramo = new Date(aS, mS - 1, dS)
                  finTramo.setDate(finTramo.getDate() - 1)
                  finTramo.setHours(0, 0, 0, 0)
                }
              } else if (flSig) {
                const strSig = String(flSig).substring(0, 10)
                const [aS, mS, dS] = strSig.split('-').map(Number)
                if (!Number.isNaN(aS) && !Number.isNaN(mS) && !Number.isNaN(dS)) {
                  finTramo = new Date(aS, mS - 1, dS)
                  finTramo.setDate(finTramo.getDate() + (diasGracia || 0) - 1)
                  finTramo.setHours(0, 0, 0, 0)
                }
              }
            }
            // Con el capital ya pagado, el tramo termina el día del pago, gane a
            // quien gane: ni «hoy» ni la siguiente cuota en mora del socio
            // pueden alargar la sanción de una cuota que ya se saldó. (La
            // siguiente cuota lo pisaba: Liliam pagó el 28 de marzo y seguía
            // sumando intereses hasta junio.)
            const diaPago = capitalCuotaCompleto(cuota) ? fechaSoloDia(cuota.fecha_pago) : null
            if (diaPago && diaPago.getTime() < finTramo.getTime()) finTramo = diaPago
            if (finTramo.getTime() < inicioTramo.getTime()) finTramo = new Date(inicioTramo)
            const diasEnTramo = Math.max(0, Math.floor((finTramo - inicioTramo) / (1000 * 60 * 60 * 24)) + 1)
            interesesAdicionales = Math.floor(diasEnTramo / interesesDias) * interesesValor
          }

          sanciones[cuota.id] = multaBase + interesesAdicionales
          sancionesIntereses[cuota.id] = interesesAdicionales
          posicionAcumulada += slotsCuota
        })
      })

      // Persistir en BD: valor_multa = base + intereses; valor_multa_base, mora_orden, fecha_inicio_mora solo primera vez; valor_multa_intereses siempre.
      // Batches de máximo 10 requests concurrentes para no saturar el navegador.
      if (Object.keys(sanciones).length > 0) {
        const BATCH_SIZE = 10
        /*
         * UNA petición para todas las sanciones, no una por cuota.
         *
         * Cada cuota lleva su propio valor, así que un `.update()` normal no
         * servía. Era el N+1 que más dolía: se dispara en cada carga de la vista
         * de cuotas, y en el navegador se veían 34 peticiones seguidas.
         *
         * Aquí NO se toca `estado`: justo debajo, esta misma función pasa a
         * 'pagada' las cuotas cuya sanción queda saldada. Si el lote lo forzara,
         * ese estado se perdería.
         */
        const cambiosSanciones = Object.entries(sanciones).map(([cuotaId, valor]) => {
          const payload = {
            id: cuotaId,
            valor_multa: Number(valor),
            valor_multa_intereses: Number(sancionesIntereses[cuotaId] ?? 0)
          }
          if (sancionesBases[cuotaId] != null) {
            payload.valor_multa_base = Number(sancionesBases[cuotaId])
          }
          if (nuevosMoraOrden[cuotaId] != null) {
            payload.mora_orden = Number(nuevosMoraOrden[cuotaId])
          }
          if (nuevasFechasInicioMora[cuotaId]) {
            payload.fecha_inicio_mora = nuevasFechasInicioMora[cuotaId]
          }
          return payload
        })

        if (cambiosSanciones.length > 0) {
          const { error: errorLoteSanciones } = await supabase
            .rpc('cuotas_actualizar_multas_lote', { p_cambios: cambiosSanciones })

          if (errorLoteSanciones) {
            // Respaldo: el camino de siempre. Más lento, pero ninguna sanción
            // se queda sin escribir.
            console.warn('Lote de sanciones no disponible, actualizando una a una:', errorLoteSanciones.message)
            for (let i = 0; i < cambiosSanciones.length; i += BATCH_SIZE) {
              const batch = cambiosSanciones.slice(i, i + BATCH_SIZE)
              const results = await Promise.all(batch.map(({ id, ...payload }) =>
                supabase.from('cuotas').update(payload).eq('id', id)
              ))
              const errores = results.filter(r => r.error)
              if (errores.length > 0) {
                huboErroresEscritura = true
                console.warn('Algunas actualizaciones de sanciones fallaron:', errores)
              }
            }
          }
        }
        // Recalcular puede BAJAR la multa (p. ej. al congelarla al día del pago)
        // hasta quedar cubierta por lo que ya se abonó a sanción: la cuota
        // deja de deber y pasa a pagada. Sin esto, Tatiana quedaba «en mora»
        // con 5.000 de multa y 5.000 ya pagados.
        const saldadasAlRecalcular = lista
          .filter(c => sanciones[c.id] != null && capitalCuotaCompleto(c) && c.estado !== 'pagada'
            && sancionSaldada({ ...c, valor_multa: sanciones[c.id] }))
          .map(c => c.id)
        if (saldadasAlRecalcular.length > 0) {
          const { error: errSaldadas } = await supabase.from('cuotas').update({ estado: 'pagada' }).in('id', saldadasAlRecalcular)
          if (errSaldadas) console.warn('📋 [Sanciones] No se pudo cerrar cuotas con sanción saldada:', errSaldadas)
          else lista.forEach(c => { if (saldadasAlRecalcular.includes(c.id)) c.estado = 'pagada' })
        }

        lista.forEach(c => {
          if (sanciones[c.id] != null) {
            c.valor_multa = sanciones[c.id]
            c.valor_multa_intereses = sancionesIntereses[c.id] ?? 0
            if (sancionesBases[c.id] != null) {
              c.valor_multa_base = sancionesBases[c.id]
            }
            if (nuevosMoraOrden[c.id] != null) {
              c.mora_orden = nuevosMoraOrden[c.id]
            }
            if (nuevasFechasInicioMora[c.id]) {
              c.fecha_inicio_mora = nuevasFechasInicioMora[c.id]
            }
          }
        })
      }

      const resultado = {
        success: true,
        sanciones,
        configSanciones,
        configActiva: true
      }

      // Memorizar con la huella tomada DESPUÉS de aplicar los valores calculados a las cuotas:
      // es el estado con el que se encontrará la próxima llamada si nada más cambia, y así
      // coincide y devuelve este mismo resultado sin repetir trabajo.
      if (huboErroresEscritura) {
        invalidarMemoSanciones()
      } else {
        sancionesUltimaFirma = firmaCalculoSanciones(natilleraId, cuotasMora, configSanciones, interesesConfig)
        sancionesUltimoResultado = resultado
      }

      return resultado
    } catch (e) {
      invalidarMemoSanciones()
      console.error('Error calculando sanciones:', e)
      return { success: false, error: e.message, sanciones: {} }
    }
  }

  // Función para actualizar automáticamente el estado de cuotas (programada -> pendiente -> mora)
  // y aplicar sanciones según la configuración de la natillera
  // Reglas según REGLAS.md:
  // - Programada: fecha_actual < fecha_limite
  // - Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
  // - En Mora: fecha_actual > fecha_vencimiento
  // - Pagada: valor_pagado >= (valor_cuota + valor_multa)
  async function actualizarEstadoMoraAutomatico(cuotasLista = null, natilleraId = null, configNatilleraCache = null) {
    try {
      const lista = cuotasLista || cuotas.value
      if (!lista || lista.length === 0) return

      // Obtener fecha actual (solo fecha, sin hora)
      const fechaActual = new Date()
      fechaActual.setHours(0, 0, 0, 0)
      const fechaActualStr = fechaActual.toISOString().split('T')[0] // YYYY-MM-DD

      // Separar cuotas por estado a actualizar
      const cuotasAProgramada = [] // pendiente -> programada (corrección si fecha_actual < fecha_limite)
      const cuotasAPendiente = [] // programada -> pendiente
      const cuotasAMora = [] // pendiente/parcial -> mora (solo las que no tienen multa ya aplicada)

      const cuotasAPagada = [] // capital completo y dentro de plazo, pero marcadas en mora/pendiente
      const cuotasSancionSaldada = [] // capital completo, pagada tarde, pero la sanción ya se pagó entera

      lista.forEach(cuota => {
        // Con el capital completo la cuota NO vuelve a mora por calendario:
        //  · pagada dentro del plazo → 'pagada', y sin sanción;
        //  · pagada tarde con la sanción ya saldada → 'pagada' (se conserva la
        //    multa y lo abonado, es historial: solo cambia el estado);
        //  · pagada tarde con sanción pendiente → se deja como está (la
        //    sanción la fija calcularSancionesTotales, congelada al día del pago).
        if (capitalCuotaCompleto(cuota)) {
          if (cuotaPagadaDentroDePlazo(cuota)) {
            if (cuota.estado !== 'pagada') cuotasAPagada.push(cuota.id)
          } else if (sancionSaldada(cuota) && cuota.estado !== 'pagada') {
            cuotasSancionSaldada.push(cuota.id)
          }
          return
        }
        // Solo procesar cuotas que no estén pagadas completamente (incluyendo sanción)
        const totalAPagar = (parseFloat(cuota.valor_cuota) || 0) + (parseFloat(cuota.valor_multa) || 0)
        if ((parseFloat(cuota.valor_pagado) || 0) >= totalAPagar) return

        // Usar ambas fechas según REGLAS.md
        const fechaVencimiento = cuota.fecha_vencimiento || cuota.fecha_limite
        const fechaLimite = cuota.fecha_limite || cuota.fecha_vencimiento
        if (!fechaLimite) return

        const fechaVencimientoDate = new Date(fechaVencimiento)
        fechaVencimientoDate.setHours(0, 0, 0, 0)
        
        const fechaLimiteDate = new Date(fechaLimite)
        fechaLimiteDate.setHours(0, 0, 0, 0)
        
        const fechaLimiteStr = fechaLimiteDate.toISOString().split('T')[0]
        const fechaVencimientoStr = fechaVencimientoDate.toISOString().split('T')[0]

        // El estado sale SOLO de las fechas (REGLAS.md), nunca del estado previo:
        //   hoy <  fecha_limite                    -> programada
        //   fecha_limite <= hoy <= vencimiento     -> pendiente
        //   hoy >  fecha_vencimiento               -> mora
        //
        // Antes cada rama exigía además un estado de partida concreto, y eso dejaba un hueco:
        // una cuota 'programada' que pasaba su vencimiento sin que nadie abriera la app en la
        // ventana de gracia no encajaba en ninguna rama y se quedaba 'programada' para siempre
        // — con lo que tampoco entraba nunca en el cálculo de la sanción por mora.
        const estadoSegunFechas =
          fechaActualStr < fechaLimiteStr ? 'programada'
          : fechaActualStr <= fechaVencimientoStr ? 'pendiente'
          : 'mora'

        // 'parcial' es una marca de pago, no una fase del calendario: la conserva quien ya la
        // tiene mientras siga dentro de plazo, para no borrar información que la UI usa.
        const conservaParcial = cuota.estado === 'parcial' && estadoSegunFechas !== 'mora'

        if (estadoSegunFechas === cuota.estado || conservaParcial) {
          // Ya está en el estado que le toca.
        } else if (estadoSegunFechas === 'programada') {
          cuotasAProgramada.push(cuota.id)
        } else if (estadoSegunFechas === 'pendiente') {
          cuotasAPendiente.push(cuota.id)
        } else {
          cuotasAMora.push({
            id: cuota.id,
            socio_natillera_id: cuota.socio_natillera_id,
            yaTeníaMulta: (cuota.valor_multa || 0) > 0
          })
        }
      })

      const actualizaciones = []

      if (cuotasSancionSaldada.length > 0) {
        const { data: actualizadasSaldada, error: errorSaldada } = await supabase
          .from('cuotas')
          .update({ estado: 'pagada' })
          .in('id', cuotasSancionSaldada)
          .select()
        if (errorSaldada) console.error('Error cerrando cuotas con sanción saldada:', errorSaldada)
        else if (actualizadasSaldada) actualizaciones.push(...actualizadasSaldada)
      }

      if (cuotasAPagada.length > 0) {
        const { data: actualizadasPagada, error: errorPagada } = await supabase
          .from('cuotas')
          .update({ estado: 'pagada', valor_multa: 0, valor_multa_base: 0, valor_multa_intereses: 0, mora_orden: null, fecha_inicio_mora: null, fecha_mora: null })
          .in('id', cuotasAPagada)
          .select()
        if (errorPagada) console.error('Error devolviendo a pagada cuotas pagadas a tiempo:', errorPagada)
        else if (actualizadasPagada) actualizaciones.push(...actualizadasPagada)
      }

      if (cuotasAProgramada.length > 0) {
        const { data: actualizadasProgramada, error: errorProgramada } = await supabase
          .from('cuotas')
          .update({ estado: 'programada' })
          .in('id', cuotasAProgramada)
          .select()

        if (errorProgramada) {
          console.error('Error actualizando cuotas a programada:', errorProgramada)
        } else if (actualizadasProgramada) {
          actualizaciones.push(...actualizadasProgramada)
        }
      }

      // Actualizar cuotas a pendiente
      if (cuotasAPendiente.length > 0) {
        const { data: actualizadasPendiente, error: errorPendiente } = await supabase
          .from('cuotas')
          .update({ estado: 'pendiente' })
          .in('id', cuotasAPendiente)
          .select()

        if (errorPendiente) {
          console.error('Error actualizando cuotas a pendiente:', errorPendiente)
        } else if (actualizadasPendiente) {
          actualizaciones.push(...actualizadasPendiente)
        }
      }

      // Actualizar cuotas a mora con aplicación de sanciones
        if (cuotasAMora.length > 0) {
        let configSanciones = null
        let periodicidadNatillera = 'mensual'
        let diasGraciaMora = 3

        if (configNatilleraCache?.reglas_multas != null) {
          let reglasMultasMora = configNatilleraCache.reglas_multas
          if (typeof reglasMultasMora === 'string') {
            try { reglasMultasMora = JSON.parse(reglasMultasMora) } catch (_) { reglasMultasMora = null }
          }
          diasGraciaMora = reglasMultasMora?.dias_gracia ?? 3
          configSanciones = reglasMultasMora?.sanciones || null
          periodicidadNatillera = configNatilleraCache.periodicidad || 'mensual'
        } else if (natilleraId) {
          const { data: natillera } = await supabase
            .from('natilleras')
            .select('reglas_multas, periodicidad')
            .eq('id', natilleraId)
            .single()
          let reglasMultasMora = natillera?.reglas_multas
          if (typeof reglasMultasMora === 'string') {
            try { reglasMultasMora = JSON.parse(reglasMultasMora) } catch (_) { reglasMultasMora = null }
          }
          diasGraciaMora = reglasMultasMora?.dias_gracia ?? 3
          configSanciones = reglasMultasMora?.sanciones || natillera?.reglas_multas?.sanciones || null
          periodicidadNatillera = natillera?.periodicidad || 'mensual'
        } else if (cuotasAMora.length > 0) {
          const { data: socioNatillera } = await supabase
            .from('socios_natillera')
            .select('natillera_id')
            .eq('id', cuotasAMora[0].socio_natillera_id)
            .single()
          
          if (socioNatillera?.natillera_id) {
            const { data: natillera } = await supabase
              .from('natilleras')
              .select('reglas_multas, periodicidad')
              .eq('id', socioNatillera.natillera_id)
              .single()
            let reglasMultasMora2 = natillera?.reglas_multas
            if (typeof reglasMultasMora2 === 'string') {
              try { reglasMultasMora2 = JSON.parse(reglasMultasMora2) } catch (_) { reglasMultasMora2 = null }
            }
            diasGraciaMora = reglasMultasMora2?.dias_gracia ?? 3
            configSanciones = reglasMultasMora2?.sanciones || null
            periodicidadNatillera = natillera?.periodicidad || 'mensual'
          }
        }

        // Si las sanciones están activas, calcular multas de forma acumulativa
        // Declarar todasCuotasMoraPorSocio fuera del if para que esté disponible en todo el bloque
        let todasCuotasMoraPorSocio = {}
        
        if (configSanciones?.activa) {
          // Obtener todas las cuotas en mora existentes de los socios afectados
          const socioIds = [...new Set(cuotasAMora.map(c => c.socio_natillera_id))]
          
          // Obtener todas las cuotas en mora (ya existentes + las que están pasando a mora)
          // Primero obtener las que ya están en mora desde la lista local
          const cuotasMoraExistentes = lista.filter(c => 
            c.estado === 'mora' && socioIds.includes(c.socio_natillera_id)
          )
          
          // Agregar las cuotas que están pasando a mora ahora
          cuotasAMora.forEach(c => {
            const cuotaCompleta = lista.find(lc => lc.id === c.id)
            if (cuotaCompleta) {
              // Verificar que no esté ya en la lista (evitar duplicados)
              if (!cuotasMoraExistentes.find(ce => ce.id === cuotaCompleta.id)) {
                cuotasMoraExistentes.push(cuotaCompleta)
              }
            }
          })
          
          // Si hay cuotas en la lista local, usarlas
          if (cuotasMoraExistentes.length > 0) {
            cuotasMoraExistentes.forEach(c => {
              if (!todasCuotasMoraPorSocio[c.socio_natillera_id]) {
                todasCuotasMoraPorSocio[c.socio_natillera_id] = []
              }
              todasCuotasMoraPorSocio[c.socio_natillera_id].push(c)
            })
          } else {
            // Si no hay en la lista local, consultar BD
            const { data: cuotasMoraBD } = await supabase
              .from('cuotas')
              .select('id, socio_natillera_id, fecha_limite, fecha_vencimiento, quincena, valor_multa, valor_multa_base, valor_multa_intereses, mora_orden, fecha_inicio_mora')
              .in('socio_natillera_id', socioIds)
              .eq('estado', 'mora')
            
            // Obtener periodicidad de los socios
            const { data: sociosNatillera } = await supabase
              .from('socios_natillera')
              .select('id, periodicidad')
              .in('id', socioIds)
            
            const periodicidadPorSocio = {}
            ;(sociosNatillera || []).forEach(sn => {
              periodicidadPorSocio[sn.id] = sn.periodicidad || 'mensual'
            })
            
            // Convertir a formato compatible
            ;(cuotasMoraBD || []).forEach(c => {
              if (!todasCuotasMoraPorSocio[c.socio_natillera_id]) {
                todasCuotasMoraPorSocio[c.socio_natillera_id] = []
              }
              todasCuotasMoraPorSocio[c.socio_natillera_id].push({
                ...c,
                socio_natillera: { periodicidad: periodicidadPorSocio[c.socio_natillera_id] }
              })
            })
            
            // Agregar también las cuotas que están pasando a mora
            cuotasAMora.forEach(c => {
              const cuotaCompleta = lista.find(lc => lc.id === c.id)
              if (cuotaCompleta) {
                if (!todasCuotasMoraPorSocio[cuotaCompleta.socio_natillera_id]) {
                  todasCuotasMoraPorSocio[cuotaCompleta.socio_natillera_id] = []
                }
                // Verificar que no esté ya en la lista
                if (!todasCuotasMoraPorSocio[cuotaCompleta.socio_natillera_id].find(ce => ce.id === cuotaCompleta.id)) {
                  todasCuotasMoraPorSocio[cuotaCompleta.socio_natillera_id].push(cuotaCompleta)
                }
              }
            })
          }
          
          // Ordenar cuotas de cada socio por fecha_limite
          Object.keys(todasCuotasMoraPorSocio).forEach(socioId => {
            todasCuotasMoraPorSocio[socioId].sort((a, b) => {
              const fechaA = new Date(a.fecha_limite || a.fecha_vencimiento || 0)
              const fechaB = new Date(b.fecha_limite || b.fecha_vencimiento || 0)
              return fechaA - fechaB
            })
          })
        }

        // Modelo por racha: asignar mora_orden y valor_multa_base al pasar a mora (una sola vez).
        const multasCalculadas = new Map() // Map<cuotaId, valorMulta>
        const moraOrdenCalculado = new Map() // Map<cuotaId, mora_orden>
        const fechaInicioMoraCalculada = new Map() // Map<cuotaId, fecha_inicio_mora YYYY-MM-DD>

        function obtenerFechaInicioMoraMora(cuota, diasGraciaVal) {
          // Cuota mensual en natillera quincenal: la mora se cuenta desde el vencimiento de la
          // SEGUNDA quincena (fin de mes = fecha_limite) + días de gracia + 1, no desde la Q1 (día 15).
          const esMensualEnQuincenal = periodicidadNatillera === 'quincenal' &&
            (cuota.quincena === 0 || cuota.quincena == null)
          if (esMensualEnQuincenal) {
            const fl = cuota.fecha_limite
            if (!fl) return null
            const str = String(fl).substring(0, 10)
            const [anio, mes, dia] = str.split('-').map(Number)
            if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
            const fechaMora = new Date(anio, mes - 1, dia)
            fechaMora.setDate(fechaMora.getDate() + (diasGraciaVal || 0) + 1)
            fechaMora.setHours(0, 0, 0, 0)
            return fechaMora.toISOString().split('T')[0]
          }
          if (cuota.fecha_vencimiento) {
            const str = String(cuota.fecha_vencimiento).substring(0, 10)
            const [anio, mes, dia] = str.split('-').map(Number)
            if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
            const fechaVenc = new Date(anio, mes - 1, dia)
            fechaVenc.setDate(fechaVenc.getDate() + 1)
            fechaVenc.setHours(0, 0, 0, 0)
            return fechaVenc.toISOString().split('T')[0]
          }
          const fl = cuota.fecha_limite
          if (!fl) return null
          const str = String(fl).substring(0, 10)
          const [anio, mes, dia] = str.split('-').map(Number)
          if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
          const fechaVenc = new Date(anio, mes - 1, dia)
          fechaVenc.setDate(fechaVenc.getDate() + (diasGraciaVal || 0) + 1)
          fechaVenc.setHours(0, 0, 0, 0)
          return fechaVenc.toISOString().split('T')[0]
        }

        if (configSanciones?.activa) {
          const cuotasPorSocioParaMulta = {}
          cuotasAMora.forEach(c => {
            if (!cuotasPorSocioParaMulta[c.socio_natillera_id]) {
              cuotasPorSocioParaMulta[c.socio_natillera_id] = []
            }
            cuotasPorSocioParaMulta[c.socio_natillera_id].push(c)
          })

          Object.keys(cuotasPorSocioParaMulta).forEach(socioId => {
            const cuotasMoraSocio = todasCuotasMoraPorSocio[socioId] || []
            const cuotasNuevasPasandoAMora = cuotasAMora
              .filter(ca => ca.socio_natillera_id === socioId && !ca.yaTeníaMulta)
              .map(ca => {
                const cuotaCompleta = lista.find(lc => lc.id === ca.id)
                return cuotaCompleta ? { ...ca, cuotaCompleta } : null
              })
              .filter(c => c !== null)

            cuotasNuevasPasandoAMora.sort((a, b) => {
              const fechaA = new Date(a.cuotaCompleta.fecha_limite || a.cuotaCompleta.fecha_vencimiento || 0)
              const fechaB = new Date(b.cuotaCompleta.fecha_limite || b.cuotaCompleta.fecha_vencimiento || 0)
              return fechaA - fechaB
            })

            // Racha: maxOrden = MAX(mora_orden) de otras cuotas en mora del mismo socio (ya asignadas).
            const otrasEnMoraConOrden = cuotasMoraSocio.filter(c => c.mora_orden != null && c.mora_orden !== '' && !cuotasNuevasPasandoAMora.some(n => n.id === c.id))
            let maxOrden = otrasEnMoraConOrden.length > 0 ? Math.max(...otrasEnMoraConOrden.map(c => Number(c.mora_orden))) : 0


            // Para diaria por tramo: lista ordenada por fecha_limite (todas en mora + nuevas)
            const todasEnMoraOrdenadas = [...cuotasMoraSocio, ...cuotasNuevasPasandoAMora.map(n => n.cuotaCompleta)].filter(Boolean)
            todasEnMoraOrdenadas.sort((a, b) => {
              const fa = new Date(a.fecha_limite || a.fecha_vencimiento || 0)
              const fb = new Date(b.fecha_limite || b.fecha_vencimiento || 0)
              return fa - fb
            })

            cuotasNuevasPasandoAMora.forEach((cuotaInfo) => {
              const cuotaActual = cuotaInfo.cuotaCompleta
              if (!cuotaActual) return
              // No calcular multa para esta cuota si está marcada con no_calcular_multa
              if (cuotaActual.no_calcular_multa) {
                multasCalculadas.set(cuotaInfo.id, 0)
                return
              }

              // Una cuota mensual en natillera quincenal ocupa 2 slots de la racha
              // (la sanción base equivale a 2 quincenas).
              const esMensualEnQuincenal = periodicidadNatillera === 'quincenal' &&
                (cuotaActual.quincena === 0 || cuotaActual.quincena == null)
              const slotsCuota = esMensualEnQuincenal ? 2 : 1

              const moraOrden = maxOrden + 1
              maxOrden = moraOrden + (slotsCuota - 1)
              const ordenParaValor = Math.min(moraOrden, 4) // Escalón máximo 4 (no expulsión)

              let valorMulta = 0
              const fechaInicioMora = obtenerFechaInicioMoraMora(cuotaActual, diasGraciaMora)
              if (configSanciones.tipo === 'simple') {
                valorMulta = (configSanciones.valorFijo || 0) * slotsCuota
              } else if (configSanciones.tipo === 'escalonada') {
                if (slotsCuota === 2) {
                  const ordenParaValor2 = Math.min(moraOrden + 1, 4)
                  const sancionPos1 = obtenerValorSancionPorPosicion(configSanciones, ordenParaValor)
                  const sancionPos2 = obtenerValorSancionPorPosicion(configSanciones, ordenParaValor2)
                  valorMulta = sancionPos1 + sancionPos2
                } else {
                  valorMulta = obtenerValorSancionPorPosicion(configSanciones, ordenParaValor)
                }
              } else if (configSanciones.tipo === 'diaria') {
                const valorPorDia = configSanciones.valorPorDia || 0
                let diasEnTramo = 1
                if (fechaInicioMora) {
                  const [a, m, d] = fechaInicioMora.split('-').map(Number)
                  const inicioTramo = new Date(a, m - 1, d)
                  inicioTramo.setHours(0, 0, 0, 0)
                  const hoy = new Date()
                  hoy.setHours(0, 0, 0, 0)
                  let finTramo = hoy
                  const idx = todasEnMoraOrdenadas.findIndex(c => c.id === cuotaActual.id)
                  if (idx !== -1 && idx + 1 < todasEnMoraOrdenadas.length) {
                    const sigCuota = todasEnMoraOrdenadas[idx + 1]
                    const sigInicio = obtenerFechaInicioMoraMora(sigCuota, diasGraciaMora)
                    if (sigInicio) {
                      const [aS, mS, dS] = sigInicio.split('-').map(Number)
                      finTramo = new Date(aS, mS - 1, dS)
                      finTramo.setDate(finTramo.getDate() - 1)
                      finTramo.setHours(0, 0, 0, 0)
                    }
                  }
                  if (finTramo.getTime() < inicioTramo.getTime()) finTramo = new Date(inicioTramo)
                  diasEnTramo = Math.max(1, Math.floor((finTramo.getTime() - inicioTramo.getTime()) / (1000 * 60 * 60 * 24)) + 1)
                }
                valorMulta = valorPorDia * diasEnTramo
              }

              multasCalculadas.set(cuotaInfo.id, valorMulta)
              moraOrdenCalculado.set(cuotaInfo.id, moraOrden)
              if (fechaInicioMora) fechaInicioMoraCalculada.set(cuotaInfo.id, fechaInicioMora)
            })
          })
        }
        
        /*
         * Marcar en mora: UNA petición para todas las cuotas, no una por cuota.
         *
         * Cada cuota lleva su propio valor de multa, así que un solo `.update()`
         * no servía y esto eran tantas peticiones como cuotas entraran en mora.
         * Medido en el navegador con una natillera de 30 socios: 29 peticiones,
         * y eran las que estiraban la cola de la vista de cuotas hasta los 2,1 s.
         *
         * `cuotas_marcar_mora_lote` aplica todos los cambios en una sentencia y
         * devuelve las filas completas, igual que el `.select()` de antes. Es
         * atómica: si un id no existe no escribe ninguna.
         *
         * El cálculo de qué escribir en cada cuota no cambia ni una línea.
         */
        const construirCambioMora = (cuotaInfo) => {
          const datosActualizar = {
            estado: 'mora',
            fecha_mora: fechaActualStr
          }

          const cuotaActual = lista.find(c => c.id === cuotaInfo.id)
          const valorMultaExistente = parseFloat(cuotaActual?.valor_multa) || 0
          const valorMultaCalculada = multasCalculadas.get(cuotaInfo.id)
          const tieneBasePersistida = cuotaActual?.valor_multa_base != null && cuotaActual?.valor_multa_base !== '' && Number(cuotaActual?.valor_multa_base) > 0
          const moraOrdenNuevo = moraOrdenCalculado.get(cuotaInfo.id)
          const fechaInicioMoraNueva = fechaInicioMoraCalculada.get(cuotaInfo.id)

          if (valorMultaCalculada !== undefined && valorMultaCalculada > 0) {
            if (configSanciones?.tipo === 'escalonada' && valorMultaExistente > 0 && valorMultaCalculada < valorMultaExistente) {
              datosActualizar.valor_multa = valorMultaExistente
            } else {
              datosActualizar.valor_multa = valorMultaCalculada
              if (!tieneBasePersistida) {
                if (configSanciones?.tipo !== 'diaria') {
                  datosActualizar.valor_multa_base = valorMultaCalculada
                }
                datosActualizar.valor_multa_intereses = 0
                if (moraOrdenNuevo != null) datosActualizar.mora_orden = Number(moraOrdenNuevo)
                if (fechaInicioMoraNueva) datosActualizar.fecha_inicio_mora = fechaInicioMoraNueva
              }
            }
          } else if (cuotaInfo.yaTeníaMulta) {
            if (cuotaActual?.valor_multa) {
              datosActualizar.valor_multa = cuotaActual.valor_multa
            }
          } else if (cuotaActual?.no_calcular_multa) {
            datosActualizar.valor_multa = 0
            datosActualizar.valor_multa_base = 0
            datosActualizar.valor_multa_intereses = 0
          }

          return { id: cuotaInfo.id, ...datosActualizar }
        }

        if (cuotasAMora.length > 0) {
          const cambios = cuotasAMora.map(construirCambioMora)
          const { data: filasMora, error: errorLote } = await supabase
            .rpc('cuotas_actualizar_multas_lote', { p_cambios: cambios })

          if (!errorLote && Array.isArray(filasMora)) {
            actualizaciones.push(...filasMora)
          } else {
            // Respaldo: si la función no está disponible, se vuelve al camino de
            // siempre. Más lento, pero ninguna cuota se queda sin marcar.
            console.warn('Lote de mora no disponible, actualizando una a una:', errorLote?.message)
            const MORA_BATCH = 10
            for (let bi = 0; bi < cambios.length; bi += MORA_BATCH) {
              const batch = cambios.slice(bi, bi + MORA_BATCH)
              const batchResults = await Promise.all(batch.map(({ id, ...datos }) =>
                supabase.from('cuotas').update(datos).eq('id', id).select().single()
              ))
              batchResults.forEach(({ data, error: errorMora }) => {
                if (errorMora) {
                  console.error('Error actualizando cuota en mora:', errorMora)
                } else if (data) {
                  actualizaciones.push(data)
                }
              })
            }
          }
        }
      }

      // Actualizar el array local de cuotas
      if (actualizaciones.length > 0) {
        actualizaciones.forEach(cuotaActualizada => {
          const index = cuotas.value.findIndex(c => c.id === cuotaActualizada.id)
          if (index !== -1) {
            // Mantener la información del socio_natillera si existe
            const cuotaOriginal = cuotas.value[index]
            cuotas.value[index] = {
              ...cuotaActualizada,
              socio_natillera: cuotaOriginal.socio_natillera
            }
          }
        })
      }

      return { 
        success: true, 
        actualizadas: actualizaciones.length,
        aProgramada: cuotasAProgramada.length,
        aPendiente: cuotasAPendiente.length,
        aMora: cuotasAMora.length
      }
    } catch (e) {
      console.error('Error en actualizarEstadoMoraAutomatico:', e)
      return { success: false, error: e.message }
    }
  }

  // Recalcular multas de cuotas en mora usando el modelo por racha (mora_orden, valor_multa_base, valor_multa_intereses).
  // Delega en calcularSancionesTotales, que asigna mora_orden/valor_multa_base a cuotas nuevas en mora y actualiza intereses.
  async function recalcularMultasCuotasMora(natilleraId) {
    try {
      const resultado = await calcularSancionesTotales(natilleraId)
      const cantidad = resultado.sanciones ? Object.keys(resultado.sanciones).length : 0
      return {
        success: resultado.success,
        recalculadas: cantidad,
        corregidas: 0,
        error: resultado.error
      }
    } catch (e) {
      console.error('Error recalculando multas:', e)
      return { success: false, error: e.message, recalculadas: 0, corregidas: 0 }
    }
  }

  async function generarCuotasPeriodo(natilleraId, fechasLimite, mesLabel = '', mes = null, anio = null, socioId = null) {
    try {
      loading.value = true
      error.value = null

      const tiempoInicio = performance.now()

      // Obtener el nombre de la natillera
      const { data: natillera, error: natilleraError } = await supabase
        .from('natilleras')
        .select('nombre')
        .eq('id', natilleraId)
        .single()

      if (natilleraError) throw natilleraError
      const nombreNatillera = natillera?.nombre || ''

      // Construir query para obtener socios activos (incluyendo nombre para auditoría)
      let query = supabase
        .from('socios_natillera')
        .select('id, valor_cuota_individual, periodicidad, socio:socios(id, nombre, avatar_seed, avatar_style)')
        .eq('natillera_id', natilleraId)
        .eq('estado', 'activo')

      // Si se especifica un socioId, filtrar solo ese socio
      if (socioId) {
        query = query.eq('id', socioId)
      }

      const { data: sociosNatillera, error: sociosError } = await query

      if (sociosError) throw sociosError

      console.log('=== GENERANDO CUOTAS (OPTIMIZADO) ===')
      console.log('SocioId filtro:', socioId)
      console.log('Socios encontrados:', sociosNatillera?.length || 0)

      if (!sociosNatillera || sociosNatillera.length === 0) {
        console.log('No hay socios activos para generar cuotas')
        return { success: false, error: socioId ? 'El socio seleccionado no está activo' : 'No hay socios activos en la natillera' }
      }

      // OPTIMIZACIÓN: Obtener TODAS las cuotas existentes del mes/año en UNA sola consulta
      const socioNatilleraIds = sociosNatillera.map(s => s.id)
      const { data: cuotasExistentes, error: cuotasError } = await supabase
        .from('cuotas')
        .select('*')
        .in('socio_natillera_id', socioNatilleraIds)
        .eq('mes', mes)
        .eq('anio', anio)

      if (cuotasError) throw cuotasError

      // Crear mapa de cuotas existentes para búsqueda O(1)
      const mapaCuotasExistentes = {}
      ;(cuotasExistentes || []).forEach(cuota => {
        const key = `${cuota.socio_natillera_id}-${cuota.quincena === 0 || cuota.quincena === null || cuota.quincena === undefined ? 'mensual' : cuota.quincena}`
        mapaCuotasExistentes[key] = cuota
      })
      
      console.log('📋 Fechas recibidas en store:', fechasLimite)

      console.log('Cuotas existentes encontradas:', cuotasExistentes?.length || 0)

      // Preparar fechas normalizadas una sola vez
      const fechaMensual = typeof fechasLimite.mensual === 'object' 
        ? fechasLimite.mensual 
        : { vencimiento: fechasLimite.mensual, limite: fechasLimite.mensual }
      const fechaQuincena1 = typeof fechasLimite.quincena1 === 'object' 
        ? fechasLimite.quincena1 
        : { vencimiento: fechasLimite.quincena1, limite: fechasLimite.quincena1 }
      const fechaQuincena2 = typeof fechasLimite.quincena2 === 'object' 
        ? fechasLimite.quincena2 
        : { vencimiento: fechasLimite.quincena2, limite: fechasLimite.quincena2 }
      
      console.log('📋 Fechas normalizadas en store:', {
        mensual: fechaMensual,
        quincena1: fechaQuincena1,
        quincena2: fechaQuincena2
      })

      // Fecha actual para calcular estado (una sola vez)
      const fechaActual = new Date()
      fechaActual.setHours(0, 0, 0, 0)

      // Helper para calcular estado inicial según REGLAS.md:
      // - Programada: fecha_actual < fecha_limite
      // - Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
      // - Mora: fecha_actual > fecha_vencimiento
      const calcularEstadoInicial = (fechaVencimientoStr, fechaLimiteStr) => {
        const [yV, mV, dV] = fechaVencimientoStr.split('-').map(Number)
        const fechaVencimiento = new Date(yV, mV - 1, dV)
        fechaVencimiento.setHours(0, 0, 0, 0)
        
        const [yL, mL, dL] = fechaLimiteStr.split('-').map(Number)
        const fechaLimite = new Date(yL, mL - 1, dL)
        fechaLimite.setHours(0, 0, 0, 0)
        
        if (fechaActual > fechaVencimiento) {
          return 'mora'
        } else if (fechaActual >= fechaLimite) {
          return 'pendiente'
        } else {
          return 'programada'
        }
      }

      // Helper para calcular nuevo estado basado en pagos
      const calcularNuevoEstado = (valorPagado, nuevoValorCuota, estadoActual, fechaVencimientoStr, fechaLimiteStr) => {
        if (valorPagado >= nuevoValorCuota) return 'pagada'
        if (valorPagado > 0) return 'parcial'
        // Si no hay pago, calcular según fecha usando la misma lógica
        return calcularEstadoInicial(fechaVencimientoStr, fechaLimiteStr)
      }

      // Arrays para operaciones batch
      const cuotasACrear = []
      const cuotasAActualizar = []
      const cuotasAEliminar = [] // Para cambios de periodicidad
      const datosAnterioresPorId = {} // Para auditoría
      const migracionesPago = [] // Para auditoría de migraciones

      // Procesar cada socio (solo lógica, sin consultas a BD)
      for (const socio of sociosNatillera) {
        const periodicidad = socio.periodicidad || 'mensual'
        const nuevoValorCuota = socio.valor_cuota_individual
        
        // Verificar cuotas existentes del socio
        const keyQ1 = `${socio.id}-1`
        const keyQ2 = `${socio.id}-2`
        const keyMensual = `${socio.id}-mensual`
        const cuotaQ1 = mapaCuotasExistentes[keyQ1]
        const cuotaQ2 = mapaCuotasExistentes[keyQ2]
        const cuotaMensual = mapaCuotasExistentes[keyMensual]
        
        // Detectar cambio de periodicidad
        const teniaQuincenales = cuotaQ1 || cuotaQ2
        const teniaMensual = cuotaMensual
        const cambioAQuincenal = periodicidad === 'quincenal' && teniaMensual && !teniaQuincenales
        const cambioAMensual = periodicidad === 'mensual' && teniaQuincenales && !teniaMensual
        
        if (periodicidad === 'quincenal') {
          // CASO: Cambio de mensual a quincenal
          if (cambioAQuincenal) {
            console.log(`📋 Cambio de periodicidad: ${socio.socio?.nombre || 'Socio'} de MENSUAL a QUINCENAL`)
            
            // Migrar el pago de la cuota mensual a la primera quincena
            const pagoMigrado = cuotaMensual.valor_pagado || 0
            
            // Guardar para auditoría
            datosAnterioresPorId[cuotaMensual.id] = { ...cuotaMensual, socio }
            migracionesPago.push({
              tipo: 'mensual_a_quincenal',
              socio: socio.socio?.nombre || 'Socio desconocido',
              pagoMigrado,
              cuotaEliminada: cuotaMensual.id
            })
            
            // Marcar cuota mensual para eliminar
            cuotasAEliminar.push(cuotaMensual.id)
            
            // Crear primera quincena CON el pago migrado
            const estadoQ1 = calcularNuevoEstado(pagoMigrado, nuevoValorCuota, 'pendiente', fechaQuincena1.vencimiento, fechaQuincena1.limite)
            const nombreSocio = socio.socio?.nombre || ''
            cuotasACrear.push({
              socio_natillera_id: socio.id,
              valor_cuota: nuevoValorCuota,
              valor_pagado: pagoMigrado,
              fecha_vencimiento: fechaQuincena1.vencimiento,
              fecha_limite: fechaQuincena1.limite,
              mes, anio, quincena: 1,
              estado: estadoQ1,
              descripcion: `${mesLabel} - 1ra Quincena`,
              nombre_natillera: nombreNatillera,
              nombre_socio: nombreSocio
            })
            
            // Crear segunda quincena SIN pago
            cuotasACrear.push({
              socio_natillera_id: socio.id,
              valor_cuota: nuevoValorCuota,
              valor_pagado: 0,
              fecha_vencimiento: fechaQuincena2.vencimiento,
              fecha_limite: fechaQuincena2.limite,
              mes, anio, quincena: 2,
              estado: calcularEstadoInicial(fechaQuincena2.vencimiento, fechaQuincena2.limite),
              descripcion: `${mesLabel} - 2da Quincena`,
              nombre_natillera: nombreNatillera,
              nombre_socio: nombreSocio
            })
          } else {
            // Caso normal: ya era quincenal o no tenía cuotas
            
            // Primera quincena
            if (cuotaQ1) {
              const valorPagado = cuotaQ1.valor_pagado || 0
              const nuevoEstado = calcularNuevoEstado(valorPagado, nuevoValorCuota, cuotaQ1.estado, fechaQuincena1.vencimiento, fechaQuincena1.limite)
              datosAnterioresPorId[cuotaQ1.id] = { ...cuotaQ1, socio }
              const nombreSocio = socio.socio?.nombre || ''
              cuotasAActualizar.push({
                id: cuotaQ1.id,
                fecha_vencimiento: fechaQuincena1.vencimiento,
                fecha_limite: fechaQuincena1.limite,
                valor_cuota: nuevoValorCuota,
                estado: nuevoEstado,
                descripcion: `${mesLabel} - 1ra Quincena`,
                nombre_socio: nombreSocio
              })
            } else {
              const nombreSocio = socio.socio?.nombre || ''
              cuotasACrear.push({
                socio_natillera_id: socio.id,
                valor_cuota: nuevoValorCuota,
                valor_pagado: 0,
                fecha_vencimiento: fechaQuincena1.vencimiento,
                fecha_limite: fechaQuincena1.limite,
                mes, anio, quincena: 1,
                estado: calcularEstadoInicial(fechaQuincena1.vencimiento, fechaQuincena1.limite),
                descripcion: `${mesLabel} - 1ra Quincena`,
                nombre_natillera: nombreNatillera,
                nombre_socio: nombreSocio
              })
            }

            // Segunda quincena
            if (cuotaQ2) {
              const valorPagado = cuotaQ2.valor_pagado || 0
              const nuevoEstado = calcularNuevoEstado(valorPagado, nuevoValorCuota, cuotaQ2.estado, fechaQuincena2.vencimiento, fechaQuincena2.limite)
              datosAnterioresPorId[cuotaQ2.id] = { ...cuotaQ2, socio }
              const nombreSocio = socio.socio?.nombre || ''
              cuotasAActualizar.push({
                id: cuotaQ2.id,
                fecha_vencimiento: fechaQuincena2.vencimiento,
                fecha_limite: fechaQuincena2.limite,
                valor_cuota: nuevoValorCuota,
                estado: nuevoEstado,
                descripcion: `${mesLabel} - 2da Quincena`,
                nombre_socio: nombreSocio
              })
            } else {
              const nombreSocio = socio.socio?.nombre || ''
              cuotasACrear.push({
                socio_natillera_id: socio.id,
                valor_cuota: nuevoValorCuota,
                valor_pagado: 0,
                fecha_vencimiento: fechaQuincena2.vencimiento,
                fecha_limite: fechaQuincena2.limite,
                mes, anio, quincena: 2,
                estado: calcularEstadoInicial(fechaQuincena2.vencimiento, fechaQuincena2.limite),
                descripcion: `${mesLabel} - 2da Quincena`,
                nombre_natillera: nombreNatillera,
                nombre_socio: nombreSocio
              })
            }
          }
        } else {
          // CASO: Socio mensual
          
          // CASO: Cambio de quincenal a mensual
          if (cambioAMensual) {
            console.log(`📋 Cambio de periodicidad: ${socio.socio?.nombre || 'Socio'} de QUINCENAL a MENSUAL`)
            
            // Sumar los pagos de ambas quincenas
            const pagoQ1 = cuotaQ1?.valor_pagado || 0
            const pagoQ2 = cuotaQ2?.valor_pagado || 0
            const pagoMigrado = pagoQ1 + pagoQ2
            
            // Guardar para auditoría y marcar para eliminar
            if (cuotaQ1) {
              datosAnterioresPorId[cuotaQ1.id] = { ...cuotaQ1, socio }
              cuotasAEliminar.push(cuotaQ1.id)
            }
            if (cuotaQ2) {
              datosAnterioresPorId[cuotaQ2.id] = { ...cuotaQ2, socio }
              cuotasAEliminar.push(cuotaQ2.id)
            }
            
            migracionesPago.push({
              tipo: 'quincenal_a_mensual',
              socio: socio.socio?.nombre || 'Socio desconocido',
              pagoMigrado,
              pagoQ1,
              pagoQ2,
              cuotasEliminadas: [cuotaQ1?.id, cuotaQ2?.id].filter(Boolean)
            })
            
            // Crear cuota mensual CON los pagos migrados
            const estadoMensual = calcularNuevoEstado(pagoMigrado, nuevoValorCuota, 'pendiente', fechaMensual.vencimiento, fechaMensual.limite)
            const nombreSocio = socio.socio?.nombre || ''
            cuotasACrear.push({
              socio_natillera_id: socio.id,
              valor_cuota: nuevoValorCuota,
              valor_pagado: pagoMigrado,
              fecha_vencimiento: fechaMensual.vencimiento,
              fecha_limite: fechaMensual.limite,
              mes, anio, quincena: null,
              estado: estadoMensual,
              descripcion: `Cuota ${mesLabel}`,
              nombre_natillera: nombreNatillera,
              nombre_socio: nombreSocio
            })
          } else {
            // Caso normal: ya era mensual o no tenía cuotas
            
            if (cuotaMensual) {
              const valorPagado = cuotaMensual.valor_pagado || 0
              const nuevoEstado = calcularNuevoEstado(valorPagado, nuevoValorCuota, cuotaMensual.estado, fechaMensual.vencimiento, fechaMensual.limite)
              datosAnterioresPorId[cuotaMensual.id] = { ...cuotaMensual, socio }
              const nombreSocio = socio.socio?.nombre || ''
              cuotasAActualizar.push({
                id: cuotaMensual.id,
                fecha_vencimiento: fechaMensual.vencimiento,
                fecha_limite: fechaMensual.limite,
                valor_cuota: nuevoValorCuota,
                estado: nuevoEstado,
                descripcion: `Cuota ${mesLabel}`,
                nombre_socio: nombreSocio
              })
            } else {
              const nombreSocio = socio.socio?.nombre || ''
              cuotasACrear.push({
                socio_natillera_id: socio.id,
                valor_cuota: nuevoValorCuota,
                valor_pagado: 0,
                fecha_vencimiento: fechaMensual.vencimiento,
                fecha_limite: fechaMensual.limite,
                mes, anio, quincena: null,
                estado: calcularEstadoInicial(fechaMensual.vencimiento, fechaMensual.limite),
                descripcion: `Cuota ${mesLabel}`,
                nombre_natillera: nombreNatillera,
                nombre_socio: nombreSocio
              })
            }
          }
        }
      }

      // PRIMERO: Eliminar cuotas por cambio de periodicidad (antes de crear nuevas)
      let cuotasEliminadas = []
      if (cuotasAEliminar.length > 0) {
        console.log(`🗑️ Eliminando ${cuotasAEliminar.length} cuotas por cambio de periodicidad...`)
        
        const { data: eliminadas, error: deleteError } = await supabase
          .from('cuotas')
          .delete()
          .in('id', cuotasAEliminar)
          .select()
        
        if (deleteError) {
          console.error('Error eliminando cuotas:', deleteError)
          throw deleteError
        }
        cuotasEliminadas = eliminadas || []
        
        // Registrar auditoría de eliminación por cambio de periodicidad
        const auditoriaMigracion = useAuditoria()
        for (const migracion of migracionesPago) {
          const descripcionMigracion = migracion.tipo === 'mensual_a_quincenal'
            ? `Cambio de periodicidad de ${migracion.socio}: Mensual → Quincenal. Pago de $${migracion.pagoMigrado.toLocaleString('es-CO')} migrado a 1ra quincena.`
            : `Cambio de periodicidad de ${migracion.socio}: Quincenal → Mensual. Pagos migrados: Q1=$${migracion.pagoQ1?.toLocaleString('es-CO') || 0} + Q2=$${migracion.pagoQ2?.toLocaleString('es-CO') || 0} = $${migracion.pagoMigrado.toLocaleString('es-CO')}`
          
          registrarAuditoriaEnSegundoPlano(auditoriaMigracion.registrar({
            tipoAccion: 'cambio_periodicidad',
            entidad: 'cuota',
            entidadId: null,
            descripcion: descripcionMigracion,
            datosAnteriores: migracion.tipo === 'mensual_a_quincenal' 
              ? datosAnterioresPorId[migracion.cuotaEliminada] 
              : null,
            datosNuevos: null,
            natilleraId: String(natilleraId),
            detalles: migracion
          }))
        }
      }

      // OPTIMIZACIÓN: Ejecutar actualizaciones en paralelo usando Promise.all
      let cuotasActualizadas = []
      if (cuotasAActualizar.length > 0) {
        console.log(`Actualizando ${cuotasAActualizar.length} cuotas en paralelo...`)
        
        const promesasActualizacion = cuotasAActualizar.map(cuota => 
          supabase
            .from('cuotas')
            .update({
              fecha_vencimiento: cuota.fecha_vencimiento,
              fecha_limite: cuota.fecha_limite,
              valor_cuota: cuota.valor_cuota,
              estado: cuota.estado,
              descripcion: cuota.descripcion,
              nombre_natillera: nombreNatillera,
              nombre_socio: cuota.nombre_socio || null
            })
            .eq('id', cuota.id)
            .select()
            .single()
        )
        
        const resultados = await Promise.all(promesasActualizacion)
        cuotasActualizadas = resultados
          .filter(r => !r.error && r.data)
          .map(r => r.data)
        
        // Verificar errores
        const errores = resultados.filter(r => r.error)
        if (errores.length > 0) {
          console.warn('Errores en algunas actualizaciones:', errores.map(e => e.error.message))
        }
      }

      // OPTIMIZACIÓN: Insertar todas las cuotas nuevas en UN solo batch
      let cuotasCreadas = []
      if (cuotasACrear.length > 0) {
        console.log(`Insertando ${cuotasACrear.length} cuotas nuevas...`)
        // Log de las primeras 3 cuotas para verificar fechas
        console.log('📋 Primeras cuotas a insertar (verificando fechas):', cuotasACrear.slice(0, 3).map(c => ({
          socio: c.socio_natillera_id,
          fecha_vencimiento: c.fecha_vencimiento,
          fecha_limite: c.fecha_limite,
          quincena: c.quincena
        })))
        
        const { data, error: insertError } = await supabase
          .from('cuotas')
          .insert(cuotasACrear)
          .select()

        if (insertError) throw insertError
        cuotasCreadas = data || []
      }

      // OPTIMIZACIÓN: Registrar auditoría en segundo plano (sin bloquear)
      const auditoria = useAuditoria()
      const natilleraIdStr = String(natilleraId || '')
      
      // Crear mapeo de socio_natillera_id a nombre del socio
      const socioNombreMap = {}
      sociosNatillera.forEach(s => {
        socioNombreMap[s.id] = s.socio?.nombre || 'Socio desconocido'
      })

      // Auditoría para cuotas actualizadas (en segundo plano, sin await)
      cuotasActualizadas.forEach(cuotaActualizada => {
        const datosAnteriores = datosAnterioresPorId[cuotaActualizada.id]
        if (datosAnteriores) {
          const nombreSocio = datosAnteriores.socio?.socio?.nombre || socioNombreMap[cuotaActualizada.socio_natillera_id] || 'Socio desconocido'
          const tipoQuincena = cuotaActualizada.quincena === 1 ? '1ra quincena' : cuotaActualizada.quincena === 2 ? '2da quincena' : 'mensual'
          
          registrarAuditoriaEnSegundoPlano(auditoria.registrarActualizacion(
            'cuota',
            String(cuotaActualizada.id),
            `Se actualizó cuota ${tipoQuincena} de ${mesLabel || `${mes}/${anio}`} para ${nombreSocio}`,
            datosAnteriores,
            cuotaActualizada,
            natilleraIdStr,
            { socio_nombre: nombreSocio, socio_natillera_id: cuotaActualizada.socio_natillera_id }
          ))
        }
      })

      // Auditoría para cuotas creadas (en segundo plano, sin await)
      cuotasCreadas.forEach(cuotaCreada => {
        const nombreSocio = socioNombreMap[cuotaCreada.socio_natillera_id] || 'Socio desconocido'
        const descripcion = cuotaCreada.quincena 
          ? `Se generó cuota ${cuotaCreada.quincena === 1 ? '1ra' : '2da'} quincena de ${mesLabel || `${cuotaCreada.mes}/${cuotaCreada.anio}`} para ${nombreSocio}`
          : `Se generó cuota mensual de ${mesLabel || `${cuotaCreada.mes}/${cuotaCreada.anio}`} para ${nombreSocio}`
        
        registrarAuditoriaEnSegundoPlano(auditoria.registrarGeneracion(
          'cuota',
          String(cuotaCreada.id),
          descripcion,
          cuotaCreada,
          natilleraIdStr,
          {
            socio_nombre: nombreSocio,
            socio_natillera_id: cuotaCreada.socio_natillera_id,
            mes: cuotaCreada.mes,
            anio: cuotaCreada.anio,
            quincena: cuotaCreada.quincena,
            valor_cuota: cuotaCreada.valor_cuota
          }
        ))
      })

      // Actualizar el array local de cuotas
      const todasLasCuotas = [...cuotasActualizadas, ...cuotasCreadas]
      
      todasLasCuotas.forEach(cuota => {
        const index = cuotas.value.findIndex(c => c.id === cuota.id)
        if (index !== -1) {
          cuotas.value[index] = cuota
        } else {
          cuotas.value.push(cuota)
        }
      })

      // Actualizar estado de mora (no bloquear, ejecutar en segundo plano)
      actualizarEstadoMoraAutomatico(todasLasCuotas).catch(console.error)

      const tiempoFin = performance.now()
      console.log('=== RESUMEN GENERACIÓN ===')
      if (cuotasEliminadas.length > 0) {
        console.log(`🗑️ Cuotas eliminadas (cambio periodicidad): ${cuotasEliminadas.length}`)
      }
      console.log(`📝 Cuotas actualizadas: ${cuotasActualizadas.length}`)
      console.log(`✅ Cuotas creadas: ${cuotasCreadas.length}`)
      if (migracionesPago.length > 0) {
        console.log(`💰 Pagos migrados:`)
        migracionesPago.forEach(m => {
          console.log(`   - ${m.socio}: $${m.pagoMigrado.toLocaleString('es-CO')} (${m.tipo})`)
        })
      }
      console.log(`⏱️ Tiempo total: ${(tiempoFin - tiempoInicio).toFixed(0)}ms`)
      console.log('=========================')

      return { success: true, data: todasLasCuotas }
    } catch (e) {
      error.value = e.message
      console.error('Error generando cuotas:', e)
      return { success: false, error: e.message }
    } finally {
      loading.value = false
    }
  }

  // Función para generar código único de comprobante
  function generarCodigoComprobante() {
    // Generar código alfanumérico único: 8 caracteres
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // Sin I, O, 0, 1 para evitar confusión
    let codigo = ''
    for (let i = 0; i < 8; i++) {
      codigo += caracteres.charAt(Math.floor(Math.random() * caracteres.length))
    }
    return codigo
  }

  async function registrarPago(cuotaId, valorPagado, comprobante = null, tipoPago = null, valorActividades = 0, options = {}) {
    try {
      loading.value = true
      error.value = null

      // Fecha del pago elegida por quien registra (options.fechaPago, YYYY-MM-DD). Si no viene o es
      // hoy, se usa el instante actual.
      //
      // Esta fecha ES la referencia del cobro: la mora y la sanción se miden hasta el día en que se
      // recibió el dinero, no hasta hoy. Registrar el 30 un pago recibido el 18 no puede cobrar doce
      // días de mora que el socio no debía cuando pagó.
      const fechaPagoIso = fechaPagoAIso(options.fechaPago)
      const fechaCobro = new Date(fechaPagoIso)
      fechaCobro.setHours(0, 0, 0, 0)

      // Causación: el instante en que este abono se está registrando. No es lo mismo que la
      // fecha del pago —un pago del día 2 puede digitarse el día 9— y sin ella no hay forma
      // de saber cuándo apareció un movimiento ni de ordenar dos abonos del mismo día.
      const fechaCausacionIso = new Date().toISOString()

      // Paralelizar: obtener cuota + socio_natillera en una sola ronda
      const [cuotaRes, socioRes] = await Promise.all([
        supabase.from('cuotas').select('*').eq('id', cuotaId).single(),
        // Usar el socio_natillera_id si viene en options (evita query extra)
        options._socioNatilleraId
          ? Promise.resolve({ data: { natillera_id: options._natilleraId, periodicidad: options._periodicidadSocio }, error: null })
          : null
      ])

      if (cuotaRes.error) throw cuotaRes.error
      const cuotaActual = cuotaRes.data

      let natilleraId, periodicidadSocioCache
      if (socioRes?.data?.natillera_id) {
        natilleraId = socioRes.data.natillera_id
        periodicidadSocioCache = socioRes.data.periodicidad
      } else {
        const { data: socioNatillera, error: socioError } = await supabase
          .from('socios_natillera')
          .select('natillera_id, periodicidad')
          .eq('id', cuotaActual.socio_natillera_id)
          .single()
        if (socioError) throw socioError
        natilleraId = socioNatillera?.natillera_id
        periodicidadSocioCache = socioNatillera?.periodicidad
      }

      if (!natilleraId) {
        throw new Error('No se pudo obtener la natillera asociada a la cuota')
      }

      const tieneNoCalcularMulta = cuotaActual.no_calcular_multa || false

      // ¿El socio estaba dentro de plazo el día que entregó el dinero? Si el pago se recibió antes
      // del vencimiento, no hubo mora ese día y no se le puede cobrar sanción, aunque la cuota esté
      // vencida hoy (registro tardío de un pago puntual). Sin fecha_vencimiento no se puede afirmar,
      // así que se mantiene el cálculo normal.
      const vencimientoStr = cuotaActual.fecha_vencimiento
        ? String(cuotaActual.fecha_vencimiento).substring(0, 10)
        : null
      let pagoDentroDePlazo = false
      if (vencimientoStr) {
        const [vAnio, vMes, vDia] = vencimientoStr.split('-').map(Number)
        if (!Number.isNaN(vAnio) && !Number.isNaN(vMes) && !Number.isNaN(vDia)) {
          const vencimiento = new Date(vAnio, vMes - 1, vDia)
          vencimiento.setHours(0, 0, 0, 0)
          pagoDentroDePlazo = fechaCobro.getTime() <= vencimiento.getTime()
        }
      }

      let sancionDinamica = (tieneNoCalcularMulta || pagoDentroDePlazo) ? 0 : (cuotaActual.valor_multa || 0)
      if (cuotaActual.estado === 'mora' && !tieneNoCalcularMulta && !pagoDentroDePlazo) {
        // Usar cache de natillera si viene en options, sino consultar
        let natilleraConfig = options._natilleraConfig || null
        if (!natilleraConfig) {
          const { data: natillera } = await supabase
            .from('natilleras')
            .select('reglas_multas, periodicidad, nombre')
            .eq('id', natilleraId)
            .single()
          natilleraConfig = natillera
        }
        
        const configSanciones = natilleraConfig?.reglas_multas?.sanciones || null
        const diasGracia = natilleraConfig?.reglas_multas?.dias_gracia ?? 3
        const periodicidadNatillera = natilleraConfig?.periodicidad || 'mensual'
        const interesesConfigPago = configSanciones?.interesesAdicionales ?? configSanciones?.intereses_adicionales ?? {}
        const interesesActivoPago = interesesConfigPago.activo === true || interesesConfigPago.activo === 'true' || interesesConfigPago.activo === 1
        const interesesDiasPago = Number(interesesConfigPago.dias) || 2
        const interesesValorPago = Number(interesesConfigPago.valor) || 0
        if (configSanciones?.activa) {
          // Paralelizar: cuotas en mora + periodicidad socio en una ronda
          const [cuotasMoraRes, socioInfoRes] = await Promise.all([
            supabase.from('cuotas').select('id, fecha_limite, quincena')
              .eq('socio_natillera_id', cuotaActual.socio_natillera_id)
              .eq('estado', 'mora')
              .order('fecha_limite', { ascending: true }),
            periodicidadSocioCache
              ? Promise.resolve({ data: { periodicidad: periodicidadSocioCache } })
              : supabase.from('socios_natillera').select('periodicidad')
                  .eq('id', cuotaActual.socio_natillera_id).single()
          ])
          
          const cuotasMoraSocio = cuotasMoraRes.data
          const socioNatilleraInfo = socioInfoRes.data
          
          const periodicidadSocio = socioNatilleraInfo?.periodicidad || 'mensual'
          const esMensualEnQuincenal = periodicidadNatillera === 'quincenal' && periodicidadSocio === 'mensual'
          
          let indiceCuota = -1
          let posicionAcumulativa = 1
          if (cuotasMoraSocio && cuotasMoraSocio.length > 0) {
            indiceCuota = cuotasMoraSocio.findIndex(c => c.id === cuotaActual.id)
            if (indiceCuota !== -1) {
              for (let i = 0; i < indiceCuota; i++) {
                const c = cuotasMoraSocio[i]
                const esMensual = c.quincena === 0 || c.quincena === null
                const esMensualEnQuincenalC = periodicidadNatillera === 'quincenal' && esMensual
                posicionAcumulativa += esMensualEnQuincenalC ? 2 : 1
              }
            }
          }
          
          // BASE: usar valor_multa_base persistido si existe; NUNCA recalcular si ya está guardada. Diaria: siempre por días.
          const tieneBasePersistidaPago = cuotaActual.valor_multa_base != null &&
            cuotaActual.valor_multa_base !== '' &&
            Number(cuotaActual.valor_multa_base) > 0
          let multaBase = 0
          if (configSanciones.tipo === 'diaria') {
            // Sanción diaria por TRAMO: días desde primer día en mora hasta el día anterior al primer día en mora de la siguiente (o hasta hoy).
            const fechaInicioMoraPago = cuotaActual.fecha_inicio_mora ? String(cuotaActual.fecha_inicio_mora).substring(0, 10) : null
            const fechaInicio = fechaInicioMoraPago || (() => {
              const fl = cuotaActual.fecha_limite
              if (!fl) return null
              const str = String(fl).substring(0, 10)
              const [anio, mes, dia] = str.split('-').map(Number)
              if (Number.isNaN(anio) || Number.isNaN(mes) || Number.isNaN(dia)) return null
              // Mensual en natillera quincenal: la mora arranca a fin de mes (2ª quincena = fecha_limite), no en la Q1 del día 15.
              const fechaBase = new Date(anio, mes - 1, dia)
              fechaBase.setDate(fechaBase.getDate() + (diasGracia || 0) + 1)
              fechaBase.setHours(0, 0, 0, 0)
              return fechaBase.toISOString().split('T')[0]
            })()
            if (fechaInicio) {
              const [a, m, d] = fechaInicio.split('-').map(Number)
              const inicioTramo = new Date(a, m - 1, d)
              inicioTramo.setHours(0, 0, 0, 0)
              const hoy = new Date()
              hoy.setHours(0, 0, 0, 0)
              let finTramo = hoy
              if (indiceCuota !== -1 && cuotasMoraSocio && indiceCuota + 1 < cuotasMoraSocio.length) {
                const sigCuota = cuotasMoraSocio[indiceCuota + 1]
                const sigInicio = sigCuota.fecha_inicio_mora ? String(sigCuota.fecha_inicio_mora).substring(0, 10) : null
                const sigInicioComputed = sigInicio || (() => {
                  const fl = sigCuota.fecha_limite
                  if (!fl) return null
                  const str = String(fl).substring(0, 10)
                  const [anioS, mesS, diaS] = str.split('-').map(Number)
                  if (Number.isNaN(anioS) || Number.isNaN(mesS) || Number.isNaN(diaS)) return null
                  const f = new Date(anioS, mesS - 1, diaS)
                  f.setDate(f.getDate() + (diasGracia || 0) + 1)
                  f.setHours(0, 0, 0, 0)
                  return f.toISOString().split('T')[0]
                })()
                if (sigInicioComputed) {
                  const [aS, mS, dS] = sigInicioComputed.split('-').map(Number)
                  finTramo = new Date(aS, mS - 1, dS)
                  finTramo.setDate(finTramo.getDate() - 1)
                  finTramo.setHours(0, 0, 0, 0)
                }
              }
              if (finTramo.getTime() < inicioTramo.getTime()) finTramo = new Date(inicioTramo)
              const diasEnTramo = Math.max(0, Math.floor((finTramo.getTime() - inicioTramo.getTime()) / (1000 * 60 * 60 * 24)) + 1)
              multaBase = (configSanciones.valorPorDia || 0) * diasEnTramo
            }
          } else if (tieneBasePersistidaPago) {
            multaBase = Number(cuotaActual.valor_multa_base)
          } else if (configSanciones.tipo === 'simple') {
            // Mensual en natillera quincenal: la base equivale a 2 quincenas
            multaBase = (configSanciones.valorFijo || 0) * (esMensualEnQuincenal ? 2 : 1)
          } else if (configSanciones.tipo === 'escalonada') {
            if (esMensualEnQuincenal) {
              const sancionPos1 = obtenerValorSancionPorPosicion(configSanciones, posicionAcumulativa)
              const sancionPos2 = obtenerValorSancionPorPosicion(configSanciones, posicionAcumulativa + 1)
              multaBase = sancionPos1 + sancionPos2
            } else {
              multaBase = obtenerValorSancionPorPosicion(configSanciones, posicionAcumulativa)
            }
          }
          
          // Intereses adicionales por tramo (aplica a simple, escalonada y diaria)
          let interesesAdicionales = 0
          const fechaLimiteRaw = cuotaActual.fecha_limite
          const fechaLimiteStr = fechaLimiteRaw ? String(fechaLimiteRaw).substring(0, 10) : ''
          if (fechaLimiteStr && interesesActivoPago && interesesDiasPago > 0 && interesesValorPago > 0) {
            const partes = fechaLimiteStr.split('-')
            const anio = parseInt(partes[0], 10)
            const mes = parseInt(partes[1], 10) - 1
            const dia = parseInt(partes[2], 10)
            if (!Number.isNaN(anio) && !Number.isNaN(mes) && !Number.isNaN(dia)) {
              const fechaLimiteCuota = new Date(anio, mes, dia)
              fechaLimiteCuota.setHours(0, 0, 0, 0)
              // El tramo de mora termina el día en que se recibió el dinero (RN: la fecha del pago
              // manda), no en la fecha en que se está digitando el registro.
              const hoy = new Date(fechaCobro)
              hoy.setHours(0, 0, 0, 0)
              // Mensual en natillera quincenal: la mora cuenta desde fin de mes (2ª quincena = fecha_limite), no desde la Q1 del día 15.
              const primeraDiaMora = new Date(fechaLimiteCuota)
              primeraDiaMora.setDate(primeraDiaMora.getDate() + diasGracia + 1)
              let finTramo = hoy
              if (indiceCuota !== -1 && cuotasMoraSocio && indiceCuota + 1 < cuotasMoraSocio.length) {
                const sigRaw = cuotasMoraSocio[indiceCuota + 1].fecha_limite
                const sig = sigRaw ? String(sigRaw).substring(0, 10) : ''
                if (sig) {
                  const [a, m, d] = sig.split('-').map(x => parseInt(x, 10))
                  if (!Number.isNaN(a) && !Number.isNaN(m) && !Number.isNaN(d)) {
                    const fechaVencimientoSiguiente = new Date(a, m - 1, d)
                    fechaVencimientoSiguiente.setDate(fechaVencimientoSiguiente.getDate() + diasGracia)
                    finTramo = new Date(fechaVencimientoSiguiente)
                    finTramo.setDate(finTramo.getDate() - 1)
                    finTramo.setHours(0, 0, 0, 0)
                  }
                }
              }
              if (finTramo.getTime() < primeraDiaMora.getTime()) {
                finTramo = new Date(hoy)
                finTramo.setHours(0, 0, 0, 0)
              }
              const diffMs = finTramo.getTime() - primeraDiaMora.getTime()
              const diasEnMoraTramo = diffMs < 0 ? 0 : Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1
              if (diasEnMoraTramo > 0) {
                interesesAdicionales = Math.round((diasEnMoraTramo / interesesDiasPago) * interesesValorPago)
              }
            }
          }
          
          sancionDinamica = multaBase + interesesAdicionales
        }
      }

      // Para multa escalonada: si la cuota ya tiene valor_multa guardado, usarlo para no recalcular
      // (al pagar la primera cuota en mora, la lista de mora se reduce y la segunda quedaría como "primera" = sanción 1; pero su valor_multa ya es 2)
      // IMPORTANTE: sancionAPagar debe ser la sanción PENDIENTE (total - ya pagado), no el total
      // IMPORTANTE: Si tiene no_calcular_multa marcado, la sanción debe ser siempre 0
      // `sinSancion` agrupa los dos motivos por los que no se cobra multa: el flag manual de la
      // cuota y el pago recibido dentro de plazo.
      const sinSancion = tieneNoCalcularMulta || pagoDentroDePlazo
      const valorMultaGuardado = sinSancion ? 0 : (parseFloat(cuotaActual.valor_multa) || 0)
      const sancionPagadaAnterior = sinSancion ? 0 : (parseFloat(cuotaActual.valor_pagado_sancion) || 0)

      // Si quien registra el pago ya calculó la sanción a la fecha elegida (la que se le mostró en
      // el modal), esa es la que manda: cobrar una distinta de la que el usuario acaba de aprobar
      // es lo que hacía que la multa reapareciera después de pagar.
      const sancionAFechaRecibida = Number.isFinite(Number(options.sancionAFecha))
        ? Math.max(0, Number(options.sancionAFecha))
        : null

      const sancionTotal = sinSancion
        ? 0
        : (sancionAFechaRecibida != null
            ? sancionAFechaRecibida + sancionPagadaAnterior
            : (valorMultaGuardado > 0 ? valorMultaGuardado : (sancionDinamica > 0 ? sancionDinamica : 0)))
      const sancionAPagar = sinSancion ? 0 : Math.max(0, sancionTotal - sancionPagadaAnterior)
      const valorCuota = cuotaActual.valor_cuota || 0
      const valorPagadoAnterior = cuotaActual.valor_pagado || 0
      const valorActividadesPendientes = parseFloat(valorActividades) || 0
      
      // IMPORTANTE: Orden de pago según requerimientos (alineado con Cuotas.vue):
      // 1. Sanción 2. Actividades 3. Cuotas de préstamos (options.valorCuotasPrestamos) 4. Cuota natillera
      
      let valorSancionPagada = 0
      let valorActividadesPagado = 0
      let valorCuotasPrestamosPagado = 0
      let valorCuotaPagado = 0
      let nuevoValorPagado = valorPagadoAnterior
      let sancionQuitada = false
      let valorRestante = valorPagado
      
      // Paso 1: Pagar sanción primero
      if (sancionAPagar > 0 && valorRestante > 0) {
        if (valorRestante >= sancionAPagar) {
          // El pago cubre la sanción completa
          valorSancionPagada = sancionAPagar
          valorRestante -= sancionAPagar
          sancionQuitada = true
        } else {
          // El pago NO cubre la sanción completa
          valorSancionPagada = valorRestante
          valorRestante = 0
          sancionQuitada = true // Se pagó la sanción (aunque sea parcial)
        }
      }
      
      // Paso 2: Pagar actividades segundo
      if (valorActividadesPendientes > 0 && valorRestante > 0) {
        if (valorRestante >= valorActividadesPendientes) {
          // El pago cubre todas las actividades
          valorActividadesPagado = valorActividadesPendientes
          valorRestante -= valorActividadesPendientes
        } else {
          // El pago NO cubre todas las actividades (pago parcial)
          valorActividadesPagado = valorRestante
          valorRestante = 0
        }
      }
      
      // Paso 3: Reservar monto para cuotas de préstamos (antes de la cuota de la natillera)
      const topePrestamos = Math.max(0, Math.floor(Number(options.valorCuotasPrestamos) || 0))
      if (topePrestamos > 0 && valorRestante > 0) {
        valorCuotasPrestamosPagado = Math.min(valorRestante, topePrestamos)
        valorRestante -= valorCuotasPrestamosPagado
      }
      
      // Paso 4: Pagar cuota de la natillera (con lo que reste)
      if (valorRestante > 0) {
        const valorCuotaPendiente = Math.max(0, valorCuota - valorPagadoAnterior)
        if (valorCuotaPendiente > 0) {
          if (valorRestante >= valorCuotaPendiente) {
            valorCuotaPagado = valorCuotaPendiente
            valorRestante -= valorCuotaPendiente
          } else {
            valorCuotaPagado = valorRestante
            valorRestante = 0
          }
        }
      }
      // Si la cuota natillera ya estaba cubierta en BD pero aún hay remanente (p. ej. segundo abono
      // hacia actividades cuando el parámetro valorActividades vino 0 por desincronización del UI),
      // aplicarlo a actividades para no perder el desglose ni la fila en historial_pagos_cuota.
      if (valorRestante > 0 && Math.max(0, valorCuota - valorPagadoAnterior) <= 0) {
        valorActividadesPagado += valorRestante
        valorRestante = 0
      }

      // Actualizar el valor pagado total (solo cuota, no incluye sanción ni actividades)
      nuevoValorPagado = valorPagadoAnterior + valorCuotaPagado
      
      // Calcular el total a pagar (cuota + sanción pendiente + actividades pendientes)
      // Si la sanción ya se pagó, no se incluye en el total
      const totalAPagar = valorCuota + (sancionQuitada ? 0 : sancionAPagar) + (valorActividadesPagado >= valorActividadesPendientes ? 0 : (valorActividadesPendientes - valorActividadesPagado))
      
      // Calcular el nuevo estado según las reglas:
      // - Pagada: cuando se paga el total completo (cuota + sanciones pendientes)
      // - Si hay pago parcial: calcular estado según fecha (programada, pendiente, mora)
      // - Si no hay pago: mantener estado actual
      let nuevaEstado
      if (nuevoValorPagado >= totalAPagar) {
        nuevaEstado = 'pagada'
      } else if (nuevoValorPagado > 0) {
        // Pago parcial: calcular estado según fecha límite y fecha de vencimiento
        // Según REGLAS.md: cuotas con pago parcial siguen las mismas reglas de estado basadas en fecha
        if (!cuotaActual.fecha_limite) {
          // Si no hay fecha límite, usar 'parcial' como fallback
          nuevaEstado = 'parcial'
        } else {
          const fechaActual = new Date()
          fechaActual.setHours(0, 0, 0, 0)
          
          // Parsear fecha_limite correctamente
          let fechaLimite
          if (typeof cuotaActual.fecha_limite === 'string' && cuotaActual.fecha_limite.includes('-')) {
            const [anio, mes, dia] = cuotaActual.fecha_limite.split('-').map(Number)
            fechaLimite = new Date(anio, mes - 1, dia)
          } else {
            fechaLimite = new Date(cuotaActual.fecha_limite)
          }
          fechaLimite.setHours(0, 0, 0, 0)
          
          // Obtener fecha_vencimiento
          let fechaVencimiento
          if (cuotaActual.fecha_vencimiento) {
            if (typeof cuotaActual.fecha_vencimiento === 'string' && cuotaActual.fecha_vencimiento.includes('-')) {
              const [anio, mes, dia] = cuotaActual.fecha_vencimiento.split('-').map(Number)
              fechaVencimiento = new Date(anio, mes - 1, dia)
            } else {
              fechaVencimiento = new Date(cuotaActual.fecha_vencimiento)
            }
          } else {
            // Si no existe, usar fecha_limite como fallback
            fechaVencimiento = new Date(fechaLimite)
          }
          fechaVencimiento.setHours(0, 0, 0, 0)
          
          // Aplicar reglas de estado según fecha:
          // Programada: fecha_actual < fecha_limite
          if (fechaActual < fechaLimite) {
            nuevaEstado = 'programada'
          }
          // Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
          else if (fechaActual >= fechaLimite && fechaActual <= fechaVencimiento) {
            nuevaEstado = 'pendiente'
          }
          // En Mora: fecha_actual > fecha_vencimiento
          else if (fechaActual > fechaVencimiento) {
            nuevaEstado = 'mora'
          } else {
            // Fallback
            nuevaEstado = 'parcial'
          }
        }
      } else {
        // Sin pago: mantener estado actual
        nuevaEstado = cuotaActual.estado
      }

      // Generar código de comprobante (8 chars de 31 símbolos = ~852B combinaciones, colisión despreciable)
      let codigoComprobante = cuotaActual.codigo_comprobante || null
      const codigoAnterior = codigoComprobante
      if (!codigoComprobante) {
        codigoComprobante = generarCodigoComprobante()
      }

      // Preparar objeto de actualización
      /*
       * fecha_pago de la cuota.
       *
       * Antes: `nuevoValorPagado > 0 ? fecha : null`. Un pago que no tocaba el
       * capital —solo la rifa, o solo la sanción— dejaba la fecha en null (y
       * borraba la que hubiera), y el comprobante salía «Fecha no registrada».
       *
       * Ahora la fecha sigue al capital, que es lo que decide la mora:
       *  · si este pago abona al capital, es la fecha de este pago;
       *  · si no, se conserva la que había (un pago posterior solo de rifa no
       *    puede convertir en tardío un capital que se pagó a tiempo);
       *  · y si no había ninguna pero sí entró dinero (sanción, actividades,
       *    préstamo), se registra la de este pago: el comprobante necesita una.
       */
      const abonaCapital = nuevoValorPagado > (parseFloat(valorPagadoAnterior) || 0)
      const entraDinero = abonaCapital
        || (valorSancionPagada || 0) > 0 || (valorActividadesPagado || 0) > 0 || (valorCuotasPrestamosPagado || 0) > 0
      const fechaPagoActualizada = abonaCapital
        ? fechaPagoIso
        : (cuotaActual.fecha_pago || (entraDinero ? fechaPagoIso : null))
      // La causación sigue la misma rama que la fecha de pago, para que las dos describan
      // siempre el mismo abono: si se conserva la fecha de un pago anterior, se conserva
      // también el momento en que aquel se registró.
      const fechaCausacionActualizada = abonaCapital
        ? fechaCausacionIso
        : (cuotaActual.fecha_causacion || (entraDinero ? fechaCausacionIso : null))
      
      const updateData = {
        valor_pagado: nuevoValorPagado,
        estado: nuevaEstado,
        fecha_pago: fechaPagoActualizada,
        fecha_causacion: fechaCausacionActualizada,
        comprobante_url: comprobante
      }
      
      // Agregar tipo_pago si se proporciona
      if (tipoPago) {
        updateData.tipo_pago = tipoPago
      }
      
      // Desglose pago mixto: valor_pagado_efectivo y valor_pagado_transferencia
      const valorEfectivo = options.valorEfectivo ?? (tipoPago === 'efectivo' ? valorPagado : 0)
      const valorTransferencia = options.valorTransferencia ?? (tipoPago === 'transferencia' ? valorPagado : 0)
      if (tipoPago === 'mixto' && (valorEfectivo > 0 || valorTransferencia > 0)) {
        // Acumular con lo ya pagado (pago parcial anterior)
        const vEfAnterior = parseFloat(cuotaActual.valor_pagado_efectivo) || 0
        const vTrAnterior = parseFloat(cuotaActual.valor_pagado_transferencia) || 0
        updateData.valor_pagado_efectivo = vEfAnterior + valorEfectivo
        updateData.valor_pagado_transferencia = vTrAnterior + valorTransferencia
      } else if (tipoPago === 'efectivo' || tipoPago === 'transferencia') {
        const vEfAnterior = parseFloat(cuotaActual.valor_pagado_efectivo) || 0
        const vTrAnterior = parseFloat(cuotaActual.valor_pagado_transferencia) || 0
        if (tipoPago === 'efectivo') {
          updateData.valor_pagado_efectivo = vEfAnterior + (nuevoValorPagado - valorPagadoAnterior)
          updateData.valor_pagado_transferencia = vTrAnterior
        } else {
          updateData.valor_pagado_efectivo = vEfAnterior
          updateData.valor_pagado_transferencia = vTrAnterior + (nuevoValorPagado - valorPagadoAnterior)
        }
      }
      
      // Actualizar valor_multa (y desglose base/intereses) en la BD
      // IMPORTANTE: Si tiene no_calcular_multa marcado, siempre poner la multa en 0
      if (tieneNoCalcularMulta) {
        // Si tiene no_calcular_multa marcado, forzar todos los valores de multa a 0
        updateData.valor_multa = 0
        updateData.valor_multa_base = 0
        updateData.valor_multa_intereses = 0
        updateData.valor_pagado_sancion = 0
        // El perdón se materializa en la fecha: si el pago llegó tarde y con él
        // el capital queda completo, la fecha de pago se fija en el vencimiento
        // para que ningún recálculo por fechas vuelva a cobrar la sanción.
        if (!pagoDentroDePlazo && nuevaEstado === 'pagada') {
          const fechaPerdonada = fechaPagoPerdonada(cuotaActual)
          if (fechaPerdonada) updateData.fecha_pago = fechaPerdonada
          updateData.mora_orden = null
          updateData.fecha_inicio_mora = null
          updateData.fecha_mora = null
        }
      } else if (pagoDentroDePlazo) {
        // El dinero entró antes del vencimiento: la multa que se había calculado contra la fecha de
        // hoy no corresponde y se borra, o la cuota seguiría mostrando una deuda que no existe.
        updateData.valor_multa = 0
        updateData.valor_multa_base = 0
        updateData.valor_multa_intereses = 0
      } else {
        // Solo quitar la sanción cuando la cuota esté completamente pagada
        if (nuevaEstado === 'pagada' && sancionQuitada) {
          updateData.valor_multa = 0
          updateData.valor_multa_base = 0
          updateData.valor_multa_intereses = 0
        } else if (sancionQuitada && sancionAPagar > 0) {
          // Se pagó la sanción pero la cuota queda parcial: mantener el valor_multa original
          // para que no se recalcule cuando se llame a calcularSancionesTotales
          // Usar el valor original de la sanción, no 0
          updateData.valor_multa = sancionAPagar
        } else if (sancionDinamica > 0) {
          // Si hay sanción dinámica calculada y no se pagó, usarla
          updateData.valor_multa = sancionDinamica
        } else if (cuotaActual.valor_multa && cuotaActual.valor_multa > 0) {
          // Si no hay sanción dinámica pero ya había una guardada, mantenerla
          updateData.valor_multa = cuotaActual.valor_multa
        }
        
        // Guardar cuánto se abonó a sanción (campo valor_pagado_sancion)
        updateData.valor_pagado_sancion = sancionPagadaAnterior + valorSancionPagada
      }
      
      // Guardar cuánto se abonó a actividades en esta cuota (campo valor_pagado_actividades)
      const valorPagadoActividadesAnterior = parseFloat(cuotaActual.valor_pagado_actividades) || 0
      updateData.valor_pagado_actividades = valorPagadoActividadesAnterior + valorActividadesPagado

      // 4×1000 (GMF): persistir de forma SÍNCRONA en la cuota (acumulando abonos previos).
      // Es la fuente confiable para reenviar el comprobante: a diferencia del historial
      // (fire-and-forget), este update siempre se confirma. Solo queda > 0 si en este pago
      // (o uno previo) realmente se cobró 4×1000, así el reenvío lo muestra únicamente para
      // los pagos que lo pagaron.
      const impuesto4x1000Transaccion = Math.max(0, Math.round(Number(options.impuesto4x1000) || 0))
      const impuesto4x1000Anterior = parseFloat(cuotaActual.impuesto_4x1000) || 0
      updateData.impuesto_4x1000 = impuesto4x1000Anterior + impuesto4x1000Transaccion
      
      if (codigoComprobante) {
        updateData.codigo_comprobante = codigoComprobante
      }

      // Un solo update (las columnas ya existen en la BD tras migraciones)
      const { data, error: updateError } = await supabase
        .from('cuotas')
        .update(updateData)
        .eq('id', cuotaId)
        .select('*')
        .maybeSingle()

      if (updateError) throw updateError
      
      if (!data) {
        throw new Error('No se pudo actualizar la cuota')
      }

      // Actualizar array local inmediatamente (UI optimista)
      const index = cuotas.value.findIndex(c => c.id === cuotaId)
      if (index !== -1) {
        cuotas.value[index] = data
      }

      const valorSancionPagadaFinal = tieneNoCalcularMulta ? 0 : valorSancionPagada

      // Nombre del socio: usar cache de options si viene, sino del socio_natillera local
      const nombreSocio = options._socioNombre
        || cuotas.value.find(c => c.id === cuotaId)?.socio_natillera?.socio?.nombre
        || 'Socio desconocido'
      const natilleraNombre = options._natilleraNombre || null

      // Lanzar operaciones secundarias en paralelo (no bloquean el retorno)
      const tareasSecundarias = []

      // 1. Actualizar mora automática. La carga rápida (muchos pagos seguidos) lo omite y
      // recalcula una sola vez al final: hacerlo por cada pago relee toda la natillera.
      if (!options.omitirRecalculoMora) {
        tareasSecundarias.push(
          actualizarEstadoMoraAutomatico().catch(e => console.warn('actualizarEstadoMoraAutomatico:', e.message))
        )
      }

      // 2. Registrar utilidad de sanción (fire-and-forget)
      const debeRegistrarUtilidad = !tieneNoCalcularMulta && sancionQuitada && valorSancionPagada > 0
      const valorMultaPagada = tieneNoCalcularMulta ? 0 : valorSancionPagada
      if (debeRegistrarUtilidad) {
        tareasSecundarias.push((async () => {
          try {
            const formaPago = (tipoPago && ['efectivo', 'transferencia', 'mixto'].includes((tipoPago || '').toLowerCase()))
              ? (tipoPago || '').toLowerCase()
              : null
            const querySanciones = (q) => {
              let chain = q.eq('natillera_id', natilleraId).eq('tipo', 'sanciones').is('fecha_cierre', null)
              if (formaPago != null) chain = chain.eq('forma_pago', formaPago)
              else chain = chain.is('forma_pago', null)
              return chain
            }
            const { data: utilExist } = await querySanciones(
              supabase.from('utilidades_clasificadas').select('id, monto, detalles')
            ).maybeSingle()
            const montoFinal = (parseFloat(utilExist?.monto) || 0) + valorMultaPagada
            if (montoFinal <= 0) return
            if (utilExist) {
              await supabase.from('utilidades_clasificadas')
                .update({ monto: montoFinal, descripcion: 'Multas pagadas por cuotas en mora', detalles: utilExist.detalles || {}, updated_at: new Date().toISOString() })
                .eq('id', utilExist.id)
            } else {
              const insertPayload = { natillera_id: natilleraId, tipo: 'sanciones', monto: montoFinal, fecha_cierre: null, descripcion: 'Multas pagadas por cuotas en mora', detalles: {} }
              if (formaPago != null) insertPayload.forma_pago = formaPago
              await supabase.from('utilidades_clasificadas').insert(insertPayload)
            }
          } catch (e) { console.error('Error registrando sanción en utilidades:', e) }
        })())
      }

      // 3. Registrar auditoría (fire-and-forget)
      tareasSecundarias.push((async () => {
        try {
          const auditoria = useAuditoria()
          const esPagoParcial = nuevoValorPagado > 0 && nuevoValorPagado < totalAPagar
          const tieneMulta = sancionDinamica > 0
          let descripcion
          if (esPagoParcial) {
            descripcion = tieneMulta
              ? `Se registró pago parcial de $${valorPagado.toLocaleString('es-CO')} para ${nombreSocio} (Total: $${nuevoValorPagado.toLocaleString('es-CO')} de $${totalAPagar.toLocaleString('es-CO')} incl. multa de $${sancionDinamica.toLocaleString('es-CO')})`
              : `Se registró pago parcial de $${valorPagado.toLocaleString('es-CO')} para ${nombreSocio} (Total: $${nuevoValorPagado.toLocaleString('es-CO')} de $${totalAPagar.toLocaleString('es-CO')})`
          } else if (nuevaEstado === 'pagada') {
            descripcion = tieneMulta
              ? `Se registró pago completo de $${valorPagado.toLocaleString('es-CO')} para ${nombreSocio} (incluye multa de $${sancionDinamica.toLocaleString('es-CO')})`
              : `Se registró pago completo de $${valorPagado.toLocaleString('es-CO')} para ${nombreSocio}`
          } else {
            descripcion = `Se registró pago de $${valorPagado.toLocaleString('es-CO')} para ${nombreSocio}`
          }
          const cuotaIdStr = typeof cuotaId === 'string' ? cuotaId : String(cuotaId || '')
          const natilleraIdStr = natilleraId ? String(natilleraId) : null
          registrarAuditoriaEnSegundoPlano(auditoria.registrarPago(cuotaIdStr, descripcion, data, natilleraIdStr, {
            socio_nombre: nombreSocio, socio_natillera_id: cuotaActual.socio_natillera_id,
            valor_pagado_anterior: cuotaActual.valor_pagado || 0, valor_pagado_nuevo: nuevoValorPagado,
            valor_pagado_agregado: valorPagado, valor_cuota: cuotaActual.valor_cuota,
            valor_multa: sancionDinamica, valor_multa_anterior: cuotaActual.valor_multa || 0,
            total_a_pagar: totalAPagar, estado_anterior: cuotaActual.estado, estado_nuevo: nuevaEstado,
            codigo_comprobante: codigoComprobante, codigo_comprobante_anterior: codigoAnterior
          }))
        } catch (e) { console.warn('Error en auditoría:', e) }
      })())

      // 4. Registrar historial_pagos_cuota (best-effort con reintento).
      // Nota: el GMF y los totales YA quedan de forma síncrona y confiable en la fila de la cuota
      // (update principal + columna impuesto_4x1000). Este historial es el desglose por transacción.
      // El id insertado se expone en `historialPagoIdPromise` para que quien registre los abonos a
      // préstamo pueda enlazarlos a esta transacción (ver migración 019) y así poder revertirlos
      // exactamente si el pago se elimina.
      let resolverHistorialPagoId
      const historialPagoIdPromise = new Promise((resolve) => { resolverHistorialPagoId = resolve })
      tareasSecundarias.push((async () => {
        try {
          const formaPagoHist = (tipoPago || 'efectivo').toLowerCase()
          const valorPagadoNum = Number(valorPagado) || 0
          let valorTotalHist = (valorCuotaPagado || 0) + (valorSancionPagadaFinal || 0) + (valorActividadesPagado || 0) + (valorCuotasPrestamosPagado || 0)
          let valorCuotaHist = valorCuotaPagado || 0
          let valorActividadesHist = valorActividadesPagado || 0
          if (valorTotalHist <= 0 && valorPagadoNum > 0) {
            valorTotalHist = valorPagadoNum
            valorCuotaHist = valorPagadoNum
            valorActividadesHist = 0
          }
          const valorPagadoCuotaTotal = parseFloat(data?.valor_pagado) || 0
          const impuesto4x1000Hist = Math.max(0, Math.round(Number(options.impuesto4x1000) || 0))
          const insertHistorial = {
            cuota_id: cuotaId, fecha_pago: fechaPagoIso, fecha_causacion: fechaCausacionIso, forma_pago: formaPagoHist,
            socio_nombre: nombreSocio, natillera_nombre: natilleraNombre,
            valor_total: valorTotalHist, valor_cuota: valorCuotaHist, valor_sancion: valorSancionPagadaFinal || 0,
            valor_actividades: valorActividadesHist, valor_cuotas_prestamo: valorCuotasPrestamosPagado || 0,
            valor_pagado_cuota_total: valorPagadoCuotaTotal
          }
          if (impuesto4x1000Hist > 0) insertHistorial.impuesto_4x1000 = impuesto4x1000Hist
          if (Array.isArray(options.detalleActividades) && options.detalleActividades.length > 0) insertHistorial.detalle_actividades = options.detalleActividades
          if (options.totalAPagar > 0) insertHistorial.total_a_pagar = options.totalAPagar
          if (Array.isArray(options.detalleCuotasPrestamos) && options.detalleCuotasPrestamos.length > 0) insertHistorial.detalle_cuotas_prestamo = options.detalleCuotasPrestamos
          // Supabase NO lanza excepción en errores de BD (RLS/constraint): los devuelve en { error }.
          // Antes no se revisaba `.error`, por eso los fallos quedaban silenciados. Revisar y reintentar 1 vez.
          let ultimoError = null
          for (let intento = 1; intento <= 2; intento++) {
            const { data: insData, error: insErr } = await supabase
              .from('historial_pagos_cuota').insert(insertHistorial).select('id').single()
            if (!insErr) { ultimoError = null; resolverHistorialPagoId(insData?.id || null); break }
            ultimoError = insErr
          }
          if (ultimoError) {
            console.error('historial_pagos_cuota insert falló tras reintento:', ultimoError.message)
            // Sin esta fila el abono no existe como transacción: el comprobante reenviado no lo
            // mostrará y «Eliminar pago» no podrá revertirlo por separado. Se avisa en vez de
            // callarlo, que es como se acumularon cientos de pagos sin historial.
            notificarFalloHistorialPago(ultimoError.message)
            resolverHistorialPagoId(null)
          }
        } catch (e) {
          console.error('historial_pagos_cuota insert excepción:', e.message)
          notificarFalloHistorialPago(e.message)
          resolverHistorialPagoId(null)
        }
      })())

      // 5. Historial de comprobantes para pago parcial completado (fire-and-forget)
      const totalPagadoAntes = valorPagadoAnterior + sancionPagadaAnterior + valorPagadoActividadesAnterior
      const totalPagadoDespues = nuevoValorPagado + (sancionPagadaAnterior + valorSancionPagada) + (valorPagadoActividadesAnterior + valorActividadesPagado)
      let insertedHistorialComprobanteId = null
      if (valorPagadoAnterior > 0 && totalPagadoDespues > totalPagadoAntes && codigoComprobante) {
        tareasSecundarias.push((async () => {
          try {
            // Esperar el id de la transacción para enlazar el comprobante con el pago que lo
            // originó (migración 020). Sin ese enlace, al eliminar el pago esta fila quedaría
            // huérfana y el detalle seguiría mostrando el comprobante de un pago inexistente.
            const historialPagoId = await historialPagoIdPromise
            const insertComprobante = {
              cuota_id: cuotaId, codigo_comprobante_anterior: codigoComprobante,
              codigo_comprobante_nuevo: codigoComprobante, valor_pagado_anterior: totalPagadoAntes,
              valor_pagado_nuevo: totalPagadoDespues, motivo: 'completar_pago_parcial',
              fecha_actualizacion: new Date().toISOString()
            }
            if (historialPagoId) insertComprobante.historial_pago_cuota_id = historialPagoId
            let insertedHistorial = null
            const { data, error: errComp } = await supabase
              .from('historial_comprobantes').insert(insertComprobante).select('id').maybeSingle()
            insertedHistorial = data
            // La columna de enlace puede no existir aún (migración 020 sin aplicar): reintentar sin ella.
            if (errComp && insertComprobante.historial_pago_cuota_id) {
              delete insertComprobante.historial_pago_cuota_id
              const { data: dataRetry } = await supabase
                .from('historial_comprobantes').insert(insertComprobante).select('id').maybeSingle()
              insertedHistorial = dataRetry
            }
            if (insertedHistorial?.id) insertedHistorialComprobanteId = insertedHistorial.id
          } catch (e) { console.warn('historial_comprobantes insert:', e.message) }
        })())
      }

      // Lanzar tareas secundarias en background (no bloquean UI ni el retorno)
      const _bgPromise = Promise.allSettled(tareasSecundarias)

      return { 
        success: true, 
        data,
        valorSancionPagada: valorSancionPagadaFinal,
        valorActividadesPagado,
        valorCuotasPrestamosPagado,
        valorCuotaPagado,
        insertedHistorialComprobanteId,
        historialPagoIdPromise,
        _bgPromise
      }
    } catch (e) {
      error.value = e.message
      return { success: false, error: e.message }
    } finally {
      loading.value = false
    }
  }

  async function marcarEnMora(cuotaId) {
    try {
      loading.value = true

      const { data, error: updateError } = await supabase
        .from('cuotas')
        .update({ estado: 'mora' })
        .eq('id', cuotaId)
        .select()
        .single()

      if (updateError) throw updateError

      const index = cuotas.value.findIndex(c => c.id === cuotaId)
      if (index !== -1) {
        cuotas.value[index] = data
      }

      return { success: true, data }
    } catch (e) {
      return { success: false, error: e.message }
    } finally {
      loading.value = false
    }
  }

  function calcularResumenCuotas(cuotasFiltradas = null) {
    const lista = cuotasFiltradas || cuotas.value
    // Usar estado real (por fecha): una parcial ya vencida se prioriza como mora, no como parcial
    // (no son excluyentes, pero mora manda). Antes se contaba c.estado crudo de BD y la parcial tapaba la mora.
    const estados = lista.map(c => ({ c, er: calcularEstadoRealCuotaStore(c) }))
    const pagadas = estados.filter(x => x.er === 'pagada')
    const enMora = estados.filter(x => x.er === 'mora')
    const programadas = estados.filter(x => x.er === 'programada')
    const pendientes = estados.filter(x => x.er !== 'pagada' && x.er !== 'mora' && x.er !== 'programada')
    const parciales = pendientes.filter(x => (x.c.valor_pagado || 0) > 0)

    const totalRecaudado = lista.reduce((sum, c) => sum + (c.valor_pagado || 0), 0)
    const totalEsperado = lista.reduce((sum, c) => sum + c.valor_cuota, 0)

    return {
      pendientes: pendientes.length,
      pagadas: pagadas.length,
      parciales: parciales.length,
      enMora: enMora.length,
      programadas: programadas.length,
      totalRecaudado,
      totalEsperado,
      porcentajeRecaudado: totalEsperado > 0 ? (totalRecaudado / totalEsperado) * 100 : 0
    }
  }

  // Obtener cuotas filtradas por mes
  function getCuotasPorMes(mes, anio = null) {
    return cuotas.value.filter(c => {
      if (anio) {
        return c.mes === mes && c.anio === anio
      }
      return c.mes === mes
    })
  }

  // Obtener resumen de cuotas por mes específico (excluye socios inactivos sin pago completo en ese mes)
  function getResumenPorMes(mes, anio = null) {
    const cuotasMes = getCuotasPorMes(mes, anio)
    // Excluir cuotas de socios inactivos que no tengan pago completo en el mes
    const porSocio = {}
    cuotasMes.forEach(c => {
      const sid = c.socio_natillera_id
      if (!porSocio[sid]) porSocio[sid] = []
      porSocio[sid].push(c)
    })
    const ocultarIds = new Set()
    Object.entries(porSocio).forEach(([, cuotasSocio]) => {
      const primera = cuotasSocio[0]
      if (primera?.socio_natillera?.estado !== 'inactivo') return
      const todasPagadas = cuotasSocio.every(c => (c.valor_pagado || 0) >= (c.valor_cuota || 0))
      if (!todasPagadas) ocultarIds.add(primera.socio_natillera_id)
    })
    const cuotasParaResumen = cuotasMes.filter(c => !ocultarIds.has(c.socio_natillera_id))
    return calcularResumenCuotas(cuotasParaResumen)
  }

  // Función para obtener el último día de un mes (28-31 según mes)
  function obtenerUltimoDiaDelMes(mes, anio) {
    // mes es 1-12, JavaScript usa 0-11
    return new Date(anio, mes, 0).getDate()
  }

  // Día límite para segunda quincena y fecha límite mensual: siempre 30, excepto febrero (28 o 29)
  function obtenerDiaLimiteSegundaQuincena(mes, anio) {
    if (mes === 2) return new Date(anio, 2, 0).getDate()
    return 30
  }

  // Generación automática de cuotas para un mes específico
  async function generarCuotasAutomaticas(natilleraId, mes = null, anio = null) {
    try {
      loading.value = true
      error.value = null

      // Obtener información de la natillera (días de gracia y período)
      const { data: natillera, error: natilleraError } = await supabase
        .from('natilleras')
        .select('reglas_multas, mes_inicio, mes_fin, anio, anio_inicio')
        .eq('id', natilleraId)
        .single()

      if (natilleraError) throw natilleraError
      if (!natillera) return { success: false, error: 'Natillera no encontrada' }

      // Obtener días de gracia
      const reglasMultas = natillera.reglas_multas || {}
      const diasGracia = reglasMultas.dias_gracia || 3

      // Si no se especifica mes/año, usar el mes actual
      const fechaActual = new Date()
      const mesAGenerar = mes || (fechaActual.getMonth() + 1) // 1-12
      const anioAGenerar = anio || fechaActual.getFullYear()

      // Usar anio_inicio como base, con fallback a anio
      const anioInicioNatillera = natillera.anio_inicio || natillera.anio || anioAGenerar
      const mesInicio = natillera.mes_inicio || 1
      const mesFin = natillera.mes_fin || 11

      // Verificar si el mes está en el rango - CORREGIDO para períodos que cruzan años
      let mesEnRango = false
      if (mesInicio <= mesFin) {
        // Rango normal (ej: Enero a Noviembre) - todos los meses están en el mismo año
        mesEnRango = anioAGenerar === anioInicioNatillera && 
                     mesAGenerar >= mesInicio && 
                     mesAGenerar <= mesFin
      } else {
        // Rango que cruza año (ej: Diciembre a Noviembre)
        // Primera parte del período: mes_inicio a diciembre del año de inicio
        const enPrimeraParte = anioAGenerar === anioInicioNatillera && mesAGenerar >= mesInicio
        // Segunda parte del período: enero a mes_fin del año siguiente
        const enSegundaParte = anioAGenerar === (anioInicioNatillera + 1) && mesAGenerar <= mesFin
        mesEnRango = enPrimeraParte || enSegundaParte
      }

      if (!mesEnRango) {
        console.log(`⚠️ Mes ${mesAGenerar}/${anioAGenerar} fuera del rango [${mesInicio}/${anioInicioNatillera} - ${mesFin}/${mesInicio > mesFin ? anioInicioNatillera + 1 : anioInicioNatillera}]`)
        return { success: false, error: 'El mes seleccionado no está en el período de la natillera' }
      }

      // Verificar si ya existen cuotas para este mes
      const { data: sociosNatillera } = await supabase
        .from('socios_natillera')
        .select('id')
        .eq('natillera_id', natilleraId)
        .eq('estado', 'activo')

      if (!sociosNatillera || sociosNatillera.length === 0) {
        return { success: false, error: 'No hay socios activos' }
      }

      const socioNatilleraIds = sociosNatillera.map(s => s.id)

      // Verificar si ya hay cuotas para este mes
      const { data: cuotasExistentes, error: cuotasError } = await supabase
        .from('cuotas')
        .select('id')
        .in('socio_natillera_id', socioNatilleraIds)
        .eq('mes', mesAGenerar)
        .eq('anio', anioAGenerar)
        .limit(1)

      if (cuotasError) throw cuotasError

      // Si ya existen cuotas, no generar
      if (cuotasExistentes && cuotasExistentes.length > 0) {
        return { success: true, message: 'Las cuotas de este mes ya existen', yaExisten: true }
      }

      // Calcular fechas límite (sin días de gracia) y fechas de vencimiento (con días de gracia)
      // La fecha límite es el día base (15 o día límite segunda quincena: 30, o 28/29 en febrero)
      // La fecha de vencimiento es la fecha límite + días de gracia
      const ultimoDia = obtenerDiaLimiteSegundaQuincena(mesAGenerar, anioAGenerar)
      
      // Función helper para formatear fecha sin problemas de zona horaria
      const formatearFecha = (anio, mes, dia) => {
        return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
      }
      
      // Función helper para calcular fecha sumando días de gracia (mes efectivo termina en día 30 o 28/29 feb)
      const calcularFechaConDiasGracia = (anio, mes, dia, diasGracia) => {
        const diasEnMes = obtenerDiaLimiteSegundaQuincena(mes, anio)
        const diaFinal = dia + diasGracia
        let anioFinal = anio
        let mesFinal = mes
        let diaResultado = diaFinal
        
        console.log(`  Calculando fecha con días de gracia: ${dia}/${mes}/${anio} + ${diasGracia} días`)
        console.log(`  Días en mes: ${diasEnMes}, Día final calculado: ${diaFinal}`)
        
        // Si el día excede los días del mes, ajustar al mes siguiente
        if (diaResultado > diasEnMes) {
          diaResultado = diaResultado - diasEnMes
          mesFinal = mes + 1
          if (mesFinal > 12) {
            mesFinal = 1
            anioFinal = anio + 1
          }
          console.log(`  Ajustando al mes siguiente: ${diaResultado}/${mesFinal}/${anioFinal}`)
        }
        const fechaResultado = formatearFecha(anioFinal, mesFinal, diaResultado)
        console.log(`  Fecha resultado: ${fechaResultado}`)
        return fechaResultado
      }
      
      // Primera quincena
      // Fecha límite: día 15 (sin días de gracia)
      const fechaLimiteQuincena1Str = formatearFecha(anioAGenerar, mesAGenerar, 15)
      
      // Fecha de vencimiento: día 15 + días de gracia
      const fechaVencimientoQuincena1Str = calcularFechaConDiasGracia(anioAGenerar, mesAGenerar, 15, diasGracia)
      
      console.log('=== CÁLCULO FECHAS AUTOMÁTICAS ===')
      console.log('Días de gracia:', diasGracia)
      console.log('Primera quincena - Límite:', fechaLimiteQuincena1Str, 'Vencimiento:', fechaVencimientoQuincena1Str)

      // Segunda quincena / Mensual
      // Fecha límite: último día del mes (sin días de gracia)
      const fechaLimiteQuincena2Str = formatearFecha(anioAGenerar, mesAGenerar, ultimoDia)
      
      // Fecha de vencimiento: último día del mes + días de gracia
      const fechaVencimientoQuincena2Str = calcularFechaConDiasGracia(anioAGenerar, mesAGenerar, ultimoDia, diasGracia)
      
      console.log('Segunda quincena - Límite:', fechaLimiteQuincena2Str, 'Vencimiento:', fechaVencimientoQuincena2Str)
      console.log('===================================')

      // Obtener nombre del mes
      const meses = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
      ]
      const mesLabel = meses[mesAGenerar - 1]

      // Generar las cuotas con ambas fechas
      const fechasParaGenerar = {
        mensual: { vencimiento: fechaVencimientoQuincena2Str, limite: fechaLimiteQuincena2Str },
        quincena1: { vencimiento: fechaVencimientoQuincena1Str, limite: fechaLimiteQuincena1Str },
        quincena2: { vencimiento: fechaVencimientoQuincena2Str, limite: fechaLimiteQuincena2Str }
      }
      
      console.log('📤 Fechas que se envían a generarCuotasPeriodo:', fechasParaGenerar)
      
      const result = await generarCuotasPeriodo(
        natilleraId,
        fechasParaGenerar,
        mesLabel,
        mesAGenerar,
        anioAGenerar,
        null // Todos los socios
      )

      return result
    } catch (e) {
      error.value = e.message
      console.error('Error en generación automática:', e)
      return { success: false, error: e.message }
    } finally {
      loading.value = false
    }
  }

  // Función para generar cuotas faltantes para socios que no tienen cuota en un mes
  // opts.configNatilleraCache: datos de natillera ya cargados para evitar re-query
  // opts.sociosCargados: socios_natillera ya cargados para evitar re-query
  async function generarCuotasFaltantes(natilleraId, mes = null, anio = null, opts = {}) {
    const claveOperacion = `${natilleraId}-${mes}-${anio}`
    
    if (generandoCuotasPorNatillera.get(claveOperacion)) {
      return { success: true, message: 'Ya hay una generación en curso', cuotasGeneradas: 0, enCurso: true }
    }
    
    generandoCuotasPorNatillera.set(claveOperacion, true)
    
    try {
      const tiempoInicio = performance.now()
      error.value = null

      const fechaActual = new Date()
      const mesAGenerar = mes || (fechaActual.getMonth() + 1)
      const anioAGenerar = anio || fechaActual.getFullYear()

      let sociosRapido, natillera

      // Reutilizar datos ya cargados cuando estén disponibles
      const cachedConfig = opts.configNatilleraCache || null
      const cachedSocios = opts.sociosCargados || null

      if (cachedConfig && cachedSocios?.length) {
        sociosRapido = cachedSocios
        natillera = cachedConfig
      } else {
        const promises = []
        if (cachedSocios?.length) {
          promises.push(Promise.resolve({ data: cachedSocios, error: null }))
        } else {
          promises.push(
            supabase
              .from('socios_natillera')
              .select('id, periodicidad, valor_cuota_individual, socio:socios(id, nombre, avatar_seed, avatar_style)')
              .eq('natillera_id', natilleraId)
              .eq('estado', 'activo')
          )
        }
        if (cachedConfig) {
          promises.push(Promise.resolve({ data: cachedConfig, error: null }))
        } else {
          promises.push(
            supabase
              .from('natilleras')
              .select('nombre, reglas_multas, mes_inicio, mes_fin, anio, anio_inicio')
              .eq('id', natilleraId)
              .single()
          )
        }
        const [sociosResult, natilleraResult] = await Promise.all(promises)
        if (sociosResult.error) throw sociosResult.error
        if (natilleraResult.error) throw natilleraResult.error
        sociosRapido = sociosResult.data
        natillera = natilleraResult.data
      }

      const nombreNatillera = natillera?.nombre || ''

      if (!sociosRapido || sociosRapido.length === 0) {
        return { success: false, error: 'No hay socios activos' }
      }
      if (!natillera) return { success: false, error: 'Natillera no encontrada' }

      const socioIdsRapido = sociosRapido.map(s => s.id)
      
      // Verificación rápida de cuotas existentes
      const { data: cuotasRapido, error: cuotasRapidoError } = await supabase
        .from('cuotas')
        .select('socio_natillera_id, quincena')
        .in('socio_natillera_id', socioIdsRapido)
        .eq('mes', mesAGenerar)
        .eq('anio', anioAGenerar)

      if (cuotasRapidoError) throw cuotasRapidoError

      // Verificar si todos los socios ya tienen sus cuotas completas
      let todosTienenCuotas = true
      for (const socio of sociosRapido) {
        const cuotasDelSocio = (cuotasRapido || []).filter(c => c.socio_natillera_id === socio.id)
        const periodicidad = socio.periodicidad || 'mensual'
        
        if (periodicidad === 'quincenal') {
          const tieneQ1 = cuotasDelSocio.some(c => c.quincena === 1)
          const tieneQ2 = cuotasDelSocio.some(c => c.quincena === 2)
          if (!tieneQ1 || !tieneQ2) {
            todosTienenCuotas = false
            break
          }
        } else {
          const tieneMensual = cuotasDelSocio.some(c => c.quincena === 0 || c.quincena === null || c.quincena === undefined)
          if (!tieneMensual) {
            todosTienenCuotas = false
            break
          }
        }
      }

      // Si todos tienen cuotas, retornar inmediatamente
      if (todosTienenCuotas) {
        const tiempoFin = performance.now()
        console.log(`⚡ Verificación rápida: todas las cuotas existen (${(tiempoFin - tiempoInicio).toFixed(0)}ms)`)
        return { success: true, message: 'Todos los socios ya tienen cuota generada para este mes', cuotasGeneradas: 0 }
      }

      // Obtener días de gracia
      const reglasMultas = natillera.reglas_multas || {}
      const diasGracia = reglasMultas.dias_gracia || 3

      // Usar anio_inicio como base, con fallback a anio
      const anioInicioNatillera = natillera.anio_inicio || natillera.anio || anioAGenerar
      const mesInicio = natillera.mes_inicio || 1
      const mesFin = natillera.mes_fin || 11

      // Verificar si el mes está en el rango - CORREGIDO para períodos que cruzan años
      let mesEnRango = false
      if (mesInicio <= mesFin) {
        // Rango normal (ej: Enero a Noviembre) - todos los meses están en el mismo año
        mesEnRango = anioAGenerar === anioInicioNatillera && 
                     mesAGenerar >= mesInicio && 
                     mesAGenerar <= mesFin
      } else {
        // Rango que cruza año (ej: Diciembre a Noviembre)
        // Primera parte del período: mes_inicio a diciembre del año de inicio
        const enPrimeraParte = anioAGenerar === anioInicioNatillera && mesAGenerar >= mesInicio
        // Segunda parte del período: enero a mes_fin del año siguiente
        const enSegundaParte = anioAGenerar === (anioInicioNatillera + 1) && mesAGenerar <= mesFin
        mesEnRango = enPrimeraParte || enSegundaParte
      }

      if (!mesEnRango) {
        console.log(`⚠️ Mes ${mesAGenerar}/${anioAGenerar} fuera del rango [${mesInicio}/${anioInicioNatillera} - ${mesFin}/${mesInicio > mesFin ? anioInicioNatillera + 1 : anioInicioNatillera}]`)
        return { success: false, error: 'El mes seleccionado no está en el período de la natillera' }
      }

      // Usar los datos ya cargados (no volver a consultar)
      const sociosNatillera = sociosRapido
      const socioNatilleraIds = socioIdsRapido
      const cuotasExistentes = cuotasRapido

      // Identificar socios que no tienen cuota generada (ya sabemos que hay algunos)
      const sociosSinCuota = []
      sociosNatillera.forEach(socio => {
        const periodicidad = socio.periodicidad || 'mensual'
        const cuotasDelSocio = (cuotasExistentes || []).filter(c => c.socio_natillera_id === socio.id)
        
        if (periodicidad === 'quincenal') {
          const tieneQ1 = cuotasDelSocio.some(c => c.quincena === 1)
          const tieneQ2 = cuotasDelSocio.some(c => c.quincena === 2)
          if (!tieneQ1 || !tieneQ2) {
            sociosSinCuota.push(socio.id)
          }
        } else {
          const tieneMensual = cuotasDelSocio.some(c => c.quincena === 0 || c.quincena === null || c.quincena === undefined)
          if (!tieneMensual) {
            sociosSinCuota.push(socio.id)
          }
        }
      })

      // Calcular fechas límite y fechas de vencimiento (día límite segunda quincena: 30, o 28/29 feb)
      const ultimoDia = obtenerDiaLimiteSegundaQuincena(mesAGenerar, anioAGenerar)
      
      const formatearFecha = (anio, mes, dia) => {
        return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
      }
      
      const calcularFechaConDiasGracia = (anio, mes, dia, diasGracia) => {
        const diasEnMes = obtenerDiaLimiteSegundaQuincena(mes, anio)
        const diaFinal = dia + diasGracia
        let anioFinal = anio
        let mesFinal = mes
        let diaResultado = diaFinal
        
        if (diaResultado > diasEnMes) {
          diaResultado = diaResultado - diasEnMes
          mesFinal = mes + 1
          if (mesFinal > 12) {
            mesFinal = 1
            anioFinal = anio + 1
          }
        }
        return formatearFecha(anioFinal, mesFinal, diaResultado)
      }
      
      const fechaLimiteQuincena1Str = formatearFecha(anioAGenerar, mesAGenerar, 15)
      const fechaVencimientoQuincena1Str = calcularFechaConDiasGracia(anioAGenerar, mesAGenerar, 15, diasGracia)
      const fechaLimiteQuincena2Str = formatearFecha(anioAGenerar, mesAGenerar, ultimoDia)
      const fechaVencimientoQuincena2Str = calcularFechaConDiasGracia(anioAGenerar, mesAGenerar, ultimoDia, diasGracia)

      // Obtener nombre del mes
      const meses = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
      ]
      const mesLabel = meses[mesAGenerar - 1]

      // Calcular estado inicial según REGLAS.md:
      // - Programada: fecha_actual < fecha_limite
      // - Pendiente: fecha_limite <= fecha_actual <= fecha_vencimiento
      // - Mora: fecha_actual > fecha_vencimiento
      const fechaHoy = new Date()
      fechaHoy.setHours(0, 0, 0, 0)
      
      const calcularEstadoInicial = (fechaVencimientoStr, fechaLimiteStr) => {
        const [yV, mV, dV] = fechaVencimientoStr.split('-').map(Number)
        const fechaVencimiento = new Date(yV, mV - 1, dV)
        fechaVencimiento.setHours(0, 0, 0, 0)
        
        const [yL, mL, dL] = fechaLimiteStr.split('-').map(Number)
        const fechaLimite = new Date(yL, mL - 1, dL)
        fechaLimite.setHours(0, 0, 0, 0)
        
        if (fechaHoy > fechaVencimiento) {
          return 'mora'
        } else if (fechaHoy >= fechaLimite) {
          return 'pendiente'
        } else {
          return 'programada'
        }
      }

      // Obtener información completa de los socios que necesitan cuota (con valor_cuota_individual y nombre)
      const { data: sociosCompletos, error: sociosCompletosError } = await supabase
        .from('socios_natillera')
        .select('id, periodicidad, valor_cuota_individual, socio:socios(id, nombre, avatar_seed, avatar_style)')
        .in('id', sociosSinCuota)
        .eq('estado', 'activo')
      
      if (sociosCompletosError) throw sociosCompletosError

      // Preparar TODAS las cuotas a crear en un solo array (BATCH)
      const cuotasACrear = []
      
      for (const socio of sociosCompletos) {
        const periodicidad = socio.periodicidad || 'mensual'
        const valorCuota = socio.valor_cuota_individual
        
        // Verificar qué cuotas específicas le faltan a este socio
        const cuotasDelSocio = (cuotasExistentes || []).filter(c => c.socio_natillera_id === socio.id)
        
        if (periodicidad === 'quincenal') {
          const tieneQ1 = cuotasDelSocio.some(c => c.quincena === 1)
          const tieneQ2 = cuotasDelSocio.some(c => c.quincena === 2)
          
          // Crear solo las quincenas que faltan
          const nombreSocio = socio.socio?.nombre || ''
          if (!tieneQ1) {
            cuotasACrear.push({
              socio_natillera_id: socio.id,
              valor_cuota: valorCuota,
              valor_pagado: 0,
              fecha_vencimiento: fechaVencimientoQuincena1Str,
              fecha_limite: fechaLimiteQuincena1Str,
              mes: mesAGenerar,
              anio: anioAGenerar,
              quincena: 1,
              estado: calcularEstadoInicial(fechaVencimientoQuincena1Str, fechaLimiteQuincena1Str),
              descripcion: `${mesLabel} - 1ra Quincena`,
              nombre_natillera: nombreNatillera,
              nombre_socio: nombreSocio
            })
          }
          
          if (!tieneQ2) {
            cuotasACrear.push({
              socio_natillera_id: socio.id,
              valor_cuota: valorCuota,
              valor_pagado: 0,
              fecha_vencimiento: fechaVencimientoQuincena2Str,
              fecha_limite: fechaLimiteQuincena2Str,
              mes: mesAGenerar,
              anio: anioAGenerar,
              quincena: 2,
              estado: calcularEstadoInicial(fechaVencimientoQuincena2Str, fechaLimiteQuincena2Str),
              descripcion: `${mesLabel} - 2da Quincena`,
              nombre_natillera: nombreNatillera,
              nombre_socio: nombreSocio
            })
          }
        } else {
          // Mensual - solo crear si no tiene cuota mensual
          const tieneMensual = cuotasDelSocio.some(c => c.quincena === 0 || c.quincena === null || c.quincena === undefined)
          
          if (!tieneMensual) {
            const nombreSocio = socio.socio?.nombre || ''
            cuotasACrear.push({
              socio_natillera_id: socio.id,
              valor_cuota: valorCuota,
              valor_pagado: 0,
              fecha_vencimiento: fechaVencimientoQuincena2Str,
              fecha_limite: fechaLimiteQuincena2Str,
              mes: mesAGenerar,
              anio: anioAGenerar,
              quincena: null,
              estado: calcularEstadoInicial(fechaVencimientoQuincena2Str, fechaLimiteQuincena2Str),
              descripcion: `Cuota ${mesLabel}`,
              nombre_natillera: nombreNatillera,
              nombre_socio: nombreSocio
            })
          }
        }
      }

      // Si no hay cuotas que crear, retornar
      if (cuotasACrear.length === 0) {
        return { success: true, message: 'No hay cuotas nuevas que generar', cuotasGeneradas: 0 }
      }

      console.log(`📋 Generando ${cuotasACrear.length} cuotas en una sola operación batch...`)

      // INSERTAR TODAS LAS CUOTAS EN UNA SOLA OPERACIÓN (sin parpadeos)
      const { data: cuotasInsertadas, error: insertError } = await supabase
        .from('cuotas')
        .insert(cuotasACrear)
        .select()

      if (insertError) throw insertError

      const cuotasGeneradas = cuotasInsertadas?.length || 0
      console.log(`✅ ${cuotasGeneradas} cuotas generadas exitosamente en batch`)

      return { 
        success: true, 
        message: `Se generaron ${cuotasGeneradas} cuotas para ${sociosSinCuota.length} socio(s)`, 
        cuotasGeneradas,
        sociosProcesados: sociosSinCuota.length
      }
    } catch (e) {
      error.value = e.message
      console.error('Error en generación de cuotas faltantes:', e)
      return { success: false, error: e.message }
    } finally {
      loading.value = false
      // Liberar el bloqueo para esta natillera/mes/año
      generandoCuotasPorNatillera.delete(claveOperacion)
    }
  }

  // Función para buscar cuota por código de comprobante
  async function buscarCuotaPorCodigo(natilleraId, codigo) {
    try {
      loading.value = true
      error.value = null

      // Obtener los IDs de socios_natillera de esta natillera
      const { data: sociosNatillera, error: sociosError } = await supabase
        .from('socios_natillera')
        .select('id')
        .eq('natillera_id', natilleraId)

      if (sociosError) throw sociosError

      if (!sociosNatillera || sociosNatillera.length === 0) {
        return { success: false, error: 'No hay socios en esta natillera' }
      }

      const socioNatilleraIds = sociosNatillera.map(s => s.id)

      // Primero buscar en cuotas actuales
      const { data: cuota, error: fetchError } = await supabase
        .from('cuotas')
        .select(`
          *,
          socio_natillera:socios_natillera(
            id,
            socio:socios(*)
          )
        `)
        .eq('codigo_comprobante', codigo.toUpperCase())
        .in('socio_natillera_id', socioNatilleraIds)
        .maybeSingle()

      if (fetchError) throw fetchError

      // Si se encuentra en cuotas actuales, retornar
      if (cuota) {
        return { success: true, data: cuota, esAntiguo: false }
      }

      // Si no se encuentra, buscar en historial
      try {
        const { data: historial, error: historialError } = await supabase
          .from('historial_comprobantes')
          .select(`
            *,
            cuota:cuotas!historial_comprobantes_cuota_id_fkey(
              *,
              socio_natillera:socios_natillera(
                id,
                socio:socios(*)
              )
            )
          `)
          .eq('codigo_comprobante_anterior', codigo.toUpperCase())
          .order('fecha_actualizacion', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (historialError && !historialError.message.includes('historial_comprobantes')) {
          throw historialError
        }

        // Si se encuentra en historial, obtener la cuota actualizada
        if (historial) {
          // Obtener la cuota actual usando el cuota_id del historial
          const { data: cuotaActual, error: cuotaError } = await supabase
            .from('cuotas')
            .select(`
              *,
              socio_natillera:socios_natillera(
                id,
                socio:socios(*)
              )
            `)
            .eq('id', historial.cuota_id)
            .maybeSingle()

          if (cuotaError) throw cuotaError

          if (cuotaActual) {
            return {
              success: true,
              data: cuotaActual,
              esAntiguo: true,
              historial: {
                codigoAnterior: historial.codigo_comprobante_anterior,
                codigoNuevo: historial.codigo_comprobante_nuevo,
                fechaActualizacion: historial.fecha_actualizacion,
                valorPagadoAnterior: historial.valor_pagado_anterior,
                valorPagadoNuevo: historial.valor_pagado_nuevo
              }
            }
          }
        }
      } catch (e) {
        // Si la tabla de historial no existe, continuar sin error
        if (!e.message || !e.message.includes('historial_comprobantes')) {
          console.warn('Error buscando en historial:', e.message)
        }
      }

      return { success: false, error: 'No se encontró ningún comprobante con ese código' }
    } catch (e) {
      error.value = e.message
      return { success: false, error: e.message }
    } finally {
      loading.value = false
    }
  }

  // Función para actualizar una cuota
  // Función para actualizar todas las cuotas pendientes/futuras de un socio cuando cambia valor_cuota_individual
  async function actualizarCuotasPorCambioValorCuota(socioNatilleraId, nuevoValorCuota) {
    try {
      console.log('🔄 Actualizando cuotas pendientes para socio_natillera:', socioNatilleraId)
      console.log('🔄 Nuevo valor de cuota:', nuevoValorCuota)

      // Obtener TODAS las cuotas del socio (incluyendo las pagadas)
      const { data: todasLasCuotas, error: fetchError } = await supabase
        .from('cuotas')
        .select('*')
        .eq('socio_natillera_id', socioNatilleraId)
        .order('fecha_limite', { ascending: true })

      if (fetchError) {
        console.error('❌ Error obteniendo cuotas:', fetchError)
        throw fetchError
      }

      if (!todasLasCuotas || todasLasCuotas.length === 0) {
        console.log('✅ No hay cuotas para actualizar')
        return { success: true, cuotasActualizadas: 0 }
      }

      console.log(`📋 Encontradas ${todasLasCuotas.length} cuotas totales para revisar`)

      // Convertir el nuevo valor a número
      const nuevoValorNum = Number(nuevoValorCuota)
      if (isNaN(nuevoValorNum)) {
        throw new Error('El nuevo valor de cuota debe ser un número válido')
      }

      // Actualizar TODAS las cuotas (pendientes y pagadas)
      const cuotasActualizadas = []
      for (const cuota of todasLasCuotas) {
        const valorPagadoActual = Number(cuota.valor_pagado || 0)
        const valorCuotaAnterior = Number(cuota.valor_cuota || 0)
        const estadoAnterior = cuota.estado
        const esPagada = estadoAnterior === 'pagada' || valorPagadoActual >= valorCuotaAnterior
        
        const datosActualizar = {
          valor_cuota: nuevoValorNum
        }

        // Preparar fecha actual para la anotación
        const fechaActual = new Date().toLocaleDateString('es-CO', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).replace(/\//g, '/')

        // CASO 1: Cuota pagada
        if (esPagada) {
          if (nuevoValorNum > valorPagadoActual) {
            // Nuevo valor es MAYOR: convertir a pago parcial, dejar diferencia como pendiente
            datosActualizar.estado = 'parcial'
            // Mantener el valor_pagado actual, solo cambiar el valor_cuota
            // La diferencia (nuevoValorNum - valorPagadoActual) queda como pendiente
            const diferencia = nuevoValorNum - valorPagadoActual
            const anotacion = `Cuota ajustada: Valor original $${valorCuotaAnterior.toLocaleString('es-CO')} → $${nuevoValorNum.toLocaleString('es-CO')}. Pendiente: $${diferencia.toLocaleString('es-CO')} (${fechaActual})`
            // Agregar anotación sin sobrescribir las anteriores
            datosActualizar.descripcion = cuota.descripcion 
              ? `${cuota.descripcion} | ${anotacion}`
              : anotacion
            console.log(`🔄 Cuota pagada ${cuota.id}: Convertida a parcial. Diferencia pendiente: $${diferencia.toLocaleString('es-CO')}`)
          } else if (nuevoValorNum < valorPagadoActual) {
            // Nuevo valor es MENOR: mantener como pagada pero agregar anotación
            datosActualizar.estado = 'pagada'
            const anotacion = `Ajuste de valor: Cuota original $${valorCuotaAnterior.toLocaleString('es-CO')} → $${nuevoValorNum.toLocaleString('es-CO')}. Pagado: $${valorPagadoActual.toLocaleString('es-CO')} (${fechaActual})`
            // Agregar anotación sin sobrescribir las anteriores
            datosActualizar.descripcion = cuota.descripcion 
              ? `${cuota.descripcion} | ${anotacion}`
              : anotacion
            console.log(`🔄 Cuota pagada ${cuota.id}: Mantenida como pagada con anotación`)
          } else {
            // Nuevo valor es IGUAL: mantener como pagada, sin cambios
            datosActualizar.estado = 'pagada'
            console.log(`🔄 Cuota pagada ${cuota.id}: Sin cambios (valor igual)`)
          }
        } 
        // CASO 2: Cuota pendiente/parcial
        else {
          // Crear anotación para cuotas pendientes/parciales
          let anotacion = null
          if (valorCuotaAnterior !== nuevoValorNum) {
            // Solo crear anotación si el valor realmente cambió
            if (valorPagadoActual > 0) {
              // Tiene pago parcial
              const pendiente = nuevoValorNum - valorPagadoActual
              anotacion = `Ajuste de valor: Cuota original $${valorCuotaAnterior.toLocaleString('es-CO')} → $${nuevoValorNum.toLocaleString('es-CO')}. Pagado: $${valorPagadoActual.toLocaleString('es-CO')}, Pendiente: $${pendiente.toLocaleString('es-CO')} (${fechaActual})`
            } else {
              // Sin pagos
              anotacion = `Ajuste de valor: Cuota original $${valorCuotaAnterior.toLocaleString('es-CO')} → $${nuevoValorNum.toLocaleString('es-CO')} (${fechaActual})`
            }
          }

          if (valorPagadoActual > nuevoValorNum) {
            // Si ya pagó más que el nuevo valor, ajustar el valor_pagado al nuevo valor
            datosActualizar.valor_pagado = nuevoValorNum
            datosActualizar.estado = 'pagada'
            if (!cuota.fecha_pago) {
              datosActualizar.fecha_pago = new Date().toISOString()
            }
          } else if (valorPagadoActual === nuevoValorNum && nuevoValorNum > 0) {
            // Si el valor pagado es igual al nuevo valor, marcar como pagada
            datosActualizar.estado = 'pagada'
            if (!cuota.fecha_pago) {
              datosActualizar.fecha_pago = new Date().toISOString()
            }
          } else if (valorPagadoActual > 0 && valorPagadoActual < nuevoValorNum) {
            // Si tiene un pago parcial menor al nuevo valor, mantener el pago parcial
            datosActualizar.estado = 'parcial'
          } else {
            // Sin pagos, solo actualizar el valor
            datosActualizar.estado = 'pendiente'
          }

          // Agregar anotación si existe y el valor cambió
          if (anotacion) {
            datosActualizar.descripcion = cuota.descripcion 
              ? `${cuota.descripcion} | ${anotacion}`
              : anotacion
            console.log(`🔄 Cuota pendiente/parcial ${cuota.id}: Agregada anotación de ajuste`)
          }
        }

        console.log(`🔄 Actualizando cuota ${cuota.id}:`, {
          valorAnterior: valorCuotaAnterior,
          valorNuevo: nuevoValorNum,
          valorPagado: valorPagadoActual,
          estadoAnterior: estadoAnterior,
          esPagada: esPagada,
          datosActualizar
        })

        const { error: updateError } = await supabase
          .from('cuotas')
          .update(datosActualizar)
          .eq('id', cuota.id)

        if (updateError) {
          console.error(`❌ Error actualizando cuota ${cuota.id}:`, updateError)
          continue // Continuar con la siguiente cuota aunque falle una
        }

        cuotasActualizadas.push(cuota.id)
        console.log(`✅ Cuota ${cuota.id} actualizada correctamente`)
      }

      console.log(`✅ Total: ${cuotasActualizadas.length} cuotas actualizadas de ${todasLasCuotas.length} totales`)

      // Actualizar las cuotas en el store local
      cuotas.value.forEach(cuota => {
        if (cuota.socio_natillera_id === socioNatilleraId && cuotasActualizadas.includes(cuota.id)) {
          const cuotaActualizada = todasLasCuotas.find(c => c.id === cuota.id)
          if (cuotaActualizada) {
            // Actualizar el valor en la cuota local
            cuota.valor_cuota = nuevoValorNum
            const valorPagado = Number(cuota.valor_pagado || 0)
            const valorCuotaAnterior = Number(cuota.valor_cuota || 0)
            const esPagada = cuota.estado === 'pagada' || valorPagado >= valorCuotaAnterior
            
            // Ajustar según el caso
            if (esPagada) {
              if (nuevoValorNum > valorPagado) {
                // Convertir a parcial
                cuota.estado = 'parcial'
                // Mantener valor_pagado, solo actualizar valor_cuota
              } else if (nuevoValorNum < valorPagado) {
                // Mantener como pagada con anotación
                cuota.estado = 'pagada'
              }
              // Actualizar descripción si existe
              if (cuotaActualizada.descripcion) {
                cuota.descripcion = cuotaActualizada.descripcion
              }
            } else {
              // Cuota pendiente/parcial
              if (valorPagado > nuevoValorNum) {
                cuota.valor_pagado = nuevoValorNum
                cuota.estado = 'pagada'
              } else if (valorPagado === nuevoValorNum && nuevoValorNum > 0) {
                cuota.estado = 'pagada'
              } else if (valorPagado > 0 && valorPagado < nuevoValorNum) {
                cuota.estado = 'parcial'
              } else {
                cuota.estado = 'pendiente'
              }
            }
          }
        }
      })

      return { success: true, cuotasActualizadas: cuotasActualizadas.length }
    } catch (e) {
      console.error('❌ Error actualizando cuotas por cambio de valor:', e)
      return { success: false, error: e.message, cuotasActualizadas: 0 }
    }
  }

  async function actualizarCuota(cuotaId, datos) {
    try {
      loading.value = true
      error.value = null

      // Obtener datos anteriores para auditoría
      const { data: datosAnteriores } = await supabase
        .from('cuotas')
        .select('*')
        .eq('id', cuotaId)
        .single()

      const { data, error: updateError } = await supabase
        .from('cuotas')
        .update(datos)
        .eq('id', cuotaId)
        .select('*')
        .single()

      if (updateError) throw updateError

      // Actualizar en el array local
      const index = cuotas.value.findIndex(c => c.id === cuotaId)
      if (index !== -1) {
        // Mantener la información del socio_natillera si existe
        const cuotaOriginal = cuotas.value[index]
        cuotas.value[index] = {
          ...data,
          socio_natillera: cuotaOriginal.socio_natillera
        }
      }

      // Registrar auditoría
      const auditoria = useAuditoria()
      
      // Obtener natillera_id y nombre del socio desde la cuota
      const { data: socioNatillera } = await supabase
        .from('socios_natillera')
        .select('natillera_id, socio:socios(nombre)')
        .eq('id', datosAnteriores?.socio_natillera_id || data.socio_natillera_id)
        .single()
      
      const nombreSocio = socioNatillera?.socio?.nombre || 'Socio desconocido'
      
      // Asegurar que los IDs sean strings válidos
      const cuotaIdStr = typeof cuotaId === 'string' ? cuotaId : String(cuotaId || '')
      const natilleraIdStr = socioNatillera?.natillera_id ? String(socioNatillera.natillera_id) : null
      
      // Generar descripción con el nombre del socio (en segundo plano)
      registrarAuditoriaEnSegundoPlano(auditoria.registrarActualizacion(
        'cuota',
        cuotaIdStr,
        `Se actualizó cuota de ${nombreSocio}`,
        datosAnteriores,
        data,
        natilleraIdStr,
        { 
          campos_modificados: Object.keys(datos),
          socio_nombre: nombreSocio,
          socio_natillera_id: datosAnteriores?.socio_natillera_id || data.socio_natillera_id
        }
      ))

      return { success: true, data }
    } catch (e) {
      error.value = e.message
      console.error('Error actualizando cuota:', e)
      return { success: false, error: e.message }
    } finally {
      loading.value = false
    }
  }

  // ========================================================
  // FUNCIÓN OPTIMIZADA: Genera todas las cuotas del período en un solo batch
  // Esta función es ~10x más rápida que generar cuota por cuota
  // ========================================================
  async function generarCuotasBatchParaSocio(natilleraId, socioNatilleraId, valorCuota, periodicidad, natilleraParam) {
    const tiempoInicio = performance.now()
    
    try {
      console.log('🚀 GENERACIÓN BATCH DE CUOTAS - Inicio')
      console.log('📋 Parámetros recibidos:', {
        natilleraId,
        socioNatilleraId,
        valorCuota,
        periodicidad,
        natilleraParam: natilleraParam ? 'presente' : 'NULL'
      })
      
      if (!socioNatilleraId) {
        console.error('❌ socioNatilleraId es null o undefined')
        return { success: false, error: 'ID del socio no válido', cuotasGeneradas: 0 }
      }
      
      // IMPORTANTE: Obtener datos frescos de la natillera directamente de la BD
      // para asegurar que tenemos todos los campos necesarios, especialmente el nombre
      let natillera = natilleraParam
      
      // Si no hay natillera o le faltan campos importantes, obtenerla desde BD
      // También verificar que tenga el nombre para asegurar que se guarde en las cuotas
      if (!natillera || !natillera.mes_inicio || !natillera.mes_fin || !natillera.nombre) {
        console.log('📡 Obteniendo datos de natillera desde BD...')
        const { data: natilleraDB, error: natilleraError } = await supabase
          .from('natilleras')
          .select('id, nombre, mes_inicio, mes_fin, anio, anio_inicio, reglas_multas')
          .eq('id', natilleraId)
          .single()
        
        if (natilleraError || !natilleraDB) {
          console.error('❌ Error obteniendo natillera:', natilleraError)
          return { success: false, error: 'No se pudo obtener la configuración de la natillera', cuotasGeneradas: 0 }
        }
        
        natillera = natilleraDB
        console.log('✅ Natillera obtenida de BD:', natillera)
      }
      
      console.log('📋 Datos de natillera:', {
        id: natillera.id,
        nombre: natillera.nombre,
        mes_inicio: natillera.mes_inicio,
        mes_fin: natillera.mes_fin,
        anio: natillera.anio,
        anio_inicio: natillera.anio_inicio,
        reglas_multas: natillera.reglas_multas
      })
      
      // Obtener el nombre del socio
      const { data: socioNatillera, error: socioError } = await supabase
        .from('socios_natillera')
        .select('socio:socios(id, nombre, avatar_seed, avatar_style)')
        .eq('id', socioNatilleraId)
        .single()
      
      if (socioError) {
        console.error('⚠️ Error obteniendo nombre del socio:', socioError)
      }
      
      const nombreSocio = socioNatillera?.socio?.nombre || ''
      
      // Obtener configuración de días de gracia
      const reglasMultas = natillera.reglas_multas || {}
      const diasGracia = reglasMultas.dias_gracia || 3
      
      // Calcular el período de la natillera
      const mesInicio = natillera.mes_inicio || 1
      const anioInicio = natillera.anio_inicio || natillera.anio || new Date().getFullYear()
      const mesFin = natillera.mes_fin || 11
      const anioFin = natillera.anio || new Date().getFullYear()
      
      console.log('📅 Período calculado:', { mesInicio, mesFin, anioInicio, anioFin })
      
      // Generar lista de meses del período
      const mesesDelPeriodo = []
      
      if (anioInicio === anioFin) {
        for (let mes = mesInicio; mes <= mesFin; mes++) {
          mesesDelPeriodo.push({ mes, anio: anioInicio })
        }
      } else {
        // Período que cruza años
        for (let mes = mesInicio; mes <= 12; mes++) {
          mesesDelPeriodo.push({ mes, anio: anioInicio })
        }
        for (let anio = anioInicio + 1; anio < anioFin; anio++) {
          for (let mes = 1; mes <= 12; mes++) {
            mesesDelPeriodo.push({ mes, anio })
          }
        }
        for (let mes = 1; mes <= mesFin; mes++) {
          mesesDelPeriodo.push({ mes, anio: anioFin })
        }
      }
      
      console.log(`📅 Meses del período: ${mesesDelPeriodo.length}`, mesesDelPeriodo)
      
      // Si no hay meses, retornar error
      if (mesesDelPeriodo.length === 0) {
        console.error('❌ No hay meses en el período. Verificar mes_inicio y mes_fin')
        return { success: false, error: 'No hay meses válidos en el período de la natillera', cuotasGeneradas: 0 }
      }
      
      // Helper para día límite segunda quincena/mensual: 30, o 28/29 en febrero
      const obtenerDiaLimite = (mes, anio) => (mes === 2 ? new Date(anio, 2, 0).getDate() : 30)
      
      // Helper para formatear fecha
      const formatearFecha = (anio, mes, dia) => {
        return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
      }
      
      // Helper para calcular fecha con días de gracia (mes efectivo termina en día 30 o 28/29 feb)
      const calcularFechaConDiasGracia = (anio, mes, dia, dias) => {
        const diasEnMes = obtenerDiaLimite(mes, anio)
        let diaResultado = dia + dias
        let mesFinal = mes
        let anioFinal = anio
        
        if (diaResultado > diasEnMes) {
          diaResultado = diaResultado - diasEnMes
          mesFinal = mes + 1
          if (mesFinal > 12) {
            mesFinal = 1
            anioFinal = anio + 1
          }
        }
        return formatearFecha(anioFinal, mesFinal, diaResultado)
      }
      
      // Calcular estado inicial basado en fecha
      const fechaActual = new Date()
      fechaActual.setHours(0, 0, 0, 0)
      
      const calcularEstado = (fechaVencimientoStr, fechaLimiteStr) => {
        const [yV, mV, dV] = fechaVencimientoStr.split('-').map(Number)
        const fechaVencimiento = new Date(yV, mV - 1, dV)
        
        const [yL, mL, dL] = fechaLimiteStr.split('-').map(Number)
        const fechaLimite = new Date(yL, mL - 1, dL)
        
        if (fechaActual > fechaVencimiento) return 'mora'
        if (fechaActual >= fechaLimite) return 'pendiente'
        return 'programada'
      }
      
      // Generar todos los registros de cuotas en memoria
      const cuotasAInsertar = []
      const esQuincenal = periodicidad === 'quincenal'
      
      for (const { mes, anio } of mesesDelPeriodo) {
        const ultimoDia = obtenerDiaLimite(mes, anio)
        
        if (esQuincenal) {
          // Primera quincena
          const fechaLimiteQ1 = formatearFecha(anio, mes, 15)
          const fechaVencimientoQ1 = calcularFechaConDiasGracia(anio, mes, 15, diasGracia)
          
          // Obtener nombre del mes para descripción
          const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                         'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
          const mesLabel = meses[mes - 1]
          
          cuotasAInsertar.push({
            socio_natillera_id: socioNatilleraId,
            mes,
            anio,
            quincena: 1,
            valor_cuota: valorCuota,
            valor_pagado: 0,
            fecha_limite: fechaLimiteQ1,
            fecha_vencimiento: fechaVencimientoQ1,
            estado: calcularEstado(fechaVencimientoQ1, fechaLimiteQ1),
            descripcion: `${mesLabel} - 1ra Quincena`,
            nombre_natillera: natillera.nombre || '',
            nombre_socio: nombreSocio
          })
          
          // Segunda quincena
          const fechaLimiteQ2 = formatearFecha(anio, mes, ultimoDia)
          const fechaVencimientoQ2 = calcularFechaConDiasGracia(anio, mes, ultimoDia, diasGracia)
          
          cuotasAInsertar.push({
            socio_natillera_id: socioNatilleraId,
            mes,
            anio,
            quincena: 2,
            valor_cuota: valorCuota,
            valor_pagado: 0,
            fecha_limite: fechaLimiteQ2,
            fecha_vencimiento: fechaVencimientoQ2,
            estado: calcularEstado(fechaVencimientoQ2, fechaLimiteQ2),
            descripcion: `${mesLabel} - 2da Quincena`,
            nombre_natillera: natillera.nombre || '',
            nombre_socio: nombreSocio
          })
        } else {
          // Mensual
          const fechaLimite = formatearFecha(anio, mes, ultimoDia)
          const fechaVencimiento = calcularFechaConDiasGracia(anio, mes, ultimoDia, diasGracia)
          
          // Obtener nombre del mes para descripción
          const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                         'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
          const mesLabel = meses[mes - 1]
          
          cuotasAInsertar.push({
            socio_natillera_id: socioNatilleraId,
            mes,
            anio,
            quincena: null,
            valor_cuota: valorCuota,
            valor_pagado: 0,
            fecha_limite: fechaLimite,
            fecha_vencimiento: fechaVencimiento,
            estado: calcularEstado(fechaVencimiento, fechaLimite),
            descripcion: `Cuota ${mesLabel}`,
            nombre_natillera: natillera.nombre || '',
            nombre_socio: nombreSocio
          })
        }
      }
      
      console.log(`📝 Cuotas a insertar: ${cuotasAInsertar.length}`)
      if (cuotasAInsertar.length > 0) {
        console.log('📝 Ejemplo de cuota:', cuotasAInsertar[0])
      }
      
      // Si no hay cuotas a insertar, retornar
      if (cuotasAInsertar.length === 0) {
        console.error('❌ No hay cuotas para insertar')
        return { success: false, error: 'No se generaron cuotas', cuotasGeneradas: 0 }
      }
      
      // Verificar primero si ya existen cuotas para este socio
      const { data: cuotasExistentes, error: checkError } = await supabase
        .from('cuotas')
        .select('id')
        .eq('socio_natillera_id', socioNatilleraId)
        .limit(1)
      
      if (checkError) {
        console.error('❌ Error verificando cuotas existentes:', checkError)
      }
      
      if (cuotasExistentes && cuotasExistentes.length > 0) {
        console.log('⚠️ Ya existen cuotas para este socio, no se generarán nuevas')
        return { success: true, cuotasGeneradas: 0, mensaje: 'El socio ya tiene cuotas generadas' }
      }
      
      console.log('📤 Iniciando inserción batch...')
      
      // Insertar todas las cuotas de una vez (BATCH INSERT)
      const { data: cuotasInsertadas, error: insertError } = await supabase
        .from('cuotas')
        .insert(cuotasAInsertar)
        .select('id')
      
      if (insertError) {
        console.error('❌ Error en batch insert:', insertError)
        console.error('❌ Código de error:', insertError.code)
        console.error('❌ Mensaje:', insertError.message)
        console.error('❌ Detalles:', insertError.details)
        throw insertError
      }
      
      console.log('✅ Inserción exitosa:', cuotasInsertadas)
      
      const tiempoFin = performance.now()
      console.log(`✅ GENERACIÓN BATCH COMPLETADA en ${(tiempoFin - tiempoInicio).toFixed(0)}ms`)
      console.log(`📊 Cuotas generadas: ${cuotasInsertadas?.length || cuotasAInsertar.length}`)
      
      return {
        success: true,
        cuotasGeneradas: cuotasInsertadas?.length || cuotasAInsertar.length,
        tiempoMs: tiempoFin - tiempoInicio
      }
      
    } catch (e) {
      console.error('❌ Error en generación batch:', e)
      return { success: false, error: e.message, cuotasGeneradas: 0 }
    }
  }

  // Función para eliminar todas las cuotas de un socio (usado cuando cambia la periodicidad)
  // OPTIMIZADO: Obtiene natillera_id desde socios_natillera, luego elimina cuotas
  async function eliminarTodasLasCuotasSocio(socioNatilleraId) {
    try {
      console.log('🗑️ Eliminando todas las cuotas del socio:', socioNatilleraId)
      
      // OPTIMIZACIÓN: Obtener natillera_id desde socios_natillera (la tabla cuotas no tiene natillera_id directamente)
      const { data: socioNatillera, error: fetchError } = await supabase
        .from('socios_natillera')
        .select('natillera_id')
        .eq('id', socioNatilleraId)
        .maybeSingle()

      if (fetchError) {
        console.error('Error obteniendo datos de socio_natillera:', fetchError)
        throw fetchError
      }

      const natilleraIdParaAuditoria = socioNatillera?.natillera_id || null

      // Verificar si hay cuotas antes de intentar eliminarlas
      const { count: cantidadCuotas, error: countError } = await supabase
        .from('cuotas')
        .select('*', { count: 'exact', head: true })
        .eq('socio_natillera_id', socioNatilleraId)

      if (countError && countError.code !== 'PGRST116') { // PGRST116 = no rows
        console.error('Error contando cuotas:', countError)
        throw countError
      }

      if (!cantidadCuotas || cantidadCuotas === 0) {
        console.log('ℹ️ No hay cuotas para eliminar')
        return { success: true, cuotasEliminadas: 0 }
      }

      // Eliminar todas las cuotas del socio (operación rápida)
      const { error: deleteError } = await supabase
        .from('cuotas')
        .delete()
        .eq('socio_natillera_id', socioNatilleraId)

      if (deleteError) {
        console.error('Error eliminando cuotas:', deleteError)
        throw deleteError
      }

      console.log(`✅ ${cantidadCuotas} cuota(s) eliminada(s) exitosamente`)

      // Registrar auditoría de eliminación (en segundo plano, con datos mínimos)
      const auditoria = useAuditoria()
      registrarAuditoriaEnSegundoPlano(auditoria.registrarEliminacion(
        'cuota',
        null,
        `Se eliminaron ${cantidadCuotas} cuota(s) del socio por cambio de periodicidad`,
        {
          total_eliminadas: cantidadCuotas,
          razon: 'cambio_periodicidad'
        },
        natilleraIdParaAuditoria,
        {
          accion: 'eliminacion_por_cambio_periodicidad',
          socio_natillera_id: socioNatilleraId
        }
      ))

      return { success: true, cuotasEliminadas: cantidadCuotas }
    } catch (e) {
      console.error('Error eliminando cuotas del socio:', e)
      return { success: false, error: e.message, cuotasEliminadas: 0 }
    }
  }

  // Poner a 0 valor_multa, valor_multa_base y valor_multa_intereses de todas las cuotas
  // (mora/pendiente/parcial) de una natillera. Se llama cuando se desactivan las sanciones.
  async function limpiarSancionesNatillera(natilleraId) {
    try {
      const { data: sociosNatillera, error: sociosError } = await supabase
        .from('socios_natillera')
        .select('id')
        .eq('natillera_id', natilleraId)

      if (sociosError) throw sociosError
      if (!sociosNatillera?.length) return { success: true, actualizadas: 0 }

      const socioNatilleraIds = sociosNatillera.map(s => s.id)

      const { data: actualizadas, error: updateError } = await supabase
        .from('cuotas')
        .update({
          valor_multa: 0,
          valor_multa_base: 0,
          valor_multa_intereses: 0
        })
        .in('socio_natillera_id', socioNatilleraIds)
        .in('estado', ['mora', 'pendiente', 'parcial'])
        .select('id')

      if (updateError) throw updateError

      const cantidad = actualizadas?.length ?? 0
      // La limpieza escribe directamente en BD: descartar el memo del cálculo anterior para
      // que el próximo recálculo parta del estado real y no del anterior a la limpieza.
      invalidarMemoSanciones()
      if (cantidad > 0) {
        console.log(`📋 [Sanciones] Limpieza al desactivar: ${cantidad} cuota(s) de natillera ${natilleraId}`)
        const primeraCuota = actualizadas[0]
        const algunaCuota = cuotas.value.find(c => c.id === primeraCuota?.id)
        if (algunaCuota) {
          const idsActualizados = new Set((actualizadas || []).map(c => c.id))
          cuotas.value.forEach(c => {
            if (idsActualizados.has(c.id)) {
              c.valor_multa = 0
              c.valor_multa_base = 0
              c.valor_multa_intereses = 0
            }
          })
        }
      }

      return { success: true, actualizadas: cantidad }
    } catch (e) {
      console.error('Error limpiando sanciones de natillera:', e)
      return { success: false, error: e.message, actualizadas: 0 }
    }
  }


  /**
   * Natillera dueña de una cuota. La cuota no la guarda; se resuelve por su socio_natillera.
   * @returns {Promise<string|null>}
   */
  async function obtenerNatilleraDeCuota(cuotaActual, natilleraIdSugerida = null) {
    if (natilleraIdSugerida) return String(natilleraIdSugerida)
    if (!cuotaActual?.socio_natillera_id) return null
    try {
      const { data } = await supabase
        .from('socios_natillera').select('natillera_id').eq('id', cuotaActual.socio_natillera_id).single()
      return data?.natillera_id ? String(data.natillera_id) : null
    } catch (e) {
      return null
    }
  }

  /**
   * Filas ABIERTAS (sin fecha_cierre) de utilidad de un `tipo` de una natillera, ordenadas por
   * prioridad para descontar: primero la de la misma forma de pago que el pago que se revierte,
   * después la que no tiene forma de pago y por último el resto.
   *
   * El registro del pago crea la fila con `forma_pago` solo cuando el tipo de pago era uno de los
   * tres válidos, mientras que el historial de la transacción siempre guarda algo (por defecto
   * 'efectivo'); por eso no basta con buscar la coincidencia exacta.
   *
   * @param {string} tipo - tipo de utilidad ('sanciones', 'bingo', 'venta', 'evento', 'otro'...)
   * @returns {Promise<{filas: Array, cerradas: number, error: string|null}>}
   */
  async function getUtilidadesAbiertasPorTipo(natilleraId, formaPago, tipo = 'sanciones') {
    if (!natilleraId) return { filas: [], cerradas: 0, error: 'natillera no identificada' }
    const abiertas = (columnas) => supabase
      .from('utilidades_clasificadas')
      .select(columnas)
      .eq('natillera_id', natilleraId)
      .eq('tipo', tipo)
      .is('fecha_cierre', null)

    let conFormaPago = true
    // La columna forma_pago puede no existir en entornos antiguos: degradar sin romper.
    let res = await abiertas('id, monto, forma_pago')
    if (res.error) {
      conFormaPago = false
      res = await abiertas('id, monto')
    }
    if (res.error) return { filas: [], cerradas: 0, error: res.error.message }
    let filas = res.data || []

    const prioridad = (fila) => {
      if (!conFormaPago) return 2
      if (fila.forma_pago === formaPago) return 0
      if (fila.forma_pago == null) return 1
      return 2
    }
    filas = filas
      .filter(f => (Number(f.monto) || 0) > 0)
      .sort((a, b) => prioridad(a) - prioridad(b) || (Number(b.monto) || 0) - (Number(a.monto) || 0))

    // Solo se consultan las cerradas para poder explicar por qué no hay de dónde descontar.
    let cerradas = 0
    if (filas.length === 0) {
      const resCerradas = await supabase
        .from('utilidades_clasificadas')
        .select('id')
        .eq('natillera_id', natilleraId)
        .eq('tipo', tipo)
        .not('fecha_cierre', 'is', null)
      cerradas = (resCerradas.data || []).length
    }

    return { filas, cerradas, error: null }
  }

  /** Compatibilidad: utilidades abiertas del tipo 'sanciones'. */
  function getUtilidadesSancionAbiertas(natilleraId, formaPago) {
    return getUtilidadesAbiertasPorTipo(natilleraId, formaPago, 'sanciones')
  }

  /**
   * Tipo de utilidad al que suma una actividad cuando se cobra desde una cuota.
   *
   * `registrarPagosActividades` (Cuotas.vue) suma lo cobrado a `utilidades_clasificadas` con el
   * tipo de la actividad, salvo las rifas: esas van por su propio camino (ver `reversionRifa`).
   *
   * @returns {string|null} tipo de utilidad, o null si la actividad no suma utilidad al cobrarse
   */
  function tipoUtilidadDeActividad(tipoActividad) {
    const t = String(tipoActividad || 'otro').toLowerCase()
    const tipoUtilidad = t === 'rifa' ? 'rifas' : t
    return tipoUtilidad === 'rifas' ? null : tipoUtilidad
  }

  /*
   * Un pago a una rifa YA liquidada le suma a sus totales (ingresos, utilidad y su fila de
   * utilidad: `aplicarRecaudoRifaLiquidada`). Al eliminar ese pago desde Cuotas no se le
   * restaba, y la rifa quedaba con un recaudo que nadie pagó (caso real: dos rifas mensuales
   * con $586.361 y $587.341 de recaudo cuando entró $560.000 y $576.016).
   *
   * Devuelve lo que hay que restarle, por forma de pago y en negativo, o null si la fila no es
   * de una rifa. Si la rifa no está liquidada, `aplicarRecaudoRifaLiquidada` no hace nada.
   * Recibe la fila ANTES de actualizarla: el mixto se parte con su proporción de entonces.
   */
  function reversionRifa(fila, valor, formaPago) {
    const actividadId = fila?.actividad?.id
    if (!actividadId || valor <= 0 || String(fila.actividad.tipo || '').toLowerCase() !== 'rifa') return null
    if (formaPago === 'efectivo') return { actividadId, efectivo: -valor }
    if (formaPago === 'transferencia') return { actividadId, transferencia: -valor }
    const ef = Number(fila.valor_pagado_efectivo) || 0
    const tr = Number(fila.valor_pagado_transferencia) || 0
    const quitarEf = ef + tr > 0 ? Math.round(valor * (ef / (ef + tr))) : valor
    return { actividadId, efectivo: -quitarEf, transferencia: -(valor - quitarEf) }
  }

  async function revertirRifasLiquidadas(lista, problemas) {
    for (const { actividadId, ...montos } of lista) {
      const res = await aplicarRecaudoRifaLiquidada(actividadId, montos)
      problemas.push(...(res?.problemas || []))
    }
  }

  /**
   * Devuelve `monto` al fondo descontándolo de las filas ABIERTAS de utilidad de ese `tipo`.
   *
   * Se usa al eliminar un pago: lo que el pago sumó a utilidades (sanción cobrada, actividades
   * cobradas) tiene que salir de ahí, o el cierre reparte dinero que ya nadie pagó. El descuento
   * es en cascada y nunca deja un monto negativo. No aborta la reversión: los fallos se devuelven
   * en `problemas` para que la UI los muestre.
   *
   * @returns {Promise<{descontado: number, problemas: string[]}>}
   */
  /**
   * Suma utilidad de un tipo al ciclo abierto, con el mismo criterio que el cobro de una
   * actividad desde la cuota: una fila por natillera + tipo + forma de pago sin cerrar.
   * Lo usa el cobro directo de actividades (Actividades → `useRegistrarPagoActividad`).
   *
   * @returns {Promise<{sumado: number, problemas: string[]}>}
   */
  async function sumarUtilidadPorTipo(natilleraId, tipo, formaPago, monto, descripcion = null) {
    const resultado = { sumado: 0, problemas: [] }
    const valor = Math.max(0, Number(monto) || 0)
    if (valor <= 0) return resultado
    if (!natilleraId || !tipo) {
      resultado.problemas.push(`No se pudo identificar la natillera: la utilidad de ${tipo || 'la actividad'} no quedó registrada en el fondo`)
      return resultado
    }

    const texto = descripcion || `Utilidad de ${tipo}`
    try {
      let consulta = supabase
        .from('utilidades_clasificadas')
        .select('id, monto')
        .eq('natillera_id', natilleraId)
        .eq('tipo', tipo)
        .is('fecha_cierre', null)
      consulta = formaPago != null ? consulta.eq('forma_pago', formaPago) : consulta.is('forma_pago', null)
      const { data: existente } = await consulta.maybeSingle()

      if (existente) {
        // Se pide el resultado: con RLS y sin política de UPDATE, PostgREST responde «ok»
        // sin tocar nada y la utilidad se daría por registrada.
        const { data: filas, error } = await supabase
          .from('utilidades_clasificadas')
          .update({
            monto: (parseFloat(existente.monto) || 0) + valor,
            descripcion: texto,
            updated_at: new Date().toISOString()
          })
          .eq('id', existente.id)
          .select('id')
        if (error) throw error
        if ((filas || []).length === 0) throw new Error('sin permisos sobre la utilidad')
      } else {
        const insertar = {
          natillera_id: natilleraId,
          tipo,
          monto: valor,
          fecha_cierre: null,
          descripcion: texto,
          detalles: {}
        }
        if (formaPago != null) insertar.forma_pago = formaPago
        const { error } = await supabase.from('utilidades_clasificadas').insert(insertar)
        if (error) throw error
      }
      resultado.sumado = valor
    } catch (e) {
      resultado.problemas.push(`El pago quedó registrado, pero la utilidad de ${tipo} no: ${e.message}`)
    }
    return resultado
  }

  async function descontarUtilidadPorTipo(natilleraId, tipo, formaPago, monto, etiqueta = null) {
    const resultado = { descontado: 0, problemas: [] }
    const objetivo = Math.max(0, Number(monto) || 0)
    if (objetivo <= 0) return resultado
    const nombre = etiqueta || tipo
    if (!natilleraId) {
      resultado.problemas.push(`No se pudo identificar la natillera: la utilidad de ${nombre} sigue contada en el fondo`)
      return resultado
    }

    const { filas, cerradas, error: errUtil } = await getUtilidadesAbiertasPorTipo(natilleraId, formaPago, tipo)
    if (errUtil) {
      resultado.problemas.push(`Utilidad de ${nombre}: ${errUtil}`)
      return resultado
    }
    if (filas.length === 0) {
      // Sin filas abiertas y sin cierres: la natillera nunca registró utilidad de ese tipo, así
      // que no hay nada que devolver. No es un fallo de la reversión y no se reporta como tal.
      if (cerradas > 0) {
        resultado.problemas.push(`La utilidad de ${nombre} de este pago pertenece a un ciclo ya liquidado y no se pudo devolver`)
      }
      return resultado
    }

    let restante = objetivo
    for (const fila of filas) {
      if (restante <= 0) break
      const montoActual = Number(fila.monto) || 0
      const quitar = Math.min(montoActual, restante)
      if (quitar <= 0) continue
      const { error: eUtil } = await supabase
        .from('utilidades_clasificadas')
        .update({ monto: montoActual - quitar, updated_at: new Date().toISOString() })
        .eq('id', fila.id)
      if (eUtil) {
        resultado.problemas.push(`Utilidad de ${nombre}: ${eUtil.message}`)
        break
      }
      restante -= quitar
      resultado.descontado += quitar
    }
    if (restante > 0) {
      resultado.problemas.push(`Quedaron $${restante.toLocaleString('es-CO')} de ${nombre} contados como utilidad: revisa las utilidades del fondo`)
    }
    return resultado
  }

  /**
   * Abonos a préstamo nacidos de una cuota que NO guardan el enlace a la transacción (pagos
   * anteriores a la migración 019, o registrados cuando el insert del historial aún no había
   * devuelto su id).
   *
   * Se acotan por préstamo, origen y DÍA del pago: sin ese cerco solo quedaría adivinar por monto
   * sobre todo el historial del préstamo. Devuelve los candidatos; quien llama decide cuál borrar.
   *
   * @returns {Promise<Array<{id, prestamo_id, valor, numeros_cuota}>>}
   */
  async function buscarAbonosPrestamoSinEnlace(prestamoIds, fechaPago) {
    const ids = [...new Set((prestamoIds || []).filter(Boolean).map(String))]
    if (ids.length === 0 || !fechaPago) return []
    const dia = String(fechaPago).slice(0, 10)
    const consultar = (columnas) => supabase
      .from('pagos_prestamo')
      .select(columnas)
      .in('prestamo_id', ids)
      .eq('origen', 'cuota_natillera')
      .gte('fecha', `${dia}T00:00:00`)
      .lte('fecha', `${dia}T23:59:59.999`)

    // La columna de enlace puede no existir (migración 019 sin aplicar): degradar sin romper.
    let res = await consultar('id, prestamo_id, valor, numeros_cuota, historial_pago_cuota_id, mora_cobrada')
    if (res.error) res = await consultar('id, prestamo_id, valor, numeros_cuota')
    if (res.error) return []
    // Nunca tocar un abono que ya pertenece a OTRA transacción.
    return (res.data || []).filter(a => !a.historial_pago_cuota_id)
  }

  /**
   * Actividades candidatas a revertir en un pago que NO dejó transacción.
   *
   * OJO: `socios_actividad.codigo_comprobante` NO es el de la cuota — al cobrar una actividad
   * desde una cuota se genera un código propio para la actividad —, así que emparejar por ese
   * código no encuentra nada. El único cerco fiable que queda es el socio y el DÍA del pago.
   *
   * @returns {Promise<{candidatas: Array, mismoDia: boolean}>} `mismoDia` indica si se pudo
   *   acotar por la fecha del pago; si no, la selección es por recencia y hay que avisarlo.
   */
  async function buscarActividadesPagoDirecto(cuota) {
    if (!cuota?.socio_natillera_id) return { candidatas: [], mismoDia: false }
    const { data, error } = await supabase
      .from('socios_actividad')
      .select('id, valor_pagado, valor_asignado, valor_pagado_efectivo, valor_pagado_transferencia, codigo_comprobante, fecha_pago, actividad:actividades(id, descripcion, tipo)')
      .eq('socio_natillera_id', cuota.socio_natillera_id)
      .gt('valor_pagado', 0)
      .order('fecha_pago', { ascending: false })
    if (error) return { candidatas: [], mismoDia: false }

    const filas = data || []
    const dia = cuota.fecha_pago ? String(cuota.fecha_pago).slice(0, 10) : null
    const delDia = dia ? filas.filter(f => String(f.fecha_pago || '').slice(0, 10) === dia) : []
    return delDia.length > 0 ? { candidatas: delDia, mismoDia: true } : { candidatas: filas, mismoDia: false }
  }

  /** Abonos a préstamo candidatos a revertir en un pago que NO dejó transacción. */
  async function buscarAbonosPagoDirecto(cuota) {
    if (!cuota?.socio_natillera_id || !cuota.fecha_pago) return []
    const { data: prestamos } = await supabase
      .from('prestamos').select('id').eq('socio_natillera_id', cuota.socio_natillera_id)
    const ids = (prestamos || []).map(p => p.id)
    if (ids.length === 0) return []
    return await buscarAbonosPrestamoSinEnlace(ids, cuota.fecha_pago)
  }

  /**
   * Describe qué se revertiría al eliminar una transacción de pago, SIN tocar nada.
   * Sirve para que el modal de confirmación muestre el impacto real antes de que el
   * usuario confirme, incluyendo si algún concepto no se puede revertir con certeza.
   *
   * @param {string} historialId - id en historial_pagos_cuota
   * @returns {Promise<{success: boolean, error?: string, resumen?: object}>}
   */
  async function previsualizarEliminacionPago(historialId) {
    try {
      const { data: h, error: hError } = await supabase
        .from('historial_pagos_cuota')
        .select('*')
        .eq('id', historialId)
        .single()
      if (hError) throw hError
      if (!h) throw new Error('No se encontró la transacción de pago')

      const { data: cuota, error: cError } = await supabase
        .from('cuotas')
        .select('*')
        .eq('id', h.cuota_id)
        .single()
      if (cError) throw cError

      const detalleActividades = Array.isArray(h.detalle_actividades) ? h.detalle_actividades : []
      const detallePrestamos = Array.isArray(h.detalle_cuotas_prestamo) ? h.detalle_cuotas_prestamo : []

      // Abonos a préstamo enlazados explícitamente a esta transacción (migración 019).
      let abonosPrestamoEnlazados = []
      try {
        const { data } = await supabase
          .from('pagos_prestamo')
          .select('id, prestamo_id, valor')
          .eq('historial_pago_cuota_id', historialId)
        abonosPrestamoEnlazados = data || []
      } catch (e) {
        // La columna puede no existir aún (migración 019 sin aplicar): se trata como "sin enlace".
        abonosPrestamoEnlazados = []
      }

      const valorActividades = Number(h.valor_actividades) || 0
      const valorPrestamos = Number(h.valor_cuotas_prestamo) || 0

      // Avisos: SOLO lo que puede quedar mal después de revertir. Lo que la reversión hace de
      // forma normal (devolver utilidades, buscar la actividad por nombre cuando el pago es
      // antiguo) no es un aviso: es su trabajo, y llenar el modal de cajas ámbar hacía parecer
      // que la eliminación fallaba cuando no falla.
      const avisos = []

      // Lo cobrado por actividades también se sumó a las utilidades del fondo y se devuelve al
      // eliminar el pago. Las rifas no suman al cobrarse (solo al liquidarse), así que no cuentan.
      const utilidadActividades = detalleActividades.reduce(
        (acc, d) => acc + (tipoUtilidadDeActividad(d?.tipo) ? (Number(d?.valor) || 0) : 0), 0
      )

      // La sanción cobrada se sumó a las utilidades del fondo: hay que devolverla de ahí o el
      // cierre repartiría dinero que nadie pagó. Se avisa cuando no se va a poder.
      const valorSancion = Number(h.valor_sancion) || 0
      let utilidadSancion = null
      if (valorSancion > 0 && !cuota?.no_calcular_multa) {
        const natilleraId = await obtenerNatilleraDeCuota(cuota)
        const { filas, cerradas, error: errUtil } = await getUtilidadesSancionAbiertas(
          natilleraId, String(h.forma_pago || '').toLowerCase()
        )
        const disponible = filas.reduce((acc, f) => acc + (Number(f.monto) || 0), 0)
        utilidadSancion = { valor: valorSancion, disponible, filas: filas.length, cerradas }
        if (errUtil) {
          avisos.push('No se pudo consultar la utilidad por sanciones; revisa las utilidades del fondo después de eliminar el pago.')
        } else if (filas.length === 0 && cerradas > 0) {
          avisos.push('La utilidad de esta sanción ya fue cerrada y no se puede modificar: pertenece a un ciclo liquidado. La sanción volverá a ser deuda del socio, pero seguirá contada como utilidad de ese cierre.')
        } else if (disponible < valorSancion) {
          avisos.push('La utilidad por sanciones registrada es menor que la sanción de este pago. Se descontará lo que haya y conviene revisar las utilidades del fondo.')
        }
      }

      // Comprobante nacido de este pago (solo el de "completar pago parcial"; los de edición son otra cosa).
      let comprobantesEnlazados = 0
      let comprobantesSinEnlace = 0
      try {
        const { data: comps } = await supabase
          .from('historial_comprobantes')
          .select('id, historial_pago_cuota_id, motivo')
          .eq('cuota_id', h.cuota_id)
          .eq('motivo', 'completar_pago_parcial')
        comprobantesEnlazados = (comps || []).filter(c => c.historial_pago_cuota_id === historialId).length
        comprobantesSinEnlace = (comps || []).filter(c => !c.historial_pago_cuota_id).length
      } catch (e) {
        comprobantesEnlazados = 0
      }
      if (comprobantesEnlazados === 0 && comprobantesSinEnlace > 0) {
        avisos.push('El comprobante de «pago parcial completado» de esta cuota no está enlazado a la transacción: solo se borrará si la cuota queda sin ningún pago.')
      }

      return {
        success: true,
        resumen: {
          historialId,
          cuotaId: h.cuota_id,
          fechaPago: h.fecha_pago,
          formaPago: h.forma_pago,
          valorTotal: Number(h.valor_total) || 0,
          valorCuota: Number(h.valor_cuota) || 0,
          valorSancion: Number(h.valor_sancion) || 0,
          valorActividades,
          valorPrestamos,
          utilidadActividades,
          impuesto4x1000: Number(h.impuesto_4x1000) || 0,
          detalleActividades,
          detallePrestamos,
          abonosPrestamoEnlazados: abonosPrestamoEnlazados.length,
          utilidadSancion,
          comprobantesEnlazados,
          valorPagadoCuotaActual: Number(cuota?.valor_pagado) || 0,
          estadoActual: cuota?.estado || null,
          avisos,
        },
      }
    } catch (e) {
      return { success: false, error: e.message }
    }
  }

  /**
   * Elimina una transacción de pago de una cuota y revierte todos sus efectos:
   * la propia cuota (valor pagado, sanción, desglose efectivo/transferencia, 4×1000 y estado),
   * las actividades que cubrió y los abonos a préstamo que generó.
   *
   * No hay transacción de base de datos disponible desde el cliente, así que el orden es
   * deliberado: primero los conceptos externos (actividades y préstamos), después la cuota y
   * por último la fila de historial. Si algo falla a mitad, la cuota todavía refleja el pago y
   * la operación puede reintentarse; se informa de lo que sí se revirtió.
   *
   * La fecha de pago no interviene: la mora y la sanción se recalculan siempre contra hoy.
   *
   * @param {string} historialId - id en historial_pagos_cuota
   * @param {object} options - { _natilleraId, _socioNombre, _natilleraNombre }
   */
  /**
   * La mora que cobraron los abonos borrados (pagos_prestamo.mora_cobrada) se había sumado al
   * fondo de utilidades al pagar: se descuenta, igual que al eliminar un abono en Préstamos.
   * Si no se puede, queda como problema visible (no se calla).
   */
  async function devolverMoraDeAbonos(abonos, borrados, cuotaActual, options, formaPago, problemas) {
    const idsBorrados = new Set((borrados || []).map(b => b.id))
    const mora = Math.round((abonos || [])
      .filter(a => idsBorrados.has(a.id))
      .reduce((s, a) => s + (Number(a.mora_cobrada) || 0), 0))
    if (mora <= 0) return
    try {
      const natilleraId = await obtenerNatilleraDeCuota(cuotaActual, options._natilleraId)
      await registrarMoraCobradaEnFondoNegativa(natilleraId, mora, formaPago)
    } catch (e) {
      problemas.push(`No se pudo descontar del fondo la mora de préstamo de este pago ($${mora.toLocaleString('es-CO')}): ${e.message}`)
    }
  }

  async function eliminarPagoHistorial(historialId, options = {}) {
    const revertido = {
      actividades: 0, abonosPrestamo: 0, cuota: false,
      utilidadSancion: 0, utilidadActividades: 0, comprobantes: 0,
    }
    const problemas = []
    // Lo que este pago sumó a `utilidades_clasificadas` por actividades, agrupado por tipo de
    // utilidad. Se llena al revertir cada actividad y se devuelve al fondo en el paso 3b.
    const utilidadActividadesPorTipo = {}
    // Rifas liquidadas a las que este pago les sumó: se les resta en el paso 3c.
    const rifasPorRevertir = []

    try {
      loading.value = true
      error.value = null

      const { data: h, error: hError } = await supabase
        .from('historial_pagos_cuota').select('*').eq('id', historialId).single()
      if (hError) throw hError
      if (!h) throw new Error('No se encontró la transacción de pago')

      const { data: cuotaActual, error: cError } = await supabase
        .from('cuotas').select('*').eq('id', h.cuota_id).single()
      if (cError) throw cError
      if (!cuotaActual) throw new Error('No se encontró la cuota del pago')

      const vCuota = Math.max(0, Number(h.valor_cuota) || 0)
      const vSancion = Math.max(0, Number(h.valor_sancion) || 0)
      const vActividades = Math.max(0, Number(h.valor_actividades) || 0)
      const vPrestamos = Math.max(0, Number(h.valor_cuotas_prestamo) || 0)
      const vGmf = Math.max(0, Number(h.impuesto_4x1000) || 0)
      const formaPago = String(h.forma_pago || 'efectivo').toLowerCase()

      // ── 1. Revertir actividades cubiertas por esta transacción ───────────────
      // Tres fuentes en cascada, de más exacta a más aproximada, para no dejar dinero sin
      // revertir: (a) el id de la fila guardado en el detalle; (b) el nombre de la actividad
      // guardado en el detalle; (c) las actividades pagadas del socio el día del pago. Antes se
      // paraba en (a)/(b) y los pagos sin detalle —o con un nombre que ya no coincide— dejaban
      // la actividad cobrada aunque el pago hubiera desaparecido.
      if (vActividades > 0) {
        try {
          const detalle = Array.isArray(h.detalle_actividades) ? h.detalle_actividades : []
          const conId = detalle.filter(d => d?.socio_actividad_id)
          const columnasFila = 'id, valor_pagado, valor_asignado, valor_pagado_efectivo, valor_pagado_transferencia, codigo_comprobante, actividad:actividades(id, descripcion, tipo)'

          let filasARevertir = []
          if (conId.length > 0) {
            const ids = conId.map(d => d.socio_actividad_id)
            const { data } = await supabase
              .from('socios_actividad')
              .select(columnasFila)
              .in('id', ids)
            filasARevertir = (data || []).map(fila => {
              const linea = conId.find(d => d.socio_actividad_id === fila.id)
              return { fila, valor: Number(linea?.valor) || 0, tipo: linea?.tipo || fila.actividad?.tipo || null }
            })
          } else if (detalle.length > 0 && cuotaActual.socio_natillera_id) {
            // Pagos anteriores al detalle con id: emparejar por nombre de actividad y valor.
            const { data } = await supabase
              .from('socios_actividad')
              .select(columnasFila)
              .eq('socio_natillera_id', cuotaActual.socio_natillera_id)
              .gt('valor_pagado', 0)
            for (const d of detalle) {
              const candidata = (data || []).find(fila =>
                (fila.actividad?.descripcion || '') === (d?.nombre || '') &&
                Number(fila.valor_pagado) >= (Number(d?.valor) || 0) &&
                !filasARevertir.some(r => r.fila.id === fila.id)
              )
              if (candidata) filasARevertir.push({ fila: candidata, valor: Number(d?.valor) || 0, tipo: d?.tipo || candidata.actividad?.tipo || null })
            }
          }

          // (c) Lo que el detalle no haya cubierto —porque no existe, porque el nombre cambió o
          // porque la fila ya no está— se completa con las actividades que el socio pagó ese día.
          const cubierto = filasARevertir.reduce((acc, r) => acc + (Number(r.valor) || 0), 0)
          let porCubrir = Math.max(0, vActividades - cubierto)
          if (porCubrir > 0 && cuotaActual.socio_natillera_id) {
            const { candidatas, mismoDia } = await buscarActividadesPagoDirecto({
              socio_natillera_id: cuotaActual.socio_natillera_id,
              fecha_pago: h.fecha_pago,
            })
            // Sin candidatas del mismo día solo se recurre a la recencia cuando el detalle no
            // aportó NADA (pagos antiguos sin detalle). Si el detalle sí emparejó algo, tirar de
            // recencia podría revertir la actividad de otro pago del socio: mejor avisar.
            const sePuedeUsar = mismoDia || filasARevertir.length === 0
            if (!mismoDia && sePuedeUsar) {
              problemas.push('Las actividades se identificaron por recencia: este pago no dejó detalle ni actividades cobradas ese mismo día. Revísalas en el módulo de Actividades.')
            }
            for (const fila of (sePuedeUsar ? candidatas : [])) {
              if (porCubrir <= 0) break
              if (filasARevertir.some(r => r.fila.id === fila.id)) continue
              const quitar = Math.min(Number(fila.valor_pagado) || 0, porCubrir)
              if (quitar <= 0) continue
              filasARevertir.push({ fila, valor: quitar, tipo: fila.actividad?.tipo || null })
              porCubrir -= quitar
            }
          }
          if (porCubrir > 0) {
            problemas.push(`Quedaron $${porCubrir.toLocaleString('es-CO')} de actividades sin revertir: el socio ya no tiene actividades pagadas por ese valor. Revísalas en el módulo de Actividades.`)
          }

          for (const { fila, valor, tipo } of filasARevertir) {
            if (valor <= 0) continue
            const nuevoPagado = Math.max(0, (Number(fila.valor_pagado) || 0) - valor)
            const datos = { valor_pagado: nuevoPagado }
            // Al dejar de estar completa, el comprobante de la actividad deja de ser válido.
            if (nuevoPagado < (Number(fila.valor_asignado) || 0)) datos.codigo_comprobante = null
            if (nuevoPagado === 0) {
              datos.valor_pagado_efectivo = 0
              datos.valor_pagado_transferencia = 0
              datos.forma_pago = null
              datos.fecha_pago = null
              datos.fecha_causacion = null
              datos.estado = 'pendiente'
            } else {
              const ef = Number(fila.valor_pagado_efectivo) || 0
              const tr = Number(fila.valor_pagado_transferencia) || 0
              if (formaPago === 'efectivo') datos.valor_pagado_efectivo = Math.max(0, ef - valor)
              else if (formaPago === 'transferencia') datos.valor_pagado_transferencia = Math.max(0, tr - valor)
              else {
                // Mixto: la transacción no guardó su propio desglose; se descuenta a prorrata
                // del saldo actual para que efectivo + transferencia siga cuadrando con lo pagado.
                const total = ef + tr
                const quitarEf = total > 0 ? Math.round(valor * (ef / total)) : valor
                datos.valor_pagado_efectivo = Math.max(0, ef - quitarEf)
                datos.valor_pagado_transferencia = Math.max(0, tr - (valor - quitarEf))
              }
            }
            const { error: eAct } = await supabase.from('socios_actividad').update(datos).eq('id', fila.id)
            if (eAct) {
              problemas.push(`Actividad ${fila.id}: ${eAct.message}`)
              continue
            }
            revertido.actividades += 1
            const rifa = reversionRifa(fila, valor, formaPago)
            if (rifa) rifasPorRevertir.push(rifa)
            // Lo cobrado por esta actividad también se sumó a las utilidades del fondo.
            const tipoUtil = tipoUtilidadDeActividad(tipo)
            if (tipoUtil) utilidadActividadesPorTipo[tipoUtil] = (utilidadActividadesPorTipo[tipoUtil] || 0) + valor
          }
        } catch (e) {
          problemas.push(`Actividades: ${e.message}`)
        }
      }

      // ── 2. Revertir abonos a préstamo generados por esta transacción ─────────
      // Igual que en actividades, tres fuentes en cascada: (a) el enlace explícito del abono a
      // esta transacción; (b) el detalle de cuotas de préstamo guardado en el pago; (c) los
      // abonos con origen 'cuota_natillera' que el socio hizo el día del pago. Sin (c), un pago
      // sin enlace ni detalle dejaba el abono, el saldo y el plan intactos.
      if (vPrestamos > 0) {
        try {
          let abonos = []
          const { data: enlazados } = await supabase
            .from('pagos_prestamo')
            .select('id, prestamo_id, valor, numeros_cuota, mora_cobrada')
            .eq('historial_pago_cuota_id', historialId)
          abonos = enlazados || []

          const detallePrestamos = Array.isArray(h.detalle_cuotas_prestamo) ? h.detalle_cuotas_prestamo : []

          // Cuotas del plan a descontar: del enlace si existe, del detalle guardado si no.
          const aplicaciones = []
          if (abonos.length > 0) {
            for (const abono of abonos) {
              const numeros = Array.isArray(abono.numeros_cuota) ? abono.numeros_cuota : []
              for (const num of numeros) {
                const linea = detallePrestamos.find(d => d?.prestamo_id === abono.prestamo_id && d?.numero_cuota === num)
                aplicaciones.push({
                  prestamoId: abono.prestamo_id,
                  numeroCuota: num,
                  valor: Number(linea?.valor) || 0,
                })
              }
            }
          } else {
            for (const d of detallePrestamos) {
              if (!d?.prestamo_id) continue
              aplicaciones.push({
                prestamoId: d.prestamo_id,
                numeroCuota: d.numero_cuota,
                valor: Number(d.valor) || 0,
              })
            }
          }

          // (c) Sin enlace y sin detalle utilizable: los abonos del socio ese día.
          if (abonos.length === 0 && aplicaciones.every(a => !a.prestamoId || a.valor <= 0)) {
            const delDia = await buscarAbonosPagoDirecto({
              socio_natillera_id: cuotaActual.socio_natillera_id,
              fecha_pago: h.fecha_pago,
            })
            if (delDia.length > 0) {
              abonos = delDia
              aplicaciones.length = 0
              for (const abono of delDia) {
                const numeros = Array.isArray(abono.numeros_cuota) ? [...abono.numeros_cuota] : []
                // Sin detalle no se sabe cuánto fue a cada cuota: se reparte el abono entre las
                // que cubrió, empezando por la última (deshacer lo último primero).
                numeros.sort((a, b) => b - a)
                let restante = Number(abono.valor) || 0
                for (const num of numeros) {
                  if (restante <= 0) break
                  aplicaciones.push({ prestamoId: abono.prestamo_id, numeroCuota: num, valor: restante, repartir: true })
                  restante = 0
                }
                if (numeros.length === 0) {
                  aplicaciones.push({ prestamoId: abono.prestamo_id, numeroCuota: null, valor: Number(abono.valor) || 0 })
                }
              }
            }
          }

          // Descontar en plan_pagos_prestamo
          for (const ap of aplicaciones) {
            if (!ap.prestamoId || ap.valor <= 0 || ap.numeroCuota == null) continue
            const { data: filas } = await supabase
              .from('plan_pagos_prestamo')
              .select('id, valor_cuota, valor_pagado, valor_pagado_efectivo, valor_pagado_transferencia')
              .eq('prestamo_id', ap.prestamoId)
              .eq('numero_cuota', ap.numeroCuota)
              .limit(1)
            const fila = (filas || [])[0]
            if (!fila) {
              problemas.push(`No se encontró la cuota #${ap.numeroCuota} del préstamo para revertir`)
              continue
            }
            // Con `repartir` el valor exacto no se conoce: se quita todo lo pagado de esa cuota
            // hasta agotar el abono, que es justo lo que el pago había abonado.
            const pagadoFila = Number(fila.valor_pagado) || 0
            const aQuitar = ap.repartir ? Math.min(pagadoFila, ap.valor) : ap.valor
            const nuevoPagado = Math.max(0, pagadoFila - aQuitar)
            const ef = Number(fila.valor_pagado_efectivo) || 0
            const tr = Number(fila.valor_pagado_transferencia) || 0
            let nuevoEf = ef
            let nuevoTr = tr
            if (nuevoPagado === 0) { nuevoEf = 0; nuevoTr = 0 }
            else if (formaPago === 'efectivo') nuevoEf = Math.max(0, ef - aQuitar)
            else if (formaPago === 'transferencia') nuevoTr = Math.max(0, tr - aQuitar)
            else {
              const total = ef + tr
              const quitarEf = total > 0 ? Math.round(aQuitar * (ef / total)) : aQuitar
              nuevoEf = Math.max(0, ef - quitarEf)
              nuevoTr = Math.max(0, tr - (aQuitar - quitarEf))
            }
            const datos = {
              valor_pagado: nuevoPagado,
              valor_pagado_efectivo: nuevoEf,
              valor_pagado_transferencia: nuevoTr,
            }
            if (nuevoPagado < (Number(fila.valor_cuota) || 0)) {
              datos.pagada = false
              datos.fecha_pago = null
              datos.fecha_causacion = null
            }
            const { error: ePlan } = await supabase.from('plan_pagos_prestamo').update(datos).eq('id', fila.id)
            if (ePlan) problemas.push(`Cuota de préstamo #${ap.numeroCuota}: ${ePlan.message}`)
          }

          // Devolver el saldo al préstamo y reabrirlo si había quedado pagado
          const porPrestamo = {}
          const fuente = abonos.length > 0
            ? abonos.map(a => ({ prestamoId: a.prestamo_id, valor: Number(a.valor) || 0 }))
            : aplicaciones.map(a => ({ prestamoId: a.prestamoId, valor: a.valor }))
          for (const item of fuente) {
            if (!item.prestamoId) continue
            porPrestamo[item.prestamoId] = (porPrestamo[item.prestamoId] || 0) + item.valor
          }
          for (const [prestamoId, monto] of Object.entries(porPrestamo)) {
            if (monto <= 0) continue
            const { data: prestamo } = await supabase
              .from('prestamos').select('id, saldo_actual, estado').eq('id', prestamoId).single()
            if (!prestamo) continue
            const datos = { saldo_actual: (Number(prestamo.saldo_actual) || 0) + monto }
            if (prestamo.estado === 'pagado') datos.estado = 'activo'
            const { error: ePres } = await supabase.from('prestamos').update(datos).eq('id', prestamoId)
            if (ePres) problemas.push(`Préstamo ${prestamoId}: ${ePres.message}`)
          }

          // Borrar los abonos que originó esta transacción (ya no existen contablemente).
          const abonosABorrar = abonos.map(a => a.id)
          if (abonosABorrar.length > 0) {
            // Se pide el resultado del DELETE: sin política de borrado la operación "tiene éxito"
            // sin borrar nada, y el abono quedaría huérfano en silencio.
            const { data: borrados, error: eDel } = await supabase
              .from('pagos_prestamo').delete().in('id', abonosABorrar).select('id')
            if (eDel) problemas.push(`Abonos a préstamo: ${eDel.message}`)
            else if ((borrados || []).length === 0) {
              problemas.push('No se pudo borrar el abono a préstamo de este pago: seguirá apareciendo en el historial del préstamo')
            } else {
              revertido.abonosPrestamo = (borrados || []).length
              await devolverMoraDeAbonos(abonos, borrados, cuotaActual, options, formaPago, problemas)
            }
          } else if (Object.keys(porPrestamo).length === 0) {
            problemas.push(`No se encontró el abono a préstamo de $${vPrestamos.toLocaleString('es-CO')} de este pago. Revísalo en el préstamo del socio.`)
          }
        } catch (e) {
          problemas.push(`Préstamos: ${e.message}`)
        }
      }

      // ── 3. Devolver a las utilidades del fondo lo que sumó este pago ─────────
      // Al registrar el pago, la sanción cobrada y lo cobrado por actividades se sumaron a
      // `utilidades_clasificadas`. Si no se restan aquí, vuelven a ser deuda del socio pero
      // siguen contadas como utilidad, y el cierre reparte dinero que nadie pagó. Los fallos no
      // abortan la reversión: se acumulan en `problemas`.
      const hayUtilidadQueDevolver =
        (vSancion > 0 && !cuotaActual.no_calcular_multa) ||
        Object.keys(utilidadActividadesPorTipo).length > 0

      if (hayUtilidadQueDevolver) {
        try {
          const natilleraId = await obtenerNatilleraDeCuota(cuotaActual, options._natilleraId)

          if (vSancion > 0 && !cuotaActual.no_calcular_multa) {
            const res = await descontarUtilidadPorTipo(natilleraId, 'sanciones', formaPago, vSancion, 'sanciones')
            revertido.utilidadSancion += res.descontado
            problemas.push(...res.problemas)
          }

          // 3b. Actividades cobradas en este pago (las rifas no suman al cobrarse: ver
          // `tipoUtilidadDeActividad`, así que nunca llegan aquí).
          for (const [tipoUtil, monto] of Object.entries(utilidadActividadesPorTipo)) {
            const res = await descontarUtilidadPorTipo(natilleraId, tipoUtil, formaPago, monto, `actividades (${tipoUtil})`)
            revertido.utilidadActividades += res.descontado
            problemas.push(...res.problemas)
          }
        } catch (e) {
          problemas.push(`Utilidades del fondo: ${e.message}`)
        }
      }

      // 3c. Rifas liquidadas: devolverles el recaudo y la utilidad que este pago les sumó.
      if (rifasPorRevertir.length > 0) await revertirRifasLiquidadas(rifasPorRevertir, problemas)

      // ── 4. Revertir la propia cuota ──────────────────────────────────────────
      const nuevoValorPagado = Math.max(0, (Number(cuotaActual.valor_pagado) || 0) - vCuota)
      const nuevaSancionPagada = Math.max(0, (Number(cuotaActual.valor_pagado_sancion) || 0) - vSancion)
      const nuevoPagadoActividades = Math.max(0, (Number(cuotaActual.valor_pagado_actividades) || 0) - vActividades)
      const nuevoGmf = Math.max(0, (Number(cuotaActual.impuesto_4x1000) || 0) - vGmf)

      // El desglose efectivo/transferencia de la cuota solo acumula la parte de cuota.
      const efActual = Number(cuotaActual.valor_pagado_efectivo) || 0
      const trActual = Number(cuotaActual.valor_pagado_transferencia) || 0
      let nuevoEf = efActual
      let nuevoTr = trActual
      if (nuevoValorPagado === 0) { nuevoEf = 0; nuevoTr = 0 }
      else if (formaPago === 'efectivo') nuevoEf = Math.max(0, efActual - vCuota)
      else if (formaPago === 'transferencia') nuevoTr = Math.max(0, trActual - vCuota)
      else {
        const total = efActual + trActual
        const quitarEf = total > 0 ? Math.round(vCuota * (efActual / total)) : vCuota
        nuevoEf = Math.max(0, efActual - quitarEf)
        nuevoTr = Math.max(0, trActual - (vCuota - quitarEf))
      }

      // La sanción revertida vuelve a ser deuda pendiente.
      // Ojo: `valor_multa` guarda la sanción TOTAL de la cuota, no la pendiente. Solo se pone a 0
      // cuando la cuota quedó completamente pagada; en pagos parciales conserva el total. Por eso:
      //  - si sigue > 0, ya es el total correcto y no hay que sumarle nada (sumar la duplicaría);
      //  - si está en 0 porque la cuota se dio por pagada, se restaura con la sanción que se había
      //    abonado en total (que en ese momento era justamente el total de la sanción).
      const multaActual = Number(cuotaActual.valor_multa) || 0
      const sancionPagadaTotalAntes = Number(cuotaActual.valor_pagado_sancion) || 0
      const nuevaMulta = cuotaActual.no_calcular_multa
        ? 0
        : (multaActual > 0 ? multaActual : sancionPagadaTotalAntes)

      const updateData = {
        valor_pagado: nuevoValorPagado,
        valor_pagado_sancion: nuevaSancionPagada,
        valor_pagado_actividades: nuevoPagadoActividades,
        valor_pagado_efectivo: nuevoEf,
        valor_pagado_transferencia: nuevoTr,
        impuesto_4x1000: nuevoGmf,
        valor_multa: nuevaMulta,
        estado: calcularEstadoRealCuotaStore({ ...cuotaActual, valor_pagado: nuevoValorPagado }, undefined),
      }

      // Sin pago restante, la cuota vuelve a estar limpia: sin fecha ni comprobante.
      if (nuevoValorPagado <= 0) {
        updateData.fecha_pago = null
        updateData.fecha_causacion = null
        updateData.codigo_comprobante = null
        updateData.tipo_pago = null
      } else {
        // Queda pago previo: la fecha pasa a ser la del último pago que sobrevive. Se traen las
        // dos fechas de la misma fila para que sigan describiendo el mismo abono.
        const { data: restantes } = await supabase
          .from('historial_pagos_cuota')
          .select('fecha_pago, fecha_causacion')
          .eq('cuota_id', h.cuota_id)
          .neq('id', historialId)
          .order('fecha_pago', { ascending: false })
          .limit(1)
        const ultima = (restantes || [])[0]
        if (ultima?.fecha_pago) {
          updateData.fecha_pago = ultima.fecha_pago
          updateData.fecha_causacion = ultima.fecha_causacion || null
        }
      }

      const { data: cuotaActualizada, error: updateError } = await supabase
        .from('cuotas').update(updateData).eq('id', h.cuota_id).select('*').maybeSingle()
      if (updateError) throw updateError
      revertido.cuota = true

      const index = cuotas.value.findIndex(c => c.id === h.cuota_id)
      if (index !== -1) {
        // Conservar el socio_natillera embebido: el update no lo devuelve.
        cuotas.value[index] = { ...cuotas.value[index], ...cuotaActualizada }
      }

      // ── 5. Borrar el comprobante que nació de este pago ──────────────────────
      // Solo el de 'completar_pago_parcial' y solo si está enlazado a ESTA transacción: las
      // filas de 'edicion_cuota_pagada' / 'actualizacion_pago' nacen de editar la cuota, no de
      // pagarla, y no se tocan. Sin enlace no se borra nada: coincidir por monto sería adivinar.
      try {
        // Supabase NO lanza excepción en errores de BD (columna inexistente, RLS): los devuelve
        // en `{ error }`. Hay que revisarlo o el fallo queda mudo.
        const { data: compsEnlazados, error: eBuscar } = await supabase
          .from('historial_comprobantes')
          .select('id')
          .eq('historial_pago_cuota_id', historialId)
        if (eBuscar) {
          problemas.push('No se pudo revisar el historial de comprobantes (¿falta aplicar la migración 020?)')
        } else {
          const ids = (compsEnlazados || []).map(c => c.id)
          if (ids.length > 0) {
            // Se pide el resultado del DELETE: sin política de borrado la operación "tiene éxito"
            // sin borrar nada, y el comprobante quedaría huérfano en silencio.
            const { data: borrados, error: eComp } = await supabase
              .from('historial_comprobantes').delete().in('id', ids).select('id')
            if (eComp) problemas.push(`Comprobante del pago: ${eComp.message}`)
            else if ((borrados || []).length === 0) {
              problemas.push('No se pudo borrar el comprobante de este pago: quedará en el historial de la cuota')
            } else {
              revertido.comprobantes = (borrados || []).length
            }
          } else if (nuevoValorPagado <= 0) {
            // Sin enlace (pagos anteriores a la migración 020). Solo se borran cuando la cuota
            // queda SIN pago: entonces ningún comprobante de "pago parcial completado" describe
            // ya nada. Si queda pago, no se toca: coincidir por monto sería adivinar.
            const { data: borradosSinEnlace, error: eSin } = await supabase
              .from('historial_comprobantes')
              .delete()
              .eq('cuota_id', h.cuota_id)
              .eq('motivo', 'completar_pago_parcial')
              .is('historial_pago_cuota_id', null)
              .select('id')
            if (eSin) problemas.push(`Comprobantes de la cuota: ${eSin.message}`)
            else revertido.comprobantes += (borradosSinEnlace || []).length
          }
        }
      } catch (e) {
        problemas.push(`Historial de comprobantes: ${e.message}`)
      }

      // ── 6. Borrar la transacción del historial ───────────────────────────────
      // Se pide el resultado del DELETE: con RLS y sin política de borrado, PostgREST responde
      // "ok" sin borrar nada. Si no se comprueba, la transacción sobrevive, el modal la sigue
      // ofreciendo y un segundo intento revertiría los mismos conceptos por segunda vez.
      const { data: histBorrado, error: delError } = await supabase
        .from('historial_pagos_cuota').delete().eq('id', historialId).select('id')
      if (delError) throw delError
      if ((histBorrado || []).length === 0) {
        throw new Error(
          'Los conceptos del pago (cuota, sanción, actividades y abonos) SÍ se revirtieron, pero la ' +
          'transacción no se pudo borrar del historial por falta de permisos en la base de datos ' +
          '(falta aplicar la migración 019). NO vuelvas a eliminar este pago hasta aplicarla: se ' +
          'descontaría dos veces.'
        )
      }

      // ── 7. Auditoría (segundo plano) ─────────────────────────────────────────
      try {
        const auditoria = useAuditoria()
        const nombreSocio = options._socioNombre || cuotaActual.nombre_socio || 'Socio'
        const total = Number(h.valor_total) || 0
        const descripcion = `Se eliminó un pago de $${total.toLocaleString('es-CO')} de ${nombreSocio} (cuota, sanción, actividades, abonos a préstamo y utilidad por sanción revertidos)`
        registrarAuditoriaEnSegundoPlano(auditoria.registrarEliminacion(
          'historial_pagos_cuota', historialId, descripcion, h,
          options._natilleraId ? String(options._natilleraId) : null,
          {
            cuota_id: h.cuota_id,
            socio_nombre: nombreSocio,
            valor_total: total,
            valor_cuota: vCuota,
            valor_sancion: vSancion,
            valor_actividades: vActividades,
            valor_cuotas_prestamo: vPrestamos,
            impuesto_4x1000: vGmf,
            valor_pagado_anterior: Number(cuotaActual.valor_pagado) || 0,
            valor_pagado_nuevo: nuevoValorPagado,
            estado_anterior: cuotaActual.estado,
            estado_nuevo: updateData.estado,
            actividades_revertidas: revertido.actividades,
            abonos_prestamo_revertidos: revertido.abonosPrestamo,
            utilidad_sancion_revertida: revertido.utilidadSancion,
            utilidad_actividades_revertida: revertido.utilidadActividades,
            comprobantes_eliminados: revertido.comprobantes,
            problemas,
          },
          options._natilleraNombre || null
        ))
      } catch (e) {
        console.warn('Auditoría de eliminación de pago:', e.message)
      }

      // Recalcular mora tras devolver la deuda
      actualizarEstadoMoraAutomatico().catch(e => console.warn('actualizarEstadoMoraAutomatico:', e.message))

      return { success: true, cuota: cuotaActualizada, revertido, problemas }
    } catch (e) {
      error.value = e.message
      return { success: false, error: e.message, revertido, problemas }
    } finally {
      loading.value = false
    }
  }

  /**
   * Forma de pago deducida del desglose de la propia cuota, para pagos que no dejaron transacción.
   */
  function deducirFormaPagoCuota(cuota) {
    const ef = Number(cuota?.valor_pagado_efectivo) || 0
    const tr = Number(cuota?.valor_pagado_transferencia) || 0
    if (ef > 0 && tr > 0) return 'mixto'
    if (tr > 0) return 'transferencia'
    return 'efectivo'
  }

  /**
   * Describe la reversión de un pago que NO dejó fila en historial_pagos_cuota, SIN tocar nada.
   *
   * Son pagos anteriores al registro por transacción. El dinero está en la propia cuota y el
   * `codigo_comprobante` sirve de enlace real con las actividades (`socios_actividad`) y los
   * abonos a préstamo (`pagos_prestamo.origen = 'cuota_natillera'`), que lo guardan al pagarse
   * desde la cuota. No se empareja por monto ni por fecha: sin código no se toca nada.
   *
   * Revierte el pago COMPLETO de la cuota, porque sin transacciones no hay pagos separables.
   */
  async function previsualizarEliminacionPagoDirecto(cuotaId) {
    try {
      const { data: cuota, error: cError } = await supabase
        .from('cuotas').select('*').eq('id', cuotaId).single()
      if (cError) throw cError
      if (!cuota) throw new Error('No se encontró la cuota')

      const codigo = cuota.codigo_comprobante || null
      const valorCuota = Number(cuota.valor_pagado) || 0
      const valorSancion = Number(cuota.valor_pagado_sancion) || 0
      const valorActividades = Number(cuota.valor_pagado_actividades) || 0
      const gmf = Number(cuota.impuesto_4x1000) || 0

      const avisos = [
        'Este pago no quedó guardado como transacción, así que se revierte el pago COMPLETO de la cuota: no hay abonos separables.',
      ]

      // Actividades y abonos acotados por socio y día del pago: el código de comprobante de la
      // cuota NO sirve de enlace (cada actividad y cada abono generan el suyo propio).
      let actividadesARevertir = []
      if (valorActividades > 0) {
        const { candidatas, mismoDia } = await buscarActividadesPagoDirecto(cuota)
        let restante = valorActividades
        for (const fila of candidatas) {
          if (restante <= 0) break
          const quitar = Math.min(Number(fila.valor_pagado) || 0, restante)
          if (quitar <= 0) continue
          actividadesARevertir.push({ fila, valor: quitar })
          restante -= quitar
        }
        if (actividadesARevertir.length === 0) {
          avisos.push('No se encontraron actividades pagadas de este socio. El dinero de actividades se descontará de la cuota, pero conviene revisarlas en el módulo de Actividades.')
        } else if (!mismoDia) {
          avisos.push('Las actividades se eligieron por recencia: este pago no dejó fecha para acotarlas. Revísalas después en el módulo de Actividades.')
        }
        if (restante > 0) {
          avisos.push(`Quedarán $${restante.toLocaleString('es-CO')} de actividades sin revertir: revísalos en el módulo de Actividades.`)
        }
      }

      const abonosPrestamo = await buscarAbonosPagoDirecto(cuota)
      const valorPrestamos = abonosPrestamo.reduce((acc, a) => acc + (Number(a.valor) || 0), 0)


      // Utilidad del fondo que sumaron esas actividades al cobrarse (las rifas no suman aquí).
      const utilidadActividadesPorTipo = {}
      for (const { fila, valor } of actividadesARevertir) {
        const tipoUtil = tipoUtilidadDeActividad(fila.actividad?.tipo)
        if (tipoUtil) utilidadActividadesPorTipo[tipoUtil] = (utilidadActividadesPorTipo[tipoUtil] || 0) + valor
      }
      const utilidadActividades = Object.values(utilidadActividadesPorTipo).reduce((a, b) => a + b, 0)

      // La sanción cobrada también salió a utilidades del fondo (RF-09).
      let utilidadSancion = null
      if (valorSancion > 0 && !cuota.no_calcular_multa) {
        const natilleraId = await obtenerNatilleraDeCuota(cuota)
        const { filas, cerradas } = await getUtilidadesSancionAbiertas(
          natilleraId, deducirFormaPagoCuota(cuota)
        )
        const disponible = filas.reduce((acc, f) => acc + (Number(f.monto) || 0), 0)
        utilidadSancion = { valor: valorSancion, disponible, filas: filas.length, cerradas }
        if (filas.length === 0 && cerradas > 0) {
          avisos.push('La utilidad de esta sanción ya fue cerrada y no se puede modificar: pertenece a un ciclo liquidado.')
        }
      }

      return {
        success: true,
        resumen: {
          modoDirecto: true,
          cuotaId,
          fechaPago: cuota.fecha_pago,
          formaPago: deducirFormaPagoCuota(cuota),
          codigoComprobante: codigo,
          valorTotal: valorCuota + valorSancion + valorActividades + valorPrestamos,
          valorCuota,
          valorSancion,
          valorActividades,
          valorPrestamos,
          utilidadActividades,
          impuesto4x1000: gmf,
          detalleActividades: actividadesARevertir.map(({ fila, valor }) => ({
            nombre: fila.actividad?.descripcion || 'Actividad', valor,
          })),
          detallePrestamos: [],
          abonosPrestamoEnlazados: abonosPrestamo.length,
          utilidadSancion,
          comprobantesEnlazados: 0,
          valorPagadoCuotaActual: valorCuota,
          estadoActual: cuota.estado || null,
          avisos,
        },
      }
    } catch (e) {
      return { success: false, error: e.message }
    }
  }

  /**
   * Revierte el pago COMPLETO de una cuota que no dejó transacción en historial_pagos_cuota.
   *
   * Mismo orden deliberado que `eliminarPagoHistorial` (RN-08): primero los efectos externos,
   * después la cuota. Si algo falla a mitad, la cuota todavía refleja el pago y se puede reintentar.
   */
  async function eliminarPagoDirectoCuota(cuotaId, options = {}) {
    const revertido = {
      actividades: 0, abonosPrestamo: 0, cuota: false,
      utilidadSancion: 0, utilidadActividades: 0, comprobantes: 0,
    }
    const problemas = []

    try {
      loading.value = true
      error.value = null

      const { data: cuotaActual, error: cError } = await supabase
        .from('cuotas').select('*').eq('id', cuotaId).single()
      if (cError) throw cError
      if (!cuotaActual) throw new Error('No se encontró la cuota')

      const codigo = cuotaActual.codigo_comprobante || null
      const vCuota = Number(cuotaActual.valor_pagado) || 0
      const vSancion = Number(cuotaActual.valor_pagado_sancion) || 0
      const vActividades = Number(cuotaActual.valor_pagado_actividades) || 0
      const formaPago = deducirFormaPagoCuota(cuotaActual)

      if (vCuota <= 0 && vSancion <= 0 && vActividades <= 0) {
        throw new Error('Esta cuota no tiene pagos que revertir')
      }

      // ── 1. Actividades cobradas en este pago ─────────────────────────────────
      // No hay enlace: se acotan por socio y día del pago (ver `buscarActividadesPagoDirecto`).
      const utilidadActividadesPorTipo = {}
      const rifasPorRevertir = []
      if (vActividades > 0) {
        try {
          const { candidatas, mismoDia } = await buscarActividadesPagoDirecto(cuotaActual)
          if (candidatas.length === 0) {
            problemas.push('No se encontraron actividades pagadas de este socio para revertir: revísalas en el módulo de Actividades')
          } else if (!mismoDia) {
            problemas.push('Las actividades se revirtieron por recencia (el pago no dejó fecha para acotarlas): revísalas en el módulo de Actividades')
          }

          let restante = vActividades
          for (const fila of candidatas) {
            if (restante <= 0) break
            const pagado = Number(fila.valor_pagado) || 0
            const quitar = Math.min(pagado, restante)
            if (quitar <= 0) continue
            const nuevoPagado = Math.max(0, pagado - quitar)
            const datos = { valor_pagado: nuevoPagado }
            // Al dejar de estar completa, el comprobante de la actividad deja de ser válido.
            if (nuevoPagado < (Number(fila.valor_asignado) || 0)) datos.codigo_comprobante = null
            if (nuevoPagado === 0) {
              datos.valor_pagado_efectivo = 0
              datos.valor_pagado_transferencia = 0
              datos.fecha_pago = null
              datos.fecha_causacion = null
            } else {
              const ef = Number(fila.valor_pagado_efectivo) || 0
              const tr = Number(fila.valor_pagado_transferencia) || 0
              if (formaPago === 'efectivo') datos.valor_pagado_efectivo = Math.max(0, ef - quitar)
              else if (formaPago === 'transferencia') datos.valor_pagado_transferencia = Math.max(0, tr - quitar)
              else {
                const total = ef + tr
                const quitarEf = total > 0 ? Math.round(quitar * (ef / total)) : quitar
                datos.valor_pagado_efectivo = Math.max(0, ef - quitarEf)
                datos.valor_pagado_transferencia = Math.max(0, tr - (quitar - quitarEf))
              }
            }
            const { error: eAct } = await supabase.from('socios_actividad').update(datos).eq('id', fila.id)
            if (eAct) {
              problemas.push(`Actividad ${fila.id}: ${eAct.message}`)
              continue
            }
            revertido.actividades += 1
            const rifa = reversionRifa(fila, quitar, formaPago)
            if (rifa) rifasPorRevertir.push(rifa)
            restante -= quitar
            const tipoUtil = tipoUtilidadDeActividad(fila.actividad?.tipo)
            if (tipoUtil) utilidadActividadesPorTipo[tipoUtil] = (utilidadActividadesPorTipo[tipoUtil] || 0) + quitar
          }
          if (restante > 0) {
            problemas.push(`Quedaron $${restante.toLocaleString('es-CO')} de actividades sin revertir: revísalas en el módulo de Actividades`)
          }
        } catch (e) {
          problemas.push(`Actividades: ${e.message}`)
        }
      }

      // ── 2. Abonos a préstamo generados por este pago ─────────────────────────
      try {
        const abonos = await buscarAbonosPagoDirecto(cuotaActual)

        for (const abono of abonos) {
          // Deshacer lo último primero: se descuenta de las cuotas del plan que cubrió el abono.
          const numeros = Array.isArray(abono.numeros_cuota) ? [...abono.numeros_cuota] : []
          numeros.sort((a, b) => b - a)
          let restante = Number(abono.valor) || 0
          for (const num of numeros) {
            if (restante <= 0) break
            const { data: filas } = await supabase
              .from('plan_pagos_prestamo')
              .select('id, valor_cuota, valor_pagado, valor_pagado_efectivo, valor_pagado_transferencia')
              .eq('prestamo_id', abono.prestamo_id)
              .eq('numero_cuota', num)
              .limit(1)
            const fila = (filas || [])[0]
            if (!fila) { problemas.push(`No se encontró la cuota #${num} del préstamo para revertir`); continue }
            const pagado = Number(fila.valor_pagado) || 0
            const quitar = Math.min(pagado, restante)
            const nuevoPagado = Math.max(0, pagado - quitar)
            const ef = Number(fila.valor_pagado_efectivo) || 0
            const tr = Number(fila.valor_pagado_transferencia) || 0
            let nuevoEf = ef
            let nuevoTr = tr
            if (nuevoPagado === 0) { nuevoEf = 0; nuevoTr = 0 }
            else if (formaPago === 'efectivo') nuevoEf = Math.max(0, ef - quitar)
            else if (formaPago === 'transferencia') nuevoTr = Math.max(0, tr - quitar)
            else {
              const total = ef + tr
              const quitarEf = total > 0 ? Math.round(quitar * (ef / total)) : quitar
              nuevoEf = Math.max(0, ef - quitarEf)
              nuevoTr = Math.max(0, tr - (quitar - quitarEf))
            }
            const datos = { valor_pagado: nuevoPagado, valor_pagado_efectivo: nuevoEf, valor_pagado_transferencia: nuevoTr }
            if (nuevoPagado < (Number(fila.valor_cuota) || 0)) { datos.pagada = false; datos.fecha_pago = null; datos.fecha_causacion = null }
            const { error: ePlan } = await supabase.from('plan_pagos_prestamo').update(datos).eq('id', fila.id)
            if (ePlan) problemas.push(`Cuota de préstamo #${num}: ${ePlan.message}`)
            else restante -= quitar
          }

          // Devolver el saldo y reabrir el préstamo si había quedado pagado.
          const monto = Number(abono.valor) || 0
          if (monto > 0 && abono.prestamo_id) {
            const { data: prestamo } = await supabase
              .from('prestamos').select('id, saldo_actual, estado').eq('id', abono.prestamo_id).single()
            if (prestamo) {
              const datos = { saldo_actual: (Number(prestamo.saldo_actual) || 0) + monto }
              if (prestamo.estado === 'pagado') datos.estado = 'activo'
              const { error: ePres } = await supabase.from('prestamos').update(datos).eq('id', prestamo.id)
              if (ePres) problemas.push(`Préstamo ${prestamo.id}: ${ePres.message}`)
            }
          }
        }

        const ids = abonos.map(a => a.id)
        if (ids.length > 0) {
          // Se pide el resultado del DELETE: sin política de borrado la operación "tiene éxito"
          // sin borrar nada, y el abono quedaría huérfano en silencio.
          const { data: borrados, error: eDel } = await supabase
            .from('pagos_prestamo').delete().in('id', ids).select('id')
          if (eDel) problemas.push(`Abonos a préstamo: ${eDel.message}`)
          else if ((borrados || []).length === 0) {
            problemas.push('No se pudo borrar el abono a préstamo de este pago: seguirá apareciendo en el historial del préstamo')
          } else {
            revertido.abonosPrestamo = (borrados || []).length
            await devolverMoraDeAbonos(abonos, borrados, cuotaActual, options, formaPago, problemas)
          }
        }
      } catch (e) {
        problemas.push(`Préstamos: ${e.message}`)
      }

      // ── 3. Devolver a las utilidades del fondo lo que sumó este pago (RF-09) ──
      const hayUtilidadQueDevolver =
        (vSancion > 0 && !cuotaActual.no_calcular_multa) ||
        Object.keys(utilidadActividadesPorTipo).length > 0

      if (hayUtilidadQueDevolver) {
        try {
          const natilleraId = await obtenerNatilleraDeCuota(cuotaActual, options._natilleraId)

          if (vSancion > 0 && !cuotaActual.no_calcular_multa) {
            const res = await descontarUtilidadPorTipo(natilleraId, 'sanciones', formaPago, vSancion, 'sanciones')
            revertido.utilidadSancion += res.descontado
            problemas.push(...res.problemas)
          }

          for (const [tipoUtil, monto] of Object.entries(utilidadActividadesPorTipo)) {
            const res = await descontarUtilidadPorTipo(natilleraId, tipoUtil, formaPago, monto, `actividades (${tipoUtil})`)
            revertido.utilidadActividades += res.descontado
            problemas.push(...res.problemas)
          }
        } catch (e) {
          problemas.push(`Utilidades del fondo: ${e.message}`)
        }
      }

      // 3c. Rifas liquidadas: devolverles el recaudo y la utilidad que este pago les sumó.
      if (rifasPorRevertir.length > 0) await revertirRifasLiquidadas(rifasPorRevertir, problemas)

      // ── 4. Dejar la cuota sin pagos ──────────────────────────────────────────
      // La sanción vuelve a ser deuda: `valor_multa` guarda el total, no lo pendiente (RN-07).
      const multaActual = Number(cuotaActual.valor_multa) || 0
      const nuevaMulta = cuotaActual.no_calcular_multa ? 0 : (multaActual > 0 ? multaActual : vSancion)

      const updateData = {
        valor_pagado: 0,
        valor_pagado_sancion: 0,
        valor_pagado_actividades: 0,
        valor_pagado_efectivo: 0,
        valor_pagado_transferencia: 0,
        impuesto_4x1000: 0,
        valor_multa: nuevaMulta,
        fecha_pago: null,
        fecha_causacion: null,
        codigo_comprobante: null,
        tipo_pago: null,
        estado: calcularEstadoRealCuotaStore({ ...cuotaActual, valor_pagado: 0 }, undefined),
      }

      const { data: cuotaActualizada, error: updateError } = await supabase
        .from('cuotas').update(updateData).eq('id', cuotaId).select('*').maybeSingle()
      if (updateError) throw updateError
      revertido.cuota = true

      const index = cuotas.value.findIndex(c => c.id === cuotaId)
      if (index !== -1) cuotas.value[index] = { ...cuotas.value[index], ...cuotaActualizada }

      // ── 5. Comprobantes de la cuota ──────────────────────────────────────────
      // Se revirtió el pago completo, así que los snapshots de "completar pago parcial" ya no
      // describen nada existente.
      try {
        const { data: borrados, error: eComp } = await supabase
          .from('historial_comprobantes')
          .delete()
          .eq('cuota_id', cuotaId)
          .eq('motivo', 'completar_pago_parcial')
          .select('id')
        if (eComp) problemas.push(`Comprobantes: ${eComp.message}`)
        else revertido.comprobantes = (borrados || []).length
      } catch (e) {
        problemas.push(`Historial de comprobantes: ${e.message}`)
      }

      // ── 6. Auditoría ─────────────────────────────────────────────────────────
      try {
        const auditoria = useAuditoria()
        const nombreSocio = options._socioNombre || cuotaActual.nombre_socio || 'Socio'
        const total = vCuota + vSancion + vActividades
        const descripcion = `Se eliminó el pago completo de $${total.toLocaleString('es-CO')} de ${nombreSocio} (pago antiguo sin transacción registrada)`
        registrarAuditoriaEnSegundoPlano(auditoria.registrarEliminacion(
          'cuotas', cuotaId, descripcion, cuotaActual,
          options._natilleraId ? String(options._natilleraId) : null,
          {
            modo: 'pago_directo_sin_transaccion',
            socio_nombre: nombreSocio,
            codigo_comprobante: codigo,
            valor_total: total,
            valor_cuota: vCuota,
            valor_sancion: vSancion,
            valor_actividades: vActividades,
            estado_anterior: cuotaActual.estado,
            estado_nuevo: updateData.estado,
            actividades_revertidas: revertido.actividades,
            abonos_prestamo_revertidos: revertido.abonosPrestamo,
            utilidad_sancion_revertida: revertido.utilidadSancion,
            utilidad_actividades_revertida: revertido.utilidadActividades,
            comprobantes_eliminados: revertido.comprobantes,
            problemas,
          },
          options._natilleraNombre || null
        ))
      } catch (e) {
        console.warn('Auditoría de eliminación de pago directo:', e.message)
      }

      actualizarEstadoMoraAutomatico().catch(e => console.warn('actualizarEstadoMoraAutomatico:', e.message))

      return { success: true, cuota: cuotaActualizada, revertido, problemas }
    } catch (e) {
      error.value = e.message
      return { success: false, error: e.message, revertido, problemas }
    } finally {
      loading.value = false
    }
  }

  return {
    cuotas,
    sociosNatillera,
    loading,
    error,
    lastFetchedNatilleraId,
    hasCuotasForNatillera,
    aplicarCuotasDesdeCargaNatillera,
    fetchCuotasNatillera,
    generarCuotasPeriodo,
    registrarPago,
    marcarEnMora,
    actualizarEstadoMoraAutomatico,
    recalcularMultasCuotasMora,
    calcularMultaDinamica,
    calcularSancionCuotaAFecha,
    calcularSancionesTotales,
    invalidarMemoSanciones,
    limpiarSancionesNatillera,
    calcularResumenCuotas,
    getCuotasPorMes,
    getResumenPorMes,
    generarCuotasAutomaticas,
    generarCuotasFaltantes,
    generarCuotasBatchParaSocio,
    buscarCuotaPorCodigo,
    actualizarCuota,
    actualizarSocioNatilleraEnCuotas,
    actualizarCuotasPorCambioValorCuota,
    eliminarTodasLasCuotasSocio,
    previsualizarEliminacionPago,
    eliminarPagoHistorial,
    // Reutilizados al revertir un pago desde el módulo de Actividades.
    tipoUtilidadDeActividad,
    sumarUtilidadPorTipo,
    descontarUtilidadPorTipo,
    previsualizarEliminacionPagoDirecto,
    eliminarPagoDirectoCuota
  }
}, {
  // Cache para pintado instantáneo tras el reload por descarte de pestaña (móvil).
  persist: {
    pick: ['cuotas', 'sociosNatillera', 'lastFetchedNatilleraId'],
  },
})

