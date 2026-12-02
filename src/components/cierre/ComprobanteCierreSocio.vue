<template>
  <!--
    Comprobante de cierre de un socio. Es a la vez la vista previa y lo que se convierte
    en imagen (html-to-image): para la imagen va a 400px fijos y con estilos en línea,
    así sale igual se genere en el móvil o en el escritorio. Verde marca #1B5E37 y Mulish,
    sin degradados ni emojis.

    Estructura de recibo, no de tarjeta de app: encabezado con el tipo de documento y la
    fecha, saludo, el total en su recuadro, la cuenta en renglones con puntos guía, raya de
    total y pie punteado. La versión «tarjeta verde» se veía como una pantalla de la app,
    no como algo que se guarda. Sin el nombre de la natillera ni el desglose de utilidades
    por concepto: ese detalle queda en la pantalla de cierre.
  -->
  <!-- Comprobante que se comparte como imagen: siempre en claro (skill modo oscuro, regla 6) -->
  <div
    data-tema="claro"
    :style="{ width: fluido ? '100%' : '400px' }"
    style="box-sizing: border-box; background: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #d9e2dc; font-family: Mulish, system-ui, -apple-system, 'Segoe UI', sans-serif; color: #0f172a;"
  >
    <!-- Encabezado del documento. Los aros y la franja de puntos son adorno, como el fondo
         de seguridad de un recibo; van `absolute` dentro del propio bloque (no afecta al modal en iOS). -->
    <div style="position: relative; overflow: hidden; background: #1B5E37; color: #ffffff; padding: 20px 20px 22px; display: flex; align-items: center; gap: 12px;">
      <span style="position: absolute; width: 150px; height: 150px; border-radius: 9999px; border: 2px solid rgba(255,255,255,0.09); right: -40px; top: -70px;" />
      <span style="position: absolute; width: 90px; height: 90px; border-radius: 9999px; border: 2px solid rgba(255,255,255,0.09); right: 70px; top: 30px;" />
      <span style="position: absolute; width: 60px; height: 60px; border-radius: 9999px; background: rgba(255,255,255,0.05); left: -18px; bottom: -26px;" />
      <span style="position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background-image: radial-gradient(circle, rgba(255,255,255,0.35) 1.2px, transparent 1.6px); background-size: 10px 6px; background-position: center;" />
      <span style="position: relative; width: 44px; height: 44px; flex-shrink: 0; border-radius: 9999px; background: #ffffff; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 4px rgba(255,255,255,0.15);">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1B5E37" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M19 9.5c.8.3 1.5 1 1.5 2v1c0 .6-.4 1-1 1h-.8a7 7 0 0 1-2.2 3V19a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-.6a8 8 0 0 1-3 0V19a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1v-2.2A6.5 6.5 0 0 1 3.5 12c0-3.6 3.4-6.5 7.5-6.5 1.7 0 3.3.5 4.6 1.4L17.5 6v3.5" />
          <path d="M9 5.6V4.5" />
          <circle cx="15.5" cy="11" r=".6" fill="#1B5E37" />
        </svg>
      </span>
      <span style="position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column;">
        <span style="font-size: 10px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #CFEBD6;">Liquidación</span>
        <span style="margin-top: 2px; font-size: 17px; font-weight: 900; line-height: 1.2;">Comprobante de cierre</span>
      </span>
      <span style="position: relative; flex-shrink: 0; text-align: right; display: flex; flex-direction: column; padding: 6px 10px; border-radius: 10px; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.18);">
        <span style="font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #CFEBD6;">Fecha</span>
        <span style="margin-top: 2px; font-size: 13px; font-weight: 800; white-space: nowrap;">{{ fechaCorta }}</span>
      </span>
    </div>

    <div style="padding: 20px 20px 4px;">
      <p style="margin: 0; font-size: 19px; font-weight: 900; line-height: 1.25; overflow-wrap: anywhere;">{{ nombre }}, este es tu cierre</p>

      <!-- Lo que se venía a mirar -->
      <div
        :style="{
          marginTop: '14px',
          borderRadius: '14px',
          padding: '14px 16px',
          textAlign: 'center',
          background: debe ? '#FFF7ED' : '#E8F5E9',
          border: debe ? '1px solid #FED7AA' : '1px solid #CDE7D3'
        }"
      >
        <p :style="{ margin: 0, fontSize: '11px', fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: debe ? '#9A3412' : '#1B5E37' }">
          {{ debe ? 'Queda debiendo' : 'Valor a entregar' }}
        </p>
        <p :style="{ margin: '4px 0 0', fontSize: '36px', fontWeight: 900, letterSpacing: '-0.02em', lineHeight: 1.1, color: debe ? '#C2410C' : '#1B5E37' }">
          ${{ formatMoney(Math.abs(totalFinal)) }}
        </p>
      </div>

      <!-- La cuenta, renglón por renglón -->
      <p style="margin: 18px 0 2px; font-size: 11px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #475569;">Detalle</p>

      <div style="padding: 8px 0;">
        <div style="display: flex; align-items: baseline; gap: 6px;">
          <span style="font-size: 15px; font-weight: 700;">Tu ahorro</span>
          <span style="flex: 1; min-width: 12px; border-bottom: 2px dotted #c7d6cb; transform: translateY(-4px);" />
          <span style="font-size: 16px; font-weight: 900; white-space: nowrap;">${{ formatMoney(ahorro) }}</span>
        </div>
        <p style="margin: 2px 0 0; font-size: 13px; font-weight: 600; color: #475569;">{{ detalleCuotas }}</p>
      </div>

      <div style="padding: 8px 0; display: flex; align-items: baseline; gap: 6px;">
        <span style="font-size: 15px; font-weight: 700;">+ Utilidades</span>
        <span style="flex: 1; min-width: 12px; border-bottom: 2px dotted #c7d6cb; transform: translateY(-4px);" />
        <span style="font-size: 16px; font-weight: 900; color: #1B5E37; white-space: nowrap;">${{ formatMoney(utilidades) }}</span>
      </div>

      <!-- Lo que se descuenta: sin esto, ahorro + utilidades no daría el total -->
      <div v-for="d in descuentosVisibles" :key="d.clave" style="padding: 8px 0;">
        <div style="display: flex; align-items: baseline; gap: 6px;">
          <span style="font-size: 15px; font-weight: 700;">− {{ d.nombre }}</span>
          <span style="flex: 1; min-width: 12px; border-bottom: 2px dotted #f1c4c4; transform: translateY(-4px);" />
          <span style="font-size: 16px; font-weight: 900; color: #B91C1C; white-space: nowrap;">−${{ formatMoney(d.valor) }}</span>
        </div>
        <!-- Qué se debe, una por una: el socio tiene que poder ver qué se le descontó -->
        <div v-if="d.detalle.length > 0" style="margin-top: 4px; padding-left: 10px; border-left: 2px solid #FEE2E2;">
          <div
            v-for="(item, i) in d.detalle"
            :key="i"
            style="display: flex; justify-content: space-between; gap: 12px; font-size: 13px; line-height: 1.6; color: #475569;"
          >
            <span style="min-width: 0; overflow-wrap: anywhere;">{{ item.nombre }}</span>
            <span style="font-weight: 700; white-space: nowrap;">${{ formatMoney(item.valor) }}</span>
          </div>
        </div>
      </div>

      <div style="margin-top: 6px; padding-top: 10px; border-top: 2px solid #0f172a; display: flex; justify-content: space-between; align-items: baseline; gap: 12px;">
        <span style="font-size: 15px; font-weight: 900;">{{ debe ? 'Saldo pendiente' : 'Total a entregar' }}</span>
        <span :style="{ fontSize: '19px', fontWeight: 900, whiteSpace: 'nowrap', color: debe ? '#C2410C' : '#1B5E37' }">
          ${{ formatMoney(Math.abs(totalFinal)) }}
        </span>
      </div>
    </div>

    <div style="margin: 16px 20px 0; padding: 12px 0 16px; border-top: 2px dashed #cbd5e1; text-align: center; font-size: 11px; color: #64748b;">
      <span>Generado el {{ fecha }}</span>
      <span style="display: block; margin-top: 2px; font-size: 10px; font-weight: 800; letter-spacing: 0.08em; color: #1B5E37;">NATILLERAPP</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { formatMoney } from '../../utils/formatMoney'

