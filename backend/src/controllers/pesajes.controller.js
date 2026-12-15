import * as service from '../services/pesajes.service.js'

const manejar = (fn, status = 200) => async (req, res) => {
  try {
    const data = await fn(req)
    res.status(status).json({ ok: true, data })
  } catch (e) {
    if (e instanceof service.ErrorPesaje)
      return res.status(e.status).json({ ok: false, mensaje: e.message })
    console.error('[pesajes]', e)
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor.' })
  }
}

export const pendientes = manejar((req) => service.pendientes(req.query.dias))
export const misPesajes = manejar((req) => service.delOperador(req.usuario.id_usuario))
export const listar     = manejar((req) => service.listar(req.query))
export const registrar  = manejar(
  (req) => service.registrar(req.params.id, req.usuario.id_usuario, req.body), 201)
export const anular     = manejar(
  (req) => service.anular(req.params.id, req.usuario.id_usuario, req.body?.motivo))