<template>
  <ModalWrapper
    :show="show"
    :z-index="50"
    align="bottom"
    :ios-soft-backdrop="true"
    overlay-class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-md max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="28rem"
    @close="emit('close')"
  >
    <!-- Cabecera móvil: una sola fila (inicial + textos + X) -->
    <div class="flex-shrink-0 bg-[#1B5E37] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:hidden">
      <div class="flex min-h-[4.2rem] items-center gap-3">
        <div class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/15 font-display text-sm font-extrabold text-white">
          {{ iniciales }}
        </div>
        <div class="min-w-0 flex-1">
          <h2 class="truncate font-display text-base font-bold leading-tight text-white">{{ nombre }}</h2>
          <p class="mt-0.5 truncate text-[0.6875rem] leading-snug text-white/80">{{ subtitulo }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full text-white/90 hover:bg-white/10"
          aria-label="Cerrar"
          @click="emit('close')"
        >
          <XMarkIcon class="h-5 w-5" />
        </button>
      </div>
    </div>

    <!-- Cabecera desktop: inicial arriba, textos centrados, X en la tercera columna del flex -->
    <div class="hidden flex-shrink-0 bg-[#1B5E37] px-6 pb-5 pt-[max(1rem,env(safe-area-inset-top))] sm:block">
      <div class="flex items-start">
        <div class="w-11 flex-shrink-0" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col items-center text-center">
          <div class="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 font-display text-base font-extrabold text-white">
            {{ iniciales }}
          </div>
          <h2 class="max-w-full truncate font-display text-lg font-bold leading-tight text-white">{{ nombre }}</h2>
          <p class="mt-1 text-xs leading-snug text-white/80">{{ subtitulo }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-white/90 hover:bg-white/10"
          aria-label="Cerrar"
          @click="emit('close')"
        >
          <XMarkIcon class="h-5 w-5" />
        </button>
      </div>
    </div>

    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        v-if="dato"
        ref="scrollRef"
        class="flex-1 min-h-0 space-y-4 overflow-y-auto overflow-x-hidden bg-superficie-tarjeta px-5 pb-4 pt-5 overscroll-contain [-webkit-overflow-scrolling:touch] sm:px-6"
        @scroll.passive="onScroll"
      >
        <!-- Lo que se venía a mirar: cuánto recibe o cuánto debe -->
        <div
          class="rounded-2xl px-4 py-3.5 text-center"
          :class="debe ? 'border border-orange-200 oscuro:border-orange-500/30 bg-orange-50 oscuro:bg-orange-500/15' : 'bg-marca-suave'"
        >
          <p class="font-display text-[0.6875rem] font-bold uppercase tracking-wide" :class="debe ? 'text-orange-800 oscuro:text-orange-300' : 'text-marca-tinta'">
            {{ debe ? 'Queda debiendo' : 'Recibe' }}
          </p>
          <p class="mt-1 font-display text-3xl font-extrabold tabular-nums" :class="debe ? 'text-orange-700 oscuro:text-orange-300' : 'text-marca-tinta'">
            ${{ formatMoney(Math.abs(totalFinal)) }}
          </p>
        </div>

        <!-- La cuenta, de arriba abajo -->
        <dl class="divide-y divide-borde-suave overflow-hidden rounded-xl border border-borde">
          <div class="flex items-start justify-between gap-3 px-3 py-2.5">
            <dt class="min-w-0">
              <span class="block text-sm text-texto-medio">Ahorro</span>
              <span class="block text-xs text-texto-suave">
                {{ dato.cantidadCuotasPagadas ?? 0 }} {{ (dato.cantidadCuotasPagadas || 0) === 1 ? 'cuota' : 'cuotas' }}
                de ${{ formatMoney(dato.montoAhorradoMensual) }} · {{ periodicidad === 'quincenal' ? 'Quincenal' : 'Mensual' }}
              </span>
              <span v-if="(dato.ahorroAdicional || 0) > 0" class="block text-xs text-texto-suave">
                Incluye ${{ formatMoney(dato.ahorroAdicional) }} de ahorro adicional
              </span>
            </dt>
            <dd class="flex-shrink-0 font-display text-sm font-bold tabular-nums text-texto-fuerte">${{ formatMoney(dato.neto?.ahorro ?? dato.ahorro) }}</dd>
          </div>
          <div class="px-3 py-2.5">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-sm text-texto-medio">+ Utilidades</dt>
              <dd class="flex-shrink-0 font-display text-sm font-bold tabular-nums text-texto-fuerte">${{ formatMoney(dato.neto?.utilidadesTotal ?? dato.utilidades) }}</dd>
            </div>
            <ul v-if="conceptos.length > 0" class="mt-1.5 space-y-0.5 border-l-2 border-[#E8F5E9] oscuro:border-borde pl-3">
              <li v-for="concepto in conceptos" :key="concepto.tipo" class="flex items-center justify-between gap-3 text-xs">
                <span class="truncate text-texto-suave">{{ concepto.label }}</span>
                <span class="flex-shrink-0 tabular-nums text-texto-secundario">${{ formatMoney(concepto.monto) }}</span>
              </li>
            </ul>
          </div>
          <div v-if="(dato.descuentos || 0) > 0" class="px-3 py-2.5">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-sm text-texto-medio">− Descuentos</dt>
              <dd class="flex-shrink-0 font-display text-sm font-bold tabular-nums text-red-700 oscuro:text-red-300">−${{ formatMoney(dato.descuentos) }}</dd>
            </div>
            <ul v-if="dato.descuentosDesglose" class="mt-1.5 space-y-0.5 border-l-2 border-red-100 oscuro:border-red-500/30 pl-3">
              <li v-if="dato.descuentosDesglose.prestamosPendientes > 0" class="flex items-center justify-between gap-3 text-xs">
                <span class="text-texto-suave">Préstamos pendientes</span>
                <span class="tabular-nums text-texto-secundario">${{ formatMoney(dato.descuentosDesglose.prestamosPendientes) }}</span>
              </li>
              <li v-if="dato.descuentosDesglose.actividadesPendientes > 0" class="text-xs">
                <div class="flex items-center justify-between gap-3">
                  <span class="text-texto-suave">Actividades pendientes</span>
                  <span class="tabular-nums text-texto-secundario">${{ formatMoney(dato.descuentosDesglose.actividadesPendientes) }}</span>
                </div>
                <!-- Cuáles: el administrador debe poder decirle al socio qué se le descontó -->
                <ul v-if="dato.descuentosDesglose.actividadesDetalle?.length" class="mt-0.5 space-y-0.5 pl-3">
                  <li v-for="(a, i) in dato.descuentosDesglose.actividadesDetalle" :key="i" class="flex items-center justify-between gap-3 text-[11px]">
                    <span class="min-w-0 break-words text-texto-suave">{{ a.nombre }}</span>
                    <span class="flex-shrink-0 tabular-nums text-texto-suave">${{ formatMoney(a.valor) }}</span>
                  </li>
                </ul>
              </li>
              <li v-if="dato.descuentosDesglose.cuotasSinPagar > 0" class="flex items-center justify-between gap-3 text-xs">
                <span class="text-texto-suave">Cuotas o sanciones pendientes</span>
                <span class="tabular-nums text-texto-secundario">${{ formatMoney(dato.descuentosDesglose.cuotasSinPagar) }}</span>
              </li>
            </ul>
          </div>
        </dl>

        <!-- Casilla real (no un div clicable): el lector de pantalla la anuncia y se marca con teclado -->
        <label class="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-borde px-3 py-2 touch-manipulation">
          <input
            type="checkbox"
            class="h-5 w-5 flex-shrink-0 cursor-pointer rounded border-borde-fuerte text-marca-tinta focus:ring-[#1B5E37]"
            :checked="enPdf"
            @change="emit('alternar-pdf')"
          />
          <span class="min-w-0">
            <span class="block text-sm font-semibold text-texto">Incluir en el PDF</span>
            <span class="block text-xs text-texto-suave">Para el PDF de comprobantes de «Exportar»</span>
          </span>
        </label>
      </div>

      <NatiscrollHint :show="hayMas" />
    </div>

    <div
      class="flex-shrink-0 border-t border-borde bg-superficie-tarjeta px-5 pt-4 sm:px-6"
      :style="{ paddingBottom: `calc(max(1.25rem, env(safe-area-inset-bottom, 0px)) + ${tapado}px)` }"
    >
      <div class="flex gap-3">
        <button type="button" class="btn-descargar flex-1" @click="emit('descargar')">
          <ArrowDownTrayIcon class="w-5 h-5 flex-shrink-0" />
          Descargar
        </button>
        <button
          v-if="dato?.socio?.telefono"
          type="button"
          class="btn-compartir flex-1"
          @click="emit('whatsapp')"
        >
          <IconoWhatsApp class="w-5 h-5 flex-shrink-0" />
          WhatsApp
        </button>
      </div>
    </div>
  </ModalWrapper>
</template>

<script setup>
import { computed } from 'vue'
import { ArrowDownTrayIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import ModalWrapper from '../ModalWrapper.vue'
import IconoWhatsApp from '../iconos/IconoWhatsApp.vue'
import NatiscrollHint from '../NatiscrollHint.vue'
import { useBodyScrollLock } from '../../composables/useBodyScrollLock'
import { useNatiscroll } from '../../composables/useNatiscroll'
import { useTapadoInferior } from '../../composables/useTapadoInferior'
import { formatMoney } from '../../utils/formatMoney'

const props = defineProps({
  show: { type: Boolean, default: false },
  /** Fila del cierre tal como la arma `NatilleraCierre` (socio, ahorro, utilidades, totalFinal…). */
  dato: { type: Object, default: null },
  periodicidad: { type: String, default: 'mensual' },
  /** Si el socio va en el PDF de comprobantes. */
  enPdf: { type: Boolean, default: false },
  /** Orden y nombres de los conceptos de utilidad. */
  tiposUtilidad: { type: Array, default: () => [] },
  etiquetasUtilidad: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['close', 'alternar-pdf', 'descargar', 'whatsapp'])

const visible = computed(() => props.show)
useBodyScrollLock(visible)
const { scrollRef, hayMas, onScroll } = useNatiscroll(visible)
// El pie va anclado abajo: en iOS la barra de Safari lo tapa y `env()` no la describe.
const { tapado } = useTapadoInferior()

const nombre = computed(() => props.dato?.socio?.nombre || 'Socio')
const iniciales = computed(() =>
  nombre.value.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('')
)
const subtitulo = computed(() => props.dato?.socio?.telefono || 'Liquidación del socio')
const totalFinal = computed(() => parseFloat(props.dato?.totalFinal) || 0)
const debe = computed(() => totalFinal.value < 0)

const conceptos = computed(() => {
  // Con la administración ya descontada: la liquidación del socio no la muestra aparte.
  const porConcepto = props.dato?.neto?.utilidadesPorConcepto || props.dato?.utilidadesPorConcepto || {}
  return props.tiposUtilidad
    .filter(tipo => (porConcepto[tipo] || 0) > 0)
    .map(tipo => ({ tipo, label: props.etiquetasUtilidad[tipo] || tipo, monto: porConcepto[tipo] }))
})
</script>
