<template>
  <!--
    Comprobante de un pago: lo usan Cuotas y el portal del socio. Cabecera verde con el monto y su
    estado, la información del pago, los conceptos y, si es un abono, cómo va la cuenta. El código va al pie.
    Sobrio a propósito: solo resaltan el monto, el estado y lo que falta. Iconos de línea de un
    solo color, sin sombras ni fondos de color por concepto: con eso se veía saturado.
    Estilos en línea porque se convierte en imagen (html-to-image). Ningún texto queda en una
    caja de su ancho justo: html-to-image fija ese ancho en píxeles y, con la mínima diferencia
    de fuente, la imagen partía las palabras («Cuot-a»). Por eso van en cajas flexibles que
    crecen o con `nowrap`.
  -->
  <div
    data-tema="claro"
    :style="{ width: fluido ? '100%' : '380px', maxWidth: fluido ? '380px' : 'none' }"
    style="box-sizing: border-box; margin: 0 auto; font-family: Mulish, system-ui, -apple-system, 'Segoe UI', sans-serif; font-size: 14px; line-height: 1.4; font-variant-numeric: tabular-nums; color: #1f2a24;"
  >
    <div style="background: #eef1ee; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px -12px rgba(15, 83, 45, 0.35);">
      <div style="position: relative; overflow: hidden; background: #1b5e37; color: #ffffff; padding: 15px 22px 16px;">
        <!-- Aros tenues de fondo, como el grabado de un billete -->
        <svg viewBox="0 0 200 200" style="position: absolute; top: -52px; right: -48px; width: 200px; height: 200px;" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="1.5" aria-hidden="true">
          <circle v-for="r in [38, 52, 66, 80, 94]" :key="r" cx="100" cy="100" :r="r" />
        </svg>
        <div style="position: relative; display: flex; justify-content: space-between; align-items: baseline; gap: 12px;">
          <p style="flex-shrink: 0; margin: 0; font-size: 16px; font-weight: 800; line-height: 1.3; white-space: nowrap;">{{ TIPOS_COMPROBANTE.cuota.titulo }}</p>
          <p style="flex: 1; min-width: 0; margin: 0; text-align: right; line-height: 1.3; color: #d3e4d8; overflow-wrap: break-word;">{{ pago.natilleraNombre || 'Natillera' }}</p>
        </div>
        <div style="position: relative; display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; margin-top: 8px;">
          <div style="flex-shrink: 0;">
            <p style="margin: 0; color: #d3e4d8; white-space: nowrap;">Monto pagado</p>
            <p :style="{ fontSize: tamanoMonto }" style="margin: 0; font-weight: 800; letter-spacing: -0.03em; line-height: 1.15; white-space: nowrap;">${{ formatMoney(pago.total) }}</p>
          </div>
          <BilleteComprobante style="flex: 0 1 92px; min-width: 40px; height: auto; display: block;" />
        </div>
        <!-- El estado va con el monto: es lo que se busca al abrir el comprobante. Blanco para que
             resalte sobre el verde; el color del texto distingue el abono del pago completo -->
        <div style="position: relative; display: flex; margin-top: 6px;">
          <span
            :style="{ color: pago.esParcial ? '#a04a12' : '#1b5e37' }"
            style="flex-shrink: 0; display: flex; align-items: center; gap: 5px; padding: 3px 12px 3px 6px; border-radius: 9999px; background: #ffffff; font-size: 13px; font-weight: 800; line-height: 1.3; white-space: nowrap;"
          >
            <component :is="pago.esParcial ? ClockIconSolido : CheckCircleIconSolido" style="flex-shrink: 0; width: 18px; height: 18px;" aria-hidden="true" />
            {{ pago.esParcial ? 'Abono parcial' : 'Pago completo' }}
          </span>
        </div>
      </div>

      <div style="padding: 12px 12px 0;">
        <section :style="SECCION">
          <!-- Una lista como la de los conceptos: qué es a la izquierda, en gris, y el dato a la
               derecha. Sin iconos: la etiqueta ya lo dice y con los dos se veía recargado -->
          <TituloSeccion :icono="UserIcon">Información del pago</TituloSeccion>
          <div v-for="dato in datosPago" :key="dato.etiqueta" :style="RENGLON">
            <span style="flex-shrink: 0; color: #5d6a63; white-space: nowrap;">{{ dato.etiqueta }}</span>
            <span style="flex: 1; min-width: 0; text-align: right; font-weight: 600; line-height: 1.35; overflow-wrap: break-word;">{{ dato.valor }}</span>
          </div>
        </section>

        <section v-if="conceptos.length > 0" :style="SECCION" style="margin-top: 10px;">
          <TituloSeccion :icono="ReceiptPercentIcon">Conceptos de pago</TituloSeccion>
          <div v-for="c in conceptos" :key="c.clave" style="display: flex; align-items: center; gap: 10px; padding: 6px 0;">
            <component :is="c.icono" :style="ICONO" aria-hidden="true" />
            <!-- Los puntos van detrás del texto, que los tapa con su fondo blanco: así arrancan donde
                 termina la última palabra, aunque el concepto ocupe varias líneas -->
            <span style="position: relative; flex: 1; min-width: 0; line-height: 1.35; overflow-wrap: break-word;">
              <span style="position: absolute; left: 0; right: -4px; bottom: 4px; border-bottom: 2px dotted #b9c9be;" aria-hidden="true"></span>
              <span style="position: relative; background: #ffffff; padding-right: 6px;">{{ c.etiqueta }}</span>
            </span>
            <span style="flex-shrink: 0; align-self: flex-end; line-height: 1.35; font-weight: 600; white-space: nowrap;">${{ formatMoney(c.valor) }}</span>
          </div>
        </section>

        <!-- Varios abonos: uno por renglón, numerados y con la fecha por delante, que es como se reconocen -->
        <section v-if="abonos.length > 1" :style="SECCION" style="margin-top: 10px;">
          <TituloSeccion :icono="CalendarDaysIcon">{{ abonos.length }} abonos</TituloSeccion>
          <div v-for="(a, i) in abonos" :key="i" style="position: relative; display: flex; align-items: flex-start; gap: 10px; padding: 7px 0;">
            <!-- Línea que une este número con el siguiente -->
            <span v-if="i < abonos.length - 1" style="position: absolute; top: 34px; bottom: -4px; left: 11px; width: 2px; border-radius: 2px; background: #d3e6d8;" aria-hidden="true"></span>
            <span style="flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 9999px; background: #e8f5e9; color: #1b5e37; font-size: 13px; font-weight: 800; line-height: 1;">{{ i + 1 }}</span>
            <span style="flex: 1; min-width: 0; padding-top: 2px; line-height: 1.35;">
              <span style="display: block; font-weight: 700;">{{ fechaCorta(a.fecha) }}</span>
              <span v-if="a.detalle" style="display: block; font-size: 12px; color: #5d6a63;">{{ a.detalle }}</span>
              <span v-if="a.actual" style="display: block; font-size: 12px; font-weight: 700; color: #1b5e37;">Este comprobante</span>
            </span>
            <span style="flex-shrink: 0; padding-top: 1px; font-size: 15px; font-weight: 700; white-space: nowrap;">${{ formatMoney(a.total) }}</span>
          </div>
          <!-- Si la cuenta de abajo ya dice ese mismo total, aquí sobra -->
          <div v-if="!cuentaCompleta || totalAbonado !== pagado" :style="RENGLON" style="border-top: 1px solid #e8ede9; margin-top: 4px; padding-top: 9px;">
            <span style="flex: 1; min-width: 0; font-weight: 800;">Total abonado</span>
            <span style="flex-shrink: 0; font-size: 16px; font-weight: 800; white-space: nowrap;">${{ formatMoney(totalAbonado) }}</span>
          </div>
        </section>

        <!-- Aparte de los conceptos, que son solo de este pago: la cuenta completa, en el orden
             en que se piensa (cuánto era, cuánto ha pagado y cuánto falta) -->
        <section v-if="falta > 0" :style="SECCION" style="margin-top: 10px;">
          <template v-if="cuentaCompleta">
            <TituloSeccion :icono="ChartPieIcon">Cómo va el pago</TituloSeccion>
            <div style="height: 6px; margin: 8px 0 5px; border-radius: 9999px; background: #f6e3d6; overflow: hidden;" aria-hidden="true">
              <div :style="{ width: `${Math.round((pagado / (pagado + falta)) * 100)}%` }" style="height: 100%; border-radius: 9999px; background: #1b5e37;"></div>
            </div>
            <div :style="RENGLON">
              <span style="flex: 1; min-width: 0; color: #5d6a63;">Valor a pagar</span>
              <!-- Lo pagado más lo que falta: así la cuenta siempre cuadra a la vista -->
              <span style="flex-shrink: 0; font-weight: 600; white-space: nowrap;">${{ formatMoney(pagado + falta) }}</span>
            </div>
            <div :style="RENGLON">
              <span style="flex: 1; min-width: 0; color: #5d6a63;">{{ abonos.length > 1 ? 'Pagó en total' : 'Pagó' }}</span>
              <span style="flex-shrink: 0; font-weight: 600; white-space: nowrap;">${{ formatMoney(pagado) }}</span>
            </div>
          </template>
          <div :style="[RENGLON, cuentaCompleta ? 'border-top: 1px solid #e8ede9; margin-top: 6px; padding-top: 9px;' : 'padding-top: 0;']" style="color: #a04a12; font-weight: 800;">
            <span style="flex: 1; min-width: 0; font-size: 16px;">Falta</span>
            <span style="flex-shrink: 0; font-size: 20px; white-space: nowrap;">${{ formatMoney(falta) }}</span>
          </div>
        </section>
      </div>

      <div style="display: flex; align-items: center; gap: 10px; padding: 12px 22px 15px; font-size: 13px; color: #5d6a63;">
        <span style="flex: 1 1 8px; height: 1px; background: #cbd6ce;" aria-hidden="true"></span>
        <p style="flex: 0 1 auto; min-width: 0; margin: 0; text-align: center;">Natillerapp<template v-if="pago.codigo"> · Comprobante <span style="white-space: nowrap;">{{ pago.codigo }}</span></template></p>
        <span style="flex: 1 1 8px; height: 1px; background: #cbd6ce;" aria-hidden="true"></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, h } from 'vue'
