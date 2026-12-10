import pool from '../config/db.js'

const TIPOS = ['CONDUCTOR', 'RECOLECTOR']

// true = no se puede dar de baja a quien está en un equipo activo
const BLOQUEAR_BAJA_CON_EQUIPO_ACTIVO = true

/* ── helpers ── */
const aEntero = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}
const texto = (v) => (v == null ? '' : String(v).trim())
const escaparLike = (s) => s.replace(/[\\%_]/g, '\\$&')

const responder = (res, status, mensaje) =>
  res.status(status).json({ ok: false, mensaje, message: mensaje })

const ERRORES_BD = {
  '22001': [400, 'Algún texto excede la longitud permitida.'],
  '23502': [400, 'Falta un campo obligatorio.'],
  '23514': [400, 'Algún valor no cumple las reglas (revisa el DNI: 8 dígitos).'],
  '22P02': [400, 'Alguno de los valores enviados no es válido.'],
}

const responderError = (res, err, etiqueta, fallback) => {
  console.error(`❌ personal ${etiqueta}:`, err)
  if (err.code === '23505') return responder(res, 409, 'Ya existe una persona con ese DNI.')
  const conocido = ERRORES_BD[err.code]
  if (conocido) return responder(res, conocido[0], conocido[1])
  responder(
    res, 500,
    process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`
  )
}

const leerPersonal = (b) => {
  const dni      = texto(b.dni)
  const nombres  = texto(b.nombres_apellidos)
  const tipo     = texto(b.tipo)
  const telefono = texto(b.telefono) || null

  if (!/^\d{8}$/.test(dni)) return { error: 'El DNI debe tener exactamente 8 dígitos.' }
  if (!nombres)             return { error: 'Los nombres y apellidos son obligatorios.' }
  if (nombres.length > 150) return { error: 'El nombre no puede superar 150 caracteres.' }
  if (!TIPOS.includes(tipo)) return { error: `Tipo inválido. Permitidos: ${TIPOS.join(', ')}` }
  if (telefono && telefono.length > 15) return { error: 'El teléfono no puede superar 15 caracteres.' }

  return { datos: { dni, nombres, tipo, telefono } }
}

// Cantidad de equipos ACTIVOS donde participa la persona
const SQL_EQUIPOS_ACTIVOS = `
  (SELECT COUNT(*) FROM equipo_trabajo e
   WHERE e.activo = true
     AND (e.id_conductor = p.id_personal
          OR EXISTS (SELECT 1 FROM equipo_recolector er
                     WHERE er.id_equipo = e.id_equipo AND er.id_personal = p.id_personal)))::int`

/* ══════════════════════════════════════════════════════════
   GET /api/personal?tipo=&activo=&buscar=
══════════════════════════════════════════════════════════ */
export const listarPersonal = async (req, res) => {
  try {
    const tipo   = texto(req.query.tipo)
    const activo = texto(req.query.activo)
    const buscar = texto(req.query.buscar).slice(0, 50)

    if (tipo && !TIPOS.includes(tipo))
      return responder(res, 400, `Tipo inválido. Permitidos: ${TIPOS.join(', ')}`)

    const conds = []
    const params = []

    if (tipo) { params.push(tipo); conds.push(`p.tipo = $${params.length}`) }
    if (activo === 'true' || activo === 'false') {
      params.push(activo === 'true')
      conds.push(`p.activo = $${params.length}`)
    }
    if (buscar) {
      params.push(`%${escaparLike(buscar)}%`)
      conds.push(`(p.nombres_apellidos ILIKE $${params.length} OR p.dni ILIKE $${params.length})`)
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : ''
    const { rows } = await pool.query(
      `SELECT p.id_personal, p.dni, p.nombres_apellidos, p.tipo, p.telefono, p.activo,
              ${SQL_EQUIPOS_ACTIVOS} AS equipos_activos
       FROM personal_operativo p
       ${where}
       ORDER BY p.nombres_apellidos ASC`,
      params
    )
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'listar', 'Error al listar personal')
  }
}

/* ══════════════════════════════════════════════════════════
   GET /api/personal/resumen
══════════════════════════════════════════════════════════ */
export const resumenPersonal = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*)::int                                              AS total,
        COUNT(*) FILTER (WHERE activo)::int                        AS activos,
        COUNT(*) FILTER (WHERE tipo = 'CONDUCTOR'  AND activo)::int AS conductores,
        COUNT(*) FILTER (WHERE tipo = 'RECOLECTOR' AND activo)::int AS recolectores
      FROM personal_operativo
    `)
    res.json({ ok: true, data: rows[0] })
  } catch (err) {
    responderError(res, err, 'resumen', 'Error al obtener resumen')
  }
}

