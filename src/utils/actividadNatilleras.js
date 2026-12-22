/*
 * Panel «Actividad de natilleras» del superadmin: catálogo de eventos, frecuencia de uso y
 * formato. Los datos salen de los RPC de la migración 079 (`superadmin_actividad_natilleras`
 * y `superadmin_eventos_natillera`).
 */

/** Cada tipo de evento que devuelve `_eventos_natilleras()`, en el orden en que se listan. */
export const TIPOS_EVENTO = {
  pago_cuota: { etiqueta: 'Pagos de cuotas', corta: 'Pago de cuota', color: 'bg-emerald-500' },
  pago_actividad: { etiqueta: 'Pagos de actividades', corta: 'Pago de actividad', color: 'bg-teal-500' },
  comprobante: { etiqueta: 'Comprobantes enviados', corta: 'Comprobante', color: 'bg-sky-500' },
  abono_prestamo: { etiqueta: 'Abonos a préstamos', corta: 'Abono a préstamo', color: 'bg-violet-500' },
  prestamo: { etiqueta: 'Préstamos creados', corta: 'Préstamo', color: 'bg-purple-500' },
  movimiento_caja: { etiqueta: 'Movimientos de caja', corta: 'Movimiento de caja', color: 'bg-amber-500' },
  actividad_creada: { etiqueta: 'Actividades creadas', corta: 'Actividad creada', color: 'bg-orange-500' },
  socio_agregado: { etiqueta: 'Socios agregados', corta: 'Socio agregado', color: 'bg-lime-500' },
  entrega_cierre: { etiqueta: 'Entregas del cierre', corta: 'Entrega del cierre', color: 'bg-rose-500' },
  corte_caja: { etiqueta: 'Cortes de caja', corta: 'Corte de caja', color: 'bg-yellow-500' },
  colaborador: { etiqueta: 'Colaboradores invitados', corta: 'Colaborador', color: 'bg-slate-500' }
}

export function etiquetaTipo(tipo, corta = false) {
  const t = TIPOS_EVENTO[tipo]
  if (!t) return tipo || '—'
  return corta ? t.corta : t.etiqueta
}

export function colorTipo(tipo) {
  return TIPOS_EVENTO[tipo]?.color || 'bg-gray-400'
}

/** Tipos con eventos, de más a menos, contando el periodo o el total. */
export function tiposOrdenados(porTipo, campo = 'periodo') {
  return Object.entries(porTipo || {})
    .map(([tipo, d]) => ({ tipo, ...d }))
    .filter(t => (t[campo] || 0) > 0)
    .sort((a, b) => (b[campo] || 0) - (a[campo] || 0))
}

/*
 * Frecuencia de uso a partir de los DÍAS con actividad, no de la cantidad de eventos: crear
 * una serie de 12 rifas o cargar 30 socios son decenas de eventos en un minuto y no dicen
 * que la natillera se use seguido.
 */
export const FRECUENCIAS = {
  diaria: { clave: 'diaria', texto: 'Uso diario', ayuda: 'Actividad casi todos los días', clase: 'bg-emerald-100 oscuro:bg-emerald-500/15 text-emerald-800 oscuro:text-emerald-300' },
  semanal: { clave: 'semanal', texto: 'Uso semanal', ayuda: 'Al menos una vez por semana', clase: 'bg-sky-100 oscuro:bg-sky-500/15 text-sky-800 oscuro:text-sky-300' },
  ocasional: { clave: 'ocasional', texto: 'Ocasional', ayuda: 'Menos de una vez por semana', clase: 'bg-amber-100 oscuro:bg-amber-500/15 text-amber-800 oscuro:text-amber-300' },
  dormida: { clave: 'dormida', texto: 'Sin uso', ayuda: 'Nada en el periodo', clase: 'bg-red-50 oscuro:bg-red-500/15 text-red-800 oscuro:text-red-300' },
  nunca: { clave: 'nunca', texto: 'Nunca usada', ayuda: 'Creadas y nunca usadas', clase: 'bg-superficie-hundida text-texto-suave' }
}

export function frecuenciaUso(uso, dias) {
  const enPeriodo = uso?.dias_periodo || 0
  if (!uso?.ultima) return FRECUENCIAS.nunca
  if (enPeriodo === 0) return FRECUENCIAS.dormida
  if (enPeriodo >= dias * 0.4) return FRECUENCIAS.diaria
  if (enPeriodo >= dias / 7) return FRECUENCIAS.semanal
  return FRECUENCIAS.ocasional
}

export function hace(fecha, ahora = Date.now()) {
  if (!fecha) return '—'
  const ms = ahora - new Date(fecha).getTime()
  if (ms < 60000) return 'ahora'
  const min = Math.floor(ms / 60000)
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  if (d === 1) return 'ayer'
  if (d < 60) return `hace ${d} días`
  const m = Math.floor(d / 30)
  return m < 24 ? `hace ${m} meses` : `hace ${Math.floor(m / 12)} años`
}

export function fechaHora(valor) {
  if (!valor) return '—'
  const d = new Date(valor)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function fechaCorta(valor) {
  if (!valor) return '—'
  // Las fechas sin hora (YYYY-MM-DD) se leen en local para que no corran un día
  const d = /^\d{4}-\d{2}-\d{2}$/.test(valor) ? new Date(`${valor}T00:00:00`) : new Date(valor)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const pesos = v => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(v) || 0)
export const miles = v => (Number(v) || 0).toLocaleString('es-CO')
