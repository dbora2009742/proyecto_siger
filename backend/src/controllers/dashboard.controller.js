import * as service from '../services/dashboard.service.js'

export const resumen = async (req, res, next) => {
  try {
    const data = await service.obtenerResumen()
    res.json({ data })
  } catch (err) {
    next(err)
  }
}