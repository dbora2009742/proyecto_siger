// Valida body, query o params contra un esquema de zod.
export const validar = (esquema, origen = 'body') => (req, res, next) => {
  const resultado = esquema.safeParse(req[origen] ?? {})

  if (!resultado.success) {
    const errores = resultado.error.issues.map((i) => ({
      campo: i.path.join('.'),
      mensaje: i.message,
    }))
    return res.status(400).json({
      ok: false,
      mensaje: errores[0].mensaje,
      message: errores[0].mensaje,
      errores,
    })
  }

  req[origen] = resultado.data
  next()
}