const props = defineProps({
  /** Fila del cierre tal como la arma `NatilleraCierre`. */
  dato: { type: Object, required: true },
  periodicidad: { type: String, default: 'mensual' },
  // Ya no se muestra el desglose por concepto; se conservan para no tocar a quien los pasa.
  tiposUtilidad: { type: Array, default: () => [] },
  etiquetasUtilidad: { type: Object, default: () => ({}) },
  /** true en la vista previa (se ajusta al ancho del modal); false para generar la imagen. */
  fluido: { type: Boolean, default: false }
})

const nombre = computed(() => (props.dato?.socio?.nombre || 'Socio').trim())
const totalFinal = computed(() => parseFloat(props.dato?.totalFinal) || 0)
const debe = computed(() => totalFinal.value < 0)

// Valores netos de administración, los mismos de la pantalla de cierre.
const ahorro = computed(() => parseFloat(props.dato?.neto?.ahorro ?? props.dato?.ahorro) || 0)
const utilidades = computed(() => parseFloat(props.dato?.neto?.utilidadesTotal ?? props.dato?.utilidades) || 0)

/*
 * «22 cuotas de $75.000» solo si esa cuenta da el ahorro: si la cuota cambió de valor a
 * mitad de año, o la administración salió del ahorro, la multiplicación no cuadraría con
 * la cifra de al lado y el socio la haría. En ese caso se dice solo cuántas pagó.
 * El ahorro adicional (lo pagado por encima de las cuotas) se nombra aparte, y la
 * multiplicación se compara con el ahorro sin él.
 */
