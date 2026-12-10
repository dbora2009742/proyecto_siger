import pool from '../config/db.js'

const ESTADOS = ['DISPONIBLE', 'EN_SERVICIO', 'EN_MANTENIMIENTO', 'BAJA']

// true = no permite BAJA / EN_MANTENIMIENTO si el vehículo pertenece a un equipo activo.
const BLOQUEAR_ESTADO_CON_EQUIPO_ACTIVO = true

/* ── helpers ── */
const aEntero = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}
const texto = (v) => (v == null ? '' : String(v).trim())
const numeroPositivo = (v) => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}
const escaparLike = (s) => s.replace(/[\\%_]/g, '\\$&')

// Se envía "mensaje" (formato actual) y "message" (formato del resto del sistema)
const responder = (res, status, mensaje) =>
  res.status(status).json({ ok: false, mensaje, message: mensaje })

const ERRORES_BD = {
  '22P02': 'Alguno de los valores enviados no es válido.',
  '22001': 'Algún texto excede la longitud permitida.',
  '22003': 'Un valor numérico está fuera del rango permitido.',
  '23502': 'Falta un campo obligatorio.',
  '23514': 'Algún valor no cumple las reglas de la base de datos.',
}

const responderError = (res, err, etiqueta, fallback) => {
  console.error(`❌ flota ${etiqueta}:`, err)
  if (err.code === '23505')
    return responder(res, 409, 'Ya existe un vehículo con esa placa o código interno.')
  if (ERRORES_BD[err.code]) return responder(res, 400, ERRORES_BD[err.code])
  responder(
    res, 500,
    process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`
  )
}

// Lee y valida el body. Devuelve { error } o { datos }.
// km queda en null si no se envió (al editar se conserva el actual).
const leerVehiculo = (b) => {
  const placa  = texto(b.placa).toUpperCase()
  const codigo = texto(b.codigo_interno).toUpperCase() || null
  const tipo   = texto(b.tipo_vehiculo)
  const capacidad = numeroPositivo(b.capacidad_m3)
  const tara      = numeroPositivo(b.tara_kg)
  const km = b.kilometraje_actual == null || b.kilometraje_actual === ''
    ? null : Number(b.kilometraje_actual)

  if (!placa)  return { error: 'La placa es obligatoria.' }
  if (!tipo)   return { error: 'El tipo de vehículo es obligatorio.' }
  if (capacidad == null) return { error: 'La capacidad (m³) debe ser un número mayor a 0.' }
  if (tara == null)      return { error: 'La tara (kg) debe ser un número mayor a 0.' }
  if (km != null && (!Number.isFinite(km) || km < 0))
    return { error: 'El kilometraje debe ser un número igual o mayor a 0.' }

  return { datos: { placa, codigo, tipo, capacidad, tara, km } }
}

// Devuelve un mensaje si la placa o el código ya existen en otro vehículo
const buscarDuplicado = async (placa, codigo, excluirId = null) => {
  const { rows } = await pool.query(
    `SELECT placa, codigo_interno FROM vehiculo
     WHERE (placa = $1 OR ($2::text IS NOT NULL AND codigo_interno = $2))
       AND ($3::int IS NULL OR id_vehiculo <> $3::int)
     LIMIT 1`,
    [placa, codigo, excluirId]
  )
  if (!rows[0]) return null
  return rows[0].placa === placa
    ? `La placa ${placa} ya está registrada.`
    : `El código interno ${codigo} ya está registrado.`
}

/* ══════════════════════════════════════════════════════════
   GET /api/flota
══════════════════════════════════════════════════════════ */
export const listarVehiculos = async (req, res) => {
  try {
    const tipo   = texto(req.query.tipo)
    const estado = texto(req.query.estado)
    const buscar = texto(req.query.buscar).slice(0, 50)

    if (estado && !ESTADOS.includes(estado))
      return responder(res, 400, `Estado inválido. Permitidos: ${ESTADOS.join(', ')}`)

    const conditions = []
    const params = []

    if (tipo)   { params.push(tipo);   conditions.push(`tipo_vehiculo = $${params.length}`) }
    if (estado) { params.push(estado); conditions.push(`estado_vehiculo = $${params.length}`) }
    if (buscar) {
      params.push(`%${escaparLike(buscar)}%`)
      conditions.push(`(placa ILIKE $${params.length} OR codigo_interno ILIKE $${params.length})`)
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const result = await pool.query(
      `SELECT id_vehiculo, placa, codigo_interno, tipo_vehiculo,
              capacidad_m3, tara_kg, estado_vehiculo, kilometraje_actual
       FROM vehiculo ${where}
       ORDER BY id_vehiculo DESC`,
      params
    )
    res.json({ ok: true, data: result.rows })
  } catch (err) {
    responderError(res, err, 'listar', 'Error al listar vehículos')
  }
}

/* ══════════════════════════════════════════════════════════
   GET /api/flota/resumen
══════════════════════════════════════════════════════════ */
export const resumenFlota = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*)::int                                                      AS total,
        COUNT(*) FILTER (WHERE estado_vehiculo = 'DISPONIBLE')::int        AS disponibles,
        COUNT(*) FILTER (WHERE estado_vehiculo = 'EN_SERVICIO')::int       AS en_servicio,
        COUNT(*) FILTER (WHERE estado_vehiculo = 'EN_MANTENIMIENTO')::int  AS en_mantenimiento,
        COUNT(*) FILTER (WHERE estado_vehiculo = 'BAJA')::int              AS baja
      FROM vehiculo
    `)
    res.json({ ok: true, data: result.rows[0] })
  } catch (err) {
    responderError(res, err, 'resumen', 'Error al obtener resumen')
  }
}

