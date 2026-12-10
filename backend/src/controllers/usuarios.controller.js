import pool from '../config/db.js'
import bcrypt from 'bcrypt'

const ROL_ADMIN = 'ADMIN_FISCALIZADOR'
const ROLES_VALIDOS = [ROL_ADMIN, 'RESPONSABLE_RUTA', 'OPERADOR_BALANZA']
const CATEGORIAS_LICENCIA = ['A-IIIa', 'A-IIIb', 'A-IIIc']

const REGEX_DNI = /^\d{8}$/
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const REGEX_TELEFONO = /^\d{6,15}$/

// Límites según el esquema de la BD
const MAX_NOMBRE = 150
const MAX_CORREO = 120
const MAX_LICENCIA = 20
const MAX_PUNTO = 100

const COLUMNAS_PUBLICAS = `id_usuario, nombres_apellidos, dni, correo, telefono,
  rol, nro_licencia, licencia_categoria, punto_asignado, activo, creado_en`

const MSG_DUPLICADO = 'Ya existe una cuenta registrada con este DNI o correo electrónico'

const texto = (v) => String(v ?? '').trim()

//temporal codigo

// Registra el error completo y, fuera de producción, lo devuelve al navegador
const responderError = (res, err, contexto) => {
  console.error(`\n❌ [${contexto}]`)
  console.error('mensaje   :', err.message)
  console.error('code      :', err.code)
  console.error('detail    :', err.detail)
  console.error('constraint:', err.constraint)
  console.error('column    :', err.column)
  console.error(err.stack)

  const enDesarrollo = process.env.NODE_ENV !== 'production'
  res.status(500).json({
    ok: false,
    mensaje: enDesarrollo
      ? `${contexto}: ${err.message}`
      : `Error en ${contexto}`,
  })
}

//aqui terminal temporal codigg

// Valida los campos comunes. Devuelve un mensaje de error o null.
const validarBasicos = ({ nombres_apellidos, dni, correo, telefono, rol }, password, passwordObligatoria) => {
  if (!nombres_apellidos) return 'El nombre es obligatorio'
  if (nombres_apellidos.length > MAX_NOMBRE) return `El nombre admite máximo ${MAX_NOMBRE} caracteres`
  if (!REGEX_DNI.test(dni)) return 'El DNI debe tener exactamente 8 dígitos'
  if (!REGEX_CORREO.test(correo)) return 'El correo no es válido'
  if (correo.length > MAX_CORREO) return `El correo admite máximo ${MAX_CORREO} caracteres`
  if (telefono && !REGEX_TELEFONO.test(telefono)) return 'El teléfono debe tener entre 6 y 15 dígitos'
  if (!ROLES_VALIDOS.includes(rol)) return 'El rol no es válido'
  if (passwordObligatoria && !password) return 'La contraseña es obligatoria'
  if (password && String(password).length < 8) return 'La contraseña debe tener mínimo 8 caracteres'
  return null
}

// Deja solo los datos que corresponden al rol; el resto queda en null.
const datosSegunRol = (rol, body) => {
  if (rol === 'RESPONSABLE_RUTA') {
    const nro_licencia = texto(body.nro_licencia)
    const licencia_categoria = texto(body.licencia_categoria)
    if (!nro_licencia || !CATEGORIAS_LICENCIA.includes(licencia_categoria)) {
      return { error: 'El responsable de ruta requiere categoría y número de licencia' }
    }
    if (nro_licencia.length > MAX_LICENCIA) {
      return { error: `El número de licencia admite máximo ${MAX_LICENCIA} caracteres` }
    }
    return { valores: { nro_licencia, licencia_categoria, punto_asignado: null } }
  }

  if (rol === 'OPERADOR_BALANZA') {
    const punto_asignado = texto(body.punto_asignado)
    if (punto_asignado.length > MAX_PUNTO) {
      return { error: `El punto asignado admite máximo ${MAX_PUNTO} caracteres` }
    }
    return {
      valores: {
        nro_licencia: null,
        licencia_categoria: null,
        punto_asignado: punto_asignado || null,
      },
    }
  }

  return { valores: { nro_licencia: null, licencia_categoria: null, punto_asignado: null } }
}

// Ejecuta varias consultas como una sola transacción
const enTransaccion = async (fn) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const resultado = await fn(client)
    await client.query('COMMIT')
    return resultado
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

