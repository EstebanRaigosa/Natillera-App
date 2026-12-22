<template>
  <div class="mx-auto max-w-7xl space-y-5 pb-6 sm:space-y-6">
    <header class="ds-page-header">
      <div class="ds-page-header__row">
        <div class="ds-page-header__lead">
          <BackButton to="/dashboard" :inline="true" />
          <div class="ds-page-header__icon">
            <ChartBarIcon class="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h1 class="ds-page-header__title truncate">Actividad de natilleras</h1>
            <p class="ds-page-header__sub hidden sm:block">
              Cuáles se usan, con qué frecuencia, qué es lo que más se hace y cuándo fue lo último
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

    <!-- Periodo: todo lo de la pantalla (frecuencia, «qué se hace», eventos) se mide en él -->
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
      <button
        type="button"
        class="flex min-h-11 min-w-11 touch-manipulation items-center justify-center gap-1.5 rounded-full border border-borde bg-superficie-tarjeta px-3 text-xs font-semibold text-texto-suave sm:hidden"
        :disabled="cargando"
        aria-label="Actualizar"
        @click="cargar"
      >
        <ArrowPathIcon class="h-4 w-4" :class="{ 'animate-spin': cargando }" aria-hidden="true" />
        Actualizar
      </button>
    </div>

    <CargaPantalla :visible="cargando && natilleras.length === 0" text="Midiendo el uso de las natilleras" />

    <div
      v-if="error"
      class="rounded-2xl border border-red-200 oscuro:border-red-500/30 bg-red-50 oscuro:bg-red-500/15 px-4 py-3 text-sm font-medium text-red-800 oscuro:text-red-300"
    >
      {{ error }}
      <button type="button" class="ml-2 font-semibold underline" @click="cargar">Reintentar</button>
    </div>

    <template v-if="natilleras.length > 0">
      <!-- Resumen -->
      <section class="grid grid-cols-2 overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta sm:grid-cols-4 sm:divide-x sm:divide-borde">
        <div v-for="(k, i) in kpis" :key="k.texto" class="px-3 py-3 text-center" :class="{ 'border-b border-borde sm:border-b-0': i < 2, 'border-r border-borde sm:border-r-0': i % 2 === 0 }">
          <p class="font-display text-xl font-extrabold tabular-nums sm:text-2xl" :class="i === 0 ? 'text-marca-tinta' : 'text-texto'">{{ k.valor }}</p>
          <p class="mt-0.5 text-[0.6875rem] uppercase tracking-wide text-texto-suave">{{ k.texto }}</p>
        </div>
      </section>

      <div class="grid gap-4 lg:grid-cols-5">
        <!-- Qué es lo que más se hace -->
        <section class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta lg:col-span-3">
          <div class="flex items-center gap-2 border-b border-borde-suave px-4 py-3">
            <BoltIcon class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">Lo que más se hace</h2>
            <span class="ml-auto text-xs text-texto-suave">últimos {{ dias }} días</span>
          </div>
          <p v-if="queSeHace.length === 0" class="px-4 py-8 text-center text-sm text-texto-suave">
            Ninguna natillera tuvo movimiento en este periodo.
          </p>
          <ul v-else class="space-y-3 px-4 py-4">
            <li v-for="t in queSeHace" :key="t.tipo">
              <div class="flex items-baseline gap-2 text-xs">
                <span class="font-semibold text-texto">{{ etiquetaTipo(t.tipo) }}</span>
                <span class="text-texto-suave">en {{ t.natilleras }} {{ t.natilleras === 1 ? 'natillera' : 'natilleras' }}</span>
                <span class="ml-auto font-semibold tabular-nums text-texto">{{ miles(t.eventos) }}</span>
              </div>
              <div class="mt-1 h-2 overflow-hidden rounded-full bg-superficie-hundida">
                <div class="h-full rounded-full" :class="colorTipo(t.tipo)" :style="{ width: `${(t.eventos / queSeHace[0].eventos) * 100}%` }" />
              </div>
            </li>
          </ul>
        </section>

        <!-- Cómo se reparte el uso -->
        <section class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta lg:col-span-2">
          <div class="flex items-center gap-2 border-b border-borde-suave px-4 py-3">
            <ClockIcon class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">Frecuencia de uso</h2>
          </div>
          <ul class="divide-y divide-borde-suave">
            <li v-for="f in repartoFrecuencia" :key="f.clave">
              <button
                type="button"
                class="flex min-h-11 w-full touch-manipulation items-center gap-3 px-4 py-2.5 text-left hover:bg-superficie-suave"
                :class="{ 'bg-superficie-suave': filtro === f.clave }"
                :aria-pressed="filtro === f.clave"
                @click="alternarFiltro(f.clave)"
              >
                <span class="rounded-full px-2 py-0.5 text-[0.6875rem] font-bold" :class="f.clase">{{ f.texto }}</span>
                <span class="min-w-0 flex-1 truncate text-xs text-texto-suave">{{ f.ayuda }}</span>
                <span class="font-display text-base font-extrabold tabular-nums text-texto">{{ f.cantidad }}</span>
              </button>
            </li>
          </ul>
        </section>
      </div>

      <!-- Lista -->
      <section class="overflow-hidden rounded-2xl border border-borde bg-superficie-tarjeta">
        <div class="flex flex-col gap-2 border-b border-borde-suave px-4 py-3 sm:flex-row sm:items-center">
          <div class="flex items-center gap-2">
            <BuildingLibraryIcon class="h-4 w-4 text-marca-tinta" />
            <h2 class="font-display text-sm font-bold text-texto-fuerte">Natilleras</h2>
            <span class="text-xs text-texto-suave">{{ visibles.length }} de {{ natilleras.length }}</span>
            <button
              v-if="filtro !== 'todas'"
              type="button"
              class="min-h-11 touch-manipulation rounded-full px-2 text-xs font-semibold text-marca-tinta underline"
              @click="filtro = 'todas'"
            >Quitar filtro</button>
          </div>
          <div class="flex flex-1 items-center gap-2 sm:justify-end">
            <!-- 16 px: con menos, iOS hace zoom al enfocar el campo -->
            <input
              v-model="busqueda"
              type="search"
              placeholder="Buscar natillera o admin"
              aria-label="Buscar natillera o administrador"
              class="min-h-10 min-w-0 flex-1 rounded-full border border-borde bg-superficie-suave px-4 text-base text-texto placeholder:text-texto-tenue sm:max-w-xs"
            >
            <select
              v-model="orden"
              aria-label="Ordenar"
              class="min-h-10 rounded-full border border-borde bg-superficie-suave px-3 text-base text-texto sm:text-sm"
            >
              <option value="ultima">Última actividad</option>
              <option value="dias">Más días de uso</option>
              <option value="eventos">Más eventos</option>
              <option value="socios">Más socios</option>
              <option value="nombre">Nombre</option>
            </select>
          </div>
        </div>

        <p v-if="visibles.length === 0" class="px-4 py-8 text-center text-sm text-texto-suave">
          Ninguna natillera coincide.
        </p>

        <ul class="divide-y divide-borde-suave">
          <li v-for="n in visibles" :key="n.id">
            <router-link
              :to="{ name: 'ActividadNatilleraDetalleAdmin', params: { natilleraId: n.id }, query: { dias } }"
              class="flex touch-manipulation flex-col gap-2 px-4 py-3 hover:bg-superficie-suave lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_minmax(0,1.2fr)_minmax(0,1.2fr)] lg:items-center lg:gap-4"
            >
              <!-- Natillera y administrador -->
              <span class="min-w-0">
                <span class="flex items-center gap-2">
                  <span class="truncate text-sm font-semibold text-texto-fuerte">{{ n.nombre }}</span>
                  <span v-if="n.estado === 'cerrada'" class="flex-shrink-0 rounded-full bg-superficie-hundida px-1.5 py-px text-[0.625rem] font-semibold text-texto-suave">Cerrada</span>
                </span>
                <span class="block truncate text-xs text-texto-suave">
                  {{ n.admin?.nombre || n.admin?.email || 'Sin administrador' }} · {{ n.socios.activos }} socios
                </span>
              </span>

              <!-- Frecuencia -->
              <span class="flex items-center gap-2">
                <span class="rounded-full px-2 py-0.5 text-[0.6875rem] font-bold" :class="n.frecuencia.clase">{{ n.frecuencia.texto }}</span>
                <span class="text-xs tabular-nums text-texto-suave">{{ n.uso.dias_periodo }} de {{ dias }} días</span>
              </span>

              <!-- Últimas 12 semanas -->
              <span
                class="flex h-7 items-end gap-[2px]"
                role="img"
                :aria-label="`Eventos por semana en las últimas 12 semanas: ${n.uso.semanas.join(', ')}`"
              >
                <span
                  v-for="(c, i) in n.uso.semanas"
                  :key="i"
                  class="w-full rounded-sm"
                  :class="c > 0 ? 'bg-marca-tinta/70' : 'bg-superficie-hundida'"
                  :style="{ height: c > 0 ? `${Math.max(15, (c / n.maxSemana) * 100)}%` : '3px' }"
                />
              </span>

              <!-- Lo que más hace -->
              <span class="min-w-0 text-xs">
                <template v-if="n.principal">
                  <span class="flex items-center gap-1.5">
                    <span class="h-2 w-2 flex-shrink-0 rounded-full" :class="colorTipo(n.principal.tipo)" aria-hidden="true" />
                    <span class="truncate text-texto">{{ etiquetaTipo(n.principal.tipo) }}</span>
                  </span>
                  <span class="block text-texto-suave">{{ miles(n.uso.eventos_periodo) }} eventos en el periodo</span>
                </template>
                <span v-else class="text-texto-tenue">Sin eventos en el periodo</span>
              </span>

              <!-- Última actividad -->
              <span class="flex min-w-0 items-center gap-2 text-xs">
                <span class="min-w-0 flex-1">
                  <span class="block font-semibold text-texto">{{ n.uso.ultima ? hace(n.uso.ultima, ahora) : 'Nunca' }}</span>
                  <span v-if="n.uso.ultima_tipo" class="block truncate text-texto-suave">
                    {{ etiquetaTipo(n.uso.ultima_tipo, true) }}<template v-if="n.uso.ultima_detalle"> · {{ n.uso.ultima_detalle }}</template>
                  </span>
                </span>
                <ChevronRightIcon class="h-4 w-4 flex-shrink-0 text-texto-tenue" aria-hidden="true" />
              </span>
            </router-link>
          </li>
        </ul>
      </section>

      <p class="px-1 text-[0.6875rem] leading-relaxed text-texto-suave">
        La frecuencia se mide en días con actividad y no en cantidad de eventos: crear una serie de rifas o
        cargar socios en bloque suma muchos eventos en un minuto. Uso diario = actividad en al menos el 40 % de
        los días; semanal = al menos un día por semana en promedio.
      </p>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowPathIcon,
  BoltIcon,
  BuildingLibraryIcon,
  ChartBarIcon,
  ChevronRightIcon,
  ClockIcon
} from '@heroicons/vue/24/outline'
import BackButton from '../../components/BackButton.vue'
import CargaPantalla from '../../components/carga/CargaPantalla.vue'
import { supabase } from '../../lib/supabase'
import { normalizeText } from '../../utils/normalizeText.js'
import {
  FRECUENCIAS, etiquetaTipo, colorTipo, tiposOrdenados, frecuenciaUso, hace, miles
} from '../../utils/actividadNatilleras.js'

