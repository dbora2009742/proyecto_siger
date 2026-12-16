import pool from '../config/db.js'

/* Filtros comunes del listado y del resumen (sin el dictamen) */
const armarFiltros = ({ desde, hasta, idRuta, estado }) => {
  const params = []
  let sql = ''
  if (desde)  { params.push(desde);  sql += ` AND s.fecha >= $${params.length}::date` }
  if (hasta)  { params.push(hasta);  sql += ` AND s.fecha <= $${params.length}::date` }
  if (idRuta) { params.push(idRuta); sql += ` AND s.id_ruta = $${params.length}` }
  if (estado) { params.push(estado); sql += ` AND c.estado::text = $${params.length}` }
  return { params, sql }
}

export const listarCierres = async (filtros, dictamen, limite) => {
  const { params, sql } = armarFiltros(filtros)
  let extra = sql
  if (dictamen) {
    params.push(dictamen)
    extra += ` AND c.dictamen_fiscalizacion::text = $${params.length}`
  }
  params.push(limite)

  const { rows } = await pool.query(
    `SELECT c.id_cierre, c.id_servicio, c.id_subzona,
            c.estado::text AS estado,
            c.fecha_hora, c.observacion, c.motivo_omision,
            c.foto_evidencia_url AS foto_url,
            c.rubrica_limpieza::text AS rubrica_limpieza,
            c.puntaje_operario,
            c.dictamen_fiscalizacion::text AS dictamen,
            c.observacion_fiscalizacion,
            c.validado_por, uv.nombres_apellidos AS validado_por_nombre,
            to_char(s.fecha, 'YYYY-MM-DD') AS fecha,
            s.turno::text AS turno,
            z.codigo AS subzona_codigo, z.nombre AS subzona_nombre,
            r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
            ur.nombres_apellidos AS responsable_nombre,
            uc.nombres_apellidos AS cerrado_por_nombre,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id_tacho', t.id_tacho,
                       'codigo', t.codigo_visible,
                       'vaciado', a.vaciado,
                       'estado_fisico', a.estado_fisico::text,
                       'motivo', a.motivo
                     ) ORDER BY t.codigo_visible)
                FROM asistencia_tacho a
                JOIN tacho t ON t.id_tacho = a.id_tacho
               WHERE a.id_servicio = c.id_servicio
                 AND a.id_subzona  = c.id_subzona
                 AND (a.vaciado = false OR a.estado_fisico::text <> 'BUENO')
            ), '[]'::json) AS novedades_tachos,
            (SELECT count(*)::int FROM asistencia_tacho a
              WHERE a.id_servicio = c.id_servicio
                AND a.id_subzona  = c.id_subzona) AS tachos_total
       FROM cierre_subzona c
       JOIN servicio_diario s ON s.id_servicio = c.id_servicio
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
       JOIN subzona z         ON z.id_subzona = c.id_subzona
       JOIN usuario ur        ON ur.id_usuario = s.id_responsable
  LEFT JOIN usuario uc        ON uc.id_usuario = c.cerrado_por
  LEFT JOIN usuario uv        ON uv.id_usuario = c.validado_por
      WHERE true${extra}
      ORDER BY s.fecha DESC, c.fecha_hora DESC
      LIMIT $${params.length}`,
    params
  )
  return rows
}

/* Conteo por dictamen con los mismos filtros, sin filtrar por dictamen */
export const resumenCierres = async (filtros) => {
  const { params, sql } = armarFiltros(filtros)
  const { rows } = await pool.query(
    `SELECT c.dictamen_fiscalizacion::text AS dictamen, count(*)::int AS total
       FROM cierre_subzona c
       JOIN servicio_diario s ON s.id_servicio = c.id_servicio
      WHERE true${sql}
      GROUP BY 1`,
    params
  )
  return rows
}

/* Solo actualiza si sigue PENDIENTE: nunca pisa un dictamen previo */
export const dictaminarCierre = async (id, dictamen, observacion, idUsuario) => {
  const { rows: [fila] } = await pool.query(
    `UPDATE cierre_subzona
        SET dictamen_fiscalizacion = $1::dictamen_fiscalizacion,
            observacion_fiscalizacion = $2,
            validado_por = $3
      WHERE id_cierre = $4
        AND dictamen_fiscalizacion = 'PENDIENTE'
  RETURNING id_cierre, estado::text AS estado,
            dictamen_fiscalizacion::text AS dictamen,
            observacion_fiscalizacion, validado_por`,
    [dictamen, observacion, idUsuario, id]
  )
  return fila ?? null
}

export const buscarDictamenActual = async (id) => {
  const { rows: [fila] } = await pool.query(
    `SELECT id_cierre, dictamen_fiscalizacion::text AS dictamen
       FROM cierre_subzona WHERE id_cierre = $1`,
    [id]
  )
  return fila ?? null
}

/* ═════════ INCIDENCIAS ═════════ */

const armarFiltrosInc = ({ desde, hasta, idRuta, tipo }) => {
  const params = []
  let sql = ''
  if (desde)  { params.push(desde);  sql += ` AND (i.reportado_en AT TIME ZONE 'America/Lima')::date >= $${params.length}::date` }
  if (hasta)  { params.push(hasta);  sql += ` AND (i.reportado_en AT TIME ZONE 'America/Lima')::date <= $${params.length}::date` }
  if (idRuta) { params.push(idRuta); sql += ` AND s.id_ruta = $${params.length}` }
  if (tipo)   { params.push(tipo);   sql += ` AND i.tipo_incidencia::text = $${params.length}` }
  return { params, sql }
}

