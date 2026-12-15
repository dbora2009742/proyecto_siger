import pool from '../config/db.js' // ← ajusta si tu pool se importa distinto

export const transaccion = async (fn) => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const r = await fn(client)
    await client.query('COMMIT')
    return r
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}

/* Servicios finalizados que aún no tienen pesaje activo */
export const listarPendientes = async (dias) => {
  const { rows } = await pool.query(
    `SELECT s.id_servicio, s.fecha, s.turno, s.hora_fin,
            r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
            v.placa, v.codigo_interno, v.tara_kg, v.capacidad_m3
       FROM servicio_diario s
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta
       JOIN vehiculo v        ON v.id_vehiculo = s.id_vehiculo
      WHERE s.estado_servicio = 'FINALIZADO'
        AND s.fecha >= CURRENT_DATE - $1::int
        AND NOT EXISTS (
              SELECT 1 FROM registro_pesaje p
               WHERE p.id_servicio = s.id_servicio AND p.estado = 'REGISTRADO')
      ORDER BY s.hora_fin DESC NULLS LAST, s.id_servicio DESC`,
    [dias]
  )
  return rows
}

/* Bloquea el servicio durante la transacción para evitar doble pesaje */
export const bloquearServicio = async (client, idServicio) => {
  const { rows } = await client.query(
    `SELECT s.id_servicio, s.estado_servicio AS estado,
            v.tara_kg, v.capacidad_m3,
            EXISTS (SELECT 1 FROM registro_pesaje p
                     WHERE p.id_servicio = s.id_servicio AND p.estado = 'REGISTRADO') AS ya_pesado
       FROM servicio_diario s
       JOIN vehiculo v ON v.id_vehiculo = s.id_vehiculo
      WHERE s.id_servicio = $1
        FOR UPDATE OF s`,
    [idServicio]
  )
  return rows[0] ?? null
}

export const insertar = async (client, d) => {
  const { rows } = await client.query(
    `INSERT INTO registro_pesaje
       (id_servicio, registrado_por, nro_ticket, peso_bruto_kg, tara_kg,
        es_contingencia, motivo_contingencia, porcentaje_llenado, volumen_estimado_m3)
     VALUES ($1, $2,
        'PES-' || to_char(now() AT TIME ZONE 'America/Lima', 'YYYYMMDD') || '-' ||
        lpad(nextval('public.seq_ticket_pesaje')::text, 5, '0'),
        $3, $4, $5, $6, $7, $8)
     RETURNING id_pesaje, nro_ticket, id_servicio, peso_bruto_kg, tara_kg,
               peso_neto_kg, es_contingencia, estado, fecha_hora`,
    [d.idServicio, d.idUsuario, d.bruto, d.tara, d.contingencia,
     d.motivo, d.porcentaje, d.volumen]
  )
  return rows[0]
}

const SELECT_PESAJE = `
  SELECT p.id_pesaje, p.nro_ticket, p.fecha_hora, p.peso_bruto_kg, p.tara_kg,
         p.peso_neto_kg, p.es_contingencia, p.motivo_contingencia,
         p.porcentaje_llenado, p.volumen_estimado_m3, p.estado,
         p.motivo_anulacion, p.anulado_en,
         s.id_servicio, s.fecha, s.turno,
         r.id_ruta, r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
         v.placa, u.nombres_apellidos AS registrado_por
    FROM registro_pesaje p
    JOIN servicio_diario s ON s.id_servicio = p.id_servicio
    JOIN ruta_programada r ON r.id_ruta = s.id_ruta
    JOIN vehiculo v        ON v.id_vehiculo = s.id_vehiculo
    JOIN usuario u         ON u.id_usuario = p.registrado_por`

const construirFiltro = (f) => {
  const cond = []
  const params = []
  const add = (sql, valor) => { params.push(valor); cond.push(sql.replace('?', `$${params.length}`)) }
  if (f.desde)     add(`(p.fecha_hora AT TIME ZONE 'America/Lima')::date >= ?::date`, f.desde)
  if (f.hasta)     add(`(p.fecha_hora AT TIME ZONE 'America/Lima')::date <= ?::date`, f.hasta)
  if (f.idRuta)    add(`r.id_ruta = ?`, f.idRuta)
  if (f.estado)    add(`p.estado = ?::estado_pesaje`, f.estado)
  if (f.idUsuario) add(`p.registrado_por = ?`, f.idUsuario)
  return { where: cond.length ? `WHERE ${cond.join(' AND ')}` : '', params }
}

export const listar = async (f, limite, offset) => {
  const { where, params } = construirFiltro(f)
  const { rows } = await pool.query(
    `${SELECT_PESAJE} ${where}
      ORDER BY p.fecha_hora DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limite, offset]
  )
  return rows
}

export const totales = async (f) => {
  const { where, params } = construirFiltro(f)
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total_registros,
            count(*) FILTER (WHERE p.estado = 'REGISTRADO')::int AS pesajes_validos,
            count(*) FILTER (WHERE p.estado = 'ANULADO')::int AS anulados,
            COALESCE(SUM(p.peso_neto_kg) FILTER (WHERE p.estado = 'REGISTRADO'), 0)::bigint AS neto_kg
       FROM registro_pesaje p
       JOIN servicio_diario s ON s.id_servicio = p.id_servicio
       JOIN ruta_programada r ON r.id_ruta = s.id_ruta ${where}`,
    params
  )
  return rows[0]
}

export const anular = async (idPesaje, idUsuario, motivo) => {
  const { rows } = await pool.query(
    `UPDATE registro_pesaje
        SET estado = 'ANULADO', motivo_anulacion = $3,
            anulado_por = $2, anulado_en = now()
      WHERE id_pesaje = $1 AND estado = 'REGISTRADO'
      RETURNING id_pesaje, nro_ticket, estado, motivo_anulacion, anulado_en`,
    [idPesaje, idUsuario, motivo]
  )
  return rows[0] ?? null
}