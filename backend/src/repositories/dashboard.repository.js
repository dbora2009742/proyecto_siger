import pool from '../config/db.js'

const HOY_LIMA = `(now() AT TIME ZONE 'America/Lima')::date`

/* Servicios programados para hoy, contados por estado */
/* Servicios de hoy por estado, más los EN_CURSO de días anteriores (arrastrados) */
export const serviciosHoy = async () => {
  const { rows: [f] } = await pool.query(
    `SELECT count(*)::int AS total,
            (count(*) FILTER (WHERE estado_servicio::text = 'PROGRAMADO'))::int AS programados,
            (count(*) FILTER (WHERE estado_servicio::text = 'EN_CURSO'))::int AS en_curso,
            (count(*) FILTER (WHERE estado_servicio::text = 'EN_CURSO'
                                AND fecha < ${HOY_LIMA}))::int AS arrastrados,
            (count(*) FILTER (WHERE estado_servicio::text = 'FINALIZADO'))::int AS finalizados,
            (count(*) FILTER (WHERE estado_servicio::text IN ('CANCELADO', 'NO_EJECUTADO')))::int AS no_realizados
       FROM servicio_diario
      WHERE fecha = ${HOY_LIMA}
         OR estado_servicio::text = 'EN_CURSO'`
  )
  return f
}

/* Camiones en curso ahora, con minutos desde la última señal */
export const camionesActivos = async () => {
  const { rows } = await pool.query(
    `SELECT s.id_servicio, s.turno::text AS turno, s.hora_inicio,
            r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
            v.placa,
            ST_Y(s.ubicacion_actual) AS lat, ST_X(s.ubicacion_actual) AS lng,
            tel.ultima AS ultima_senal,
            FLOOR(EXTRACT(EPOCH FROM (now() - COALESCE(tel.ultima, s.hora_inicio))) / 60)::int AS minutos_sin_senal
       FROM servicio_diario s
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
       JOIN vehiculo        v ON v.id_vehiculo = s.id_vehiculo
  LEFT JOIN LATERAL (
            SELECT MAX(h.fecha_hora) AS ultima
              FROM historial_telemetria h WHERE h.id_servicio = s.id_servicio
            ) tel ON true
      WHERE s.estado_servicio::text = 'EN_CURSO'
      ORDER BY r.codigo
      LIMIT 20`
  )
  return rows
}

/* Neto de hoy y de los últimos 7 días (los días sin pesajes salen en 0) */
export const pesajesUltimosDias = async () => {
  const { rows } = await pool.query(
    `SELECT to_char(d.dia, 'YYYY-MM-DD') AS fecha,
            COALESCE(SUM(p.peso_neto_kg), 0)::float AS neto_kg,
            count(p.id_pesaje)::int AS tickets
       FROM (SELECT (${HOY_LIMA} - g) AS dia FROM generate_series(0, 6) g) d
  LEFT JOIN registro_pesaje p
         ON (p.fecha_hora AT TIME ZONE 'America/Lima')::date = d.dia
        AND p.estado::text = 'REGISTRADO'
      GROUP BY d.dia
      ORDER BY d.dia`
  )
  return rows
}

/* Conteo global de incidencias activas y últimas 5 */
export const incidenciasActivas = async () => {
  const { rows: [res] } = await pool.query(
    `SELECT (count(*) FILTER (WHERE estado_incidencia::text = 'ABIERTA'))::int AS abiertas,
            (count(*) FILTER (WHERE estado_incidencia::text = 'EN_ATENCION'))::int AS en_atencion
       FROM incidencia_operativa
      WHERE estado_incidencia::text IN ('ABIERTA', 'EN_ATENCION')`
  )
  const { rows: ultimas } = await pool.query(
    `SELECT i.id_incidencia, i.tipo_incidencia::text AS tipo_incidencia,
            i.estado_incidencia::text AS estado, i.reportado_en,
            r.codigo AS ruta_codigo, r.nombre AS ruta_nombre
       FROM incidencia_operativa i
       JOIN servicio_diario s ON s.id_servicio = i.id_servicio
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
      WHERE i.estado_incidencia::text IN ('ABIERTA', 'EN_ATENCION')
      ORDER BY i.reportado_en DESC
      LIMIT 5`
  )
  return { ...res, ultimas }
}

/* Cierres sin dictaminar: total y últimos 5 */
export const cierresPendientes = async () => {
  const { rows: [res] } = await pool.query(
    `SELECT count(*)::int AS total
       FROM cierre_subzona
      WHERE dictamen_fiscalizacion::text = 'PENDIENTE'`
  )
  const { rows: ultimos } = await pool.query(
    `SELECT c.id_cierre, c.estado::text AS estado, c.fecha_hora,
            to_char(s.fecha, 'YYYY-MM-DD') AS fecha,
            z.codigo AS subzona_codigo, z.nombre AS subzona_nombre,
            r.codigo AS ruta_codigo
       FROM cierre_subzona c
       JOIN servicio_diario s ON s.id_servicio = c.id_servicio
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
       JOIN subzona z         ON z.id_subzona = c.id_subzona
      WHERE c.dictamen_fiscalizacion::text = 'PENDIENTE'
      ORDER BY s.fecha DESC, c.fecha_hora DESC
      LIMIT 5`
  )
  return { total: res.total, ultimos }
}

/* Valoraciones del mes actual (hora de Lima) */
export const valoracionesMes = async () => {
  const { rows: [f] } = await pool.query(
    `SELECT count(*)::int AS total,
            round(avg(puntuacion)::numeric, 2)::float AS promedio,
            (count(*) FILTER (WHERE puntuacion <= 2))::int AS bajas,
            (count(*) FILTER (WHERE ubicacion_verificada))::int AS verificadas
       FROM valoracion_ciudadana
      WHERE (fecha_hora AT TIME ZONE 'America/Lima')::date >= date_trunc('month', ${HOY_LIMA})::date`
  )
  return f
}