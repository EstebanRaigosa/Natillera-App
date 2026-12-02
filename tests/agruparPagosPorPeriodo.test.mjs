import test from 'node:test'
import assert from 'node:assert/strict'
import { agruparPagosPorPeriodo } from '../src/utils/agruparPagosPorPeriodo.js'

const linea = (nombre, tipo, valor) => ({ nombre, tipo, valor })

function periodo(mes, quincena, lineas, pendientes = []) {
  return {
    clave: `${mes}-${quincena}`,
    anio: 2026,
    mes,
    quincena,
    periodo: `Mes ${mes} · quincena ${quincena}`,
    lineas,
    total: lineas.reduce((s, l) => s + l.valor, 0),
    pendientes,
    pendiente: pendientes.reduce((s, p) => s + p.valor, 0)
  }
}

const agrupar = (lista, periodicidad = 'mensual') => agruparPagosPorPeriodo(lista, { periodicidad, textoMes: p => `Mes ${p.mes}` })

test('socio quincenal: cada quincena en su tarjeta, con sus conceptos unidos', () => {
  const lista = [
    periodo(11, 1, [linea('Cuota', 'cuota', 75000), linea('Sanción', 'sancion', 4000)]),
    periodo(11, 2, [linea('Cuota', 'cuota', 75000), linea('Rifa', 'actividades', 5000), linea('Bingo', 'actividades', 7000)])
  ]
  // Sin periodicidad conocida tampoco se mezclan
  for (const periodicidad of ['quincenal', null]) {
    const tarjetas = agrupar(lista, periodicidad)
    assert.deepEqual(tarjetas.map(t => t.periodo), ['Mes 11 · quincena 1', 'Mes 11 · quincena 2'])
    assert.deepEqual(tarjetas[0].lineas, [linea('Cuota', 'cuota', 75000), linea('Sanción', 'sancion', 4000)])
    assert.deepEqual(tarjetas[1].lineas, [linea('Cuota', 'cuota', 75000), linea('Actividades', 'actividades', 12000)])
    assert.deepEqual(tarjetas.map(t => t.total), [79000, 87000])
  }
})

test('el ahorro adicional va después de la cuota y se suma entre quincenas', () => {
  const [tarjeta] = agrupar([
    periodo(11, 1, [linea('Cuota', 'cuota', 50000), linea('Ahorro adicional', 'ahorro_adicional', 10000), linea('Sanción', 'sancion', 4000)]),
    periodo(11, 2, [linea('Ahorro adicional', 'ahorro_adicional', 5000), linea('Cuota', 'cuota', 50000)])
  ])
  assert.deepEqual(tarjeta.lineas.map(l => [l.tipo, l.valor]), [['cuota', 100000], ['ahorro_adicional', 15000], ['sancion', 4000]])
  assert.equal(tarjeta.total, 119000)
})

test('socio mensual: una tarjeta por mes', () => {
  const tarjetas = agrupar([
    periodo(10, null, [linea('Cuota', 'cuota', 100000)]),
    periodo(11, null, [linea('Cuota', 'cuota', 100000), linea('Rifa', 'actividades', 20000)])
  ])
  assert.deepEqual(tarjetas.map(t => [t.lineas.length, t.total]), [[1, 100000], [2, 120000]])
})

test('socio mensual con cuotas quincenales: une las dos sin cambiar el total', () => {
  const lista = [
    periodo(10, 2, [linea('Cuota', 'cuota', 75000), linea('Rifa octubre', 'actividades', 20000)]),
    periodo(11, 1, [linea('Cuota', 'cuota', 75000), linea('Sanción', 'sancion', 4000), linea('4×1000 (GMF)', 'gmf', 316)]),
    periodo(11, 2, [linea('Cuota', 'cuota', 75000), linea('Rifa noviembre', 'actividades', 20000), linea('4×1000 (GMF)', 'gmf', 380)])
  ]
  const [octubre, noviembre, ...resto] = agrupar(lista)
  assert.equal(resto.length, 0)
  assert.equal(octubre.periodo, 'Mes 10 · quincena 2')
  assert.equal(noviembre.periodo, 'Mes 11')
  assert.deepEqual(noviembre.lineas, [
    linea('Cuotas (2)', 'cuota', 150000),
    linea('Sanción', 'sancion', 4000),
    linea('Rifa noviembre', 'actividades', 20000),
    linea('4×1000 (GMF)', 'gmf', 696)
  ])
  assert.equal(octubre.total + noviembre.total, lista.reduce((s, p) => s + p.total, 0))
  assert.equal(noviembre.lineas.reduce((s, l) => s + l.valor, 0), noviembre.total)
})

test('la mora de préstamo no se mezcla con las cuotas de préstamo', () => {
  const [mes] = agrupar([
    periodo(11, 1, [linea('Mora préstamo #1', 'prestamos', 500), linea('Cuota préstamo #1', 'prestamos', 10000)]),
    periodo(11, 2, [linea('Cuota préstamo #2', 'prestamos', 10000)])
  ])
  assert.deepEqual(mes.lineas, [
    linea('Pagos de préstamo', 'prestamos', 20000),
    linea('Mora préstamo #1', 'prestamos', 500)
  ])
})

test('actividades distintas se unen; la misma en dos abonos conserva el nombre', () => {
  const con = (a, b) => agrupar([
    periodo(11, 1, [linea(a, 'actividades', 5000)]),
    periodo(11, 2, [linea(b, 'actividades', 7000)])
  ])[0].lineas
  assert.deepEqual(con('Rifa', 'Bingo'), [linea('Actividades', 'actividades', 12000)])
  assert.deepEqual(con('Rifa', 'Rifa'), [linea('Rifa', 'actividades', 12000)])
})

test('el saldo de una actividad abonada en dos quincenas se cuenta una vez', () => {
  const rifa = { clave: 'act-1', tipo: 'actividades', nombre: 'Rifa', valor: 8000 }
  const cuota = { clave: 'cuota-2', tipo: 'cuota', nombre: 'Cuota', valor: 30000 }
  const [mes] = agrupar([
    periodo(11, 1, [linea('Rifa', 'actividades', 6000)], [rifa]),
    periodo(11, 2, [linea('Rifa', 'actividades', 6000)], [cuota, rifa])
  ])
  assert.equal(mes.pendiente, 38000)
  assert.deepEqual(mes.pendientes, [
    linea('Cuota · 2da quincena', 'cuota', 30000),
    linea('Rifa', 'actividades', 8000)
  ])
})

test('el mismo mes de otro año va aparte y una sola cuota queda igual', () => {
  const a = periodo(1, 1, [linea('Cuota', 'cuota', 1000)])
  assert.equal(agrupar([a, { ...a, anio: 2027 }]).length, 2)
  assert.deepEqual(agrupar([a]), [a])
})
