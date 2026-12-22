<template>
  <!--
    Administradores de la natillera: el dueño, su equipo (co-administradores, colaboradores y
    visores), las invitaciones pendientes y quienes ya no tienen acceso. Antes era una modal
    (ColaboradoresManager) montada oculta en el detalle; ahora es una página con una sección
    por tarea y la edición, las confirmaciones y el formulario de invitar en la misma hoja.

    Quién gestiona (mismo criterio que tenía la modal): el dueño y quien tenga el permiso
    `configurar`, salvo el rol colaborador, que solo puede salirse. La base de datos (RLS)
    es la que manda; esto solo decide qué botones se ven.

    La invitación se hace a un correo con cuenta en Natillerapp: le aparece al entrar. Además,
    ahora el enlace `/invitacion/<token>` se puede copiar o mandar por WhatsApp.
  -->
  <div class="mx-auto max-w-[70rem] space-y-4 pb-6 lg:space-y-6">
    <header class="ds-page-header">
      <div class="ds-page-header__row">
        <div class="ds-page-header__lead">
          <BackButton :to="`/natilleras/${id}`" :inline="true" />
          <div class="ds-page-header__icon">
            <ShieldCheckIcon class="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h1 class="ds-page-header__title">Administradores</h1>
            <p class="ds-page-header__sub truncate">{{ nombreNatillera }}</p>
          </div>
        </div>
      </div>
    </header>

    <CargaCaja v-if="cargando" texto="Cargando el equipo" />

    <template v-else>
      <div v-if="!puedeGestionar" class="ds-callout">
        <InformationCircleIcon class="ds-callout__icon h-5 w-5" />
        <p>
          <span class="ds-callout__title">Solo lectura.</span>
          Tu permiso en Administradores es de solo ver.
        </p>
      </div>

      <!--
        Una sola hoja, como Configuración: equipo, invitaciones y accesos quitados son la misma
        lista por tramos. Invitar se abre a lo ancho arriba; siempre abierto en una columna
        lateral dejaba la página coja y los permisos sin sitio.
      -->
      <div class="adm-hoja">
        <section>
          <div class="adm-cabeza">
            <div class="min-w-0 flex-1">
              <h2 class="adm-titulo">Equipo</h2>
              <p class="adm-sub">{{ activos.length === 0 ? 'Solo tú administras esta natillera.' : `${activos.length + 1} personas administran esta natillera.` }}</p>
            </div>
            <button v-if="puedeGestionar && !formularioAbierto" type="button" class="ds-btn ds-btn--primary shrink-0" @click="nuevaInvitacion">
              <UserPlusIcon class="h-5 w-5" aria-hidden="true" />
              Invitar
            </button>
          </div>

          <!-- Invitar -->
          <div v-if="puedeGestionar && formularioAbierto" class="adm-panel adm-panel--invitar">
            <!-- Recién invitado: el enlace para avisarle -->
            <template v-if="recienInvitado">
              <div class="flex items-center gap-3">
                <span class="adm-avatar adm-avatar--listo" aria-hidden="true"><CheckIcon class="h-5 w-5" /></span>
                <div class="min-w-0">
                  <h3 class="adm-panel__titulo">Invitación creada</h3>
                  <p class="adm-sub break-words">{{ recienInvitado.email_usuario }} la verá al entrar a la app.</p>
                </div>
              </div>
              <div class="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button type="button" class="btn-compartir" @click="avisarWhatsApp(recienInvitado)">
                  <IconoWhatsApp class="h-5 w-5 flex-shrink-0" />
                  Avisarle por WhatsApp
                </button>
                <button type="button" class="ds-btn ds-btn--secondary" @click="copiarEnlace(recienInvitado)">
                  <CheckIcon v-if="copiado === recienInvitado.id" class="h-4 w-4" aria-hidden="true" />
                  <ClipboardDocumentIcon v-else class="h-4 w-4" aria-hidden="true" />
                  {{ copiado === recienInvitado.id ? 'Enlace copiado' : 'Copiar enlace' }}
                </button>
                <button type="button" class="adm-texto-boton" @click="nuevaInvitacion">Invitar a otra persona</button>
                <button type="button" class="adm-texto-boton sm:ml-auto" @click="formularioAbierto = false">Cerrar</button>
              </div>
              <!-- Reserva si falla el menú de compartir: desde el `.catch` Safari bloquea el
                   `window.open` (ya no hay toque), así que se ofrece un enlace para tocar. -->
              <p v-if="reservaWhatsApp?.id === recienInvitado.id" class="mt-2 rounded-xl bg-alerta-suave px-3 py-2 text-sm text-alerta" role="status">
                No se pudo abrir el menú de compartir.
                <a :href="reservaWhatsApp.url" target="_blank" rel="noopener" class="inline-flex min-h-11 touch-manipulation items-center font-semibold text-marca-tinta underline" @click="reservaWhatsApp = null">Abrir WhatsApp</a>
              </p>
            </template>

            <form v-else class="space-y-5" @submit.prevent="invitar">
              <h3 class="adm-panel__titulo">Invitar a alguien</h3>
              <div class="sm:max-w-md">
                <label for="adm-correo" class="ds-label">Correo de su cuenta en Natillerapp</label>
                <input
                  id="adm-correo"
                  v-model="invitacion.email"
                  type="email"
                  inputmode="email"
                  autocomplete="off"
                  autocapitalize="off"
                  placeholder="nombre@correo.com"
                  class="ds-input"
                  :class="{ 'ds-input--error': errorCorreo }"
                  @input="errorCorreo = ''"
                />
                <p v-if="errorCorreo" class="mt-1.5 text-sm text-peligro" role="alert">{{ errorCorreo }}</p>
              </div>
              <EditorRol v-model:rol="invitacion.rol" v-model:niveles="invitacion.niveles" nombre-grupo="rol-nuevo" :permitir-co-admin="soyDueno" />
              <div class="adm-botones">
                <button type="button" class="ds-btn ds-btn--secondary" :disabled="ocupado" @click="formularioAbierto = false">Cancelar</button>
                <button type="submit" class="ds-btn ds-btn--primary" :disabled="ocupado || !invitacion.email.trim()">{{ ocupado ? 'Invitando…' : 'Enviar invitación' }}</button>
              </div>
            </form>
          </div>

          <ul class="adm-lista">
            <!-- El dueño: no se edita ni se revoca desde aquí (se reasigna en Configuración) -->
            <li class="adm-fila">
              <div class="adm-fila__principal">
                <span class="adm-avatar adm-avatar--dueno" aria-hidden="true">{{ inicial(admin.nombre || admin.email) }}</span>
                <div class="min-w-0">
                  <p class="adm-fila__nombre">{{ admin.nombre || admin.email || 'Dueño' }} <span v-if="soyDueno" class="adm-yo">Tú</span></p>
                  <p v-if="admin.nombre" class="adm-fila__dato">{{ admin.email }}</p>
                </div>
                <div class="adm-fila__rol">
                  <p class="adm-fila__rol-nombre">Dueño</p>
                  <p class="adm-fila__permisos">Puede hacer todo</p>
                </div>
              </div>
            </li>

            <li v-for="c in activos" :key="c.id" class="adm-fila">
              <div class="adm-fila__principal">
                <span class="adm-avatar" aria-hidden="true">{{ inicial(c.nombre_usuario || c.email_usuario) }}</span>
                <div class="min-w-0">
                  <p class="adm-fila__nombre">
                    {{ c.nombre_usuario || c.email_usuario }}
                    <span v-if="esYo(c)" class="adm-yo">Tú</span>
                  </p>
                  <p v-if="c.nombre_usuario" class="adm-fila__dato">{{ c.email_usuario }}</p>
                </div>
                <div class="adm-fila__rol">
                  <p class="adm-fila__rol-nombre">{{ ROLES[c.rol]?.nombre || c.rol }}</p>
                  <p class="adm-fila__permisos">{{ resumenPermisos(c) }}</p>
                </div>
                <div v-if="accion?.id !== c.id" class="adm-fila__acciones">
                  <!-- El dueño gestiona a todos; los demás no tocan co-administradores ni a sí mismos (igual que la base de datos) -->
                  <template v-if="puedeGestionar && (soyDueno || (c.rol !== 'co_administrador' && !esYo(c)))">
                    <button type="button" class="adm-icono" :aria-label="`Cambiar rol y permisos de ${c.nombre_usuario || c.email_usuario}`" title="Cambiar rol y permisos" @click="abrirEdicion(c)">
                      <PencilSquareIcon class="h-5 w-5" />
                    </button>
                    <button type="button" class="adm-icono adm-icono--peligro" :aria-label="`Quitar el acceso a ${c.nombre_usuario || c.email_usuario}`" title="Quitar acceso" @click="accion = { id: c.id, modo: 'revocar' }">
                      <NoSymbolIcon class="h-5 w-5" />
                    </button>
                  </template>
                  <button v-else-if="esYo(c)" type="button" class="adm-salir" @click="accion = { id: c.id, modo: 'salir' }">Salir</button>
                </div>
              </div>

              <!-- Cambiar rol y permisos -->
              <div v-if="accion?.id === c.id && accion.modo === 'editar'" class="adm-panel space-y-5">
                <EditorRol v-model:rol="edicion.rol" v-model:niveles="edicion.niveles" :nombre-grupo="`rol-${c.id}`" :permitir-co-admin="soyDueno" />
                <div class="adm-botones">
                  <button type="button" class="ds-btn ds-btn--secondary" :disabled="ocupado" @click="accion = null">Cancelar</button>
                  <button type="button" class="ds-btn ds-btn--primary" :disabled="ocupado" @click="guardarEdicion(c)">{{ ocupado ? 'Guardando…' : 'Guardar' }}</button>
                </div>
              </div>

              <!-- Quitar acceso -->
              <div v-else-if="accion?.id === c.id && accion.modo === 'revocar'" class="adm-panel adm-panel--peligro adm-confirmar">
                <p class="text-sm font-semibold text-peligro">¿Quitarle el acceso? Podrás invitarlo de nuevo.</p>
                <div class="adm-botones">
                  <button type="button" class="ds-btn ds-btn--secondary" :disabled="ocupado" @click="accion = null">Cancelar</button>
                  <button type="button" class="adm-boton-peligro bg-red-700 text-white" :disabled="ocupado" @click="revocar(c)">{{ ocupado ? 'Quitando…' : 'Quitar acceso' }}</button>
                </div>
              </div>

              <!-- Salirme (colaborador sobre su propia fila) -->
              <div v-else-if="accion?.id === c.id && accion.modo === 'salir'" class="adm-panel adm-panel--peligro adm-confirmar">
                <p class="text-sm font-semibold text-peligro">¿Salir de esta natillera? Dejarás de verla.</p>
                <div class="adm-botones">
                  <button type="button" class="ds-btn ds-btn--secondary" :disabled="ocupado" @click="accion = null">Cancelar</button>
                  <button type="button" class="adm-boton-peligro bg-red-700 text-white" :disabled="ocupado" @click="salirme(c)">{{ ocupado ? 'Saliendo…' : 'Salir' }}</button>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <!-- Invitaciones pendientes -->
        <section v-if="pendientes.length > 0" class="adm-tramo">
          <h2 class="adm-tramo__titulo">Por aceptar</h2>
          <ul class="adm-lista">
            <li v-for="c in pendientes" :key="c.id" class="adm-fila">
              <div class="adm-fila__principal">
                <span class="adm-avatar adm-avatar--pendiente" aria-hidden="true"><ClockIcon class="h-5 w-5" /></span>
                <div class="min-w-0">
                  <p class="adm-fila__nombre">{{ c.email_usuario }}</p>
                  <p class="adm-fila__dato">Invitado el {{ fecha(c.fecha_invitacion) }}</p>
                </div>
                <div class="adm-fila__rol">
                  <p class="adm-fila__rol-nombre">{{ ROLES[c.rol]?.nombre || c.rol }}</p>
                  <p class="adm-fila__permisos">{{ resumenPermisos(c) }}</p>
                </div>
                <div v-if="puedeGestionar && accion?.id !== c.id" class="adm-fila__acciones">
                  <button type="button" class="adm-icono" :aria-label="`Copiar el enlace de invitación de ${c.email_usuario}`" title="Copiar enlace" @click="copiarEnlace(c)">
                    <CheckIcon v-if="copiado === c.id" class="h-5 w-5" />
                    <ClipboardDocumentIcon v-else class="h-5 w-5" />
                  </button>
                  <button type="button" class="adm-icono" :aria-label="`Avisar a ${c.email_usuario} por WhatsApp`" title="Avisar por WhatsApp" @click="avisarWhatsApp(c)">
                    <IconoWhatsApp class="h-5 w-5 flex-shrink-0" />
                  </button>
                  <button type="button" class="adm-icono adm-icono--peligro" :aria-label="`Cancelar la invitación de ${c.email_usuario}`" title="Cancelar invitación" @click="accion = { id: c.id, modo: 'cancelar' }">
                    <XMarkIcon class="h-5 w-5" />
                  </button>
                </div>
              </div>
              <!-- Reserva si falla el menú de compartir: desde el `.catch` Safari bloquea el
                   `window.open` (ya no hay toque), así que se ofrece un enlace para tocar. -->
              <p v-if="reservaWhatsApp?.id === c.id" class="mt-2 rounded-xl bg-alerta-suave px-3 py-2 text-sm text-alerta" role="status">
                No se pudo abrir el menú de compartir.
                <a :href="reservaWhatsApp.url" target="_blank" rel="noopener" class="inline-flex min-h-11 touch-manipulation items-center font-semibold text-marca-tinta underline" @click="reservaWhatsApp = null">Abrir WhatsApp</a>
              </p>
              <div v-if="accion?.id === c.id && accion.modo === 'cancelar'" class="adm-panel adm-panel--peligro adm-confirmar">
                <p class="text-sm font-semibold text-peligro">¿Cancelar esta invitación? El enlace dejará de servir.</p>
                <div class="adm-botones">
                  <button type="button" class="ds-btn ds-btn--secondary" :disabled="ocupado" @click="accion = null">No</button>
                  <button type="button" class="adm-boton-peligro bg-red-700 text-white" :disabled="ocupado" @click="eliminar(c, 'Invitación cancelada')">{{ ocupado ? 'Cancelando…' : 'Sí, cancelar' }}</button>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <!-- Sin acceso: revocados y rechazados, plegado para no estorbar -->
        <section v-if="sinAcceso.length > 0" class="adm-tramo">
          <button type="button" class="adm-plegable" :aria-expanded="verSinAcceso" @click="verSinAcceso = !verSinAcceso">
            <span class="adm-tramo__titulo">Sin acceso ({{ sinAcceso.length }})</span>
            <ChevronDownIcon class="h-5 w-5 text-texto-suave transition-transform" :class="{ 'rotate-180': verSinAcceso }" aria-hidden="true" />
          </button>
          <ul v-if="verSinAcceso" class="adm-lista">
            <li v-for="c in sinAcceso" :key="c.id" class="adm-fila">
              <div class="adm-fila__principal">
                <span class="adm-avatar" aria-hidden="true">{{ inicial(c.nombre_usuario || c.email_usuario) }}</span>
                <div class="min-w-0">
                  <p class="adm-fila__nombre">{{ c.nombre_usuario || c.email_usuario }}</p>
                  <p v-if="c.nombre_usuario" class="adm-fila__dato">{{ c.email_usuario }}</p>
                </div>
                <div class="adm-fila__rol">
                  <p class="adm-fila__permisos">{{ c.estado === 'rechazada' ? 'Rechazó la invitación' : 'Se le quitó el acceso' }}</p>
                </div>
                <div v-if="puedeGestionar && accion?.id !== c.id" class="adm-fila__acciones">
                  <button
                    v-if="c.estado === 'revocada'"
                    type="button"
                    class="adm-icono"
                    :aria-label="`Invitar de nuevo a ${c.email_usuario}`"
                    title="Invitar de nuevo"
                    :disabled="ocupado"
                    @click="reinvitar(c)"
                  >
                    <ArrowPathIcon class="h-5 w-5" />
                  </button>
                  <button type="button" class="adm-icono adm-icono--peligro" :aria-label="`Borrar a ${c.email_usuario} de la lista`" title="Borrar de la lista" @click="accion = { id: c.id, modo: 'borrar' }">
                    <TrashIcon class="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div v-if="accion?.id === c.id && accion.modo === 'borrar'" class="adm-panel adm-panel--peligro adm-confirmar">
                <p class="text-sm font-semibold text-peligro">¿Borrarlo de la lista? No se puede deshacer.</p>
                <div class="adm-botones">
                  <button type="button" class="ds-btn ds-btn--secondary" :disabled="ocupado" @click="accion = null">No</button>
                  <button type="button" class="adm-boton-peligro bg-red-700 text-white" :disabled="ocupado" @click="eliminar(c, 'Borrado de la lista')">{{ ocupado ? 'Borrando…' : 'Sí, borrar' }}</button>
                </div>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowPathIcon,
  CheckIcon,
  ChevronDownIcon,
  ClipboardDocumentIcon,
  ClockIcon,
  InformationCircleIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  ShieldCheckIcon,
  TrashIcon,
  UserPlusIcon,
  XMarkIcon
} from '@heroicons/vue/24/outline'
import BackButton from '../../components/BackButton.vue'
import IconoWhatsApp from '../../components/iconos/IconoWhatsApp.vue'
import CargaCaja from '../../components/carga/CargaCaja.vue'
import EditorRol from '../../components/colaboradores/EditorRol.vue'
import { supabase } from '../../lib/supabase'
import { useNatillerasStore } from '../../stores/natilleras'
import { useColaboradoresStore } from '../../stores/colaboradores'
import { usePermisosNatillera } from '../../composables/usePermisosNatillera'
import { MODULOS, nivelesDePermisos, permisosParaGuardar } from '../../permisos/modulos'
import { useNotificationStore } from '../../stores/notifications'
import { ROLES } from '../../components/colaboradores/roles'

