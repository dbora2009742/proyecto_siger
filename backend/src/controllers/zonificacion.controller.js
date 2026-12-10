import pool from '../config/db.js'

/* ══════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════ */

const responderError = (res, e, duplicado) => {
  console.error('❌ zonificacion:', e)
  if (e.code === '23505')
    return res.status(409).json({ ok: false, message: duplicado ?? 'Ya existe un registro con esos datos.' })
  res.status(500).json({
    ok: false,
    message: process.env.NODE_ENV === 'production' ? 'Error interno del servidor.' : e.message,
  })
}

const aEntero = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

// Devuelve { texto } si el polígono es válido, o { error: { status, message } }
const validarPoligono = async (geojson) => {
  if (geojson?.type !== 'Polygon' || !Array.isArray(geojson.coordinates))
    return { error: { status: 400, message: 'El polígono debe ser de tipo Polygon.' } }

  const texto = JSON.stringify(geojson)
  let fila
  try {
    const { rows } = await pool.query(
      `SELECT ST_IsValid(g) AS valido, ST_IsValidReason(g) AS razon
       FROM (SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326) AS g) t`,
      [texto]
    )
    fila = rows[0]
  } catch {
    return { error: { status: 400, message: 'El GeoJSON enviado no es válido.' } }
  }

  if (!fila.valido)
    return {
      error: {
        status: 422,
        message: `El polígono no es válido: ${fila.razon}. Evita que los lados se crucen entre sí.`,
      },
    }
  return { texto }
}

// Valida: polígono válido, dentro de la macro y sin solaparse con otras subzonas.
// Devuelve null si todo está bien, o { status, message }.
const validarSubzona = async ({ geojson, idMacro, excluirId = null }) => {
  const poli = await validarPoligono(geojson)
  if (poli.error) return poli.error

  const { rows: macro } = await pool.query(
    `SELECT
       geometria_poligono IS NOT NULL AS tiene_geom,
       CASE
         WHEN geometria_poligono IS NULL THEN NULL
         ELSE ST_CoveredBy(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326), geometria_poligono)
       END AS dentro
     FROM zona_macro WHERE id_zona_macro = $2`,
    [poli.texto, idMacro]
  )
  if (!macro.length) return { status: 404, message: 'Zona macro no encontrada.' }
  if (macro[0].tiene_geom && macro[0].dentro === false)
    return { status: 422, message: 'El polígono queda fuera del límite de la zona macro.' }

  // Solapamiento real: los bordes que solo se tocan SÍ están permitidos
  const { rows: solapadas } = await pool.query(
    `SELECT codigo, nombre FROM subzona
     WHERE id_zona_macro = $1
       AND ($3::int IS NULL OR id_subzona <> $3::int)
       AND geometria_poligono IS NOT NULL
       AND ST_Intersects(geometria_poligono, ST_SetSRID(ST_GeomFromGeoJSON($2), 4326))
       AND NOT ST_Touches(geometria_poligono, ST_SetSRID(ST_GeomFromGeoJSON($2), 4326))`,
    [idMacro, poli.texto, excluirId]
  )
  if (solapadas.length > 0) {
    const nombres = solapadas.map(s => `${s.codigo} ${s.nombre}`).join(', ')
    return {
      status: 422,
      message: `El polígono se superpone con: ${nombres}. Las subzonas no pueden cruzarse.`,
    }
  }
  return null
}

/* ══════════════════════════════════════════════════════════
   ZONAS MACRO
══════════════════════════════════════════════════════════ */

