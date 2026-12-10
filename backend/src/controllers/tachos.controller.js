import pool from '../config/db.js'

/* ── helpers ── */
const TIPOS   = ['ORGANICO', 'INORGANICO', 'RECICLABLE', 'PELIGROSO', 'GENERAL']
const EST_FIS = ['BUENO', 'DETERIORADO', 'DAÑADO']
const EST_OP  = ['OPERATIVO', 'FUERA_DE_SERVICIO', 'EN_MANTENIMIENTO']

const aEntero = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

const bad = (res, message, status = 400) => res.status(status).json({ ok: false, message })

const responderError = (res, e) => {
  console.error('❌ tachos:', e)
  res.status(500).json({
    ok: false,
    message: process.env.NODE_ENV === 'production' ? 'Error interno del servidor.' : e.message,
  })
}

// Devuelve { lat, lng } válidos, o { error } si hay datos incorrectos.
// Si no llega ninguna coordenada devuelve { lat: null, lng: null }.
const leerCoordenadas = (lat, lng) => {
  const sinLat = lat == null || lat === ''
  const sinLng = lng == null || lng === ''
  if (sinLat && sinLng) return { lat: null, lng: null }
  if (sinLat || sinLng) return { error: 'Envía latitud y longitud juntas.' }
  const la = Number(lat), lo = Number(lng)
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return { error: 'Las coordenadas no son válidas.' }
  return { lat: la, lng: lo }
}

// Subzona activa que contiene el punto (el borde cuenta como dentro)
const buscarSubzona = async (lat, lng) => {
  const { rows } = await pool.query(
    `SELECT id_subzona, codigo, nombre
     FROM subzona
     WHERE estado = 'ACTIVA'
       AND geometria_poligono IS NOT NULL
       AND ST_Covers(geometria_poligono, ST_SetSRID(ST_MakePoint($1, $2), 4326))
     ORDER BY id_subzona
     LIMIT 1`,
    [lng, lat]
  )
  return rows[0] ?? null
}

// Mensaje claro de duplicado (distingue si el código está en un tacho dado de baja)
const responderDuplicado = async (res, codigo) => {
  const { rows } = await pool.query(
    `SELECT activo FROM tacho WHERE codigo_visible = $1`, [codigo]
  )
  const enBaja = rows[0] && rows[0].activo === false
  return bad(
    res,
    enBaja
      ? `El código ${codigo} pertenece a un tacho dado de baja. Usa otro código.`
      : `El código ${codigo} ya existe.`,
    409
  )
}

// Valida los campos comunes. Devuelve un mensaje de error o null.
const validarCampos = ({ codigo, tipo, capacidad, estFis, estOp, direccion }) => {
  if (!codigo) return 'El código visible es obligatorio.'
  if (codigo.length > 20) return 'El código visible admite máximo 20 caracteres.'
  if (!TIPOS.includes(tipo)) return 'Tipo de tacho inválido.'
  if (!Number.isInteger(capacidad) || capacidad <= 0)
    return 'La capacidad debe ser un número entero mayor a 0.'
  if (estFis != null && !EST_FIS.includes(estFis)) return 'Estado físico inválido.'
  if (estOp  != null && !EST_OP.includes(estOp))   return 'Estado operativo inválido.'
  if (direccion && direccion.length > 200)
    return 'La dirección de referencia admite máximo 200 caracteres.'
  return null
}

const leerBody = (b) => ({
  codigo:    b.codigo_visible?.toString().trim().toUpperCase() ?? '',
  tipo:      b.tipo_tacho,
  capacidad: Number(b.capacidad_litros),
  estFis:    b.estado_fisico ?? null,
  estOp:     b.estado_operativo ?? null,
  direccion: b.direccion_referencia?.toString().trim() || null,
})

