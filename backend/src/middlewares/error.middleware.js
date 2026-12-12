// 404 para rutas que no existen
export const rutaNoEncontrada = (req, res) => {
  const mensaje = `Ruta no encontrada: ${req.method} ${req.originalUrl}`
  res.status(404).json({ ok: false, mensaje, message: mensaje })
}

// Atrapa cualquier error no controlado (debe tener 4 parámetros)
export const manejarErrores = (err, req, res, next) => {
  if (res.headersSent) return next(err)

  // JSON mal formado en el body
  if (err.type === 'entity.parse.failed') {
    const mensaje = 'El cuerpo de la petición no es un JSON válido.'
    return res.status(400).json({ ok: false, mensaje, message: mensaje })
  }

  console.error('❌ Error no controlado:', err)

  const enProduccion = process.env.NODE_ENV === 'production'
  const mensaje = enProduccion ? 'Error interno del servidor.' : err.message
  res.status(err.status || 500).json({ ok: false, mensaje, message: mensaje })
}