const props = defineProps({ id: { type: String, required: true } })
const id = props.id

const router = useRouter()
const natillerasStore = useNatillerasStore()
const colaboradoresStore = useColaboradoresStore()
const notificationStore = useNotificationStore()

const cargando = ref(true)
const miUsuario = ref(null)
const soyDueno = ref(false)
// Invitar y cambiar permisos es gestionar «Administradores»; con «Ver» la página es de consulta.
const permisosNat = usePermisosNatillera(id)
const puedeGestionar = computed(() => permisosNat.cargado.value && permisosNat.puedeGestionar('administradores'))
const admin = ref({ nombre: '', email: '' })
const accion = ref(null) // { id, modo: 'editar' | 'revocar' | 'salir' | 'cancelar' | 'borrar' }
const ocupado = ref(false)
const verSinAcceso = ref(false)
const copiado = ref(null)
let temporizadorCopiado = null

const nombreNatillera = computed(() =>
  natillerasStore.natilleraActual?.id === id ? natillerasStore.natilleraActual.nombre : ''
)

// ─── Listas ───
const colaboradores = computed(() => colaboradoresStore.colaboradores || [])
const activos = computed(() => colaboradores.value.filter(c => c.estado === 'aceptada'))
const pendientes = computed(() => colaboradores.value.filter(c => c.estado === 'pendiente'))
const sinAcceso = computed(() => colaboradores.value.filter(c => c.estado === 'revocada' || c.estado === 'rechazada'))