/* ══════════════════════════════════════════════════════════
   GET /api/tachos
   Devuelve todos los tachos activos con su subzona
══════════════════════════════════════════════════════════ */
export const getTachos = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        t.id_tacho,
        t.id_subzona,
        t.codigo_qr,
        t.codigo_visible,
        t.tipo_tacho,
        t.capacidad_litros,
        t.estado_fisico,
        t.estado_operativo,
        t.direccion_referencia,
        t.ultimo_vaciado,
        t.activo,
        ST_AsGeoJSON(t.ubicacion_punto)::json AS geojson_punto,
        ST_Y(t.ubicacion_punto) AS lat,
        ST_X(t.ubicacion_punto) AS lng,
        s.codigo  AS subzona_codigo,
        s.nombre  AS subzona_nombre,
        zm.codigo AS zona_macro_codigo,
        zm.nombre AS zona_macro_nombre
      FROM tacho t
      JOIN subzona s     ON s.id_subzona     = t.id_subzona
      JOIN zona_macro zm ON zm.id_zona_macro = s.id_zona_macro
      WHERE t.activo = true
      ORDER BY t.codigo_visible
    `)
    res.json({ ok: true, data: rows })
  } catch (e) {
    responderError(res, e)
  }
}

/* ══════════════════════════════════════════════════════════
   POST /api/tachos
   La subzona se detecta automáticamente por PostGIS
══════════════════════════════════════════════════════════ */
export const crearTacho = async (req, res) => {
  const d = leerBody(req.body)
  const errCampos = validarCampos(d)
  if (errCampos) return bad(res, errCampos)

  const c = leerCoordenadas(req.body.lat, req.body.lng)
  if (c.error) return bad(res, c.error)
  if (c.lat == null) return bad(res, 'Se requiere ubicación en el mapa.')

  try {
    const sz = await buscarSubzona(c.lat, c.lng)
    if (!sz)
      return bad(
        res,
        'El punto no está dentro de ninguna subzona activa. Mueve el marcador a una zona delimitada.',
        422
      )

    const { rows } = await pool.query(
      `INSERT INTO tacho (
         id_subzona, codigo_visible, tipo_tacho,
         capacidad_litros, estado_fisico, estado_operativo,
         direccion_referencia, ubicacion_punto
       ) VALUES (
         $1, $2, $3::tipo_tacho, $4,
         $5::estado_fisico_tacho,
         $6::estado_operativo_tacho,
         $7,
         ST_SetSRID(ST_MakePoint($8, $9), 4326)
       )
       RETURNING id_tacho, codigo_visible, codigo_qr`,
      [
        sz.id_subzona, d.codigo, d.tipo, d.capacidad,
        d.estFis ?? 'BUENO', d.estOp ?? 'OPERATIVO',
        d.direccion, c.lng, c.lat,
      ]
    )

    res.status(201).json({
      ok: true,
      message: `Tacho registrado en subzona ${sz.codigo} – ${sz.nombre}.`,
      data: rows[0],
    })
  } catch (e) {
    if (e.code === '23505') return responderDuplicado(res, d.codigo)
    responderError(res, e)
  }
}

/* ══════════════════════════════════════════════════════════
   PUT /api/tachos/:id
   Edita datos del tacho (puede reubicar el punto)
══════════════════════════════════════════════════════════ */
export const editarTacho = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return bad(res, 'ID inválido.')

  const d = leerBody(req.body)
  const errCampos = validarCampos(d)
  if (errCampos) return bad(res, errCampos)

  const c = leerCoordenadas(req.body.lat, req.body.lng)
  if (c.error) return bad(res, c.error)

  try {
    // Si se reubica el punto, se vuelve a detectar la subzona
    let idSubzona = null
    if (c.lat != null) {
      const sz = await buscarSubzona(c.lat, c.lng)
      if (!sz) return bad(res, 'El punto no está dentro de ninguna subzona activa.', 422)
      idSubzona = sz.id_subzona
    }

    const { rowCount } = await pool.query(
      `UPDATE tacho SET
         codigo_visible       = $1,
         tipo_tacho           = $2::tipo_tacho,
         capacidad_litros     = $3,
         estado_fisico        = COALESCE($4::estado_fisico_tacho, estado_fisico),
         estado_operativo     = COALESCE($5::estado_operativo_tacho, estado_operativo),
         direccion_referencia = $6,
         id_subzona           = COALESCE($7::int, id_subzona),
         ubicacion_punto      = CASE
           WHEN $8::float8 IS NULL THEN ubicacion_punto
           ELSE ST_SetSRID(ST_MakePoint($8::float8, $9::float8), 4326)
         END
       WHERE id_tacho = $10 AND activo = true`,
      [d.codigo, d.tipo, d.capacidad, d.estFis, d.estOp, d.direccion,
       idSubzona, c.lng, c.lat, id]
    )

    if (rowCount === 0) return bad(res, 'Tacho no encontrado.', 404)
    res.json({ ok: true, message: 'Tacho actualizado.' })
  } catch (e) {
    if (e.code === '23505') return responderDuplicado(res, d.codigo)
    responderError(res, e)
  }
}

/* ══════════════════════════════════════════════════════════
   PATCH /api/tachos/:id/estado
   Cambia el estado operativo
══════════════════════════════════════════════════════════ */
export const cambiarEstadoTacho = async (req, res) => {
  const id = aEntero(req.params.id)
  const { estado_operativo } = req.body
  if (!id) return bad(res, 'ID inválido.')
  if (!EST_OP.includes(estado_operativo)) return bad(res, 'Estado operativo inválido.')

  try {
    const { rowCount } = await pool.query(
      `UPDATE tacho SET estado_operativo = $1::estado_operativo_tacho
       WHERE id_tacho = $2 AND activo = true`,
      [estado_operativo, id]
    )
    if (rowCount === 0) return bad(res, 'Tacho no encontrado.', 404)
    res.json({ ok: true, message: 'Estado actualizado.' })
  } catch (e) {
    responderError(res, e)
  }
}

/* ══════════════════════════════════════════════════════════
   DELETE /api/tachos/:id  → borrado lógico
══════════════════════════════════════════════════════════ */
export const darBajaTacho = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return bad(res, 'ID inválido.')

  try {
    const { rowCount } = await pool.query(
      `UPDATE tacho SET activo = false WHERE id_tacho = $1 AND activo = true`,
      [id]
    )
    if (rowCount === 0) return bad(res, 'Tacho no encontrado.', 404)
    res.json({ ok: true, message: 'Tacho dado de baja.' })
  } catch (e) {
    responderError(res, e)
  }
}