import {
  ArrowRightCircleIcon,
  BanknotesIcon,
  CalendarDaysIcon,
  ChartPieIcon,
  CreditCardIcon,
  ExclamationTriangleIcon,
  PlusCircleIcon,
  ReceiptPercentIcon,
  TicketIcon,
  UserIcon
} from '@heroicons/vue/24/outline'
import { CheckCircleIcon as CheckCircleIconSolido, ClockIcon as ClockIconSolido } from '@heroicons/vue/24/solid'
import { formatMoney } from '../../utils/formatMoney'
import { TIPOS_COMPROBANTE } from '../comprobantes/tiposComprobante'
import BilleteComprobante from '../comprobantes/BilleteComprobante.vue'

const props = defineProps({
  /**
   * socioNombre, natilleraNombre, fecha, periodo, formaPago, codigo, total, esParcial,
   * pendienteCuota, abonos [{ fecha, total, actual, detalle }], y los conceptos: cuota, sancion,
   * actividades (+ detalleActividades [{ nombre, valor }]), prestamo (+ detalleCuotasPrestamo
   * [{ nombre, valor }]) e impuesto4x1000.
   * Opcionales (los usa Cuotas): ahorroAdicional, abonosSiguientes [{ periodo, valor }],
   * totalPagado (lo que lleva pagado de esa cuota, para mostrar cuánto era).
   */
  pago: { type: Object, required: true },
  fluido: { type: Boolean, default: false }
})

