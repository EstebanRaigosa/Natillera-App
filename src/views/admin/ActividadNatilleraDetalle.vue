<template>
  <div class="mx-auto max-w-6xl space-y-5 pb-6 sm:space-y-6">
    <header class="ds-page-header">
      <div class="ds-page-header__row">
        <div class="ds-page-header__lead">
          <BackButton :to="`/admin/natilleras?dias=${dias}`" :inline="true" />
          <div class="ds-page-header__icon">
            <BuildingLibraryIcon class="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h1 class="ds-page-header__title truncate">{{ natillera?.nombre || 'Natillera' }}</h1>
            <p class="ds-page-header__sub truncate">
              <template v-if="natillera">
                {{ natillera.estado === 'cerrada' ? 'Cerrada' : 'Activa' }} · {{ natillera.periodicidad || '—' }} ·
                creada {{ fechaCorta(natillera.creada) }}
              </template>
              <template v-else>Actividad y datos de la natillera</template>
            </p>
          </div>
        </div>
        <div class="ds-page-header__actions hidden sm:flex">
          <button type="button" class="ds-btn ds-btn--secondary" :disabled="cargando" @click="cargar">
            <ArrowPathIcon class="h-4 w-4" :class="{ 'animate-spin': cargando }" />
            <span>Actualizar</span>
          </button>
        </div>
      </div>
    </header>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex rounded-xl bg-superficie-hundida p-0.5" role="radiogroup" aria-label="Periodo">
        <button
          v-for="p in PERIODOS"
          :key="p"
          type="button"
          role="radio"
          :aria-checked="dias === p"
          class="min-h-11 min-w-11 touch-manipulation rounded-lg px-3 text-xs font-semibold transition-colors"
          :class="dias === p ? 'bg-superficie-tarjeta text-texto-fuerte shadow-sm' : 'text-texto-suave hover:text-texto'"
          @click="dias = p"
        >{{ p }} días</button>
      </div>
      <span v-if="natillera" class="rounded-full px-2.5 py-1 text-xs font-bold" :class="frecuencia.clase">
        {{ frecuencia.texto }} · {{ natillera.uso.dias_periodo }} de {{ dias }} días
      </span>
    </div>

    <CargaPantalla :visible="cargando && !natillera" text="Revisando la natillera" />

    <div
      v-if="error"
      class="rounded-2xl border border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 px-4 py-3 text-sm font-medium text-red-800 oscuro:text-red-300"
    >
      {{ error }}
      <button type="button" class="ml-2 font-semibold underline" @click="cargar">Reintentar</button>
    </div>

    <template v-if="natillera">
      <!-- Uso -->
      <section class="grid grid-cols-2 overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta sm:grid-cols-4 sm:divide-x sm:divide-borde">
        <div v-for="(k, i) in kpisUso" :key="k.texto" class="px-3 py-3 text-center" :class="{ 'border-b border-borde sm:border-b-0': i < 2, 'border-r border-borde sm:border-r-0': i % 2 === 0 }">
          <p class="font-display text-lg font-extrabold tabular-nums text-texto sm:text-xl">{{ k.valor }}</p>
          <p class="mt-0.5 text-[0.6875rem] uppercase tracking-wide text-texto-suave">{{ k.texto }}</p>
          <p v-if="k.nota" class="mt-0.5 truncate text-[0.6875rem] text-texto-tenue">{{ k.nota }}</p>
        </div>
      </section>

      <div class="grid gap-4 lg:grid-cols-2">
        <!-- Semanas -->
        <section class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta">
          <div class="flex items-center gap-2 border-b border-borde-suave px-4 py-3">
            <ChartBarIcon class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">Eventos por semana</h2>
            <span class="ml-auto text-xs text-texto-suave">últimas 12</span>
          </div>
          <div class="px-4 pb-3 pt-4">
            <div class="flex h-32 items-end gap-1.5" role="img" :aria-label="`Eventos por semana: ${natillera.uso.semanas.join(', ')}`">
              <div v-for="(c, i) in natillera.uso.semanas" :key="i" class="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span v-if="c > 0" class="text-[0.625rem] tabular-nums text-texto-suave">{{ c }}</span>
                <span
                  class="w-full rounded-t"
                  :class="c > 0 ? 'bg-marca-tinta/70' : 'bg-superficie-hundida'"
                  :style="{ height: c > 0 ? `${Math.max(6, (c / maxSemana) * 85)}%` : '3px' }"
                />
              </div>
            </div>
            <div class="mt-1.5 flex gap-1.5">
              <span v-for="(e, i) in etiquetasSemanas" :key="i" class="flex-1 text-center text-[0.5625rem] text-texto-tenue">{{ e }}</span>
            </div>
          </div>
        </section>

        <!-- Qué se hace -->
        <section class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta">
          <div class="flex items-center gap-2 border-b border-borde-suave px-4 py-3">
            <BoltIcon class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">Qué se hace</h2>
          </div>
          <p v-if="porTipo.length === 0" class="px-4 py-8 text-center text-sm text-texto-suave">Todavía no hay actividad.</p>
          <table v-else class="w-full text-xs">
            <thead>
              <tr class="bg-superficie-suave text-left font-semibold text-texto-secundario">
                <th class="px-4 py-2">Acción</th>
                <th class="px-2 py-2 text-right">{{ dias }} días</th>
                <th class="px-2 py-2 text-right">Total</th>
                <th class="px-4 py-2 text-right">Última</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in porTipo" :key="t.tipo" class="border-t border-borde-suave">
                <td class="px-4 py-2">
                  <span class="flex items-center gap-1.5">
                    <span class="h-2 w-2 flex-shrink-0 rounded-full" :class="colorTipo(t.tipo)" aria-hidden="true" />
                    <span class="text-texto">{{ etiquetaTipo(t.tipo) }}</span>
                  </span>
                </td>
                <td class="px-2 py-2 text-right font-semibold tabular-nums text-texto">{{ miles(t.periodo) }}</td>
                <td class="px-2 py-2 text-right tabular-nums text-texto-suave">{{ miles(t.total) }}</td>
                <td class="whitespace-nowrap px-4 py-2 text-right text-texto-suave">{{ hace(t.ultima, ahora) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      <!-- Toda la información de la natillera -->
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <section v-for="b in bloquesInfo" :key="b.titulo" class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta">
          <div class="flex items-center gap-2 border-b border-borde-suave px-4 py-3">
            <component :is="b.icono" class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">{{ b.titulo }}</h2>
          </div>
          <dl class="divide-y divide-borde-suave text-xs">
            <div v-for="f in b.filas" :key="f[0]" class="flex items-baseline gap-3 px-4 py-2">
              <dt class="text-texto-suave">{{ f[0] }}</dt>
              <dd class="ml-auto min-w-0 break-words text-right font-semibold text-texto">{{ f[1] }}</dd>
            </div>
          </dl>
        </section>
      </div>

      <!-- Últimos eventos -->
      <section class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta">
        <div class="flex flex-col gap-2 border-b border-borde-suave px-4 py-3 sm:flex-row sm:items-center">
          <div class="flex items-center gap-2">
            <ClockIcon class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">Últimos eventos</h2>
            <span class="text-xs text-texto-suave">{{ eventosFiltrados.length }}</span>
          </div>
          <select
            v-model="tipoEvento"
            aria-label="Filtrar eventos por tipo"
            class="min-h-10 rounded-full border border-borde bg-superficie-suave px-3 text-base text-texto sm:ml-auto sm:text-sm"
          >
            <option value="">Todos los tipos</option>
            <option v-for="t in porTipoTotal" :key="t.tipo" :value="t.tipo">{{ etiquetaTipo(t.tipo) }}</option>
          </select>
        </div>

        <CargaCaja v-if="cargandoEventos" texto="Trayendo los eventos" />
        <p v-else-if="eventosFiltrados.length === 0" class="px-4 py-8 text-center text-sm text-texto-suave">Sin eventos.</p>
        <ul v-else class="divide-y divide-borde-suave">
          <li v-for="(e, i) in eventosVisibles" :key="i" class="flex items-start gap-3 px-4 py-2.5">
            <span class="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full" :class="colorTipo(e.tipo)" aria-hidden="true" />
            <span class="min-w-0 flex-1">
              <span class="block text-xs font-semibold text-texto">{{ etiquetaTipo(e.tipo, true) }}</span>
              <span v-if="e.detalle" class="block break-words text-xs text-texto-suave">{{ e.detalle }}</span>
            </span>
            <span class="flex-shrink-0 text-right text-[0.6875rem]">
              <span v-if="e.valor" class="block font-semibold tabular-nums text-texto">{{ pesos(e.valor) }}</span>
              <span class="block whitespace-nowrap text-texto-suave">{{ fechaHora(e.fecha) }}</span>
            </span>
          </li>
        </ul>
        <button
          v-if="eventosFiltrados.length > limiteEventos"
          type="button"
          class="min-h-11 w-full touch-manipulation border-t border-borde-suave text-xs font-semibold text-marca-tinta hover:bg-superficie-suave"
          @click="limiteEventos += PASO"
        >
          Ver más ({{ eventosFiltrados.length - limiteEventos }})
        </button>
      </section>
    </template>

    <p v-else-if="!cargando && !error" class="px-4 py-8 text-center text-sm text-texto-suave">
      No se encontró la natillera.
    </p>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowPathIcon,
  BanknotesIcon,
  BoltIcon,
  BuildingLibraryIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ClockIcon,
  GiftIcon,
  UserCircleIcon,
  UsersIcon
} from '@heroicons/vue/24/outline'
import BackButton from '../../components/BackButton.vue'
import CargaPantalla from '../../components/carga/CargaPantalla.vue'
import CargaCaja from '../../components/carga/CargaCaja.vue'
import { supabase } from '../../lib/supabase'
import {
  etiquetaTipo, colorTipo, tiposOrdenados, frecuenciaUso, hace, fechaHora, fechaCorta, pesos, miles
} from '../../utils/actividadNatilleras.js'

/*
 * Detalle de una natillera en el panel de actividad. Los datos y el resumen de uso salen del
 * mismo RPC que la lista (así las cifras coinciden siempre); los eventos, de otro, porque
 * solo hacen falta aquí.
 */

const PERIODOS = [7, 30, 90]
const PASO = 30
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const route = useRoute()
const router = useRouter()

const diasRuta = Number(route.query.dias)
const dias = ref(PERIODOS.includes(diasRuta) ? diasRuta : 30)
const cargando = ref(true)
const cargandoEventos = ref(false)
const error = ref('')
const natillera = ref(null)
const semanaInicio = ref(null)
const eventos = ref([])
const tipoEvento = ref('')
const limiteEventos = ref(PASO)
const ahora = ref(Date.now())
let relojId = null

const natilleraId = computed(() => route.params.natilleraId)

let consulta = 0
async function cargar() {
  const id = ++consulta
  cargando.value = true
  error.value = ''
  cargarEventos()
  const { data, error: err } = await supabase.rpc('superadmin_actividad_natilleras', { p_dias: dias.value })
  if (id !== consulta) return
  cargando.value = false
  if (err) {
    console.error('Detalle de actividad:', err)
    error.value = err.code === 'PGRST202'
      ? 'Falta aplicar la migración 079 en la base de datos.'
      : (err.message || 'No se pudo cargar la natillera')
    return
  }
  semanaInicio.value = data?.semana_inicio || null
  natillera.value = (data?.natilleras || []).find(n => n.id === natilleraId.value) || null
  ahora.value = Date.now()
}

async function cargarEventos() {
  cargandoEventos.value = true
  const { data, error: err } = await supabase.rpc('superadmin_eventos_natillera', {
    p_natillera_id: natilleraId.value,
    p_limite: 500
  })
  cargandoEventos.value = false
  if (err) {
    console.error('Eventos de la natillera:', err)
    return
  }
  eventos.value = data || []
  limiteEventos.value = PASO
}

watch(dias, (valor) => {
  router.replace({ query: { ...route.query, dias: valor } })
  cargar()
})
watch(natilleraId, (nuevo, anterior) => { if (nuevo && nuevo !== anterior) cargar() })
watch(tipoEvento, () => { limiteEventos.value = PASO })

const frecuencia = computed(() => frecuenciaUso(natillera.value?.uso, dias.value))
const porTipo = computed(() => tiposOrdenados(natillera.value?.uso?.por_tipo, 'total')
  .sort((a, b) => b.periodo - a.periodo || b.total - a.total))
const porTipoTotal = computed(() => tiposOrdenados(natillera.value?.uso?.por_tipo, 'total'))
const maxSemana = computed(() => Math.max(1, ...(natillera.value?.uso?.semanas || [0])))

// Etiqueta del lunes de cada semana, solo una de cada tres para que quepa en el celular
const etiquetasSemanas = computed(() => {
  if (!semanaInicio.value) return Array(12).fill('')
  const base = new Date(`${semanaInicio.value}T00:00:00`)
  return Array.from({ length: 12 }, (_, i) => {
    if (i % 3 !== 0) return ''
    const d = new Date(base)
    d.setDate(d.getDate() + i * 7)
    return `${d.getDate()} ${MESES[d.getMonth()]}`
  })
})

const kpisUso = computed(() => {
  const u = natillera.value.uso
  return [
    { valor: u.ultima ? hace(u.ultima, ahora.value) : 'Nunca', texto: 'Última actividad', nota: u.ultima_tipo ? etiquetaTipo(u.ultima_tipo, true) : '' },
    { valor: miles(u.dias_periodo), texto: `Días con uso (${dias.value})`, nota: `${miles(u.dias_total)} días en total` },
    { valor: miles(u.eventos_periodo), texto: `Eventos (${dias.value} días)`, nota: `${miles(u.eventos_total)} en total` },
    { valor: u.primera ? fechaCorta(u.primera) : '—', texto: 'Primer uso', nota: '' }
  ]
})

const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const mes = m => (m >= 1 && m <= 12 ? MESES_LARGOS[m - 1] : '—')

const bloquesInfo = computed(() => {
  const n = natillera.value
  const pctPagadas = n.cuotas.total > 0 ? Math.round((n.cuotas.pagadas / n.cuotas.total) * 100) : 0
  return [
    {
      titulo: 'Natillera', icono: CalendarDaysIcon,
      filas: [
        ['Estado', n.estado === 'cerrada' ? 'Cerrada' : 'Activa'],
        ['Periodicidad', n.periodicidad || '—'],
        ['Periodo', `${mes(n.mes_inicio)} a ${mes(n.mes_fin)} ${n.anio || ''}`.trim()],
        ['Fecha de inicio', fechaCorta(n.fecha_inicio)],
        ['Fecha de cierre', fechaCorta(n.fecha_cierre)],
        ['Cuotas automáticas', n.cuotas_automaticas ? 'Sí' : 'No'],
        ['Creada', fechaCorta(n.creada)],
        ...(n.descripcion ? [['Descripción', n.descripcion]] : [])
      ]
    },
    {
      titulo: 'Administrador', icono: UserCircleIcon,
      filas: [
        ['Nombre', n.admin?.nombre || '—'],
        ['Correo', n.admin?.email || '—'],
        ['Último acceso a la app', n.admin?.ultimo_acceso ? hace(n.admin.ultimo_acceso, ahora.value) : '—'],
        ['Colaboradores activos', miles(n.colaboradores)]
      ]
    },
    {
      titulo: 'Socios', icono: UsersIcon,
      filas: [
        ['Activos', miles(n.socios.activos)],
        ['Retirados', miles(n.socios.retirados)],
        ['Con la app vinculada', `${miles(n.socios.con_app)} de ${miles(n.socios.activos)}`]
      ]
    },
    {
      titulo: 'Cuotas', icono: BanknotesIcon,
      filas: [
        ['Generadas', miles(n.cuotas.total)],
        ['Pagadas', `${miles(n.cuotas.pagadas)} (${pctPagadas} %)`],
        ['En mora (socios activos)', miles(n.cuotas.mora)],
        ['Recaudado', pesos(n.cuotas.recaudado)]
      ]
    },
    {
      titulo: 'Préstamos', icono: BanknotesIcon,
      filas: [
        ['Otorgados', miles(n.prestamos.total)],
        ['Activos', miles(n.prestamos.activos)],
        ['Saldo por cobrar', pesos(n.prestamos.saldo)]
      ]
    },
    {
      titulo: 'Actividades', icono: GiftIcon,
      filas: [
        ['Creadas', miles(n.actividades.total)],
        ['En curso', miles(n.actividades.en_curso)]
      ]
    }
  ]
})

const eventosFiltrados = computed(() =>
  tipoEvento.value ? eventos.value.filter(e => e.tipo === tipoEvento.value) : eventos.value
)
const eventosVisibles = computed(() => eventosFiltrados.value.slice(0, limiteEventos.value))

onMounted(() => {
  cargar()
  relojId = setInterval(() => { ahora.value = Date.now() }, 60000)
})
onUnmounted(() => {
  if (relojId != null) clearInterval(relojId)
})
</script>