/*
 * Panel de actividad por natillera (superadmin). Un solo RPC trae todo: los datos de cada
 * natillera y su uso en el periodo. Quien protege es la base (`es_super_admin()` dentro del
 * RPC); el guard de la ruta solo evita el paseo.
 */

const PERIODOS = [7, 30, 90]
const route = useRoute()
const router = useRouter()

const diasRuta = Number(route.query.dias)
const dias = ref(PERIODOS.includes(diasRuta) ? diasRuta : 30)
const cargando = ref(true)
const error = ref('')
const datos = ref([])
const busqueda = ref('')
const orden = ref('ultima')
const filtro = ref('todas')

// El «hace X» envejece solo mientras la pantalla está abierta
const ahora = ref(Date.now())
let relojId = null

let consulta = 0
async function cargar() {
  const id = ++consulta
  cargando.value = true
  error.value = ''
  const { data, error: err } = await supabase.rpc('superadmin_actividad_natilleras', { p_dias: dias.value })
  if (id !== consulta) return
  cargando.value = false
  if (err) {
    console.error('Actividad de natilleras:', err)
    error.value = err.code === 'PGRST202'
      ? 'Falta aplicar la migración 079 en la base de datos.'
      : (err.message || 'No se pudo cargar la actividad')
    return
  }
  datos.value = data?.natilleras || []
  ahora.value = Date.now()
}