const inicial = texto => (texto || '?').trim().charAt(0).toUpperCase()
const fecha = f => (f ? new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '')
const esYo = c => !!miUsuario.value && (c.usuario_id === miUsuario.value.id ||
  (!!c.email_usuario && c.email_usuario.toLowerCase() === (miUsuario.value.email || '').toLowerCase()))

// Una línea con lo que puede hacer: qué gestiona y qué solo ve.
function resumenPermisos(c) {
  if (c.rol === 'co_administrador') return 'Todo, menos cerrar la natillera'
  if (c.rol === 'visor') return 'Solo ver'
  const niveles = nivelesDePermisos(c.rol, c.permisos)
  const con = nivel => MODULOS.filter(m => niveles[m.clave] === nivel).map(m => m.nombre).join(', ')
  const partes = []
  if (con('gestionar')) partes.push(`Gestiona: ${con('gestionar')}`)
  if (con('ver')) partes.push(`Ve: ${con('ver')}`)
  return partes.join(' · ') || 'Sin acceso a ninguna opción'
}

// ─── Editar rol y permisos ───
const edicion = ref({ rol: 'visor', niveles: {} })

function abrirEdicion(c) {
  edicion.value = { rol: c.rol, niveles: nivelesDePermisos(c.rol, c.permisos) }
  accion.value = { id: c.id, modo: 'editar' }
}

