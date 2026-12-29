<template>
  <!--
    Comprobante de un pago: lo usan Cuotas y el portal del socio. Cabecera verde con el monto y
    dos secciones: la información del pago y los conceptos. El código va al pie.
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
      <div style="background: #1b5e37; color: #ffffff; padding: 20px 22px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 12px;">
          <p style="flex-shrink: 0; margin: 0; font-size: 16px; font-weight: 800; line-height: 1.3; white-space: nowrap;">{{ TIPOS_COMPROBANTE.cuota.titulo }}</p>
          <p style="flex: 1; min-width: 0; margin: 0; text-align: right; line-height: 1.3; color: #d3e4d8; overflow-wrap: break-word;">{{ pago.natilleraNombre || 'Natillera' }}</p>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; margin-top: 18px;">
          <div style="flex-shrink: 0;">
            <p style="margin: 0; color: #d3e4d8; white-space: nowrap;">Monto pagado</p>
            <p :style="{ fontSize: tamanoMonto }" style="margin: 0; font-weight: 800; letter-spacing: -0.03em; line-height: 1.15; white-space: nowrap;">${{ formatMoney(pago.total) }}</p>
          </div>
          <BilleteComprobante style="flex: 0 1 102px; min-width: 40px; height: auto; display: block;" />
        </div>
      </div>

      <div style="padding: 12px 12px 0;">
        <section :style="SECCION">
          <!-- El estado va arriba y en sólido: es lo que se busca al abrir el comprobante -->
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px;">
            <p :style="TITULO" style="white-space: nowrap;">Información del pago</p>
            <span
              :style="{ background: pago.esParcial ? '#a04a12' : '#1b5e37' }"
              style="flex-shrink: 0; display: flex; align-items: center; gap: 5px; padding: 4px 12px 4px 7px; border-radius: 9999px; color: #ffffff; font-size: 14px; font-weight: 800; line-height: 1.3; white-space: nowrap;"
            >
              <component :is="pago.esParcial ? ClockIconSolido : CheckCircleIconSolido" style="flex-shrink: 0; width: 18px; height: 18px;" aria-hidden="true" />
              {{ pago.esParcial ? 'Abono parcial' : 'Pagado' }}
            </span>
          </div>
          <!-- Dos columnas; en un iPhone SE pasan a una en vez de partir palabras -->
          <div style="display: flex; flex-wrap: wrap; gap: 10px 12px; margin-top: 10px;">
            <div v-for="dato in datosPago" :key="dato.etiqueta" style="flex: 1 1 130px; min-width: 0; display: flex; align-items: flex-start; gap: 8px;">
              <component :is="dato.icono" :style="ICONO" style="margin-top: 1px;" aria-hidden="true" />
              <div style="flex: 1; min-width: 0;">
                <p style="margin: 0; font-size: 12px; line-height: 1.3; color: #5d6a63; white-space: nowrap;">{{ dato.etiqueta }}</p>
                <p style="margin: 0; font-weight: 600; line-height: 1.3; overflow-wrap: break-word; white-space: pre-line;">{{ dato.valor }}</p>
              </div>
            </div>
          </div>
        </section>

        <section v-if="conceptos.length > 0 || resumen.length > 0" :style="SECCION" style="margin-top: 10px;">
          <p :style="TITULO" style="margin-bottom: 4px;">Conceptos de pago</p>
          <div v-for="c in conceptos" :key="c.clave" style="display: flex; align-items: center; gap: 10px; padding: 6px 0;">
            <component :is="c.icono" :style="ICONO" aria-hidden="true" />
            <span style="flex: 1; min-width: 0; line-height: 1.35; overflow-wrap: break-word;">{{ c.etiqueta }}</span>
            <span style="flex-shrink: 0; font-weight: 600; white-space: nowrap;">${{ formatMoney(c.valor) }}</span>
          </div>

          <!-- Abonos de la cuota y lo que falta -->
          <div
            v-if="resumen.length > 0"
            :style="conceptos.length > 0 ? 'border-top: 1px solid #e8ede9; margin-top: 8px; padding-top: 8px;' : ''"
          >
            <template v-if="abonos.length > 1">
              <div v-for="(a, i) in abonos" :key="i" :style="RENGLON">
                <span style="flex: 1; min-width: 0; color: #4c5851;">
                  Abono {{ i + 1 }} ({{ a.fecha }}{{ a.actual ? ', este' : '' }})
                  <span v-if="a.detalle" style="display: block; font-size: 12px; line-height: 1.35; color: #5d6a63;">{{ a.detalle }}</span>
                </span>
                <span style="flex-shrink: 0; font-weight: 600; white-space: nowrap;">${{ formatMoney(a.total) }}</span>
              </div>
            </template>
            <div v-for="r in resumen" :key="r.etiqueta" :style="RENGLON">
              <span :style="r.falta ? 'color: #a04a12; font-weight: 800;' : 'color: #4c5851;'" style="flex: 1; min-width: 0;">{{ r.etiqueta }}</span>
              <span :style="r.falta ? 'color: #a04a12; font-size: 19px; font-weight: 800;' : 'font-weight: 600;'" style="flex-shrink: 0; white-space: nowrap;">${{ formatMoney(r.valor) }}</span>
            </div>
          </div>
        </section>
      </div>

      <p style="margin: 0; padding: 12px 16px 16px; text-align: center; font-size: 13px; color: #5d6a63;">Natillerapp<template v-if="pago.codigo"> · Comprobante <span style="white-space: nowrap;">{{ pago.codigo }}</span></template></p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import {
  ArrowRightCircleIcon,
  ArrowsRightLeftIcon,
  BanknotesIcon,
  CalendarIcon,
  ClockIcon,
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
   * totalAPagar y totalPagado (resumen del pago parcial).
   */
  pago: { type: Object, required: true },
  fluido: { type: Boolean, default: false }
})

