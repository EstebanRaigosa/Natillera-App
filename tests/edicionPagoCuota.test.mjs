import test from 'node:test'
import assert from 'node:assert/strict'
import { otrosConceptosDeCuota, repartirEdicionPago } from '../src/utils/edicionPagoCuota.js'

test('abrir y guardar sin cambios deja el mismo ahorro', () => {
  const cuota = { valor_cuota: 20000, valor_pagado: 15000, valor_pagado_sancion: '6000.00', valor_pagado_actividades: 20000 }
  const otros = otrosConceptosDeCuota(cuota, [{ valor_cuotas_prestamo: '30000' }, { valor_cuotas_prestamo: null }])
  assert.deepEqual(otros, { sancion: 6000, actividades: 20000, prestamos: 30000, ahorroAdicional: 0, total: 56000 })
  const r = repartirEdicionPago({ total: cuota.valor_pagado + otros.total, valorCuota: cuota.valor_cuota, otros: otros.total })
  assert.deepEqual([r.ok, r.ahorro], [true, 15000])
})

test('la rifa pagada con otra quincena no entra, y $500 de más no van al ahorro', () => {
  const cuota = { valor_cuota: 20000, valor_pagado: 20000, valor_pagado_sancion: 6000, valor_pagado_actividades: 0 }
  const otros = otrosConceptosDeCuota(cuota)
  assert.equal(cuota.valor_pagado + otros.total, 26000)
  const r = repartirEdicionPago({ total: 26500, valorCuota: 20000, otros: otros.total })
  assert.deepEqual(r, { ok: false, minimo: 6000, maximo: 26000 })
})

test('el ahorro adicional entra al total pero no al ahorro de la cuota', () => {
  const cuota = { valor_cuota: 50000, valor_pagado: 50000, valor_ahorro_adicional: '30000.00' }
  const otros = otrosConceptosDeCuota(cuota)
  assert.equal(otros.total, 30000)
  const r = repartirEdicionPago({ total: 80000, valorCuota: 50000, otros: otros.total })
  assert.deepEqual([r.ok, r.ahorro], [true, 50000])
})

test('no acepta menos de lo que ya se pagó en los otros conceptos', () => {
  assert.equal(repartirEdicionPago({ total: 5999, valorCuota: 20000, otros: 6000 }).ok, false)
  assert.equal(repartirEdicionPago({ total: 6000, valorCuota: 20000, otros: 6000 }).ahorro, 0)
})