watch(dias, (valor) => {
  // El periodo va en la URL: al volver del detalle se mantiene
  router.replace({ query: { ...route.query, dias: valor } })
  cargar()
})

const natilleras = computed(() => datos.value.map(n => ({
  ...n,
  frecuencia: frecuenciaUso(n.uso, dias.value),
  principal: tiposOrdenados(n.uso?.por_tipo)[0] || null,
  maxSemana: Math.max(1, ...(n.uso?.semanas || [0]))
})))

const kpis = computed(() => {
  const lista = natilleras.value
  const conUso = lista.filter(n => n.uso.dias_periodo > 0).length
  const abiertasSinUso = lista.filter(n => n.estado !== 'cerrada' && n.uso.dias_periodo === 0).length
  const eventos = lista.reduce((s, n) => s + (n.uso.eventos_periodo || 0), 0)
  return [
    { valor: miles(lista.length), texto: 'Natilleras' },
    { valor: miles(conUso), texto: `Con uso en ${dias.value} días` },
    { valor: miles(abiertasSinUso), texto: 'Abiertas sin uso' },
    { valor: miles(eventos), texto: 'Eventos en el periodo' }
  ]
})

const queSeHace = computed(() => {
  const acumulado = {}
  for (const n of natilleras.value) {
    for (const t of tiposOrdenados(n.uso?.por_tipo)) {
      if (!acumulado[t.tipo]) acumulado[t.tipo] = { tipo: t.tipo, eventos: 0, natilleras: 0 }
      acumulado[t.tipo].eventos += t.periodo
      acumulado[t.tipo].natilleras++
    }
  }
  return Object.values(acumulado).sort((a, b) => b.eventos - a.eventos)
})