export const getZonasMacro = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        id_zona_macro,
        codigo,
        nombre,
        descripcion,
        activo,
        CASE
          WHEN geometria_poligono IS NULL THEN NULL
          ELSE ST_AsGeoJSON(geometria_poligono)::json
        END AS geojson
      FROM zona_macro
      ORDER BY codigo
    `)
    res.json({ ok: true, data: rows })
  } catch (e) {
    responderError(res, e)
  }
}

export const crearZonaMacro = async (req, res) => {
  const { codigo, nombre, descripcion } = req.body
  if (!codigo?.trim() || !nombre?.trim())
    return res.status(400).json({ ok: false, message: 'Código y nombre son obligatorios.' })

  const cod = codigo.trim().toUpperCase()
  try {
    const { rows } = await pool.query(
      `INSERT INTO zona_macro (codigo, nombre, descripcion, activo)
       VALUES ($1, $2, $3, true)
       RETURNING id_zona_macro, codigo, nombre, descripcion, activo`,
      [cod, nombre.trim(), descripcion?.trim() || null]
    )
    res.status(201).json({ ok: true, data: rows[0] })
  } catch (e) {
    responderError(res, e, `El código ${cod} ya existe.`)
  }
}

export const actualizarGeometriaMacro = async (req, res) => {
  const id = aEntero(req.params.id)
  const { geojson } = req.body
  if (!id) return res.status(400).json({ ok: false, message: 'ID inválido.' })
  if (!geojson)
    return res.status(400).json({ ok: false, message: 'Se requiere el GeoJSON del polígono.' })

  try {
    const poli = await validarPoligono(geojson)
    if (poli.error) return res.status(poli.error.status).json({ ok: false, message: poli.error.message })

    // 1. No debe superponerse con otras zonas macro (tocarse en el borde sí vale)
    const { rows: macrosSolapadas } = await pool.query(
      `SELECT codigo, nombre FROM zona_macro
       WHERE id_zona_macro <> $1
         AND geometria_poligono IS NOT NULL
         AND ST_Intersects(geometria_poligono, ST_SetSRID(ST_GeomFromGeoJSON($2), 4326))
         AND NOT ST_Touches(geometria_poligono, ST_SetSRID(ST_GeomFromGeoJSON($2), 4326))`,
      [id, poli.texto]
    )
    if (macrosSolapadas.length > 0) {
      const nombres = macrosSolapadas.map(m => `${m.codigo} ${m.nombre}`).join(', ')
      return res.status(422).json({
        ok: false,
        message: `El límite se superpone con otros sectores: ${nombres}.`,
      })
    }

    // 2. Las subzonas que ya existen deben seguir dentro del nuevo límite
    const { rows: fuera } = await pool.query(
      `SELECT codigo, nombre FROM subzona
       WHERE id_zona_macro = $1
         AND geometria_poligono IS NOT NULL
         AND NOT ST_CoveredBy(geometria_poligono, ST_SetSRID(ST_GeomFromGeoJSON($2), 4326))`,
      [id, poli.texto]
    )
    if (fuera.length > 0) {
      const nombres = fuera.map(s => `${s.codigo} ${s.nombre}`).join(', ')
      return res.status(422).json({
        ok: false,
        message: `El nuevo límite deja fuera estas subzonas: ${nombres}.`,
      })
    }

    const { rowCount } = await pool.query(
      `UPDATE zona_macro
       SET geometria_poligono = ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)
       WHERE id_zona_macro = $2`,
      [poli.texto, id]
    )
    if (rowCount === 0)
      return res.status(404).json({ ok: false, message: 'Zona macro no encontrada.' })

    res.json({ ok: true, message: 'Geometría actualizada.' })
  } catch (e) {
    responderError(res, e)
  }
}

/* ══════════════════════════════════════════════════════════
   SUBZONAS
══════════════════════════════════════════════════════════ */

export const getSubzonas = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        s.id_subzona,
        s.id_zona_macro,
        s.codigo,
        s.nombre,
        s.estado,
        zm.codigo  AS zona_macro_codigo,
        zm.nombre  AS zona_macro_nombre,
        CASE
          WHEN s.geometria_poligono IS NULL THEN NULL
          ELSE ST_AsGeoJSON(s.geometria_poligono)::json
        END AS geojson,
        ROUND(CAST(ST_Area(s.geometria_poligono::geography) / 10000 AS numeric), 2) AS area_ha,
        ST_NPoints(s.geometria_poligono) - 1 AS num_vertices
      FROM subzona s
      JOIN zona_macro zm ON zm.id_zona_macro = s.id_zona_macro
      ORDER BY s.codigo
    `)
    res.json({ ok: true, data: rows })
  } catch (e) {
    responderError(res, e)
  }
}

export const crearSubzona = async (req, res) => {
  const { codigo, nombre, geojson } = req.body
  const idMacro = aEntero(req.body.id_zona_macro)

  if (!idMacro || !codigo?.trim() || !nombre?.trim() || !geojson)
    return res.status(400).json({ ok: false, message: 'Todos los campos son obligatorios.' })

  const cod = codigo.trim().toUpperCase()
  try {
    const error = await validarSubzona({ geojson, idMacro })
    if (error) return res.status(error.status).json({ ok: false, message: error.message })

    await pool.query(
      `INSERT INTO subzona (id_zona_macro, codigo, nombre, estado, geometria_poligono)
       VALUES ($1, $2, $3, 'ACTIVA', ST_SetSRID(ST_GeomFromGeoJSON($4), 4326))`,
      [idMacro, cod, nombre.trim(), JSON.stringify(geojson)]
    )
    res.status(201).json({ ok: true, message: 'Subzona creada correctamente.' })
  } catch (e) {
    responderError(res, e, `El código ${cod} ya existe.`)
  }
}

