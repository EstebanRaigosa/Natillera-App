import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularSancion, sancionPendiente, multaTrasPago, inicioMoraCuota } from '../src/utils/calculoSanciones.js'

// Reglas de una natillera real: escalonada + $500 por cada 2 días
const config = {
  activa: true,
  tipo: 'escalonada',
  niveles: [{ valor: 4000, cuotas: 1 }, { valor: 4500, cuotas: 2 }, { valor: 5000, cuotas: 3 }, { valor: 6000, cuotas: 4 }],
  interesesAdicionales: { activo: true, dias: 2, valor: 500 }
}

const cuota = (datos = {}) => ({
  id: 'a',
  socio_natillera_id: 's',
  estado: 'mora',
  quincena: 1,
  valor_cuota: 20000,
  valor_pagado: 0,
  valor_pagado_sancion: 0,
  fecha_limite: '2025-11-15',
  fecha_vencimiento: '2025-11-21',
  fecha_inicio_mora: '2025-11-22',
  mora_orden: 1,
  valor_multa_base: 4000,
  ...datos
})

const opciones = (cuotas, fecha, extra = {}) => ({ config, diasGracia: 5, periodicidad: 'quincenal', cuotas, fecha, ...extra })

test('solo cuentan los periodos completos: 9 días son 4 periodos', () => {
  const c = cuota()
  const r = calcularSancion(c, opciones([c], '2025-11-30'))
  assert.deepEqual([r.base, r.intereses, r.total], [4000, 2000, 6000])
  // Da igual que llegue como texto o como Date
  assert.equal(calcularSancion(c, opciones([c], new Date(2025, 10, 30, 18))).total, 6000)
})

test('pagar la sanción y luego el ahorro no deja deuda', () => {
  const c = cuota()
  const cobrada = sancionPendiente(c, opciones([c], '2025-11-30'))
  assert.equal(cobrada, 6000)
  // Paso 1: solo la sanción
  const trasSancion = multaTrasPago({ pendienteAntes: cobrada, pagadaAntes: 0, pagadaAhora: cobrada, cuotaPagada: false })
  assert.equal(trasSancion, 6000)
  const c2 = cuota({ valor_multa: trasSancion, valor_pagado_sancion: cobrada })
  assert.equal(sancionPendiente(c2, opciones([c2], '2025-11-30')), 0)
  // Paso 2: el ahorro, sin sanción pendiente
  const final = multaTrasPago({ pendienteAntes: 0, pagadaAntes: cobrada, pagadaAhora: 0, cuotaPagada: true })
  assert.equal(final, 0)
})

test('un abono a la sanción conserva lo que falta', () => {
  assert.equal(multaTrasPago({ pendienteAntes: 4000, pagadaAntes: 2000, pagadaAhora: 1000, cuotaPagada: false }), 6000)
  assert.equal(multaTrasPago({ pendienteAntes: 4000, pagadaAntes: 2000, pagadaAhora: 1000, cuotaPagada: true }), 6000)
})

test('hasta el vencimiento no hay sanción', () => {
  const c = cuota({ fecha_inicio_mora: '2025-11-21' })
  assert.equal(calcularSancion(c, opciones([c], '2025-11-21')).total, 0)
  assert.equal(calcularSancion(cuota(), opciones([cuota()], '2025-11-22')).total, 4000)
})

test('los días se reparten por tramos con la siguiente cuota en mora', () => {
  const a = cuota({ fecha_limite: '2025-10-31', fecha_vencimiento: '2025-11-06', fecha_inicio_mora: '2025-11-07' })
  const b = cuota({ id: 'b', mora_orden: 2, valor_multa_base: 4500 })
  // Del 7 al 20 de noviembre: 14 días
  assert.equal(calcularSancion(a, opciones([b, a], '2025-11-30')).intereses, 3500)
  // Una cuota repetida en la lista no se corta a sí misma
  assert.equal(calcularSancion(a, opciones([a, a, b, b], '2025-11-30')).intereses, 3500)
  assert.equal(calcularSancion(b, opciones([a, b, b], '2025-11-30')).total, 6500)
  // Otro socio no corta el tramo
  assert.equal(calcularSancion(a, opciones([a, { ...b, socio_natillera_id: 'otro' }], '2025-11-30')).intereses, 6000)
})

test('sin base guardada usa el lugar en la racha, y la mensual vale por dos', () => {
  const sinDatos = { mora_orden: null, valor_multa_base: null, fecha_inicio_mora: null }
  const a = cuota({ ...sinDatos, quincena: null, fecha_limite: '2025-10-31', fecha_vencimiento: '2025-11-06' })
  const b = cuota({ ...sinDatos, id: 'b' })
  const ra = calcularSancion(a, opciones([a, b], '2025-11-30'))
  const rb = calcularSancion(b, opciones([a, b], '2025-11-30'))
  assert.deepEqual([ra.base, ra.moraOrden, rb.base, rb.moraOrden], [8500, 1, 5000, 3])
  assert.equal(inicioMoraCuota(b, 5, 'quincenal'), '2025-11-22')
})

test('con el ahorro completo la multa queda fija', () => {
  const c = cuota({ valor_pagado: 20000, fecha_pago: '2025-11-25T17:00:00Z', valor_multa: 5000 })
  assert.equal(calcularSancion(c, opciones([c], '2025-12-30')).total, 5000)
  assert.equal(sancionPendiente(c, opciones([c], '2025-12-30')), 5000)
  assert.equal(sancionPendiente({ ...c, valor_pagado_sancion: 5000 }, opciones([c], '2025-12-30')), 0)
})

test('diaria: días del tramo por su valor, y respeta cero días de gracia', () => {
  const c = cuota({ fecha_vencimiento: null, fecha_inicio_mora: null, valor_multa_base: null })
  const diaria = { activa: true, tipo: 'diaria', valorPorDia: 1000 }
  assert.equal(calcularSancion(c, opciones([c], '2025-11-18', { config: diaria, diasGracia: 0 })).total, 3000)
})

test('perdonada, pagada a tiempo o sin sanciones activas: cero', () => {
  const total = (c, extra) => calcularSancion(c, opciones([c], '2025-11-30', extra)).total
  assert.equal(total(cuota({ no_calcular_multa: true })), 0)
  assert.equal(total(cuota({ valor_pagado: 20000, fecha_pago: '2025-11-20' })), 0)
  assert.equal(total(cuota(), { config: { ...config, activa: false } }), 0)
})