const repartoFrecuencia = computed(() =>
  Object.values(FRECUENCIAS).map(f => ({
    ...f,
    cantidad: natilleras.value.filter(n => n.frecuencia.clave === f.clave).length
  }))
)

function alternarFiltro(clave) {
  filtro.value = filtro.value === clave ? 'todas' : clave
}

const ORDENES = {
  ultima: (a, b) => new Date(b.uso.ultima || 0) - new Date(a.uso.ultima || 0),
  dias: (a, b) => b.uso.dias_periodo - a.uso.dias_periodo || b.uso.eventos_periodo - a.uso.eventos_periodo,
  eventos: (a, b) => b.uso.eventos_periodo - a.uso.eventos_periodo,
  socios: (a, b) => b.socios.activos - a.socios.activos,
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es')
}

const visibles = computed(() => {
  const texto = normalizeText(busqueda.value.trim())
  return natilleras.value
    .filter(n => filtro.value === 'todas' || n.frecuencia.clave === filtro.value)
    .filter(n => !texto || [n.nombre, n.admin?.nombre, n.admin?.email].some(v => normalizeText(v || '').includes(texto)))
    .sort(ORDENES[orden.value])
})

onMounted(() => {
  cargar()
  relojId = setInterval(() => { ahora.value = Date.now() }, 60000)
})
onUnmounted(() => {
  if (relojId != null) clearInterval(relojId)
})
</script>
