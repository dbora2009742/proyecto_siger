import { z } from 'zod'

// Solo comprueban; no transforman. El controlador sigue haciendo su propia limpieza.
const esNumero = (v) =>
  (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(Number(v))

const longitud = (v) => String(v ?? '').trim().length

const TIPOS_INCIDENCIA = ['FALLA_MECANICA', 'VIA_BLOQUEADA', 'TACHO_DAÑADO', 'ACCIDENTE', 'OTRO']

const kmEntero = (msg) =>
  z.custom((v) => esNumero(v) && Number.isInteger(Number(v)) && Number(v) >= 0, { error: msg })

const coordenada = (max) =>
  z.custom((v) => esNumero(v) && Math.abs(Number(v)) <= max, { error: 'Coordenadas inválidas.' })

// POST /:id/iniciar (el GPS es opcional y el controlador lo ignora si es inválido)
export const iniciarServicioSchema = z.looseObject({
  km_inicial: kmEntero('Ingresa el kilometraje inicial (número entero, 0 o más).'),
})

// POST /:id/finalizar
export const finalizarServicioSchema = z.looseObject({
  km_final: kmEntero('Ingresa el kilometraje final (número entero, 0 o más).'),
  galones_combustible: z.custom(
    (v) => esNumero(v) && Number(v) >= 0 && Number(v) <= 9999,
    { error: 'Ingresa los galones de combustible (0 o más).' },
  ),
})

// POST /:id/ubicacion (la velocidad es opcional; el controlador la anula si no es razonable)
export const ubicacionSchema = z.looseObject({
  lat: coordenada(90),
  lng: coordenada(180),
})

// POST /:id/subzonas/:idSubzona/cerrar
export const cerrarSubzonaSchema = z.looseObject({
  observacion: z.custom(
    (v) => v == null || longitud(v) <= 500,
    { error: 'La observación no puede superar 500 caracteres.' },
  ).optional(),
})

// POST /:id/subzonas/:idSubzona/omitir
export const omitirSubzonaSchema = z.looseObject({
  motivo: z.custom(
    (v) => longitud(v) >= 5,
    { error: 'Indica el motivo (mínimo 5 caracteres).' },
  ),
})

// POST /:id/incidencias (multipart: todo llega como texto)
export const incidenciaSchema = z.looseObject({
  tipo_incidencia: z.custom(
    (v) => TIPOS_INCIDENCIA.includes(String(v ?? '').trim().toUpperCase()),
    { error: 'Tipo de incidencia inválido.' },
  ),
  descripcion: z.custom(
    (v) => longitud(v) >= 5 && longitud(v) <= 500,
    { error: 'Describe lo ocurrido (entre 5 y 500 caracteres).' },
  ),
})