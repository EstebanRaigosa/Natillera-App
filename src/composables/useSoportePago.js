import { supabase } from '../lib/supabase'
import { comprimirImagen } from '../utils/adjuntosSoporte'

/**
 * Soporte de un pago de cuota: la foto o el PDF de la consignación (migración 078).
 *
 * Se guarda por transacción en historial_pagos_cuota (soporte_ruta, soporte_nombre,
 * soporte_mime) para poder conciliar cada abono contra el extracto del banco.
 * El bucket es privado: nunca getPublicUrl(), solo URLs firmadas que caducan.
 */

const BUCKET = 'comprobantes-pago'
export const MAX_BYTES_SOPORTE = 10 * 1024 * 1024
export const MIMES_SOPORTE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
/** Para el `accept` del input: HEIC se deja fuera para que iOS entregue JPEG. */
export const ACCEPT_SOPORTE = 'image/jpeg,image/png,image/webp,application/pdf'
const VIDA_FIRMA_S = 15 * 60

/** Devuelve el motivo por el que el archivo no vale, o null si vale. */
export function validarSoportePago(archivo) {
  if (!archivo) return null
  if (!MIMES_SOPORTE.includes(archivo.type)) return 'Solo se admiten fotos (JPG, PNG, WebP) o PDF'
  if (archivo.size > MAX_BYTES_SOPORTE) return 'El archivo supera los 10 MB'
  return null
}

/**
 * Sube el soporte y devuelve { ruta, nombre, mime } para guardar con el pago.
 * La primera carpeta es la natillera: las políticas del bucket deciden con ella.
 */
export async function subirSoportePago({ natilleraId, cuotaId, archivo }) {
  if (!archivo) return null
  if (!natilleraId || !cuotaId) throw new Error('Faltan la natillera o la cuota para guardar el soporte')
  const problema = validarSoportePago(archivo)
  if (problema) throw new Error(problema)

  // Las fotos de celular pesan varios MB; el PDF se sube tal cual.
  const listo = archivo.type.startsWith('image/') ? await comprimirImagen(archivo) : archivo
  const limpio = (archivo.name || 'soporte').replace(/[^\w.\-]+/g, '_').slice(-80)
  const aleatorio = (crypto?.randomUUID?.() || String(Date.now())).slice(0, 8)
  const ruta = `${natilleraId}/${cuotaId}/${aleatorio}-${limpio}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, listo, { contentType: listo.type || archivo.type, upsert: false })
  if (error) throw error

  return { ruta, nombre: archivo.name || limpio, mime: listo.type || archivo.type }
}

/** Borra un soporte ya subido (p. ej. si el pago no se pudo registrar). No lanza. */
export async function borrarSoportePago(ruta) {
  if (!ruta) return
  try {
    await supabase.storage.from(BUCKET).remove([ruta])
  } catch (e) {
    console.warn('No se pudo borrar el soporte del pago:', e?.message || e)
  }
}

/** URL firmada (15 min) para ver o descargar el soporte. */
export async function urlSoportePago(ruta) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, VIDA_FIRMA_S)
  if (error) throw error
  return data.signedUrl
}