const num = v => Number(v) || 0

const SECCION = 'background: #ffffff; border-radius: 14px; padding: 14px 16px 10px;'
const ICONO = 'flex-shrink: 0; width: 20px; height: 20px; color: #6b9079;'
const RENGLON = 'display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 5px 0;'

// Título de sección con su icono en un cuadrito suave: el único adorno que se repite
const TituloSeccion = ({ icono }, { slots }) => h('div', { style: 'display: flex; align-items: center; gap: 9px; margin-bottom: 5px;' }, [
  h('span', { style: 'flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 8px; background: #e8f5e9;', 'aria-hidden': 'true' }, [
    h(icono, { style: 'width: 16px; height: 16px; color: #1b5e37;' })
  ]),
  h('p', { style: 'flex: 1; min-width: 0; margin: 0; font-size: 15px; font-weight: 800; line-height: 1.3;' }, slots.default?.())
])
TituloSeccion.props = ['icono']

const CONCEPTO = {
  cuota: { icono: BanknotesIcon },
  sancion: { icono: ExclamationTriangleIcon },
  actividad: { icono: TicketIcon },
  prestamo: { icono: CreditCardIcon },
  adicional: { icono: PlusCircleIcon },
  siguiente: { icono: ArrowRightCircleIcon },
  impuesto: { icono: ReceiptPercentIcon }
}

