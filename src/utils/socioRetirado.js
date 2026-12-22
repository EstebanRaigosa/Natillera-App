/*
 * Socios retirados (`socios_natillera.estado = 'inactivo'`).
 *
 * Retirar a un socio solo cambia su estado: sus cuotas, actividades y préstamos siguen en la
 * base. Para la natillera el retirado deja de existir, así que lo que dejó sin pagar no se le
 * cobra ni se cuenta en ningún pendiente. Lo que sí pagó se sigue contando, porque esa plata
 * entró a la caja.
 *
 * Todo se decide al leer, nunca escribiendo en la base: si el socio se reactiva, sus pendientes
 * vuelven a aparecer tal como estaban, sin nada que reconstruir.
 */

export function esSocioRetirado(socioNatillera) {
  return socioNatillera?.estado === 'inactivo'
}

const numero = (v) => Number(v) || 0

/** Una fila de `socios_actividad` ya no le debe nada a la natillera. */
export function filaActividadSaldada(fila) {
  if (!fila) return false
  if (fila.estado === 'pagado') return true
  const asignado = numero(fila.valor_asignado)
  return asignado > 0 && numero(fila.valor_pagado) >= asignado
}

/**
 * Lo que cuenta como asignado en una fila de `socios_actividad`. A un retirado solo se le
 * cuenta lo que pagó, de modo que su saldo es cero y los totales de la actividad no quedan
 * esperando una plata que nadie va a cobrar.
 */
export function asignadoVigenteActividad(fila, socioNatillera = fila?.socio_natillera) {
  const asignado = numero(fila?.valor_asignado)
  if (!esSocioRetirado(socioNatillera)) return asignado
  return Math.min(asignado, numero(fila?.valor_pagado))
}

/** La fila se muestra: es de un socio activo, o de un retirado que la dejó saldada. */
export function filaActividadVisible(fila, socioNatillera = fila?.socio_natillera) {
  return !esSocioRetirado(socioNatillera) || filaActividadSaldada(fila)
}

/** La cuota se muestra o se cobra: es de un socio activo, o de un retirado que la pagó. */
export function cuotaVisible(cuota, socioNatillera = cuota?.socio_natillera) {
  return !esSocioRetirado(socioNatillera) || cuota?.estado === 'pagada'
}