const num = v => Number(v) || 0

const SECCION = 'background: #ffffff; border-radius: 14px; padding: 14px 16px 10px;'
const TITULO = 'margin: 0; font-size: 15px; font-weight: 800; line-height: 1.3;'
const ICONO = 'flex-shrink: 0; width: 20px; height: 20px; color: #6b9079;'
const RENGLON = 'display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 5px 0;'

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
const tamanoMonto = computed(() => formatMoney(props.pago.total).length > 9 ? '28px' : '36px')

// «15 de diciembre de 2026» no cabe en un renglón de media tarjeta: queda «15 dic 2026»
function fechaCorta(fecha) {
  return String(fecha || '').replace(/^(\d{1,2}) de ([a-z]{3})[a-z]* de (\d{4})$/i, '$1 $2 $3')
}

// Los largos juntos y los cortos juntos, para que cada fila de dos quede pareja
// El período se parte en su separador («Diciembre 2026 - 1ra Quincena») para no dejarlo colgando
const datosPago = computed(() => [
  { etiqueta: 'Socio', valor: props.pago.socioNombre || 'Socio', icono: UserIcon },
  { etiqueta: 'Qué se paga', valor: (props.pago.periodo || '—').replace(/ [-·] /, '\n'), icono: ClockIcon },
  { etiqueta: 'Fecha de pago', valor: fechaCorta(props.pago.fecha) || '—', icono: CalendarIcon },
  { etiqueta: 'Forma de pago', valor: props.pago.formaPago || '—', icono: ArrowsRightLeftIcon }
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

const resumen = computed(() => {
  const p = props.pago
  const filas = []
  const variosAbonos = abonos.value.length > 1
  if (variosAbonos) filas.push({ etiqueta: 'Total abonado', valor: totalAbonado.value })
  if (!p.esParcial || num(p.pendienteCuota) <= 0) return filas
  // Cuánto era y cuánto lleva: solo si quien arma el comprobante lo conoce (Cuotas)
  if (num(p.totalAPagar) > 0) {
    // Con los abonos a la vista, «Total pagado» solo se repite si no coincide con su suma
    if (!variosAbonos || num(p.totalPagado) !== totalAbonado.value) filas.push({ etiqueta: 'Total pagado', valor: num(p.totalPagado) })
    filas.push({ etiqueta: 'Total a pagar', valor: num(p.totalAPagar) })
  }
  filas.push({ etiqueta: 'Falta por pagar de la cuota', valor: num(p.pendienteCuota), falta: true })
  return filas
})
</script>
