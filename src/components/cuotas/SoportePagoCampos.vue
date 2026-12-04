<template>
  <!--
    Observaciones y soporte (foto o PDF de la consignación) de un pago. Ambos opcionales:
    sirven para conciliar después cada abono contra el extracto del banco.
  -->
  <!--
    `relative` es obligatorio: el input de archivo es `sr-only` (absolute). Sin un ancestro
    posicionado se anclaba al envoltorio `overflow-hidden` del modal y sobresalía por debajo;
    al enfocar el textarea el navegador desplazaba ese envoltorio y dejaba un hueco en blanco.
  -->
  <div class="relative space-y-4">
    <div>
      <label :for="idObservaciones" class="block text-sm font-semibold text-texto-medio mb-2">
        Observaciones <span class="font-normal text-texto-suave">(opcional)</span>
      </label>
      <!-- text-base: con menos de 16px iOS hace zoom al enfocar -->
      <textarea
        :id="idObservaciones"
        :value="observaciones"
        rows="2"
        maxlength="500"
        placeholder="Ej.: consignó en la cuenta de Mario, incluye la rifa de julio"
        class="w-full resize-none rounded-xl border-2 border-borde bg-superficie-tarjeta px-3 py-2.5 text-base text-texto placeholder:text-texto-tenue focus:border-natillera-500 focus:outline-none focus:ring-2 focus:ring-natillera-200 oscuro:focus:ring-natillera-500/30"
        @input="emit('update:observaciones', $event.target.value)"
      />
    </div>

    <div>
      <p class="block text-sm font-semibold text-texto-medio mb-2">
        Comprobante de pago <span class="font-normal text-texto-suave">(opcional)</span>
      </p>

      <input
        ref="inputArchivo"
        type="file"
        class="sr-only"
        :accept="ACCEPT_SOPORTE"
        tabindex="-1"
        aria-hidden="true"
        @change="alElegir"
      />

      <div
        v-if="archivo"
        class="flex items-center gap-3 rounded-xl border border-natillera-200 oscuro:border-natillera-500/30 bg-natillera-50 oscuro:bg-natillera-500/10 p-2.5"
      >
        <img
          v-if="vistaPrevia"
          :src="vistaPrevia"
          alt=""
          class="h-11 w-11 flex-shrink-0 rounded-lg object-cover"
        />
        <div v-else class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg bg-superficie-tarjeta">
          <DocumentTextIcon class="h-6 w-6 text-natillera-700 oscuro:text-natillera-300" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-texto">{{ archivo.name }}</p>
          <p class="text-xs text-texto-suave">{{ formatearTamano(archivo.size) }}</p>
        </div>
        <button
          type="button"
          class="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-texto-suave hover:bg-superficie-tarjeta hover:text-red-600 [touch-action:manipulation]"
          aria-label="Quitar comprobante"
          @click="quitar"
        >
          <XMarkIcon class="h-5 w-5" />
        </button>
      </div>

      <button
        v-else
        type="button"
        class="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-borde-fuerte bg-superficie-suave px-4 py-3 text-sm font-semibold text-texto-medio hover:border-natillera-400 hover:text-natillera-700 oscuro:hover:text-natillera-300 [touch-action:manipulation]"
        @click="inputArchivo?.click()"
      >
        <PaperClipIcon class="h-5 w-5" />
        Adjuntar foto o PDF
      </button>

      <p v-if="error" class="mt-2 text-xs font-medium text-red-600 oscuro:text-red-300">{{ error }}</p>
    </div>
  </div>
</template>

<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { DocumentTextIcon, PaperClipIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { ACCEPT_SOPORTE, validarSoportePago } from '../../composables/useSoportePago'
import { formatearTamano } from '../../utils/adjuntosSoporte'

const props = defineProps({
  observaciones: { type: String, default: '' },
  /** File elegido; se sube al registrar el pago, no antes. */
  archivo: { type: Object, default: null }
})
const emit = defineEmits(['update:observaciones', 'update:archivo'])

const idObservaciones = `obs-pago-${Math.random().toString(36).slice(2, 8)}`
const inputArchivo = ref(null)
const error = ref('')
const vistaPrevia = ref('')

function liberarVistaPrevia() {
  if (vistaPrevia.value) URL.revokeObjectURL(vistaPrevia.value)
  vistaPrevia.value = ''
}

// El padre limpia `archivo` al cerrar el modal: la miniatura se libera con él.
watch(() => props.archivo, (nuevo) => {
  liberarVistaPrevia()
  if (nuevo?.type?.startsWith('image/')) vistaPrevia.value = URL.createObjectURL(nuevo)
}, { immediate: true })

function alElegir(evento) {
  const elegido = evento.target.files?.[0] || null
  // Vaciar el input para que volver a elegir el mismo archivo dispare `change`
  evento.target.value = ''
  if (!elegido) return
  const problema = validarSoportePago(elegido)
  error.value = problema || ''
  if (problema) return
  emit('update:archivo', elegido)
}

function quitar() {
  error.value = ''
  emit('update:archivo', null)
}

onUnmounted(liberarVistaPrevia)
</script>