export const listarIncidencias = async (filtros, estados, limite) => {
  const { params, sql } = armarFiltrosInc(filtros)
  let extra = sql
  if (estados) {
    params.push(estados)
    extra += ` AND i.estado_incidencia::text = ANY($${params.length}::text[])`
  }
  params.push(limite)

  const { rows } = await pool.query(
    `SELECT i.id_incidencia, i.id_servicio,
            i.tipo_incidencia::text AS tipo_incidencia,
            i.estado_incidencia::text AS estado,
            i.descripcion, i.accion_tomada,
            i.foto_evidencia_url AS foto_url,
            i.reportado_en,
            ST_Y(i.ubicacion_punto) AS lat, ST_X(i.ubicacion_punto) AS lng,
            to_char(s.fecha, 'YYYY-MM-DD') AS fecha_servicio,
            s.turno::text AS turno,
            r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
            ur.nombres_apellidos AS reportado_por_nombre,
            ua.nombres_apellidos AS atendido_por_nombre
       FROM incidencia_operativa i
       JOIN servicio_diario s ON s.id_servicio = i.id_servicio
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
  LEFT JOIN usuario ur ON ur.id_usuario = i.reportado_por
  LEFT JOIN usuario ua ON ua.id_usuario = i.atendido_por
      WHERE true${extra}
      ORDER BY i.reportado_en DESC
      LIMIT $${params.length}`,
    params
  )
  return rows
}

export const resumenIncidencias = async (filtros) => {
  const { params, sql } = armarFiltrosInc(filtros)
  const { rows } = await pool.query(
    `SELECT i.estado_incidencia::text AS estado, count(*)::int AS total
       FROM incidencia_operativa i
       JOIN servicio_diario s ON s.id_servicio = i.id_servicio
      WHERE true${sql}
      GROUP BY 1`,
    params
  )
  return rows
}

export const buscarIncidencia = async (id) => {
  const { rows: [fila] } = await pool.query(
    `SELECT id_incidencia, estado_incidencia::text AS estado
       FROM incidencia_operativa WHERE id_incidencia = $1`,
    [id]
  )
  return fila ?? null
}

/* Solo actualiza si el estado sigue siendo el que se leyó */
export const cambiarEstadoIncidencia = async (id, estadoPrevio, estadoNuevo, linea, idUsuario) => {
  const { rows: [fila] } = await pool.query(
    `UPDATE incidencia_operativa
        SET estado_incidencia = $1::estado_incidencia,
            atendido_por = $2,
            accion_tomada = CASE WHEN accion_tomada IS NULL OR accion_tomada = ''
                                 THEN $3::text
                                 ELSE accion_tomada || E'\n' || $3::text END
      WHERE id_incidencia = $4
        AND estado_incidencia = $5::estado_incidencia
  RETURNING id_incidencia, estado_incidencia::text AS estado,
            accion_tomada, atendido_por`,
    [estadoNuevo, idUsuario, linea, id, estadoPrevio]
  )
  return fila ?? null
}

/* ═════════ VALORACIONES ═════════ */

const armarFiltrosVal = ({ desde, hasta, idSubzona }) => {
  const params = []
  let sql = ''
  if (desde)     { params.push(desde);     sql += ` AND (v.fecha_hora AT TIME ZONE 'America/Lima')::date >= $${params.length}::date` }
  if (hasta)     { params.push(hasta);     sql += ` AND (v.fecha_hora AT TIME ZONE 'America/Lima')::date <= $${params.length}::date` }
  if (idSubzona) { params.push(idSubzona); sql += ` AND v.id_subzona = $${params.length}` }
  return { params, sql }
}

export const resumenValoraciones = async (filtros) => {
  const { params, sql } = armarFiltrosVal(filtros)
  const { rows: [fila] } = await pool.query(
    `SELECT count(*)::int AS total,
            COALESCE(round(avg(v.puntuacion)::numeric, 2), 0)::float AS promedio,
            (count(*) FILTER (WHERE v.puntuacion <= 2))::int AS bajas,
            (count(*) FILTER (WHERE v.ubicacion_verificada))::int AS verificadas,
            round((avg(v.puntuacion) FILTER (WHERE v.ubicacion_verificada))::numeric, 2)::float AS promedio_verificadas
       FROM valoracion_ciudadana v
      WHERE true${sql}`,
    params
  )
  return fila
}

export const valoracionesPorSubzona = async (filtros) => {
  const { params, sql } = armarFiltrosVal(filtros)
  const { rows } = await pool.query(
    `SELECT v.id_subzona,
            s.codigo AS subzona_codigo, s.nombre AS subzona_nombre,
            count(*)::int AS total,
            round(avg(v.puntuacion)::numeric, 2)::float AS promedio,
            (count(*) FILTER (WHERE v.puntuacion <= 2))::int AS bajas
       FROM valoracion_ciudadana v
  LEFT JOIN subzona s ON s.id_subzona = v.id_subzona
      WHERE true${sql}
      GROUP BY v.id_subzona, s.codigo, s.nombre
      ORDER BY promedio ASC, total DESC`,
    params
  )
  return rows
}

export const listarValoraciones = async (filtros, limite) => {
  const { params, sql } = armarFiltrosVal(filtros)
  params.push(limite)
  const { rows } = await pool.query(
    `SELECT v.id_valoracion, v.id_subzona, v.puntuacion, v.comentario,
            v.fecha_hora, v.ubicacion_verificada, v.distancia_m,
            s.codigo AS subzona_codigo, s.nombre AS subzona_nombre
       FROM valoracion_ciudadana v
  LEFT JOIN subzona s ON s.id_subzona = v.id_subzona
      WHERE true${sql}
      ORDER BY v.fecha_hora DESC
      LIMIT $${params.length}`,
    params
  )
  return rows
}
