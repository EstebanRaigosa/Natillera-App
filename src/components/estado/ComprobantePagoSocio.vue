<template>
  <!--
    Comprobante de un pago: lo usan Cuotas y el portal del socio. Cabecera verde con monedas,
    una tarjeta con el monto y los datos, otra con los conceptos, y el código al pie.
    Estilos en línea porque se convierte en imagen (html-to-image). Los renglones de datos van
    en flex con wrap y no en rejilla: en un iPhone SE no caben dos columnas y las palabras
    largas («Transferencia») se partían.
    Ningún texto queda en una caja de su ancho justo: html-to-image fija ese ancho en píxeles
    y, con la mínima diferencia de fuente, la imagen partía las palabras («Cuot-a»). Por eso
    los textos van en cajas `flex: 1` o con `nowrap`.
  -->
  <div
    :style="{ width: fluido ? '100%' : '380px', maxWidth: fluido ? '380px' : 'none' }"
    style="box-sizing: border-box; margin: 0 auto; font-family: Mulish, system-ui, -apple-system, 'Segoe UI', sans-serif; font-size: 14px; line-height: 1.4; font-variant-numeric: tabular-nums; color: #1f2a24;"
  >
    <div style="background: #eef1ee; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px -12px rgba(15, 83, 45, 0.35);">
      <div style="position: relative; background: linear-gradient(135deg, #236b42, #1b5e37 45%, #134428); color: #ffffff; padding: 36px 20px 85px;">
        <svg viewBox="0 0 380 92" preserveAspectRatio="none" aria-hidden="true" style="position: absolute; left: 0; bottom: 0; width: 100%; height: 92px; display: block;">
          <path d="M0 46Q90 0 200 34T380 14V92H0z" fill="#ffffff" opacity="0.07" />
          <path d="M0 66Q120 26 230 52T380 40V92H0z" fill="#ffffff" opacity="0.08" />
        </svg>
        <MonedasComprobante style="position: absolute; right: 16px; top: 22px; width: 40%; max-width: 140px; height: auto; display: block;" />
        <div style="position: relative; width: 56%;">
          <p style="margin: 0; font-size: 19px; font-weight: 800; line-height: 1.2;">{{ TIPOS_COMPROBANTE.cuota.titulo }}</p>
          <p style="margin: 0; color: #d3e4d8; overflow-wrap: anywhere;">{{ pago.natilleraNombre || 'Natillera' }}</p>
        </div>
      </div>

      <div style="position: relative; margin-top: -48px; padding: 0 14px;">
        <!-- Monto, estado, fecha y datos del pago -->
        <div :style="TARJETA" style="padding: 16px 18px;">
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px;">
            <div>
              <p style="margin: 0; white-space: nowrap;">Monto pagado</p>
              <p style="margin: 1px 0 0; font-size: 33px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; color: #1b5e37; white-space: nowrap;">${{ formatMoney(pago.total) }}</p>
            </div>
            <span
              :style="pago.esParcial ? 'background: #fdebd3; color: #8a4210;' : 'background: #e3f1e6; color: #1b5e37;'"
              style="flex-shrink: 0; padding: 3px 12px; border-radius: 9999px; font-size: 13px; font-weight: 800; white-space: nowrap;"
            >{{ pago.esParcial ? 'Abono parcial' : 'Cuota al día' }}</span>
          </div>
          <div style="display: flex; align-items: flex-start; gap: 6px; margin-top: 7px;">
            <CalendarIcon :style="ICONO" style="width: 18px; height: 18px; margin-top: 1px;" aria-hidden="true" />
            <p style="flex: 1; margin: 0; min-width: 0; color: #4c5851;">Fecha de pago: <span style="font-weight: 700; color: #1f2a24;">{{ pago.fecha || '—' }}</span></p>
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 14px; padding-top: 14px; border-top: 1px dashed #cdd5cf;">
            <div
              v-for="dato in datosPago"
              :key="dato.etiqueta"
              :style="{ flex: dato.ancho ? '1 1 100%' : '1 1 130px' }"
              style="display: flex; align-items: center; gap: 10px; min-width: 0;"
            >
              <component :is="dato.icono" :style="ICONO" aria-hidden="true" />
              <div style="flex: 1; min-width: 0;">
                <p style="margin: 0; font-size: 13px; color: #5d6a63;">{{ dato.etiqueta }}</p>
                <p style="margin: 0; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; white-space: pre-line;">{{ dato.valor }}</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Conceptos, abonos de la cuota y lo que falta -->
        <div v-if="conceptos.length > 0 || resumen.length > 0" :style="TARJETA" style="margin-top: 10px; padding: 14px 18px 10px;">
          <template v-if="conceptos.length > 0">
            <p style="margin: 0 0 4px; font-size: 15px; font-weight: 800;">Conceptos pagados</p>
            <div v-for="c in conceptos" :key="c.clave" style="display: flex; align-items: center; gap: 12px; padding: 6px 0;">
              <span :style="{ background: c.fondo, color: c.color }" style="flex-shrink: 0; width: 32px; height: 32px; border-radius: 9999px; display: flex; align-items: center; justify-content: center;">
                <component :is="c.icono" style="width: 18px; height: 18px;" aria-hidden="true" />
              </span>
              <!-- Los puntos pasan por detrás y el fondo blanco del texto los tapa -->
              <div style="position: relative; flex: 1; min-width: 0; font-weight: 600; line-height: 1.3; overflow-wrap: break-word;">
                <span style="position: absolute; left: 0; right: 0; bottom: 4px; border-bottom: 2px dotted #d3dbd6;" />
                <span style="position: relative; padding-right: 10px; background: #ffffff;">{{ c.etiqueta }}</span>
              </div>
              <span style="flex-shrink: 0; font-size: 15px; font-weight: 700; white-space: nowrap;">${{ formatMoney(c.valor) }}</span>
            </div>
          </template>

          <div
            v-if="abonos.length > 1 || resumen.length > 0"
            :style="conceptos.length > 0 ? 'border-top: 1px dashed #cdd5cf; margin-top: 8px; padding-top: 8px;' : ''"
          >
            <template v-if="abonos.length > 1">
              <div v-for="(a, i) in abonos" :key="i" :style="RENGLON">
                <span style="flex: 1; min-width: 0; color: #4c5851;">
                  Abono {{ i + 1 }} ({{ a.fecha }}{{ a.actual ? ', este' : '' }})
                  <span v-if="a.detalle" style="display: block; font-size: 12px; line-height: 1.35; color: #5d6a63;">{{ a.detalle }}</span>
                </span>
                <span style="flex-shrink: 0; font-weight: 700; white-space: nowrap;">${{ formatMoney(a.total) }}</span>
              </div>
            </template>
            <div v-for="r in resumen" :key="r.etiqueta" :style="RENGLON">
              <span :style="r.falta ? 'color: #a04a12; font-weight: 800;' : 'color: #4c5851;'" style="flex: 1; min-width: 0;">{{ r.etiqueta }}</span>
              <span :style="r.falta ? 'color: #a04a12; font-size: 19px; font-weight: 800;' : 'font-weight: 700;'" style="flex-shrink: 0; white-space: nowrap;">${{ formatMoney(r.valor) }}</span>
            </div>
          </div>
        </div>
      </div>

      <p style="margin: 0; padding: 12px 16px 16px; text-align: center; font-size: 13px; color: #5d6a63; overflow-wrap: anywhere;">Natillerapp<template v-if="pago.codigo"> · Comprobante <span style="white-space: nowrap;">{{ pago.codigo }}</span></template></p>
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
import { formatMoney } from '../../utils/formatMoney'
import { TIPOS_COMPROBANTE } from '../comprobantes/tiposComprobante'
import MonedasComprobante from '../comprobantes/MonedasComprobante.vue'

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