const detalleCuotas = computed(() => {
  const n = props.dato?.cantidadCuotasPagadas || 0
  const valor = parseFloat(props.dato?.montoAhorradoMensual) || 0
  const adicional = parseFloat(props.dato?.ahorroAdicional) || 0
  const cuotas = `${n} ${n === 1 ? 'cuota' : 'cuotas'}`
  const extra = adicional > 0 ? ` + $${formatMoney(adicional)} de ahorro adicional` : ''
  if (n > 0 && valor > 0 && Math.abs(n * valor - (ahorro.value - adicional)) < 1) return `${cuotas} de $${formatMoney(valor)}${extra}`
  return `${cuotas} pagadas${extra}`
})

const descuentosVisibles = computed(() => {
  const total = parseFloat(props.dato?.descuentos) || 0
  if (total <= 0) return []
  const prestamos = parseFloat(props.dato?.descuentosDesglose?.prestamosPendientes) || 0
  const actividades = parseFloat(props.dato?.descuentosDesglose?.actividadesPendientes) || 0
  const cuotas = parseFloat(props.dato?.descuentosDesglose?.cuotasSinPagar) || 0
  const desglose = props.dato?.descuentosDesglose || {}
  const detallePrestamos = Array.isArray(desglose.prestamosDetalle) ? desglose.prestamosDetalle : []
  const lista = []
  // Con un solo préstamo el renglón ya lo dice todo; con varios, uno por préstamo.
  if (prestamos > 0) lista.push({ clave: 'prestamo', nombre: detallePrestamos.length > 1 ? 'Préstamos pendientes' : 'Préstamo pendiente', valor: prestamos, detalle: detallePrestamos.length > 1 ? detallePrestamos : [] })
  if (actividades > 0) lista.push({ clave: 'actividades', nombre: 'Actividades pendientes', valor: actividades, detalle: Array.isArray(desglose.actividadesDetalle) ? desglose.actividadesDetalle : [] })
  if (cuotas > 0) lista.push({ clave: 'cuotas', nombre: 'Cuotas o sanciones', valor: cuotas, detalle: [] })
  // Si el desglose no cubre todo el descuento, el resto va en un renglón para que la cuenta cierre.
  const resto = Math.round(total - prestamos - actividades - cuotas)
  if (resto > 0) lista.push({ clave: 'otros', nombre: 'Descuentos', valor: resto, detalle: [] })
  return lista
})

const hoy = new Date()
const fecha = hoy.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
const fechaCorta = hoy.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
</script>