// GET /api/usuarios
export const listarUsuarios = async (req, res) => {
  try {
    const { rol, activo, buscar } = req.query
    const conditions = []
    const params = []
    let i = 1

    if (rol) { conditions.push(`rol = $${i++}`); params.push(rol) }
    if (activo !== undefined) { conditions.push(`activo = $${i++}`); params.push(activo === 'true') }
    if (buscar) {
      conditions.push(`(nombres_apellidos ILIKE $${i} OR dni ILIKE $${i} OR correo ILIKE $${i})`)
      params.push(`%${buscar}%`); i++
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    const result = await pool.query(
      `SELECT ${COLUMNAS_PUBLICAS}
       FROM usuario ${where}
       ORDER BY creado_en DESC`,
      params
    )
    res.json({ ok: true, data: result.rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ ok: false, mensaje: 'Error al listar usuarios' })
  }
}

// POST /api/usuarios
export const crearUsuario = async (req, res) => {
  try {
        console.log('➡️ crearUsuario | usuario del token:', req.usuario, '| body sin password:', { ...req.body, password: req.body.password ? '***' : undefined })
    const { password, rol } = req.body
    const nombres_apellidos = texto(req.body.nombres_apellidos)
    const dni = texto(req.body.dni)
    const correo = texto(req.body.correo)
    const telefono = texto(req.body.telefono)

    const errorBasico = validarBasicos(
      { nombres_apellidos, dni, correo, telefono, rol }, password, true
    )
    if (errorBasico) return res.status(400).json({ ok: false, mensaje: errorBasico })

    const { error, valores } = datosSegunRol(rol, req.body)
    if (error) return res.status(400).json({ ok: false, mensaje: error })

    const dup = await pool.query(
      `SELECT id_usuario FROM usuario WHERE dni = $1 OR correo = $2`,
      [dni, correo]
    )
    if (dup.rows.length > 0) {
      return res.status(409).json({ ok: false, mensaje: MSG_DUPLICADO })
    }

    const hash = await bcrypt.hash(password, 10)

    const nuevo = await enTransaccion(async (client) => {
      const result = await client.query(
        `INSERT INTO usuario
           (nombres_apellidos, dni, correo, password_hash, rol, telefono,
            nro_licencia, licencia_categoria, punto_asignado, activo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
         RETURNING ${COLUMNAS_PUBLICAS}`,
        [
          nombres_apellidos, dni, correo, hash, rol, telefono || null,
          valores.nro_licencia, valores.licencia_categoria, valores.punto_asignado,
        ]
      )
      const creado = result.rows[0]

      await client.query(
        `INSERT INTO auditoria_usuario (id_actor, id_afectado, accion, detalle_json)
         VALUES ($1, $2, 'CREACION', $3)`,
        [req.usuario.id_usuario, creado.id_usuario, JSON.stringify({ nombres_apellidos, dni, rol })]
      )
      return creado
    })

    res.status(201).json({ ok: true, data: nuevo })
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ ok: false, mensaje: MSG_DUPLICADO })
    }
      responderError(res, err, 'Error al crear usuario')

  }
}