async function guardarEdicion(c) {
  ocupado.value = true
  try {
    const r = await colaboradoresStore.actualizarColaborador(c.id, {
      rol: edicion.value.rol,
      permisos: permisosParaGuardar(edicion.value.rol, edicion.value.niveles)
    })
    if (!r.success) throw new Error(r.error)
    accion.value = null
    notificationStore.success('Cambios guardados', 'Listo')
    await cargarEquipo()
  } catch (e) {
    notificationStore.error(e.message || 'No se pudieron guardar los cambios', 'Error')
  } finally {
    ocupado.value = false
  }
}

async function revocar(c) {
  ocupado.value = true
  try {
    const r = await colaboradoresStore.revocarColaborador(c.id)
    if (!r.success) throw new Error(r.error)
    accion.value = null
    notificationStore.success('Ya no tiene acceso', 'Acceso quitado')
    await cargarEquipo()
  } catch (e) {
    notificationStore.error(e.message || 'No se pudo quitar el acceso', 'Error')
  } finally {
    ocupado.value = false
  }
}

async function eliminar(c, mensaje) {
  ocupado.value = true
  try {
    const r = await colaboradoresStore.eliminarColaborador(c.id)
    if (!r.success) throw new Error(r.error)
    accion.value = null
    notificationStore.success(mensaje, 'Listo')
    await cargarEquipo()
  } catch (e) {
    notificationStore.error(e.message || 'No se pudo completar', 'Error')
  } finally {
    ocupado.value = false
  }
}

