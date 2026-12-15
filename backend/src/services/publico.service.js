import {
  buscarTachoPorQr, listarServiciosHoy,
  contarPorIpUltimaHora, existeValoracionReciente,
  buscarServicioCalificable, calcularDistanciaM, insertarValoracion,
  listarCamionesEnCurso,
} from '../repositories/publico.repository.js'

import { VALORACION } from '../config/valoracion.js'
import { hashIp, hashHuella } from '../utils/antiabuso.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const fallo = (status, mensaje) => ({ error: { status, mensaje } })

export async function resolverQr(codigo) {
  // Validar antes de consultar: un texto raro no debe llegar a Postgres
  if (!UUID.test(codigo ?? '')) return fallo(400, 'Código QR no válido.')
  const tacho = await buscarTachoPorQr(codigo)
  if (!tacho) return fallo(404, 'Este código QR no corresponde a un punto activo.')
  return {
    data: {
      tacho: {
        codigo: tacho.codigo_visible,
        referencia: tacho.direccion_referencia,
        lat: tacho.lat,
        lng: tacho.lng,
      },
      subzona: {
        id: tacho.id_subzona,
        codigo: tacho.subzona_codigo,
        nombre: tacho.subzona_nombre,
      },
    },
  }
}

export async function serviciosDelDia() {
  const filas = await listarServiciosHoy()
  const porServicio = new Map()

  for (const f of filas) {
    if (!porServicio.has(f.id_servicio)) {
      porServicio.set(f.id_servicio, {
        id: f.id_servicio,
        ruta: f.ruta_nombre,
        turno: f.turno,
        estado: f.estado_servicio,
        hora_inicio: f.hora_inicio,
        hora_fin: f.hora_fin,
        subzonas: [],
      })
    }
    porServicio.get(f.id_servicio).subzonas.push({
      id: f.id_subzona,
      codigo: f.codigo,
      nombre: f.nombre,
      geojson: f.geojson,
      estado: f.cierre_estado ?? 'PENDIENTE', // CERRADA | OMITIDA | PENDIENTE
    })
  }

  return { data: { servicios: [...porServicio.values()] } }
}

// Convierte a número solo si viene un valor real (Number(null) sería 0)
const coord = (v) => (v === null || v === undefined || v === '' ? null : Number(v))

export async function registrarValoracion(req) {
  const b = req.body ?? {}

  // 1. Validación de datos
  if (!UUID.test(b.codigo_qr ?? '')) return fallo(400, 'Código QR no válido.')

  const puntuacion = Number(b.puntuacion)
  if (!Number.isInteger(puntuacion) || puntuacion < 1 || puntuacion > 5) {
    return fallo(400, 'La puntuación debe ser un número entero del 1 al 5.')
  }

  const comentario = typeof b.comentario === 'string' ? b.comentario.trim().slice(0, 500) : ''

  const huella = typeof b.huella === 'string' ? b.huella.trim() : ''
  if (huella.length < 8) return fallo(400, 'No se pudo identificar el dispositivo.')

  // 2. El tacho debe existir y estar activo
  const tacho = await buscarTachoPorQr(b.codigo_qr)
  if (!tacho) return fallo(404, 'Este código QR no corresponde a un punto activo.')

  // 3. Antiabuso (solo se guardan hashes)
  const ipHash = hashIp(req)
  const huellaHash = hashHuella(huella)

  if ((await contarPorIpUltimaHora(ipHash)) >= VALORACION.limiteIpHora) {
    return fallo(429, 'Se alcanzó el límite de valoraciones desde esta red. Intenta más tarde.')
  }
  if (await existeValoracionReciente(huellaHash, tacho.id_subzona, VALORACION.horasEntreValoraciones)) {
    return fallo(429, 'Ya registraste una valoración para esta zona hoy. ¡Gracias por participar!')
  }

  // 4. Ubicación (opcional)
  const lat = coord(b.lat)
  const lng = coord(b.lng)
  const coordsOk =
    Number.isFinite(lat) && Number.isFinite(lng) &&
    Math.abs(lat) <= 90 && Math.abs(lng) <= 180

  let distanciaM = null
  let verificada = false
  if (coordsOk) {
    distanciaM = await calcularDistanciaM(tacho.id_tacho, lat, lng)
    verificada = distanciaM !== null && distanciaM <= VALORACION.radioM
  }

  if (VALORACION.modo === 'ESTRICTO' && !verificada) {
    return fallo(403, coordsOk
      ? 'Debes estar cerca del punto para valorar el servicio.'
      : 'Necesitamos tu ubicación para registrar la valoración.')
  }

  // 5. Guardar
  const idServicio = await buscarServicioCalificable(tacho.id_subzona)
  const id = await insertarValoracion({
    idSubzona: tacho.id_subzona,
    idTacho: tacho.id_tacho,
    idServicio,
    puntuacion,
    comentario: comentario || null,
    ipHash,
    huellaHash,
    lat: coordsOk ? lat : null,
    lng: coordsOk ? lng : null,
    distanciaM,
    verificada,
  })

  return { data: { id, verificada, mensaje: '¡Gracias por tu valoración!' } }
}

export async function camionesEnVivo() {
  const filas = await listarCamionesEnCurso()
  return filas.map((f) => ({
    id_servicio: f.id_servicio,
    lat: Number(Number(f.lat).toFixed(5)),
    lng: Number(Number(f.lng).toFixed(5)),
    segundos: f.segundos,
  }))
}
