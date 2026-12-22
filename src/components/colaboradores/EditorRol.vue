<template>
  <!--
    Rol y nivel por opción (Nada / Ver / Gestionar). Se usa al invitar y al editar en la
    página de Administradores.

    Co-administrador y Visor son fijos y su frase ya dice lo que dan: la tabla de permisos solo
    sale con «Colaborador» (a la medida), que parte de lo que daba el rol anterior.
  -->
  <fieldset class="editor-rol">
    <legend class="ds-label">Rol</legend>
    <div class="editor-rol__opciones">
      <label
        v-for="(r, clave) in rolesVisibles"
        :key="clave"
        class="editor-rol__opcion"
        :class="{ 'is-activa': rol === clave }"
      >
        <input
          type="radio"
          class="sr-only"
          :name="nombreGrupo"
          :value="clave"
          :checked="rol === clave"
          @change="elegirRol(clave)"
        />
        <span class="editor-rol__nombre">{{ r.nombre }}</span>
        <span class="editor-rol__desc">{{ r.descripcion }}</span>
      </label>
    </div>

    <div v-if="rol === 'colaborador'" class="editor-rol__tabla" role="group" aria-label="Permisos por opción">
      <div v-for="m in MODULOS" :key="m.clave" class="editor-rol__fila">
        <div class="min-w-0 flex-[1_1_8rem]">
          <p class="editor-rol__modulo">{{ m.nombre }}</p>
          <p class="editor-rol__detalle">{{ m.detalle }}</p>
        </div>
        <div class="editor-rol__niveles" role="radiogroup" :aria-label="`Nivel en ${m.nombre}`">
          <button
            v-for="n in m.niveles"
            :key="n"
            type="button"
            role="radio"
            class="editor-rol__nivel"
            :class="[`editor-rol__nivel--${n}`, { 'is-activo': nivelEfectivo(m.clave) === n }]"
            :aria-checked="nivelEfectivo(m.clave) === n"
            @click="elegirNivel(m.clave, n)"
          >
            {{ ETIQUETA_NIVEL[n] }}
          </button>
        </div>
      </div>
    </div>
  </fieldset>
</template>

<script setup>
import { computed } from 'vue'
import { MODULOS, ETIQUETA_NIVEL, NIVELES_COLABORADOR_INICIAL, nivelesDePermisos } from '../../permisos/modulos'
import { ROLES } from './roles'

const props = defineProps({
  rol: { type: String, required: true },
  /** { socios: 'ver', cuotas: 'gestionar', … } (solo cuenta para el rol colaborador) */
  niveles: { type: Object, default: () => ({}) },
  /** Nombre del grupo de radios: único por formulario (hay varios en la página). */
  nombreGrupo: { type: String, required: true },
  /** Solo el dueño crea co-administradores (la base de datos también lo exige). */
  permitirCoAdmin: { type: Boolean, default: true }
})
const emit = defineEmits(['update:rol', 'update:niveles'])

const rolesVisibles = computed(() =>
  props.permitirCoAdmin
    ? ROLES
    : Object.fromEntries(Object.entries(ROLES).filter(([clave]) => clave !== 'co_administrador'))
)

// Lo que de verdad da cada opción con el rol elegido.
const plantilla = computed(() => (props.rol === 'colaborador' ? null : nivelesDePermisos(props.rol, {})))
const nivelEfectivo = modulo => plantilla.value?.[modulo] ?? props.niveles?.[modulo] ?? NIVELES_COLABORADOR_INICIAL[modulo]

function elegirRol(clave) {
  // Al pasar a colaborador se parte de lo que se ve en la tabla, no de cero.
  if (clave === 'colaborador' && props.rol !== 'colaborador') {
    emit('update:niveles', { ...(plantilla.value || NIVELES_COLABORADOR_INICIAL) })
  }
  emit('update:rol', clave)
}

function elegirNivel(modulo, nivel) {
  emit('update:niveles', { ...props.niveles, [modulo]: nivel })
}
</script>

<style scoped>
.editor-rol { border: 0; margin: 0; padding: 0; min-width: 0; }
.editor-rol__opciones { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: 0.5rem; }
.editor-rol__opcion {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-height: 2.75rem;
  padding: 0.75rem 0.875rem;
  border: 1.5px solid var(--borde);
  border-radius: var(--radius-md);
  background: var(--superficie-tarjeta);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: border-color var(--transition-fast);
}
.editor-rol__opcion.is-activa { border-color: var(--marca-tinta); }
.editor-rol__opcion.is-activa .editor-rol__nombre { color: var(--marca-tinta); }
.editor-rol__opcion:focus-within { box-shadow: 0 0 0 3px var(--marca-tinta-borde); }
.editor-rol__nombre { font-size: 0.9375rem; font-weight: 700; color: var(--texto-fuerte); }
.editor-rol__desc { font-size: 0.8125rem; line-height: 1.4; color: var(--texto-secundario); }

/* Dos columnas en cuanto caben: las nueve opciones en una sola hacían un panel larguísimo */
.editor-rol__tabla {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
  column-gap: 2.5rem;
  margin-top: 1rem;
}
.editor-rol__fila {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding: 0.625rem 0;
  border-top: 1px solid var(--borde-fuerte);
}
.editor-rol__modulo { font-size: 0.875rem; font-weight: 700; color: var(--texto-fuerte); }
.editor-rol__detalle { font-size: 0.8125rem; color: var(--texto-secundario); }

.editor-rol__niveles {
  display: inline-flex;
  flex-shrink: 0;
  padding: 0.1875rem;
  border-radius: 9999px;
  background: var(--superficie-tarjeta);
}
.editor-rol__nivel {
  min-height: 2.75rem;
  min-width: 3.25rem;
  padding: 0 0.75rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--texto-secundario);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color var(--transition-fast), color var(--transition-fast);
}
.editor-rol__nivel:focus-visible { outline: 2px solid var(--marca-tinta); outline-offset: 1px; }
/* Más color cuanto más puede hacer: se ve de un vistazo qué gestiona */
.editor-rol__nivel--nada.is-activo { background: var(--superficie-hundida); color: var(--texto-fuerte); }
.editor-rol__nivel--ver.is-activo { background: var(--marca-suave); color: var(--marca-tinta); }
.editor-rol__nivel--gestionar.is-activo { background: var(--marca); color: #fff; }

@media (prefers-reduced-motion: reduce) {
  .editor-rol__opcion,
  .editor-rol__nivel { transition: none; }
}
</style>