async function salirme(c) {
  ocupado.value = true
  try {
    const r = await colaboradoresStore.eliminarColaborador(c.id)
    if (!r.success) throw new Error(r.error)
    notificationStore.success('Saliste de la natillera', 'Listo')
    router.push('/dashboard')
  } catch (e) {
    notificationStore.error(e.message || 'No se pudo salir', 'Error')
  } finally {
    ocupado.value = false
  }
}

async function reinvitar(c) {
  ocupado.value = true
  try {
    const r = await colaboradoresStore.reenviarInvitacionColaborador(c.id)
    if (!r.success) throw new Error(r.error)
    notificationStore.success('Invitación enviada de nuevo', 'Listo')
    await cargarEquipo()
  } catch (e) {
    notificationStore.error(e.message || 'No se pudo invitar de nuevo', 'Error')
  } finally {
    ocupado.value = false
  }
}

// ─── Invitar ───
const formularioAbierto = ref(false)
const invitacion = ref({ email: '', rol: 'visor', niveles: nivelesDePermisos('visor', {}) })
const errorCorreo = ref('')
const recienInvitado = ref(null)
// Errores que son del correo: se muestran bajo el campo, no como aviso flotante.
const ERRORES_DE_CORREO = ['no está registrado', 'ya es colaborador', 'Ya existe una invitación']

