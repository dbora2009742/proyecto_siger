import * as servicio from '../services/fiscalizacion.service.js'
import { ErrorFiscalizacion } from '../services/fiscalizacion.service.js'

const manejar = (etiqueta, fallback, fn) => async (req, res) => {
  try {
    const data = await fn(req)
    res.json({ ok: true, data })
  } catch (err) {
    if (err instanceof ErrorFiscalizacion)
      return res.status(err.status).json({ ok: false, mensaje: err.message, message: err.message })
    console.error(`❌ fiscalizacion ${etiqueta}:`, err)
    const msg = process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`
    res.status(500).json({ ok: false, mensaje: msg, message: msg })
  }
}

export const getCierres = manejar('cierres', 'Error al obtener los cierres',
  (req) => servicio.listar(req.query))

export const postDictamen = manejar('dictamen', 'Error al registrar el dictamen',
  (req) => servicio.dictaminar(req.params.id, req.body, req.usuario.id_usuario))

export const getIncidencias = manejar('incidencias', 'Error al obtener las incidencias',
  (req) => servicio.listarIncidencias(req.query))

export const postEstadoIncidencia = manejar('estado incidencia', 'Error al actualizar la incidencia',
  (req) => servicio.cambiarEstado(req.params.id, req.body, req.usuario.id_usuario))

export const getValoraciones = manejar('valoraciones', 'Error al obtener las valoraciones',
  (req) => servicio.listarValoraciones(req.query))

