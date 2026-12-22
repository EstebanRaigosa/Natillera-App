<template>
  <!--
    Resumen de una sección de Configuración: lo que quedará con lo que hay en pantalla, dicho
    en palabras. No se edita; el título y el fondo verde lo separan de los campos.
  -->
  <section class="resumen" :aria-labelledby="idTitulo">
    <header class="resumen__cabeza">
      <component :is="icono" class="h-5 w-5 shrink-0" aria-hidden="true" />
      <h3 :id="idTitulo" class="min-w-0 flex-1">{{ titulo }}</h3>
      <p v-if="total" class="resumen__total">{{ total }}</p>
    </header>
    <dl v-if="datos.length > 0" class="resumen__datos" :style="{ '--columnas': Math.max(3, datos.length) }">
      <div v-for="dato in datos" :key="dato.nombre">
        <dt>{{ dato.nombre }}</dt>
        <dd v-if="dato.lista" class="resumen__lista"><span v-for="linea in dato.lista" :key="linea">{{ linea }}</span></dd>
        <dd v-else>{{ dato.valor }}<span>{{ dato.detalle }}</span></dd>
      </div>
    </dl>
    <slot />
    <p v-if="$slots.nota" class="resumen__nota"><slot name="nota" /></p>
  </section>
</template>

<script setup>
import { useId } from 'vue'

defineProps({
  titulo: { type: String, required: true },
  icono: { type: [Object, Function], required: true },
  /** Dato principal, en la píldora de la derecha. */
  total: { type: String, default: '' },
  /** [{ nombre, valor, detalle }] o [{ nombre, lista: ['…'] }]; cuatro como mucho */
  datos: { type: Array, default: () => [] }
})

const idTitulo = useId()
</script>

<style scoped>
.resumen {
  margin-block: 0.25rem 1.375rem;
  padding: 1rem 1.125rem 1.125rem;
  border-radius: 1rem;
  background: var(--marca-suave);
}
.resumen__cabeza {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.875rem;
  font-family: var(--font-display);
  font-size: 0.9375rem;
  font-weight: 800;
  color: var(--marca-tinta);
}
.resumen__cabeza h3 { font: inherit; color: inherit; }
.resumen__total {
  padding: 0.1875rem 0.75rem;
  border-radius: 9999px;
  background: var(--marca);
  font-size: 0.8125rem;
  white-space: nowrap;
  color: #fff;
}
/* Móvil: un dato por línea. Desde 640 px, en columnas. */
.resumen__datos { display: grid; gap: 0.625rem; }
.resumen__datos > div { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
.resumen__datos dt { flex-shrink: 0; font-size: 0.8125rem; font-weight: 600; color: var(--texto-secundario); }
.resumen__datos dd {
  margin: 0;
  text-align: right;
  font-size: 1.125rem;
  line-height: 1.25;
  font-weight: 800;
  color: var(--texto-fuerte);
}
.resumen__datos dd span {
  display: block;
  margin-top: 0.125rem;
  font-size: 0.8125rem;
  line-height: 1.35;
  font-weight: 500;
  color: var(--texto-secundario);
}
.resumen__nota {
  margin-top: 0.875rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--marca-tinta-borde);
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--texto-medio);
}
@media (min-width: 640px) {
  .resumen__datos { grid-template-columns: repeat(var(--columnas), minmax(0, 1fr)); gap: 1.25rem; }
  .resumen__datos > div { display: block; }
  .resumen__datos dd { text-align: left; font-size: 1.25rem; }
}
.resumen__datos .resumen__lista span {
  margin-top: 0.1875rem;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--texto-fuerte);
}
</style>