export const editarSubzona = async (req, res) => {
  const id = aEntero(req.params.id)
  const idMacro = aEntero(req.body.id_zona_macro)
  const { nombre, geojson } = req.body

  if (!id) return res.status(400).json({ ok: false, message: 'ID inválido.' })
  if (!idMacro || !nombre?.trim())
    return res.status(400).json({ ok: false, message: 'Sector y nombre son obligatorios.' })

  try {
    const { rows: actual } = await pool.query(
      `SELECT id_zona_macro,
              CASE WHEN geometria_poligono IS NULL THEN NULL
                   ELSE ST_AsGeoJSON(geometria_poligono)::json END AS geojson
       FROM subzona WHERE id_subzona = $1`,
      [id]
    )
    if (!actual.length)
      return res.status(404).json({ ok: false, message: 'Subzona no encontrada.' })

    // Si no llega polígono nuevo pero cambió el sector, se valida la geometría actual
    const cambioSector = actual[0].id_zona_macro !== idMacro
    const geoAValidar  = geojson ?? (cambioSector ? actual[0].geojson : null)

    if (geoAValidar) {
      const error = await validarSubzona({ geojson: geoAValidar, idMacro, excluirId: id })
      if (error) return res.status(error.status).json({ ok: false, message: error.message })
    }
        // Si se redibujó el polígono, los tachos activos deben seguir dentro
    if (geojson) {
      const { rows: tachosFuera } = await pool.query(
        `SELECT codigo_visible FROM tacho
         WHERE id_subzona = $1 AND activo = true
           AND NOT ST_Covers(ST_SetSRID(ST_GeomFromGeoJSON($2), 4326), ubicacion_punto)`,
        [id, JSON.stringify(geojson)]
      )
      if (tachosFuera.length > 0) {
        const codigos = tachosFuera.map(t => t.codigo_visible).join(', ')
        return res.status(422).json({
          ok: false,
          message: `El nuevo polígono deja fuera estos tachos: ${codigos}. Reubícalos o dalos de baja primero.`,
        })
      }
    }


    await pool.query(
      `UPDATE subzona
       SET id_zona_macro      = $1,
           nombre             = $2,
           geometria_poligono = CASE
             WHEN $3::text IS NULL THEN geometria_poligono
             ELSE ST_SetSRID(ST_GeomFromGeoJSON($3), 4326)
           END
       WHERE id_subzona = $4`,
      [idMacro, nombre.trim(), geojson ? JSON.stringify(geojson) : null, id]
    )
    res.json({ ok: true, message: 'Subzona actualizada correctamente.' })
  } catch (e) {
    responderError(res, e)
  }
}

export const cambiarEstadoSubzona = async (req, res) => {
  const id = aEntero(req.params.id)
  const { estado } = req.body
  if (!id) return res.status(400).json({ ok: false, message: 'ID inválido.' })
  if (!['ACTIVA', 'INACTIVA'].includes(estado))
    return res.status(400).json({ ok: false, message: 'Estado inválido.' })

  try {
        if (estado === 'INACTIVA') {
      const { rows: uso } = await pool.query(
        `SELECT
           (SELECT COUNT(*)::int FROM tacho t
             WHERE t.id_subzona = $1 AND t.activo = true) AS tachos,
           (SELECT COUNT(*)::int FROM ruta_subzona rs
             JOIN ruta_programada rp ON rp.id_ruta = rs.id_ruta
             WHERE rs.id_subzona = $1 AND rp.activa = true) AS rutas`,
        [id]
      )
      const { tachos, rutas } = uso[0]
      if (tachos > 0 || rutas > 0)
        return res.status(409).json({
          ok: false,
          message: `No se puede desactivar: tiene ${tachos} tacho(s) activo(s) y ${rutas} ruta(s) activa(s).`,
        })
    }

    const { rowCount } = await pool.query(
      `UPDATE subzona SET estado = $1 WHERE id_subzona = $2`,
      [estado, id]
    )
    if (rowCount === 0)
      return res.status(404).json({ ok: false, message: 'Subzona no encontrada.' })
    res.json({ ok: true, message: 'Estado actualizado.' })
  } catch (e) {
    responderError(res, e)
  }
}
