import pool from '../config/db.js'

/* Servicios de una fecha con avance, última señal e incidencias abiertas */
export const listarServiciosDia = async ({ fecha, turno, estado, idEquipo, idRuta }) => {
  const params = [fecha]
  let filtros = ''
  if (turno)    { params.push(turno);    filtros += ` AND s.turno = $${params.length}` }
  if (estado)   { params.push(estado);   filtros += ` AND s.estado_servicio = $${params.length}` }
  if (idEquipo) { params.push(idEquipo); filtros += ` AND s.id_equipo = $${params.length}` }
  if (idRuta)   { params.push(idRuta);   filtros += ` AND s.id_ruta = $${params.length}` }

  const { rows } = await pool.query(
    `SELECT s.id_servicio, s.id_ruta, s.turno::text AS turno,
            s.estado_servicio::text AS estado,
            to_char(s.fecha, 'YYYY-MM-DD') AS fecha,
            s.hora_inicio, s.hora_fin,
            r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
            e.nombre AS equipo_nombre, v.placa,
            u.nombres_apellidos AS responsable_nombre,
            ST_Y(s.ubicacion_actual) AS lat, ST_X(s.ubicacion_actual) AS lng,
            tel.ultima AS ultima_senal,
            CASE WHEN s.estado_servicio = 'EN_CURSO'
                 THEN FLOOR(EXTRACT(EPOCH FROM (now() - COALESCE(tel.ultima, s.hora_inicio))) / 60)::int
            END AS minutos_sin_senal,
            (SELECT COUNT(*)::int FROM ruta_subzona rs
              WHERE rs.id_ruta = s.id_ruta) AS subzonas_total,
            (SELECT COUNT(*)::int FROM cierre_subzona c
              WHERE c.id_servicio = s.id_servicio AND c.estado = 'CERRADA') AS subzonas_cerradas,
            (SELECT COUNT(*)::int FROM cierre_subzona c
              WHERE c.id_servicio = s.id_servicio AND c.estado = 'OMITIDA') AS subzonas_omitidas,
            (SELECT COUNT(*)::int FROM incidencia_operativa i
              WHERE i.id_servicio = s.id_servicio
                AND i.estado_incidencia IN ('ABIERTA', 'EN_ATENCION')) AS incidencias_abiertas
       FROM servicio_diario s
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
       JOIN equipo_trabajo  e ON e.id_equipo = s.id_equipo
       JOIN vehiculo        v ON v.id_vehiculo = s.id_vehiculo
       JOIN usuario         u ON u.id_usuario = s.id_responsable
  LEFT JOIN LATERAL (
            SELECT MAX(h.fecha_hora) AS ultima
              FROM historial_telemetria h WHERE h.id_servicio = s.id_servicio
            ) tel ON true
      WHERE s.fecha = $1::date${filtros}
      ORDER BY s.turno, r.codigo`,
    params
  )
  return rows
}

export const bloquearServicio = async (client, id) => {
  const { rows: [s] } = await client.query(
    `SELECT id_servicio, id_ruta, id_vehiculo, estado_servicio::text AS estado
       FROM servicio_diario WHERE id_servicio = $1 FOR UPDATE`,
    [id]
  )
  return s
}

/* Marca como OMITIDA toda subzona de la ruta sin cierre. Devuelve las afectadas */
export const omitirSubzonasPendientes = async (client, s, idAdmin, motivo) => {
  const { rows } = await client.query(
    `INSERT INTO cierre_subzona (id_servicio, id_subzona, estado, motivo_omision, cerrado_por)
     SELECT $1::int, rs.id_subzona, 'OMITIDA', $3::text, $4::int
       FROM ruta_subzona rs
      WHERE rs.id_ruta = $2::int
        AND NOT EXISTS (SELECT 1 FROM cierre_subzona c
                         WHERE c.id_servicio = $1::int AND c.id_subzona = rs.id_subzona)
     RETURNING id_subzona`,
    [s.id_servicio, s.id_ruta, motivo, idAdmin]
  )
  return rows
}

export const marcarFinalizado = async (client, id) => {
  const { rows: [act] } = await client.query(
    `UPDATE servicio_diario
        SET estado_servicio = 'FINALIZADO', hora_fin = now()
      WHERE id_servicio = $1
  RETURNING id_servicio, estado_servicio::text AS estado, hora_fin`,
    [id]
  )
  return act
}

export const liberarVehiculo = async (client, idVehiculo) => {
  await client.query(
    `UPDATE vehiculo SET estado_vehiculo = 'DISPONIBLE'
      WHERE id_vehiculo = $1 AND estado_vehiculo = 'EN_SERVICIO'
        AND NOT EXISTS (SELECT 1 FROM servicio_diario
                         WHERE id_vehiculo = $1 AND estado_servicio = 'EN_CURSO')`,
    [idVehiculo]
  )
}

/* Deja constancia auditable: incidencia OTRO ya cerrada */
export const registrarConstancia = async (client, idServicio, idAdmin, motivo, omitidas) => {
  await client.query(
    `INSERT INTO incidencia_operativa
       (id_servicio, reportado_por, atendido_por, tipo_incidencia,
        descripcion, estado_incidencia, accion_tomada)
     VALUES ($1, $2, $2, 'OTRO', $3, 'CERRADA', $4)`,
    [
      idServicio,
      idAdmin,
      `Finalización forzada por el administrador. Motivo: ${motivo}`,
      `Servicio finalizado por el administrador. Subzonas omitidas: ${omitidas}.`,
    ]
  )
}