async function invitar() {
  const email = invitacion.value.email.trim().toLowerCase()
  if (!email) return
  errorCorreo.value = ''
  ocupado.value = true
  try {
    const r = await colaboradoresStore.invitarColaborador(id, {
      email,
      rol: invitacion.value.rol,
      permisos: permisosParaGuardar(invitacion.value.rol, invitacion.value.niveles)
    })
    if (!r.success) throw new Error(r.error)
    recienInvitado.value = { id: r.data?.id, email_usuario: email, rol: invitacion.value.rol, token_invitacion: r.data?.token_invitacion }
    await cargarEquipo()
  } catch (e) {
    const mensaje = e.message || 'No se pudo invitar'
    if (ERRORES_DE_CORREO.some(t => mensaje.includes(t))) errorCorreo.value = mensaje
    else notificationStore.error(mensaje, 'Error')
  } finally {
    ocupado.value = false
  }
}

function nuevaInvitacion() {
  recienInvitado.value = null
  invitacion.value = { email: '', rol: 'visor', niveles: nivelesDePermisos('visor', {}) }
  formularioAbierto.value = true
}

// ─── Compartir la invitación ───
const enlaceDe = c => (c?.token_invitacion ? `${window.location.origin}/invitacion/${c.token_invitacion}` : '')

function textoInvitacion(c) {
  const rol = ROLES[c.rol]?.nombre?.toLowerCase() || 'colaborador'
  return [
    `Hola 👋 Te invité como ${rol} de la natillera${nombreNatillera.value ? ` *${nombreNatillera.value}*` : ''} en Natillerapp.`,
    '',
    enlaceDe(c)
      ? `Acéptala aquí: ${enlaceDe(c)}`
      : 'Entra a la app con tu cuenta y la verás en el inicio.'
  ].join('\n')
}

