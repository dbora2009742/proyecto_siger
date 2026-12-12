import { ErrorNegocio } from '../utils/servicios.sync.js'
import * as service from '../services/seguimiento.service.js'
import { filtrosSeguimientoSchema, finalizarForzadoSchema } from '../validators/seguimiento.validator.js'

const responder = (res, status, mensaje, errores) =>
  res.status(status).json({ ok: false, mensaje, message: mensaje, ...(errores && { errores }) })

const responderError = (res, err, fallback) => {
  if (err instanceof ErrorNegocio) return responder(res, err.status, err.message)
  console.error(`❌ seguimiento: ${fallback}`, err)
  responder(res, 500, process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`)
}

const invalido = (res, resultado) => {
  const errores = resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }))
  return responder(res, 400, errores[0].mensaje, errores)
}

/* GET /api/seguimiento?fecha&turno&estado&id_equipo&id_ruta */
export const getSeguimiento = async (req, res) => {
  const limpio = Object.fromEntries(
    Object.entries(req.query).filter(([, v]) => typeof v === 'string' && v.trim() !== '')
  )
  const r = filtrosSeguimientoSchema.safeParse(limpio)
  if (!r.success) return invalido(res, r)
  try {
    const f = r.data
    const data = await service.listarSeguimiento({
      fecha: f.fecha, turno: f.turno, estado: f.estado,
      idEquipo: f.id_equipo, idRuta: f.id_ruta,
    })
    res.json({ ok: true, data })
  } catch (err) {
    responderError(res, err, 'Error al obtener el seguimiento')
  }
}

/* POST /api/seguimiento/:id/finalizar-forzado   Body: { motivo } */
export const finalizarForzado = async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id) || id <= 0) return responder(res, 400, 'ID inválido.')
  const r = finalizarForzadoSchema.safeParse(req.body ?? {})
  if (!r.success) return invalido(res, r)
  try {
    const data = await service.finalizarForzado(id, req.usuario.id_usuario, r.data.motivo)
    res.json({ ok: true, data })
  } catch (err) {
    responderError(res, err, 'Error al finalizar el servicio')
  }
}