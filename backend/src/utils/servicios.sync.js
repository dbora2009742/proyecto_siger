import pool from '../config/db.js'

export const LOCK_RUTAS = 7001
export const HORIZONTE_DIAS = 14

export class ErrorNegocio extends Error {
  constructor(status, mensaje) {
    super(mensaje)
    this.status = status
  }
}

// Ejecuta fn(client) en una transacción con el bloqueo global de rutas/servicios
export const transaccion = async (fn) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_RUTAS])
    const r = await fn(client)
    await client.query('COMMIT')
    return r
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

export const hoyLima = async (db = pool) => {
  const { rows: [{ hoy }] } = await db.query(
    `SELECT to_char((now() AT TIME ZONE 'America/Lima')::date, 'YYYY-MM-DD') AS hoy`
  )
  return hoy
}

/* Bloquea si hay un servicio EN_CURSO de esa ruta o de ese equipo */
export const exigirSinEnCurso = async (client, { idRuta = null, idEquipo = null }, accion = 'modificar') => {
  const { rows: [s] } = await client.query(
    `SELECT r.codigo, to_char(s.fecha, 'YYYY-MM-DD') AS fecha
       FROM servicio_diario s
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
      WHERE s.estado_servicio = 'EN_CURSO'
        AND (s.id_ruta = COALESCE($1::int, 0) OR s.id_equipo = COALESCE($2::int, 0))
      LIMIT 1`,
    [idRuta, idEquipo]
  )
  if (s)
    throw new ErrorNegocio(
      409,
      `No se puede ${accion}: la ruta ${s.codigo} tiene un servicio EN CURSO (${s.fecha}). Espera a que el responsable lo finalice.`
    )
}

/* Crea los servicios de los próximos días. No duplica ni revive fechas ya existentes
   (incluidas las canceladas). idRuta = null → todas las rutas activas */
export const generarServicios = async (client, idRuta = null) => {
  const hoy = await hoyLima(client)
  const { rowCount } = await client.query(
    `INSERT INTO servicio_diario
       (id_ruta, id_equipo, id_vehiculo, id_responsable, fecha, turno, estado_servicio)
     SELECT r.id_ruta, e.id_equipo, e.id_vehiculo, e.id_responsable, f.d, r.turno, 'PROGRAMADO'
       FROM ruta_programada r
       JOIN equipo_trabajo e ON e.id_equipo = r.id_equipo AND e.activo
      CROSS JOIN LATERAL (
            SELECT ($1::date + g)::date AS d FROM generate_series(0, $2::int - 1) g
      ) f
      WHERE r.activa
        AND ($3::int IS NULL OR r.id_ruta = $3::int)
        AND f.d >= r.fecha_inicio
        AND (r.fecha_fin IS NULL OR f.d <= r.fecha_fin)
        AND (ARRAY['LUN','MAR','MIE','JUE','VIE','SAB','DOM'])[extract(isodow FROM f.d)::int]
              = ANY(string_to_array(r.dias_semana, ','))
        AND NOT EXISTS (
              SELECT 1 FROM servicio_diario s WHERE s.id_ruta = r.id_ruta AND s.fecha = f.d
        )
     ON CONFLICT DO NOTHING`,
    [hoy, HORIZONTE_DIAS, idRuta]
  )
  return rowCount
}

/* Rehace los servicios futuros PROGRAMADO de una ruta según su plantilla actual.
   No toca pasados, en curso, finalizados ni cancelados. */
export const sincronizarRuta = async (client, idRuta) => {
  const hoy = await hoyLima(client)
  await client.query(
    `DELETE FROM servicio_diario s
      WHERE s.id_ruta = $1
        AND s.estado_servicio = 'PROGRAMADO'
        AND s.fecha >= $2::date
        AND NOT EXISTS (SELECT 1 FROM historial_telemetria x WHERE x.id_servicio = s.id_servicio)
        AND NOT EXISTS (SELECT 1 FROM cierre_subzona       x WHERE x.id_servicio = s.id_servicio)
        AND NOT EXISTS (SELECT 1 FROM incidencia_operativa x WHERE x.id_servicio = s.id_servicio)
        AND NOT EXISTS (SELECT 1 FROM registro_pesaje      x WHERE x.id_servicio = s.id_servicio)`,
    [idRuta, hoy]
  )
  return generarServicios(client, idRuta)
}

/* Útil cuando cambia el vehículo o responsable de un equipo */
export const sincronizarEquipo = async (client, idEquipo) => {
  const { rows } = await client.query(
    `SELECT id_ruta FROM ruta_programada WHERE id_equipo = $1 AND activa`, [idEquipo]
  )
  for (const r of rows) await sincronizarRuta(client, r.id_ruta)
}

/* Mantenimiento diario: cierra días pasados y genera el horizonte.
   Se ejecuta una sola vez por día (o forzado). */
let ultimoDia = null
export const asegurarMantenimiento = async (forzar = false) => {
  const hoy = await hoyLima()
  if (!forzar && ultimoDia === hoy) return { omitido: true }
  const r = await transaccion(async (client) => {
    const { rowCount: cerrados } = await client.query(
      `UPDATE servicio_diario SET estado_servicio = 'NO_EJECUTADO'
        WHERE estado_servicio = 'PROGRAMADO' AND fecha < $1::date`,
      [hoy]
    )
    const creados = await generarServicios(client, null)
    return { cerrados, creados }
  })
  ultimoDia = hoy
  return r
}