async function copiarEnlace(c) {
  const texto = enlaceDe(c)
  if (!texto) {
    notificationStore.info('La invitación le aparece al entrar a la app', 'Sin enlace')
    return
  }
  try {
    await navigator.clipboard.writeText(texto)
    copiado.value = c.id
    clearTimeout(temporizadorCopiado)
    temporizadorCopiado = setTimeout(() => { copiado.value = null }, 2500)
  } catch {
    notificationStore.info(texto, 'Copia el enlace')
  }
}

/*
 * El menú del sistema deja elegir el chat; sin él (escritorio), wa.me abre WhatsApp para
 * escogerlo. Nada asíncrono antes de `navigator.share`: Safari exige que vaya pegado al toque.
 */
/** `{ id, url }` de la invitación cuyo menú de compartir falló: se le ofrece un enlace. */
const reservaWhatsApp = ref(null)

function avisarWhatsApp(c) {
  const texto = textoInvitacion(c)
  const url = `https://wa.me/?text=${encodeURIComponent(texto)}`
  reservaWhatsApp.value = null
  if (navigator.share) {
    navigator.share({ text: texto }).catch(err => {
      if (err?.name === 'AbortError') return
      reservaWhatsApp.value = { id: c.id, url }
    })
    return
  }
  // Sin menú del sistema (escritorio) el `window.open` sí va dentro del toque.
  window.open(url, '_blank')
}

// ─── Carga ───
async function cargarEquipo() {
  await colaboradoresStore.fetchColaboradores(id)
}

async function cargarAdmin(adminId) {
  if (!adminId) return
  const { data } = await supabase.from('user_profiles').select('email, nombre').eq('id', adminId).maybeSingle()
  admin.value = { nombre: data?.nombre || '', email: data?.email || '' }
}

onMounted(async () => {
  const necesitaNatillera = natillerasStore.natilleraActual?.id !== id
  const [{ data: { user } }] = await Promise.all([
    supabase.auth.getUser(),
    necesitaNatillera
      ? supabase.from('natilleras').select('*').eq('id', id).maybeSingle().then(({ data }) => {
          if (data) natillerasStore.natilleraActual = data
        })
      : Promise.resolve(),
    cargarEquipo()
  ])
  miUsuario.value = user
  const natillera = natillerasStore.natilleraActual
  await cargarAdmin(natillera?.admin_id)

  soyDueno.value = !!user && natillera?.admin_id === user.id
  cargando.value = false
})

onUnmounted(() => {
  clearTimeout(temporizadorCopiado)
})
</script>

<style scoped>
.adm-hoja {
  padding: 1.25rem 1rem;
  border: 1px solid var(--borde);
  border-radius: 1.375rem;
  background: var(--superficie-tarjeta);
  box-shadow: var(--shadow-sm);
}
.adm-cabeza { display: flex; align-items: center; gap: 1rem; padding-bottom: 0.75rem; }
.adm-titulo {
  font-family: var(--font-display);
  font-size: 1.375rem;
  line-height: 1.2;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: var(--texto-fuerte);
}
.adm-sub { margin-top: 0.125rem; font-size: 0.875rem; line-height: 1.4; color: var(--texto-secundario); }