const TARJETA = 'background: #ffffff; border-radius: 16px; box-shadow: 0 6px 16px -12px rgba(15, 45, 28, 0.53);'
const ICONO = 'flex-shrink: 0; width: 20px; height: 20px; color: #4f8265;'
const RENGLON = 'display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 5px 0;'

const CONCEPTO = {
  cuota: { icono: BanknotesIcon, fondo: '#e3f0e6', color: '#1b5e37' },
  sancion: { icono: ExclamationTriangleIcon, fondo: '#f8e6df', color: '#a8482a' },
  actividad: { icono: TicketIcon, fondo: '#f8eed3', color: '#8a6414' },
  prestamo: { icono: CreditCardIcon, fondo: '#e3eaf0', color: '#3f617d' },
  adicional: { icono: PlusCircleIcon, fondo: '#e3f0e6', color: '#1b5e37' },
  siguiente: { icono: ArrowRightCircleIcon, fondo: '#e3f0e6', color: '#1b5e37' },
  impuesto: { icono: ReceiptPercentIcon, fondo: '#ebeeec', color: '#5d6a63' }
}

const datosPago = computed(() => [
  { etiqueta: 'Socio', valor: props.pago.socioNombre || 'Socio', icono: UserIcon },
  { etiqueta: 'Forma de pago', valor: props.pago.formaPago || '—', icono: ArrowsRightLeftIcon },
  { etiqueta: 'Período', valor: props.pago.periodo || '—', icono: ClockIcon, ancho: true }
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