// PUT /api/usuarios/:id
export const editarUsuario = async (req, res) => {
  try {
    console.log('➡️ editarUsuario | id:', req.params.id, '| usuario del token:', req.usuario, '| body sin password:', { ...req.body, password: req.body.password ? '***' : undefined })
    const { id } = req.params
    const { password, rol } = req.body
    const nombres_apellidos = texto(req.body.nombres_apellidos)
    const dni = texto(req.body.dni)
    const correo = texto(req.body.correo)
    const telefono = texto(req.body.telefono)

    const errorBasico = validarBasicos(
      { nombres_apellidos, dni, correo, telefono, rol }, password, false
    )
    if (errorBasico) return res.status(400).json({ ok: false, mensaje: errorBasico })

    const anterior = await pool.query(
      `SELECT rol, dni, telefono FROM usuario WHERE id_usuario = $1`, [id]
    )
    if (anterior.rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' })
    }
    const {
      rol: rolAnterior,
      dni: dniAnterior,
      telefono: telefonoAnterior,
    } = anterior.rows[0]

    // Regla: el rol del administrador no se puede cambiar
    if (rolAnterior === ROL_ADMIN && rol !== ROL_ADMIN) {
      return res.status(400).json({
        ok: false,
        mensaje: 'No se puede cambiar el rol del administrador del sistema',
      })
    }

    const { error, valores } = datosSegunRol(rol, req.body)
    if (error) return res.status(400).json({ ok: false, mensaje: error })

    const dup = await pool.query(
      `SELECT dni, correo FROM usuario
       WHERE (dni = $1 OR correo = $2) AND id_usuario != $3`,
      [dni, correo, id]
    )
    if (dup.rows.length > 0) {
      const dniRepetido = dup.rows.some((r) => r.dni === dni)
      return res.status(409).json({
        ok: false,
        mensaje: dniRepetido
          ? 'Ya existe una cuenta registrada con este DNI'
          : 'Ya existe una cuenta registrada con este correo electrónico',
      })
    }

    // Solo se re-cifra la contraseña si el usuario escribió una nueva
    const hash = password ? await bcrypt.hash(password, 10) : null
    const accion = rol !== rolAnterior ? 'CAMBIO_ROL' : 'EDICION'

    const actualizado = await enTransaccion(async (client) => {
      const result = await client.query(
        `UPDATE usuario
         SET nombres_apellidos = $1, dni = $2, correo = $3, rol = $4,
             telefono = $5, nro_licencia = $6, licencia_categoria = $7,
             punto_asignado = $8, password_hash = COALESCE($9, password_hash)
         WHERE id_usuario = $10
         RETURNING ${COLUMNAS_PUBLICAS}`,
        [
          nombres_apellidos, dni, correo, rol, telefono || null,
          valores.nro_licencia, valores.licencia_categoria, valores.punto_asignado,
          hash, id,
        ]
      )

      // La auditoría nunca guarda la contraseña ni su hash
      const detalle = { nombres_apellidos, correo, rol, rol_anterior: rolAnterior }
      if (dni !== dniAnterior) { detalle.dni = dni; detalle.dni_anterior = dniAnterior }
      if ((telefono || null) !== (telefonoAnterior || null)) detalle.telefono = telefono || 'sin teléfono'
      if (hash) detalle.password_cambiada = true

      await client.query(
        `INSERT INTO auditoria_usuario (id_actor, id_afectado, accion, detalle_json)
         VALUES ($1, $2, $3, $4)`,
        [req.usuario.id_usuario, parseInt(id), accion, JSON.stringify(detalle)]
      )
      return result.rows[0]
    })

    res.json({ ok: true, data: actualizado })
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ ok: false, mensaje: MSG_DUPLICADO })
    }
        responderError(res, err, 'Error al editar usuario')
  }
}

// PATCH /api/usuarios/:id/estado
export const cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params
    const { activo } = req.body

    if (typeof activo !== 'boolean') {
      return res.status(400).json({
        ok: false,
        mensaje: 'El campo "activo" debe ser verdadero o falso',
      })
    }

    const actual = await pool.query(
      `SELECT rol FROM usuario WHERE id_usuario = $1`, [id]
    )
    if (actual.rows.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Usuario no encontrado' })
    }

    // Regla: el administrador no se puede desactivar
    if (actual.rows[0].rol === ROL_ADMIN && activo === false) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El administrador del sistema no se puede desactivar',
      })
    }

    const accion = activo ? 'ACTIVACION' : 'BAJA'

    const data = await enTransaccion(async (client) => {
      const result = await client.query(
        `UPDATE usuario SET activo = $1 WHERE id_usuario = $2
         RETURNING id_usuario, nombres_apellidos, activo`,
        [activo, id]
      )
      await client.query(
        `INSERT INTO auditoria_usuario (id_actor, id_afectado, accion, detalle_json)
         VALUES ($1, $2, $3, $4)`,
        [req.usuario.id_usuario, parseInt(id), accion, JSON.stringify({ activo })]
      )
      return result.rows[0]
    })

    res.json({ ok: true, data })
  } catch (err) {
    console.error(err)
    res.status(500).json({ ok: false, mensaje: 'Error al cambiar estado' })
  }
}

// GET /api/usuarios/auditoria
export const listarAuditoria = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         a.id_auditoria,
         a.accion,
         a.detalle_json,
         a.ip_origen,
         a.fecha_hora,
         actor.nombres_apellidos  AS actor,
         afect.nombres_apellidos  AS afectado
       FROM auditoria_usuario a
       JOIN usuario actor ON actor.id_usuario = a.id_actor
       LEFT JOIN usuario afect ON afect.id_usuario = a.id_afectado
       ORDER BY a.fecha_hora DESC
       LIMIT 100`
    )
    res.json({ ok: true, data: result.rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ ok: false, mensaje: 'Error al listar auditoría' })
  }
}
