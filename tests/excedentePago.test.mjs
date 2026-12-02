import test from 'node:test'
import assert from 'node:assert/strict'
import { excedenteDePago, cuotasSiguientes, repartirEnCuotasSiguientes, repartirImpuesto } from '../src/utils/excedentePago.js'

test('el excedente es lo que pasa de lo que se debe', () => {
  assert.equal(excedenteDePago(130000, 100000), 30000)
  assert.equal(excedenteDePago(90000, 100000), 0)
  assert.equal(excedenteDePago('100000', '100000'), 0)
})

test('siguientes: solo del mismo socio, posteriores y en orden', () => {
  const actual = { id: 'a', socio_natillera_id: 's', anio: 2026, mes: 11, quincena: 1 }
  const cuotas = [
    actual,
    { id: 'd', socio_natillera_id: 's', anio: 2027, mes: 1, quincena: 1 },
    { id: 'b', socio_natillera_id: 's', anio: 2026, mes: 11, quincena: 2 },
    { id: 'x', socio_natillera_id: 'otro', anio: 2026, mes: 12, quincena: 1 },
    { id: 'z', socio_natillera_id: 's', anio: 2026, mes: 10, quincena: 2 },
    { id: 'c', socio_natillera_id: 's', anio: 2026, mes: 12, quincena: 1 }
  ]
  assert.deepEqual(cuotasSiguientes(actual, cuotas).map(c => c.id), ['b', 'c', 'd'])
  // Mensual: el mes siguiente va después aunque no tenga quincena
  const mensual = { id: 'm', socio_natillera_id: 's', anio: 2026, mes: 11, quincena: null }
  assert.deepEqual(cuotasSiguientes(mensual, [{ id: 'n', socio_natillera_id: 's', anio: 2026, mes: 12, quincena: null }]).map(c => c.id), ['n'])
})

test('completa una cuota y lo que sobra pasa a la siguiente', () => {
  const cuotas = [{ id: 'b', pendiente: 50000 }, { id: 'c', pendiente: 0 }, { id: 'd', pendiente: 50000 }]
  const r = repartirEnCuotasSiguientes(70000, cuotas)
  assert.deepEqual(r.abonos.map(a => [a.cuota.id, a.valor, a.completa]), [['b', 50000, true], ['d', 20000, false]])
  assert.equal(r.sobrante, 0)
})

test('si no alcanzan las cuotas, queda sobrante', () => {
  const r = repartirEnCuotasSiguientes(120000, [{ id: 'b', pendiente: 50000 }])
  assert.equal(r.sobrante, 70000)
})

test('el 4×1000 de las partes suma el del total', () => {
  const impuesto = v => Math.round(v * 0.004)
  const partes = repartirImpuesto([56125, 50125, 20125], impuesto)
  assert.equal(partes.reduce((s, v) => s + v, 0), impuesto(56125 + 50125 + 20125))
})