/* ══════════════════════════════════════════════════════════
   POST /api/personal
══════════════════════════════════════════════════════════ */
export const crearPersonal = async (req, res) => {
  const { error, datos } = leerPersonal(req.body)
  if (error) return responder(res, 400, error)

  try {
    const { rows: [dup] } = await pool.query(
      `SELECT 1 FROM personal_operativo WHERE dni = $1`, [datos.dni]
    )
    if (dup) return responder(res, 409, `El DNI ${datos.dni} ya está registrado.`)

    const { rows: [nuevo] } = await pool.query(
      `INSERT INTO personal_operativo (dni, nombres_apellidos, tipo, telefono)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [datos.dni, datos.nombres, datos.tipo, datos.telefono]
    )
    res.status(201).json({ ok: true, data: nuevo })
  } catch (err) {
    responderError(res, err, 'crear', 'Error al registrar personal')
  }
}

/* ══════════════════════════════════════════════════════════
   PUT /api/personal/:id
══════════════════════════════════════════════════════════ */
export const editarPersonal = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')

  const { error, datos } = leerPersonal(req.body)
  if (error) return responder(res, 400, error)

  try {
    const { rows: [actual] } = await pool.query(
      `SELECT tipo FROM personal_operativo WHERE id_personal = $1`, [id]
    )
    if (!actual) return responder(res, 404, 'Persona no encontrada.')

    const { rows: [dup] } = await pool.query(
      `SELECT 1 FROM personal_operativo WHERE dni = $1 AND id_personal <> $2`, [datos.dni, id]
    )
    if (dup) return responder(res, 409, `El DNI ${datos.dni} ya está registrado.`)

    // Cambiar de tipo con la persona asignada a un equipo dejaría datos incoherentes
    if (actual.tipo !== datos.tipo) {
      const { rows: [uso] } = await pool.query(
        `SELECT
           (SELECT COUNT(*) FROM equipo_trabajo WHERE id_conductor = $1)::int +
           (SELECT COUNT(*) FROM equipo_recolector WHERE id_personal = $1)::int AS n`,
        [id]
      )
      if (uso.n > 0)
        return responder(
          res, 409,
          'No se puede cambiar el tipo: la persona está asignada a uno o más equipos. Quítala de los equipos primero.'
        )
    }

    const { rows: [editado] } = await pool.query(
      `UPDATE personal_operativo
       SET dni = $1, nombres_apellidos = $2, tipo = $3, telefono = $4
       WHERE id_personal = $5
       RETURNING *`,
      [datos.dni, datos.nombres, datos.tipo, datos.telefono, id]
    )
    res.json({ ok: true, data: editado })
  } catch (err) {
    responderError(res, err, 'editar', 'Error al editar personal')
  }
}

/* ══════════════════════════════════════════════════════════
   PATCH /api/personal/:id/estado   { activo: boolean }
══════════════════════════════════════════════════════════ */
export const cambiarEstadoPersonal = async (req, res) => {
  const id = aEntero(req.params.id)
  const { activo } = req.body
  if (!id) return responder(res, 400, 'ID inválido.')
  if (typeof activo !== 'boolean') return responder(res, 400, 'El campo activo debe ser booleano.')

  try {
    if (!activo && BLOQUEAR_BAJA_CON_EQUIPO_ACTIVO) {
      const { rows: [uso] } = await pool.query(
        `SELECT ${SQL_EQUIPOS_ACTIVOS} AS n
         FROM personal_operativo p WHERE p.id_personal = $1`,
        [id]
      )
      if (uso && uso.n > 0)
        return responder(
          res, 409,
          `No se puede dar de baja: participa en ${uso.n} equipo(s) activo(s). Quítala de esos equipos primero.`
        )
    }

    const { rows: [actualizado] } = await pool.query(
      `UPDATE personal_operativo SET activo = $1 WHERE id_personal = $2 RETURNING *`,
      [activo, id]
    )
    if (!actualizado) return responder(res, 404, 'Persona no encontrada.')

    res.json({ ok: true, data: actualizado })
  } catch (err) {
    responderError(res, err, 'estado', 'Error al cambiar estado')
  }
}