/* ══════════════════════════════════════════════════════════
   POST /api/flota
══════════════════════════════════════════════════════════ */
export const crearVehiculo = async (req, res) => {
  const { error, datos } = leerVehiculo(req.body)
  if (error) return responder(res, 400, error)

  const estado = req.body.estado_vehiculo ?? 'DISPONIBLE'
  if (!ESTADOS.includes(estado))
    return responder(res, 400, `Estado inválido. Permitidos: ${ESTADOS.join(', ')}`)

  try {
    const dup = await buscarDuplicado(datos.placa, datos.codigo)
    if (dup) return responder(res, 409, dup)

    const result = await pool.query(
      `INSERT INTO vehiculo
         (placa, codigo_interno, tipo_vehiculo, capacidad_m3, tara_kg, estado_vehiculo, kilometraje_actual)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [datos.placa, datos.codigo, datos.tipo, datos.capacidad, datos.tara, estado, datos.km ?? 0]
    )
    res.status(201).json({ ok: true, data: result.rows[0] })
  } catch (err) {
    responderError(res, err, 'crear', 'Error al crear vehículo')
  }
}

/* ══════════════════════════════════════════════════════════
   PUT /api/flota/:id
══════════════════════════════════════════════════════════ */
export const editarVehiculo = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')

  const { error, datos } = leerVehiculo(req.body)
  if (error) return responder(res, 400, error)

  try {
    const dup = await buscarDuplicado(datos.placa, datos.codigo, id)
    if (dup) return responder(res, 409, dup)

    const result = await pool.query(
      `UPDATE vehiculo SET
         placa              = $1,
         codigo_interno     = $2,
         tipo_vehiculo      = $3,
         capacidad_m3       = $4,
         tara_kg            = $5,
         kilometraje_actual = COALESCE($6, kilometraje_actual)
       WHERE id_vehiculo = $7
       RETURNING *`,
      [datos.placa, datos.codigo, datos.tipo, datos.capacidad, datos.tara, datos.km, id]
    )
    if (result.rows.length === 0) return responder(res, 404, 'Vehículo no encontrado')

    res.json({ ok: true, data: result.rows[0] })
  } catch (err) {
    responderError(res, err, 'editar', 'Error al editar vehículo')
  }
}

/* ══════════════════════════════════════════════════════════
   PATCH /api/flota/:id/estado
══════════════════════════════════════════════════════════ */
export const cambiarEstado = async (req, res) => {
  const id = aEntero(req.params.id)
  const { estado_vehiculo } = req.body
  if (!id) return responder(res, 400, 'ID inválido.')
  if (!ESTADOS.includes(estado_vehiculo))
    return responder(res, 400, `Estado inválido. Permitidos: ${ESTADOS.join(', ')}`)

  try {
    if (
      BLOQUEAR_ESTADO_CON_EQUIPO_ACTIVO &&
      ['BAJA', 'EN_MANTENIMIENTO'].includes(estado_vehiculo)
    ) {
      const { rows } = await pool.query(
        `SELECT nombre FROM equipo_trabajo
         WHERE id_vehiculo = $1 AND activo = true
         LIMIT 1`,
        [id]
      )
      if (rows.length > 0)
        return responder(
          res, 409,
          `No se puede cambiar a ${estado_vehiculo}: el vehículo está asignado al equipo activo "${rows[0].nombre}". Inhabilita el equipo o cambia su vehículo primero.`
        )
    }

    const result = await pool.query(
      `UPDATE vehiculo SET estado_vehiculo = $1
       WHERE id_vehiculo = $2
       RETURNING id_vehiculo, placa, codigo_interno, estado_vehiculo`,
      [estado_vehiculo, id]
    )
    if (result.rows.length === 0) return responder(res, 404, 'Vehículo no encontrado')

    res.json({ ok: true, data: result.rows[0] })
  } catch (err) {
    responderError(res, err, 'estado', 'Error al cambiar estado')
  }
}