// Un monto de decenas de millones no cabe junto al dibujo en pantallas angostas
const tamanoMonto = computed(() => formatMoney(props.pago.total).length > 9 ? '27px' : '34px')

// «15 de diciembre de 2026» queda «15 dic 2026», para que quepa en su renglón
function fechaCorta(fecha) {
  return String(fecha || '').replace(/^(\d{1,2}) de ([a-z]{3})[a-z]* de (\d{4})$/i, '$1 $2 $3')
}

const datosPago = computed(() => [
  { etiqueta: 'Socio', valor: props.pago.socioNombre || 'Socio' },
  { etiqueta: 'Período', valor: String(props.pago.periodo || '—').replace(/ [-·] /, ', ') },
  { etiqueta: 'Fecha de pago', valor: fechaCorta(props.pago.fecha) || '—' },
  { etiqueta: 'Forma de pago', valor: props.pago.formaPago || '—' }
])

// Con detalle, una fila por actividad o cuota de préstamo; sin él, una fila con el total.
function filasDetalle(clave, etiqueta, total, detalle) {
  const lista = (Array.isArray(detalle) ? detalle : []).filter(d => num(d?.valor) > 0)
  if (lista.length === 0) return num(total) > 0 ? [{ clave, etiqueta, valor: num(total) }] : []
  return lista.map((d, i) => ({ clave: `${clave}-${i}`, etiqueta: d.nombre || etiqueta, valor: num(d.valor) }))
}

const conceptos = computed(() => {
  const p = props.pago
  const filas = []
  if (num(p.cuota) > 0) filas.push({ clave: 'cuota', etiqueta: 'Cuota', valor: num(p.cuota), ...CONCEPTO.cuota })
  if (num(p.sancion) > 0) filas.push({ clave: 'sancion', etiqueta: 'Sanción', valor: num(p.sancion), ...CONCEPTO.sancion })
  filasDetalle('actividad', 'Actividades', p.actividades, p.detalleActividades).forEach(f => filas.push({ ...f, ...CONCEPTO.actividad }))
  filasDetalle('prestamo', 'Cuotas de préstamo', p.prestamo, p.detalleCuotasPrestamo).forEach(f => filas.push({ ...f, ...CONCEPTO.prestamo }))
  if (num(p.ahorroAdicional) > 0) filas.push({ clave: 'adicional', etiqueta: 'Ahorro adicional', valor: num(p.ahorroAdicional), ...CONCEPTO.adicional })
  // Lo que pagó de más y se abonó a sus cuotas siguientes, una por renglón
  ;(Array.isArray(p.abonosSiguientes) ? p.abonosSiguientes : []).forEach((a, i) => {
    if (num(a?.valor) > 0) filas.push({ clave: `siguiente-${i}`, etiqueta: `Abono a ${a.periodo || 'la siguiente cuota'}`, valor: num(a.valor), ...CONCEPTO.siguiente })
  })
  if (num(p.impuesto4x1000) > 0) filas.push({ clave: '4x1000', etiqueta: '4×1000 (transferencia)', valor: num(p.impuesto4x1000), ...CONCEPTO.impuesto })
  return filas
})

const abonos = computed(() => Array.isArray(props.pago.abonos) ? props.pago.abonos : [])
const totalAbonado = computed(() => abonos.value.reduce((suma, a) => suma + num(a.total), 0))

const falta = computed(() => props.pago.esParcial ? num(props.pago.pendienteCuota) : 0)

const pagado = computed(() => num(props.pago.totalPagado))
const cuentaCompleta = computed(() => falta.value > 0 && pagado.value > 0)
</script>
