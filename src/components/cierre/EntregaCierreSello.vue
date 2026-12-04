<template>
  <!--
    Entregado: un sello inclinado, como el de un recibo pagado. Es un botón porque tocarlo
    abre la modal para desmarcar la entrega.
  -->
  <button
    v-if="entrega"
    type="button"
    class="sello-entregado group inline-flex touch-manipulation flex-col items-center rounded-lg px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B5E37]/40"
    :class="compacto ? 'min-h-[40px]' : 'min-h-[44px]'"
    :title="'Toca para desmarcar la entrega'"
    :aria-label="`Entregado a ${nombre} el ${fechaCorta}. Toca para desmarcar`"
    @click.stop="emit('abrir')"
  >
    <span
      class="sello-entregado__marca inline-block rounded-md border-2 border-double border-[#1B5E37] px-2 py-px font-display font-black uppercase leading-tight tracking-[0.14em] text-[#1B5E37] oscuro:border-marca-tinta oscuro:text-marca-tinta"
      :class="compacto ? 'text-[10px]' : 'text-[11px]'"
    >
      Entregado
    </span>
    <span class="mt-1 text-center text-[10.5px] font-semibold leading-tight text-texto-suave">
      {{ fechaCorta }} · {{ entrega.forma_pago === 'transferencia' ? 'Transferencia' : 'Efectivo' }}
    </span>
  </button>

  <button
    v-else-if="puedeEntregar"
    type="button"
    class="inline-flex touch-manipulation items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1B5E37] font-extrabold text-white shadow-sm shadow-[#1B5E37]/25 transition hover:bg-[#154a2d] active:scale-[0.97]"
    :class="compacto ? 'min-h-[36px] px-3.5 text-xs' : 'min-h-[44px] px-4 text-[13px]'"
    :aria-label="`Entregar a ${nombre}`"
    @click.stop="emit('abrir')"
  >
    <BanknotesIcon :class="compacto ? 'h-4 w-4' : 'h-[18px] w-[18px]'" />
    Entregar
  </button>
</template>

<script setup>
import { computed } from 'vue'
import { BanknotesIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  /** Fila de entregas_cierre, o null si aún no se le entrega. */
  entrega: { type: Object, default: null },
  puedeEntregar: { type: Boolean, default: false },
  nombre: { type: String, default: 'socio' },
  /** Escritorio: el sello va dentro de la celda del valor y debe ocupar poco. */
  compacto: { type: Boolean, default: false }
})

const emit = defineEmits(['abrir'])

// «2 dic»: la fecha llega como 'YYYY-MM-DD'; con new Date(texto) se leería en UTC y en
// Colombia saldría el día anterior.
const fechaCorta = computed(() => {
  const texto = String(props.entrega?.fecha || '').slice(0, 10)
  const [a, m, d] = texto.split('-').map(Number)
  if (!a || !m || !d) return ''
  return new Date(a, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '')
})
</script>

<style scoped>
/*
 * El sello cae con un golpe al aparecer: grande y transparente, luego en su sitio. Se
 * anima solo la marca, con transform y opacity (van por GPU también en iOS).
 */
.sello-entregado__marca {
  -webkit-transform: rotate(-7deg) translate3d(0, 0, 0);
  transform: rotate(-7deg) translate3d(0, 0, 0);
  -webkit-animation: sello-golpe 0.42s cubic-bezier(0.2, 0.9, 0.3, 1.25) backwards;
  animation: sello-golpe 0.42s cubic-bezier(0.2, 0.9, 0.3, 1.25) backwards;
  -webkit-transition: -webkit-transform 0.15s ease;
  transition: transform 0.15s ease;
}
.group:hover .sello-entregado__marca {
  -webkit-transform: rotate(-7deg) scale(1.05);
  transform: rotate(-7deg) scale(1.05);
}

@-webkit-keyframes sello-golpe {
  0% { opacity: 0; -webkit-transform: rotate(-16deg) scale(1.8); transform: rotate(-16deg) scale(1.8); }
  70% { opacity: 1; -webkit-transform: rotate(-6deg) scale(0.94); transform: rotate(-6deg) scale(0.94); }
  100% { opacity: 1; -webkit-transform: rotate(-7deg) scale(1); transform: rotate(-7deg) scale(1); }
}
@keyframes sello-golpe {
  0% { opacity: 0; -webkit-transform: rotate(-16deg) scale(1.8); transform: rotate(-16deg) scale(1.8); }
  70% { opacity: 1; -webkit-transform: rotate(-6deg) scale(0.94); transform: rotate(-6deg) scale(0.94); }
  100% { opacity: 1; -webkit-transform: rotate(-7deg) scale(1); transform: rotate(-7deg) scale(1); }
}

@media (prefers-reduced-motion: reduce) {
  .sello-entregado__marca {
    -webkit-animation: none;
    animation: none;
  }
}
</style>
