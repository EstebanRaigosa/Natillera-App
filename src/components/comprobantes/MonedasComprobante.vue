<template>
  <!-- Pilas de monedas de la cabecera del comprobante. Decorativas. -->
  <svg viewBox="-4 28 146 86" aria-hidden="true">
    <defs>
      <linearGradient :id="idOro">
        <stop stop-color="#c99a3f" />
        <stop offset="0.35" stop-color="#ffe49a" />
        <stop offset="1" stop-color="#c08f35" />
      </linearGradient>
    </defs>
    <g v-for="m in MONEDAS" :key="m.clave" :transform="`translate(${m.x} ${m.y})`">
      <path d="M-24 0v9a24 7.5 0 0 0 48 0V0z" :fill="`url(#${idOro})`" stroke="#a87a2c" stroke-width="0.8" />
      <ellipse rx="24" ry="7.5" fill="#ffe9ad" stroke="#c9952f" stroke-width="0.8" />
      <ellipse rx="16" ry="4.5" fill="none" stroke="#d3a344" stroke-width="1.3" />
    </g>
  </svg>
</template>

<script>
// Un id por instancia: con dos comprobantes en la página, si el primero está oculto
// (display: none) su degradado no pinta y las monedas del segundo saldrían sin relleno.
let instancias = 0

const pila = (x, cantidad) => Array.from({ length: cantidad }, (_, i) => ({
  clave: `${x}-${i}`,
  x: x + (i % 2 ? 2 : -1),
  y: 95 - i * 10
}))
const MONEDAS = [...pila(66, 3), ...pila(112, 6), ...pila(22, 1)]
</script>

<script setup>
const idOro = `oro-comprobante-${++instancias}`
</script>
