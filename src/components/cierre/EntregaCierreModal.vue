<template>
  <ModalWrapper
    :show="show"
    :z-index="60"
    align="bottom"
    :ios-soft-backdrop="true"
    :persistent="guardando"
    overlay-class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden overscroll-contain"
    backdrop-class="absolute inset-0 bg-velo-modal backdrop-blur-[2px]"
    card-class="relative w-full sm:max-w-sm max-h-[90dvh] sm:max-h-[90vh] flex flex-col min-h-0 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden border border-borde/60 bg-superficie-tarjeta"
    card-max-width="24rem"
    @close="cerrar"
  >
    <!-- Cabecera móvil: una sola fila (icono + textos + X) -->
    <div class="flex-shrink-0 bg-[#1B5E37] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:hidden">
      <div class="flex min-h-[4.2rem] items-center gap-3">
        <div class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/15">
          <BanknotesIcon class="h-5 w-5 text-white" />
        </div>
        <div class="min-w-0 flex-1">
          <h2 class="font-display text-base font-bold leading-tight text-white">{{ titulo }}</h2>
          <p class="mt-0.5 truncate text-[0.6875rem] leading-snug text-white/80">{{ nombre }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full text-white/90 hover:bg-white/10"
          aria-label="Cerrar"
          :disabled="guardando"
          @click="cerrar"
        >
          <XMarkIcon class="h-5 w-5" />
        </button>
      </div>
    </div>

    <!-- Cabecera desktop: icono arriba, textos centrados, X en la tercera columna del flex -->
    <div class="hidden flex-shrink-0 bg-[#1B5E37] px-6 pb-5 pt-[max(1rem,env(safe-area-inset-top))] sm:block">
      <div class="flex items-start">
        <div class="w-11 flex-shrink-0" aria-hidden="true" />
        <div class="flex min-w-0 flex-1 flex-col items-center text-center">
          <div class="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
            <BanknotesIcon class="h-6 w-6 text-white" />
          </div>
          <h2 class="font-display text-lg font-bold leading-tight text-white">{{ titulo }}</h2>
          <p class="mt-1 max-w-full truncate text-xs leading-snug text-white/80">{{ nombre }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 touch-manipulation items-center justify-center rounded-full text-white/90 hover:bg-white/10"
          aria-label="Cerrar"
          :disabled="guardando"
          @click="cerrar"
        >
          <XMarkIcon class="h-5 w-5" />
        </button>
      </div>
    </div>

    <!--
      Con natiscroll: con la casilla del 4×1000 y el desglose el cuerpo ronda los 420 px y
      en un iPhone SE con teclado o barra de Safari puede no caber.
    -->
    <div class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
    <div
      ref="scrollRef"
      class="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain bg-superficie-tarjeta px-5 pb-4 pt-5 [-webkit-overflow-scrolling:touch] sm:px-6"
      @scroll.passive="onScroll"
    >
      <div class="rounded-2xl border border-borde bg-superficie-suave/70 px-4 py-3 text-center">
        <p class="font-display text-[0.6875rem] font-bold uppercase tracking-wide text-texto-suave">
          {{ anulando ? 'Se entregó' : 'Recibe' }}
        </p>
        <p class="mt-1 font-display text-2xl font-extrabold tabular-nums text-marca-tinta">${{ formatMoney(valorMostrado) }}</p>
        <p v-if="anulando" class="mt-0.5 text-xs text-texto-suave">
          {{ entrega.forma_pago === 'transferencia' ? 'Transferencia' : 'Efectivo' }} · {{ fechaTexto(entrega.fecha) }}
        </p>
      </div>

      <!-- Desglose: lo del socio y lo del banco, y lo que de verdad sale de la caja -->
      <dl v-if="gmfMostrado > 0" class="divide-y divide-borde-suave overflow-hidden rounded-xl border border-borde text-sm">
        <div class="flex items-center justify-between gap-3 px-3 py-2">
          <dt class="text-texto-medio">Para el socio</dt>
          <dd class="font-bold tabular-nums text-texto-fuerte">${{ formatMoney(valorMostrado) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3 px-3 py-2">
          <dt class="text-texto-medio">+ 4×1000 del banco</dt>
          <dd class="font-bold tabular-nums text-texto-fuerte">${{ formatMoney(gmfMostrado) }}</dd>
        </div>
        <div class="flex items-center justify-between gap-3 bg-marca-suave px-3 py-2">
          <dt class="font-semibold text-marca-tinta">{{ anulando ? 'Salió de la caja' : 'Sale de la caja' }}</dt>
          <dd class="font-display font-extrabold tabular-nums text-marca-tinta">${{ formatMoney(valorMostrado + gmfMostrado) }}</dd>
        </div>
      </dl>

      <template v-if="!anulando">
        <div>
          <p class="mb-1.5 text-sm font-semibold text-texto-medio">¿Cómo se le entrega?</p>
          <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de entrega">
            <button
              v-for="opcion in FORMAS"
              :key="opcion.valor"
              type="button"
              role="radio"
              :aria-checked="formaPago === opcion.valor"
              :class="[
                'min-h-[48px] touch-manipulation rounded-xl border px-3 text-sm font-bold transition-colors',
                formaPago === opcion.valor
                  ? 'border-[#1B5E37] bg-marca-suave text-marca-tinta oscuro:border-marca-tinta'
                  : 'border-borde bg-superficie-tarjeta text-texto-medio'
              ]"
              @click="formaPago = opcion.valor"
            >
              {{ opcion.etiqueta }}
            </button>
          </div>
        </div>
        <!-- 4×1000: solo existe en transferencia; en efectivo no hay banco de por medio -->
        <label
          v-if="formaPago === 'transferencia'"
          class="flex min-h-[48px] cursor-pointer touch-manipulation items-center gap-3 rounded-xl border border-borde px-3 py-2"
        >
          <input
            v-model="cobrar4x1000"
            type="checkbox"
            class="h-5 w-5 flex-shrink-0 rounded border-borde-fuerte text-marca-tinta focus:ring-[#1B5E37]"
          />
          <span class="min-w-0 flex-1 text-sm text-texto-medio">
            Sumar el 4×1000
            <span class="block text-xs text-texto-suave">El banco cobra ${{ formatMoney(gmfCalculado) }} por esta transferencia</span>
          </span>
        </label>
        <label class="block">
          <span class="mb-1.5 block text-sm font-semibold text-texto-medio">Fecha</span>
          <!-- 16 px: con menos, iOS hace zoom al enfocar -->
          <input
            v-model="fecha"
            type="date"
            class="min-h-[48px] w-full rounded-xl border border-borde bg-superficie-tarjeta px-3 text-base text-texto-fuerte focus:border-[#1B5E37] focus:ring-2 focus:ring-[#1B5E37]/15"
          />
        </label>
        <p class="text-xs leading-snug text-texto-suave">Sale de la caja como un egreso y el socio queda marcado como entregado.</p>
      </template>
      <p v-else class="text-sm leading-snug text-texto-medio">
        Se borra el egreso de la caja y el socio vuelve a quedar por entregar.
      </p>
    </div>
    <NatiscrollHint :show="hayMas" />
    </div>

    <div
      class="flex flex-shrink-0 gap-2.5 border-t border-borde bg-superficie-tarjeta px-5 pt-4 sm:px-6"
      :style="{ paddingBottom: `calc(max(1.25rem, env(safe-area-inset-bottom, 0px)) + ${tapado}px)` }"
    >
      <button type="button" class="btn-modal-secondary flex-1" :disabled="guardando" @click="cerrar">Cancelar</button>
      <button type="button" class="btn-modal-primary flex-[1.4]" :disabled="guardando || !puedeConfirmar" @click="confirmar">
        <CargaBoton v-if="guardando" pequena />
        {{ guardando ? 'Guardando…' : (anulando ? 'Desmarcar' : 'Marcar entregado') }}
      </button>
    </div>
  </ModalWrapper>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { BanknotesIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import ModalWrapper from '../ModalWrapper.vue'
import CargaBoton from '../carga/CargaBoton.vue'
import NatiscrollHint from '../NatiscrollHint.vue'
import { useNatiscroll } from '../../composables/useNatiscroll'
import { useBodyScrollLock } from '../../composables/useBodyScrollLock'
import { useTapadoInferior } from '../../composables/useTapadoInferior'
import { formatMoney } from '../../utils/formatMoney'
import { calcular4x1000 } from '../../composables/usePagoCuotaCompleto'

const props = defineProps({
  show: { type: Boolean, default: false },
  nombre: { type: String, default: '' },
  /** Lo que el cierre dice que recibe hoy. */
  valor: { type: Number, default: 0 },
  /** Fila de entregas_cierre si ya se entregó: entonces la modal es para desmarcar. */
  entrega: { type: Object, default: null },
  guardando: { type: Boolean, default: false },
  /** Si el cierre tiene activo el 4×1000: la casilla arranca marcada. */
  con4x1000: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'entregar', 'anular'])

const FORMAS = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' }
]

const hoy = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const formaPago = ref('efectivo')
const fecha = ref(hoy())
const cobrar4x1000 = ref(false)

const gmfCalculado = computed(() => calcular4x1000(props.valor))
const gmfElegido = computed(() => (formaPago.value === 'transferencia' && cobrar4x1000.value ? gmfCalculado.value : 0))

const anulando = computed(() => !!props.entrega)
const titulo = computed(() => (anulando.value ? '¿Desmarcar la entrega?' : 'Entregar cierre'))
const valorMostrado = computed(() => (anulando.value ? Number(props.entrega.valor) || 0 : props.valor))
const gmfMostrado = computed(() => (anulando.value ? Number(props.entrega.valor_4x1000) || 0 : gmfElegido.value))
const puedeConfirmar = computed(() => anulando.value || (props.valor > 0 && !!fecha.value))

// Cada apertura arranca limpia: lo elegido para un socio no debe quedarse para el siguiente
watch(() => props.show, abierta => {
  if (!abierta) return
  formaPago.value = props.con4x1000 ? 'transferencia' : 'efectivo'
  cobrar4x1000.value = props.con4x1000
  fecha.value = hoy()
})

const visible = computed(() => props.show)
useBodyScrollLock(visible)
const { scrollRef, hayMas, onScroll } = useNatiscroll(visible)
// El pie va anclado abajo: en iOS la barra de Safari lo tapa y `env()` no la describe.
const { tapado } = useTapadoInferior()

function fechaTexto(valor) {
  if (!valor) return ''
  const [a, m, d] = String(valor).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

function cerrar() {
  if (props.guardando) return
  emit('close')
}

function confirmar() {
  if (!puedeConfirmar.value || props.guardando) return
  if (anulando.value) emit('anular')
  else emit('entregar', { formaPago: formaPago.value, fecha: fecha.value, valor4x1000: gmfElegido.value })
}
</script>
