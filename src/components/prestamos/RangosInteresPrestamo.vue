<template>
  <!-- Se mide el hueco, no la pantalla: en el asistente de crear la caja es angosta también en escritorio -->
  <div class="@container">
    <div class="rounded-2xl bg-superficie-hundida px-3.5 pb-1.5 pt-1 @xl:px-4.5 @xl:pt-4">
      <!-- Con espacio es una tabla de una línea por rango; en angosto cada rango ocupa dos -->
      <div class="fila-rango hidden pb-2 text-[0.8125rem] font-bold text-texto-secundario @xl:grid" aria-hidden="true">
        <span>Monto prestado</span>
        <span>Hasta</span>
        <span>Interés mensual</span>
      </div>

      <ul>
        <li
          v-for="(rango, indice) in modelValue"
          :key="indice"
          class="fila-rango border-borde-fuerte py-2.5 @xl:border-t @xl:py-2"
          :class="{ 'border-t': indice > 0 }"
        >
          <p class="fila-rango__desde text-[0.9375rem] font-bold text-texto-fuerte">
            {{ desde(indice) }}<span v-if="indice < modelValue.length - 1" class="@xl:hidden"> hasta</span>
          </p>

          <div v-if="indice < modelValue.length - 1" class="campo">
            <span class="campo__signo left-3.5" aria-hidden="true">$</span>
            <input
              :value="formatear(rango.hasta)"
              type="text"
              inputmode="numeric"
              class="ds-input pl-8 font-bold"
              placeholder="100.000"
              :aria-label="`Rango ${indice + 1}: hasta qué monto`"
              :disabled="disabled"
              @focus="$event.target.select()"
              @input="cambiarHasta(indice, $event)"
            />
          </div>
          <p v-else class="flex min-h-12 items-center text-[0.9375rem] text-texto-secundario">En adelante</p>

          <div class="campo">
            <input
              :value="rango.porcentaje"
              type="number"
              inputmode="decimal"
              class="ds-input pr-9 font-bold"
              min="0"
              max="100"
              step="0.5"
              :aria-label="`Rango ${indice + 1}: interés mensual en porcentaje`"
              :disabled="disabled"
              @focus="$event.target.select()"
              @input="cambiar(indice, { porcentaje: $event.target.value === '' ? '' : Number($event.target.value) })"
            />
            <span class="campo__signo right-3.5" aria-hidden="true">%</span>
          </div>

          <button
            v-if="modelValue.length > 1 && !disabled"
            type="button"
            class="fila-rango__quitar inline-flex h-11 w-11 items-center justify-center rounded-lg text-texto-secundario hover:bg-peligro-suave hover:text-peligro touch-manipulation"
            :aria-label="`Eliminar rango ${indice + 1}`"
            @click="eliminarRango(indice)"
          >
            <XMarkIcon class="h-5 w-5" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <p v-if="error" class="py-2 text-sm font-semibold text-peligro" role="alert">{{ error }}</p>

      <div class="flex flex-wrap items-center justify-between gap-x-4 border-t border-borde-fuerte">
        <button
          v-if="!disabled"
          type="button"
          class="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-extrabold text-marca-tinta touch-manipulation"
          @click="agregarRango"
        >
          <PlusIcon class="h-5 w-5" aria-hidden="true" />
          Agregar rango
        </button>
        <p class="py-2 text-[0.8125rem] text-texto-secundario">{{ nota }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { errorRangosInteres } from '../../utils/natilleraPrestamos'

const props = defineProps({
  // [{ hasta: number | null, porcentaje: number | '' }]; el último siempre con hasta: null
  modelValue: { type: Array, required: true },
  disabled: { type: Boolean, default: false },
  nota: { type: String, default: 'El interés se cobra sobre todo el monto. Aplica a préstamos nuevos.' }
})
const emit = defineEmits(['update:modelValue'])

const error = computed(() => errorRangosInteres(props.modelValue))

function formatear(valor) {
  return valor ? new Intl.NumberFormat('es-CO').format(valor) : ''
}

function desde(indice) {
  return indice === 0 ? 'Desde $0' : `Más de $${formatear(props.modelValue[indice - 1].hasta) || '…'}`
}

function cambiar(indice, cambios) {
  emit('update:modelValue', props.modelValue.map((r, i) => (i === indice ? { ...r, ...cambios } : r)))
}

function cambiarHasta(indice, evento) {
  const valor = Number(evento.target.value.replace(/\D/g, '')) || 0
  // Si se teclea una letra el valor no cambia y Vue no repinta: hay que limpiar el campo aquí
  evento.target.value = formatear(valor)
  cambiar(indice, { hasta: valor })
}

// El rango abierto recibe un tope (el doble del anterior, editable) y el nuevo queda «en adelante»
function agregarRango() {
  const rangos = props.modelValue.map((r) => ({ ...r }))
  const ultimo = rangos[rangos.length - 1]
  ultimo.hasta = (rangos[rangos.length - 2]?.hasta || 50000) * 2
  rangos.push({ hasta: null, porcentaje: ultimo.porcentaje })
  emit('update:modelValue', rangos)
}

function eliminarRango(indice) {
  const rangos = props.modelValue.filter((_, i) => i !== indice).map((r) => ({ ...r }))
  rangos[rangos.length - 1].hasta = null
  emit('update:modelValue', rangos)
}
</script>

<style scoped>
/* Angosto: el texto y la X arriba, los dos campos debajo */
.fila-rango {
  grid-template-columns: minmax(0, 1fr) 2.75rem 2.75rem;
  column-gap: 0.5rem;
  align-items: center;
}
li.fila-rango { display: grid; }
.fila-rango__desde { grid-column: 1 / 3; }
.fila-rango__quitar { grid-column: 3; grid-row: 1; }
li.fila-rango > :nth-child(2) { grid-column: 1; grid-row: 2; }
li.fila-rango > :nth-child(3) { grid-column: 2 / 4; grid-row: 2; }
.campo { position: relative; }
.campo__signo {
  position: absolute;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  color: var(--texto-secundario);
  pointer-events: none;
}
/* Muy angosto (pantallas de 320 px): el monto no cabe al lado del porcentaje, va encima */
@container (max-width: 15rem) {
  li.fila-rango { row-gap: 0.5rem; }
  li.fila-rango > :nth-child(2) { grid-column: 1 / 4; }
  li.fila-rango > :nth-child(3) { grid-column: 1 / 4; grid-row: 3; }
}
/* 36rem = `@xl` de Tailwind */
@container (min-width: 36rem) {
  .fila-rango { column-gap: 0.75rem; grid-template-columns: minmax(0, 1fr) minmax(0, 11rem) 8rem 2.75rem; }
  .fila-rango__desde { grid-column: 1; }
  .fila-rango__quitar { grid-column: 4; }
  li.fila-rango > :nth-child(2) { grid-column: 2; grid-row: 1; }
  li.fila-rango > :nth-child(3) { grid-column: 3; grid-row: 1; }
}
</style>
