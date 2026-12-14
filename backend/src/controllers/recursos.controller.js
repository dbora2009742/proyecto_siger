import { ErrorNegocio } from '../utils/servicios.sync.js'
import * as service from '../services/recursos.service.js'
import { recursoSchema, publicarSchema, filtrosRecursoSchema } from '../validators/recursos.validator.js'
import { borrarArchivo, urlRecurso } from '../middlewares/upload.middleware.js'

const responder = (res, status, mensaje, errores) =>
  res.status(status).json({ ok: false, mensaje, message: mensaje, ...(errores && { errores }) })

const responderError = (res, err, fallback) => {
  if (err instanceof ErrorNegocio) return responder(res, err.status, err.message)
  console.error(`❌ recursos: ${fallback}`, err)
  responder(res, 500, process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`)
}

const invalido = (res, resultado) => {
  const errores = resultado.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }))
  return responder(res, 400, errores[0].mensaje, errores)
}

const idValido = (req) => {
  const id = Number(req.params.id)
  return Number.isInteger(id) && id > 0 ? id : null
}

const filtros = (req) => {
  const limpio = Object.fromEntries(
    Object.entries(req.query).filter(([, v]) => typeof v === 'string' && v.trim() !== '')
  )
  return filtrosRecursoSchema.safeParse(limpio)
}

/* ───── Admin ───── */
export const listarAdmin = async (req, res) => {
  const r = filtros(req)
  if (!r.success) return invalido(res, r)
  try {
    res.json({ ok: true, data: await service.listarAdmin(r.data) })
  } catch (err) { responderError(res, err, 'Error al listar los recursos') }
}

export const crear = async (req, res) => {
  const r = recursoSchema.safeParse(req.body ?? {})
  if (!r.success) { borrarArchivo(req.file); return invalido(res, r) }
  try {
    const data = await service.crear(req.usuario.id_usuario, r.data, urlRecurso(req.file))
    res.status(201).json({ ok: true, data })
  } catch (err) {
    borrarArchivo(req.file)
    responderError(res, err, 'Error al crear el recurso')
  }
}

export const actualizar = async (req, res) => {
  const id = idValido(req)
  if (!id) { borrarArchivo(req.file); return responder(res, 400, 'ID inválido.') }
  const r = recursoSchema.safeParse(req.body ?? {})
  if (!r.success) { borrarArchivo(req.file); return invalido(res, r) }
  try {
    res.json({ ok: true, data: await service.actualizar(id, r.data, urlRecurso(req.file)) })
  } catch (err) {
    borrarArchivo(req.file)
    responderError(res, err, 'Error al actualizar el recurso')
  }
}

export const cambiarPublicado = async (req, res) => {
  const id = idValido(req)
  if (!id) return responder(res, 400, 'ID inválido.')
  const r = publicarSchema.safeParse(req.body ?? {})
  if (!r.success) return invalido(res, r)
  try {
    res.json({ ok: true, data: await service.cambiarPublicado(id, r.data.publicado) })
  } catch (err) { responderError(res, err, 'Error al cambiar la publicación') }
}

export const eliminar = async (req, res) => {
  const id = idValido(req)
  if (!id) return responder(res, 400, 'ID inválido.')
  try {
    res.json({ ok: true, data: await service.eliminar(id) })
  } catch (err) { responderError(res, err, 'Error al eliminar el recurso') }
}

/* ───── Público (ciudadano, sin sesión) ───── */
export const listarPublico = async (req, res) => {
  const r = filtros(req)
  if (!r.success) return invalido(res, r)
  try {
    res.json({ ok: true, data: await service.listarPublico(r.data) })
  } catch (err) { responderError(res, err, 'Error al listar el aula ambiental') }
}

export const registrarVista = async (req, res) => {
  const id = idValido(req)
  if (!id) return responder(res, 400, 'ID inválido.')
  try {
    res.json({ ok: true, data: await service.registrarVista(id) })
  } catch (err) { responderError(res, err, 'Error al registrar la visualización') }
}