/* ─── Tramos de la lista: por aceptar y sin acceso ─── */
.adm-tramo { margin-top: 0.5rem; padding-top: 1.25rem; border-top: 1px solid var(--borde); }
.adm-tramo__titulo { font-family: var(--font-display); font-size: 1.0625rem; font-weight: 800; color: var(--texto-fuerte); }
.adm-plegable {
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-block: -0.5rem;
  text-align: left;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.adm-plegable:focus-visible { outline: 2px solid var(--marca-tinta); outline-offset: 2px; border-radius: 0.5rem; }

/* ─── Filas ───
   Móvil: persona y acciones arriba, rol debajo. Desde 768 px, columnas alineadas entre
   filas: la de acciones mide siempre lo mismo (tres iconos), tenga la fila los que tenga. */
.adm-lista { margin: 0; padding: 0; list-style: none; }
.adm-fila { padding-block: 0.875rem; list-style: none; }
.adm-fila + .adm-fila { border-top: 1px solid var(--borde); }
.adm-fila__principal {
  display: grid;
  grid-template-columns: 2.5rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.375rem 0.75rem;
}
.adm-fila__rol { grid-column: 2 / -1; grid-row: 2; min-width: 0; }
.adm-fila__acciones { display: flex; grid-column: 3; grid-row: 1; justify-content: flex-end; }
.adm-avatar {
  display: inline-flex;
  width: 2.5rem;
  height: 2.5rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: var(--superficie-hundida);
  font-family: var(--font-display);
  font-weight: 800;
  color: var(--texto-secundario);
}
.adm-avatar--dueno { background: var(--marca); color: #fff; }
.adm-avatar--pendiente { background: var(--alerta-suave); color: var(--alerta); }
.adm-avatar--listo { background: var(--exito-suave); color: var(--exito); }
.adm-fila__nombre { font-size: 0.9375rem; font-weight: 700; line-height: 1.3; color: var(--texto-fuerte); overflow-wrap: anywhere; }
.adm-fila__dato { overflow: hidden; font-size: 0.8125rem; text-overflow: ellipsis; white-space: nowrap; color: var(--texto-secundario); }
.adm-fila__rol-nombre { font-size: 0.875rem; font-weight: 700; color: var(--texto-medio); }
.adm-fila__permisos { font-size: 0.8125rem; line-height: 1.4; color: var(--texto-secundario); }
.adm-yo {
  margin-left: 0.25rem;
  padding: 0.0625rem 0.4375rem;
  border-radius: 9999px;
  background: var(--marca-suave);
  font-size: 0.6875rem;
  font-weight: 700;
  color: var(--marca-tinta);
  vertical-align: middle;
}
.adm-icono {
  display: inline-flex;
  width: 2.75rem;
  height: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  color: var(--texto-secundario);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.adm-icono:hover { background: var(--marca-suave); color: var(--marca-tinta); }
.adm-icono--peligro:hover { background: var(--peligro-suave); color: var(--peligro); }
.adm-icono:focus-visible { outline: 2px solid var(--marca-tinta); outline-offset: -2px; }
.adm-icono:disabled { opacity: 0.5; }
.adm-salir {
  min-height: 2.75rem;
  padding: 0 0.875rem;
  border-radius: 9999px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--peligro);
  touch-action: manipulation;
}
.adm-salir:hover { background: var(--peligro-suave); }

/* ─── Paneles en línea ─── */
.adm-panel { margin-top: 0.875rem; padding: 1rem; border-radius: 1rem; background: var(--superficie-hundida); }
.adm-panel--invitar { margin-block: 0.25rem 0.5rem; }
.adm-panel--peligro { background: var(--peligro-suave); }
.adm-panel__titulo { font-family: var(--font-display); font-size: 1.0625rem; font-weight: 800; color: var(--texto-fuerte); }
.adm-confirmar { display: flex; flex-direction: column; gap: 0.75rem; }
.adm-botones { display: flex; gap: 0.5rem; }
.adm-botones > button { flex: 1 1 auto; min-height: 2.75rem; padding-inline: 1rem; white-space: nowrap; }
.adm-boton-peligro {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  font-size: 0.9375rem;
  font-weight: 700;
  touch-action: manipulation;
}
.adm-boton-peligro:disabled { opacity: 0.5; }
.adm-texto-boton {
  min-height: 2.75rem;
  padding-inline: 0.75rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--marca-tinta);
  touch-action: manipulation;
}
@media (min-width: 640px) {
  .adm-panel { padding: 1.25rem; }
  .adm-botones { justify-content: flex-end; }
  .adm-botones > button { flex: none; min-width: 8rem; }
  .adm-confirmar { flex-direction: row; align-items: center; justify-content: space-between; }
}
@media (min-width: 768px) {
  .adm-fila__principal { grid-template-columns: 2.5rem minmax(0, 1fr) minmax(0, 1.15fr) 8.25rem; column-gap: 1rem; }
  .adm-fila__rol { grid-column: 3; grid-row: 1; }
  .adm-fila__acciones { grid-column: 4; }
}
@media (min-width: 1024px) {
  .adm-hoja { padding: 1.625rem 2rem; }
}
</style>
