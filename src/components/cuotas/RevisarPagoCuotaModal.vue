<template>
  <!--
    Revisar el pago de una cuota sin tocar la plata: cada abono (historial_pagos_cuota) con su
    fecha, forma, desglose, observaciones y comprobante. Lo único editable aquí es la nota y el
    comprobante (migración 078), que no cambian valores ni fechas. Cambiar valores o fecha es
    una acción aparte («Editar valores o fecha»), para que revisar no arriesgue el pago.
  -->
  <ModalWrapper
    :show="show"
    :z-index="55"
    align="bottom"
    :persistent="true"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-[55] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="32rem"
    @close="cerrar"
  >
    <!-- Cabecera: móvil en fila [icono | títulos | X]; escritorio en columna. X por flex. -->
    <div class="flex-shrink-0 bg-[#1B5E37] text-white">
      <div class="sm:hidden flex min-h-[4.2rem] items-center gap-3 pl-4 pr-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
        <div class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          <DocumentMagnifyingGlassIcon class="h-5 w-5 text-[#1B5E37]" />
        </div>
        <div class="min-w-0 flex-1 text-left">
          <h3 class="font-display text-base font-bold leading-tight">Revisar pago</h3>
          <p class="mt-0.5 truncate text-[0.6875rem] leading-snug text-white/90">{{ subtitulo }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full text-white hover:bg-white/15"
          aria-label="Cerrar"
          @click="cerrar"
        >
          <XMarkIcon class="h-6 w-6" />
        </button>
      </div>
      <div class="hidden sm:flex items-start gap-1 px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
        <div class="w-11 flex-shrink-0" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col items-center px-2 text-center">
          <!-- tema-fijo: círculo blanco con icono verde sobre la cabecera de marca -->
          <div class="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm">
            <DocumentMagnifyingGlassIcon class="h-6 w-6 text-[#1B5E37]" />
          </div>
          <h3 class="mt-2 font-display text-lg font-bold leading-tight">Revisar pago</h3>
          <p class="mt-1 text-xs leading-snug text-white/90">{{ subtitulo }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full text-white hover:bg-white/15"
          aria-label="Cerrar"
          @click="cerrar"
        >
          <XMarkIcon class="h-6 w-6" />
        </button>
      </div>
    </div>

    <!-- Cuerpo scrolleable + natiscroll -->
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref="scrollRef"
        class="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain bg-superficie-tarjeta px-5 py-5 [-webkit-overflow-scrolling:touch]"
        @scroll.passive="onScroll"
      >
        <!-- Resumen de la cuota -->
        <div v-if="cuota" class="rounded-xl border border-borde bg-superficie-suave p-4">
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-bold text-texto">{{ periodo }}</p>
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
              :class="estadoPagada
                ? 'bg-green-100 text-green-800 oscuro:bg-green-500/15 oscuro:text-green-300'
                : 'bg-amber-100 text-amber-800 oscuro:bg-amber-500/15 oscuro:text-amber-300'"
            >
              {{ estadoPagada ? 'Pagada' : 'Pago parcial' }}
            </span>
          </div>
          <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            <dt class="text-texto-suave">Valor de la cuota</dt>
            <dd class="text-right font-semibold tabular-nums text-texto">${{ formatMoney(cuota.valor_cuota) }}</dd>
            <dt class="text-texto-suave">Abonado a la cuota</dt>
            <dd class="text-right font-semibold tabular-nums text-texto">${{ formatMoney(cuota.valor_pagado) }}</dd>
            <template v-if="numero(cuota.valor_pagado_sancion) > 0">
              <dt class="text-texto-suave">Sanción pagada</dt>
              <dd class="text-right font-semibold tabular-nums text-texto">${{ formatMoney(cuota.valor_pagado_sancion) }}</dd>
            </template>
            <template v-if="numero(cuota.valor_ahorro_adicional) > 0">
              <dt class="text-texto-suave">Ahorro adicional</dt>
              <dd class="text-right font-semibold tabular-nums text-texto">${{ formatMoney(cuota.valor_ahorro_adicional) }}</dd>
            </template>
          </dl>
        </div>

        <CargaCaja v-if="cargando" texto="Cargando los pagos" detalle="Abonos, observaciones y comprobantes" />

        <p v-else-if="error" class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 oscuro:border-red-500/30 oscuro:bg-red-500/15 oscuro:text-red-300">
          {{ error }}
        </p>

        <p v-else-if="abonos.length === 0" class="rounded-lg border border-borde bg-superficie-suave px-3 py-3 text-sm text-texto-secundario">
          Este pago se registró antes de que la app guardara cada abono por separado: solo se ven los totales de arriba.
        </p>

        <!-- Un bloque por abono -->
        <article
          v-for="(abono, i) in abonos"
          v-else
          :key="abono.id"
          class="rounded-xl border border-borde bg-superficie-tarjeta p-4 shadow-sm"
        >
          <header class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-semibold uppercase tracking-wide text-texto-suave">
                Abono {{ i + 1 }} de {{ abonos.length }}
              </p>
              <p class="mt-0.5 text-sm font-bold text-texto">{{ formatoFecha(abono.fecha_pago) }}</p>
              <p class="text-xs capitalize text-texto-secundario">{{ abono.forma_pago || 'efectivo' }}</p>
            </div>
            <p class="flex-shrink-0 text-lg font-bold tabular-nums text-natillera-700 oscuro:text-natillera-300">
              ${{ formatMoney(abono.valor_total) }}
            </p>
          </header>

          <!-- Desglose: a qué se fue la plata de este abono -->
          <ul class="mt-3 space-y-1 border-t border-borde-suave pt-3 text-sm">
            <li v-for="linea in desglose(abono)" :key="linea.clave" class="flex justify-between gap-3">
              <span class="min-w-0 truncate text-texto-secundario">{{ linea.etiqueta }}</span>
              <span class="flex-shrink-0 tabular-nums font-medium text-texto">${{ formatMoney(linea.valor) }}</span>
            </li>
          </ul>

          <!-- Observaciones y comprobante: ver, y editar si tiene permiso -->
          <div class="mt-3 border-t border-borde-suave pt-3">
            <template v-if="editandoId !== abono.id">
              <p v-if="abono.observaciones" class="whitespace-pre-line break-words text-sm text-texto">{{ abono.observaciones }}</p>
              <p v-else class="text-sm italic text-texto-suave">Sin observaciones</p>

              <!-- Foto: se ve directo; tocarla la abre en grande. PDF (o una foto que el
                   navegador no sabe pintar, como HEIC fuera de Safari): enlace. -->
              <a
                v-if="abono.soporte_url && esImagenVisible(abono)"
                :href="abono.soporte_url"
                target="_blank"
                rel="noopener"
                class="mt-2 block overflow-hidden rounded-lg border border-borde bg-superficie-suave [touch-action:manipulation]"
                :aria-label="`Abrir comprobante ${abono.soporte_nombre || ''} en grande`"
              >
                <img
                  :src="abono.soporte_url"
                  :alt="`Comprobante del abono del ${formatoFecha(abono.fecha_pago)}`"
                  loading="lazy"
                  class="mx-auto block max-h-[26rem] w-full object-contain"
                  @error="imagenFallida(abono)"
                />
              </a>
              <a
                v-else-if="abono.soporte_url"
                :href="abono.soporte_url"
                target="_blank"
                rel="noopener"
                class="mt-1 inline-flex min-h-[44px] max-w-full items-center gap-2 text-sm font-semibold text-natillera-700 hover:underline oscuro:text-natillera-300 [touch-action:manipulation]"
              >
                <PaperClipIcon class="h-4 w-4 flex-shrink-0" />
                <span class="truncate">Ver comprobante{{ abono.soporte_nombre ? ` · ${abono.soporte_nombre}` : '' }}</span>
              </a>
              <p v-else-if="abono.soporte_ruta" class="mt-1 text-xs text-texto-suave">Comprobante adjunto (no se pudo abrir ahora)</p>
              <p v-else class="mt-1 text-sm italic text-texto-suave">Sin comprobante</p>

              <button
                v-if="puedeEditarSoporte"
                type="button"
                class="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg px-1 text-sm font-semibold text-natillera-700 hover:underline oscuro:text-natillera-300 [touch-action:manipulation]"
                @click="empezarEdicion(abono)"
              >
                <PencilSquareIcon class="h-4 w-4" />
                {{ abono.observaciones || abono.soporte_ruta ? 'Cambiar nota o comprobante' : 'Agregar nota o comprobante' }}
              </button>
            </template>

            <template v-else>
              <SoportePagoCampos v-model:observaciones="borrador.observaciones" v-model:archivo="borrador.archivo" />
              <label
                v-if="abono.soporte_ruta && !borrador.archivo"
                class="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-texto-secundario"
              >
                <input v-model="borrador.quitarSoporte" type="checkbox" class="h-4 w-4 rounded border-borde-fuerte text-red-600" />
                Quitar el comprobante actual ({{ abono.soporte_nombre || 'archivo' }})
              </label>
              <p v-if="abono.soporte_ruta && borrador.archivo" class="mt-2 text-xs text-texto-suave">
                El archivo nuevo reemplaza al comprobante actual.
              </p>
              <div class="mt-3 flex gap-2">
                <button type="button" class="btn-modal-secondary flex-1" :disabled="guardando" @click="cancelarEdicion">Cancelar</button>
                <button type="button" class="btn-modal-primary flex-1" :disabled="guardando" @click="guardarSoporte(abono)">
                  <CargaBoton v-if="guardando" pequena />
                  {{ guardando ? 'Guardando…' : 'Guardar' }}
                </button>
              </div>
            </template>
          </div>
        </article>
      </div>
      <NatiscrollHint :show="hayMas" />
    </div>

    <!-- Pie fijo: revisar es lo normal; cambiar plata o fecha es una decisión aparte -->
    <div class="flex-shrink-0 space-y-2 border-t border-borde bg-superficie-tarjeta px-5 pt-4 pb-[calc(max(1.25rem,env(safe-area-inset-bottom))+var(--tapado-inferior,0px))]">
      <div class="flex gap-3">
        <button type="button" class="btn-modal-secondary flex-1" @click="cerrar">Cerrar</button>
        <button
          v-if="puedeEditarValores"
          type="button"
          class="btn-modal-primary flex-1"
          :disabled="editandoId !== null"
          @click="emit('editar-valores', cuota)"
        >
          <PencilIcon class="h-4 w-4" />
          Editar valores o fecha
        </button>
      </div>
    </div>
  </ModalWrapper>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { DocumentMagnifyingGlassIcon, PaperClipIcon, PencilIcon, PencilSquareIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import ModalWrapper from '../ModalWrapper.vue'
import NatiscrollHint from '../NatiscrollHint.vue'
import CargaCaja from '../carga/CargaCaja.vue'
import CargaBoton from '../carga/CargaBoton.vue'
import SoportePagoCampos from './SoportePagoCampos.vue'
import { supabase } from '../../lib/supabase'
import { formatMoney } from '../../utils/formatMoney'
import { useBodyScrollLock } from '../../composables/useBodyScrollLock'
import { useNatiscroll } from '../../composables/useNatiscroll'
import { subirSoportePago, borrarSoportePago, urlSoportePago } from '../../composables/useSoportePago'
import { useNotificationStore } from '../../stores/notifications'

const props = defineProps({
  show: { type: Boolean, default: false },
  cuota: { type: Object, default: null },
  natilleraId: { type: String, default: '' },
  /** Etiqueta del período («Mayo 2026 · 1ª quincena»), la misma que usa la vista. */
  periodo: { type: String, default: '' },
  /** Admin: cambiar nota/comprobante (la RLS de update de historial_pagos_cuota es solo admin). */
  puedeEditarSoporte: { type: Boolean, default: false },
  /** Quien gestiona cuotas: abre el modal de edición de valores. */
  puedeEditarValores: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'editar-valores'])

const notificationStore = useNotificationStore()
useBodyScrollLock(computed(() => props.show))
const { scrollRef, hayMas, onScroll } = useNatiscroll(computed(() => props.show))

const abonos = ref([])
const cargando = ref(false)
const error = ref('')
const editandoId = ref(null)
const guardando = ref(false)
const borrador = reactive({ observaciones: '', archivo: null, quitarSoporte: false })

const numero = v => Number(v) || 0
const estadoPagada = computed(() => (props.cuota?.estadoReal || props.cuota?.estado) === 'pagada')
const subtitulo = computed(() => {
  const nombre = props.cuota?.socio_natillera?.socio?.nombre || 'Socio'
  return props.periodo ? `${nombre} · ${props.periodo}` : nombre
})

function formatoFecha(iso) {
  if (!iso) return 'Sin fecha'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Sin fecha'
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** A qué conceptos se fue el dinero de un abono, en el orden en que se reparte. */
function desglose(a) {
  const lineas = []
  if (numero(a.valor_sancion) > 0) lineas.push({ clave: 'sancion', etiqueta: 'Sanción', valor: a.valor_sancion })
  const actividades = Array.isArray(a.detalle_actividades) ? a.detalle_actividades : []
  if (actividades.length > 0) {
    actividades.forEach((act, k) => {
      if (numero(act.valor) > 0) lineas.push({ clave: `act-${k}`, etiqueta: act.nombre || 'Actividad', valor: act.valor })
    })
  } else if (numero(a.valor_actividades) > 0) {
    lineas.push({ clave: 'actividades', etiqueta: 'Actividades', valor: a.valor_actividades })
  }
  if (numero(a.valor_cuotas_prestamo) > 0) lineas.push({ clave: 'prestamo', etiqueta: 'Cuotas de préstamo', valor: a.valor_cuotas_prestamo })
  if (numero(a.valor_cuota) > 0) lineas.push({ clave: 'cuota', etiqueta: 'Cuota (ahorro)', valor: a.valor_cuota })
  if (numero(a.valor_ahorro_adicional) > 0) lineas.push({ clave: 'adicional', etiqueta: 'Ahorro adicional', valor: a.valor_ahorro_adicional })
  if (numero(a.impuesto_4x1000) > 0) lineas.push({ clave: 'gmf', etiqueta: '4×1000', valor: a.impuesto_4x1000 })
  const abonosSiguientes = Array.isArray(a.detalle_abonos_siguientes) ? a.detalle_abonos_siguientes : []
  abonosSiguientes.forEach((s, k) => {
    if (numero(s.valor) > 0) lineas.push({ clave: `sig-${k}`, etiqueta: `Abono a ${s.periodo || 'otra cuota'}`, valor: s.valor })
  })
  return lineas
}

// Fotos que no se pudieron pintar (p. ej. HEIC fuera de Safari): pasan a enlace
const imagenesFallidas = ref(new Set())
function esImagenVisible(abono) {
  return (abono.soporte_mime || '').startsWith('image/') && !imagenesFallidas.value.has(abono.id)
}
function imagenFallida(abono) {
  imagenesFallidas.value = new Set(imagenesFallidas.value).add(abono.id)
}

/*
 * La URL del comprobante se firma al cargar, no al tocar: en iOS un enlace que espera un
 * await pierde el gesto y Safari bloquea la pestaña. Dura 15 min.
 */
async function conUrl(fila) {
  if (!fila.soporte_ruta) return { ...fila, soporte_url: null }
  try {
    return { ...fila, soporte_url: await urlSoportePago(fila.soporte_ruta) }
  } catch {
    return { ...fila, soporte_url: null }
  }
}

async function cargar() {
  const cuotaId = props.cuota?.id
  if (!cuotaId) return
  cargando.value = true
  error.value = ''
  abonos.value = []
  try {
    const { data, error: e } = await supabase
      .from('historial_pagos_cuota')
      .select('*')
      .eq('cuota_id', cuotaId)
      .order('fecha_pago', { ascending: true })
      .order('created_at', { ascending: true })
    if (e) throw e
    const filas = await Promise.all((data || []).map(conUrl))
    // Pudo cambiar de cuota mientras se firmaban las URLs
    if (props.cuota?.id === cuotaId) abonos.value = filas
  } catch (e) {
    error.value = 'No se pudieron cargar los pagos de esta cuota. Cierra y vuelve a intentar.'
    console.error('Revisar pago:', e?.message || e)
  } finally {
    cargando.value = false
  }
}

// Se recarga cada vez que se muestra: al volver de «Editar valores» los datos pudieron cambiar.
watch(() => props.show, (visible) => {
  if (!visible) {
    cancelarEdicion()
    return
  }
  cargar()
}, { immediate: true })

function empezarEdicion(abono) {
  editandoId.value = abono.id
  borrador.observaciones = abono.observaciones || ''
  borrador.archivo = null
  borrador.quitarSoporte = false
}

function cancelarEdicion() {
  editandoId.value = null
  borrador.observaciones = ''
  borrador.archivo = null
  borrador.quitarSoporte = false
}

async function guardarSoporte(abono) {
  if (guardando.value) return
  guardando.value = true
  let nuevo = null
  try {
    if (borrador.archivo) {
      nuevo = await subirSoportePago({ natilleraId: props.natilleraId, cuotaId: abono.cuota_id, archivo: borrador.archivo })
    }
    const cambios = { observaciones: borrador.observaciones.trim() || null }
    if (nuevo) {
      Object.assign(cambios, { soporte_ruta: nuevo.ruta, soporte_nombre: nuevo.nombre, soporte_mime: nuevo.mime })
    } else if (borrador.quitarSoporte) {
      Object.assign(cambios, { soporte_ruta: null, soporte_nombre: null, soporte_mime: null })
    }
    // .select() para detectar el update que la RLS descarta en silencio (0 filas)
    const { data, error: e } = await supabase
      .from('historial_pagos_cuota').update(cambios).eq('id', abono.id).select('*')
    if (e) throw e
    if (!data?.length) throw new Error('No tienes permiso para cambiar este pago')

    // El archivo anterior ya no lo referencia nadie
    if ((nuevo || borrador.quitarSoporte) && abono.soporte_ruta) borrarSoportePago(abono.soporte_ruta)

    const actualizado = await conUrl(data[0])
    abonos.value = abonos.value.map(a => (a.id === abono.id ? actualizado : a))
    cancelarEdicion()
    notificationStore.success('Se guardaron la nota y el comprobante del abono.', 'Revisar pago')
  } catch (e) {
    if (nuevo) borrarSoportePago(nuevo.ruta)
    notificationStore.error(`No se pudo guardar: ${e?.message || e}`, 'Revisar pago')
  } finally {
    guardando.value = false
  }
}

function cerrar() {
  if (guardando.value) return
  emit('close')
}
</script>
