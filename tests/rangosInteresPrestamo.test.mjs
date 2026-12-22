import test from 'node:test'
import assert from 'node:assert/strict'
import { errorRangosInteres, parseReglasInteresPrestamo, tasaSegunMonto } from '../src/utils/natilleraPrestamos.js'

const rangos = [
  { hasta: 100000, porcentaje: 3 },
  { hasta: 500000, porcentaje: 5 },
  { hasta: null, porcentaje: 7 }
]
const reglas = (extra) => parseReglasInteresPrestamo({ activo: true, porcentaje: 2, rangos_activo: true, rangos, ...extra })

test('cada monto toma la tasa de su rango y el tope es inclusivo', () => {
  const casos = [[10000, 3], [100000, 3], [100001, 5], [500000, 5], [500001, 7], [9000000, 7]]
  for (const [monto, tasa] of casos) assert.equal(tasaSegunMonto(reglas(), monto), tasa)
})

test('sin rangos activos manda el porcentaje único y los rangos se conservan', () => {
  const r = reglas({ rangos_activo: false })
  assert.equal(tasaSegunMonto(r, 300000), 2)
  assert.deepEqual(r.rangos, rangos)
  assert.equal(tasaSegunMonto(parseReglasInteresPrestamo({ activo: true, porcentaje: 4 }), 300000), 4)
})

test('rangos guardados inválidos: se usa el porcentaje único', () => {
  const r = reglas({ rangos: [{ hasta: 5, porcentaje: 1 }] })
  assert.equal(r.rangos_activo, false)
  assert.equal(tasaSegunMonto(r, 300000), 2)
})

test('validación: vacíos, desorden, tasas fuera de rango', () => {
  assert.equal(errorRangosInteres(rangos), null)
  assert.equal(errorRangosInteres([{ hasta: null, porcentaje: 0 }]), null)
  assert.match(errorRangosInteres([]), /al menos un rango/)
  assert.match(errorRangosInteres([{ hasta: 0, porcentaje: 3 }, { hasta: null, porcentaje: 5 }]), /Rango 1/)
  assert.match(errorRangosInteres([rangos[1], rangos[0], rangos[2]]), /Rango 2/)
  assert.match(errorRangosInteres([{ hasta: null, porcentaje: '' }]), /0 y 100/)
  assert.match(errorRangosInteres([{ hasta: null, porcentaje: 101 }]), /0 y 100/)
})
