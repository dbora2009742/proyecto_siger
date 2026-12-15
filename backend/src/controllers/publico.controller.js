import { resolverQr, serviciosDelDia, registrarValoracion, camionesEnVivo } from '../services/publico.service.js'

export async function qr(req, res) {
  try {
    const r = await resolverQr(req.params.codigo)
    if (r.error) return res.status(r.error.status).json({ mensaje: r.error.mensaje })
    res.json({ data: r.data })
  } catch (err) {
    console.error('[publico.qr]', err)
    res.status(500).json({ mensaje: 'No se pudo consultar el código QR.' })
  }
}

export async function serviciosHoy(req, res) {
  try {
    const r = await serviciosDelDia()
    res.json({ data: r.data })
  } catch (err) {
    console.error('[publico.serviciosHoy]', err)
    res.status(500).json({ mensaje: 'No se pudo cargar los servicios del día.' })
  }
}

export async function valorar(req, res) {
  try {
    const r = await registrarValoracion(req)
    if (r.error) return res.status(r.error.status).json({ mensaje: r.error.mensaje })
    res.status(201).json({ data: r.data })
  } catch (err) {
    console.error('[publico.valorar]', err)
    res.status(500).json({ mensaje: 'No se pudo registrar la valoración.' })
  }
}

export async function camiones(req, res) {
  try {
    const data = await camionesEnVivo()
    res.json({ ok: true, data: { camiones: data } })
  } catch (err) {
    console.error('❌ camiones publico:', err.message)
    res.status(500).json({ ok: false, mensaje: 'No se pudo obtener la posición de los camiones.' })
  }
}
