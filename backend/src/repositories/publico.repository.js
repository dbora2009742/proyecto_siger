// Usa el mismo import del pool que en tus otros repositories
import pool from '../config/db.js'

export async function buscarTachoPorQr(codigoQr) {
  const { rows } = await pool.query(
    `SELECT t.id_tacho,
            t.codigo_visible,
            t.direccion_referencia,
            ST_Y(t.ubicacion_punto) AS lat,
            ST_X(t.ubicacion_punto) AS lng,
            s.id_subzona,
            s.codigo  AS subzona_codigo,
            s.nombre  AS subzona_nombre
       FROM public.tacho t
       JOIN public.subzona s ON s.id_subzona = t.id_subzona
      WHERE t.codigo_qr = $1
        AND t.activo = true
        AND s.estado = 'ACTIVA'`,
    [codigoQr],
  )
  return rows[0] ?? null
}

export async function listarServiciosHoy() {
  const { rows } = await pool.query(
    `SELECT sd.id_servicio,
            sd.turno,
            sd.estado_servicio,
            sd.hora_inicio,
            sd.hora_fin,
            r.nombre AS ruta_nombre,
            s.id_subzona,
            s.codigo,
            s.nombre,
            ST_AsGeoJSON(s.geometria_poligono)::json AS geojson,
            rs.orden_secuencia,
            cs.estado AS cierre_estado
       FROM public.servicio_diario sd
       JOIN public.ruta_programada r ON r.id_ruta = sd.id_ruta
       JOIN public.ruta_subzona rs   ON rs.id_ruta = sd.id_ruta
       JOIN public.subzona s         ON s.id_subzona = rs.id_subzona
                                    AND s.estado = 'ACTIVA'
  LEFT JOIN public.cierre_subzona cs ON cs.id_servicio = sd.id_servicio
                                    AND cs.id_subzona = s.id_subzona
      WHERE sd.fecha = (now() AT TIME ZONE 'America/Lima')::date
      ORDER BY sd.turno, sd.id_servicio, rs.orden_secuencia`,
  )
  return rows
}

/* ---------- Valoraciones ---------- */

export async function contarPorIpUltimaHora(ipHash) {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n
       FROM public.valoracion_ciudadana
      WHERE ip_hash = $1
        AND fecha_hora > now() - interval '1 hour'`,
    [ipHash],
  )
  return rows[0].n
}

export async function existeValoracionReciente(huellaHash, idSubzona, horas) {
  const { rows } = await pool.query(
    `SELECT 1
       FROM public.valoracion_ciudadana
      WHERE huella_hash = $1
        AND id_subzona = $2
        AND fecha_hora > now() - ($3 * interval '1 hour')
      LIMIT 1`,
    [huellaHash, idSubzona, horas],
  )
  return rows.length > 0
}

// Servicio de hoy que ya empezó (EN_CURSO o FINALIZADO) y pasa por la subzona
export async function buscarServicioCalificable(idSubzona) {
  const { rows } = await pool.query(
    `SELECT sd.id_servicio
       FROM public.servicio_diario sd
       JOIN public.ruta_subzona rs ON rs.id_ruta = sd.id_ruta
      WHERE rs.id_subzona = $1
        AND sd.fecha = (now() AT TIME ZONE 'America/Lima')::date
        AND sd.estado_servicio IN ('EN_CURSO', 'FINALIZADO')
      ORDER BY sd.hora_inicio DESC NULLS LAST, sd.id_servicio DESC
      LIMIT 1`,
    [idSubzona],
  )
  return rows[0]?.id_servicio ?? null
}

// Distancia en metros entre el ciudadano y el tacho
export async function calcularDistanciaM(idTacho, lat, lng) {
  const { rows } = await pool.query(
    `SELECT ST_Distance(
              t.ubicacion_punto::geography,
              ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography
            ) AS metros
       FROM public.tacho t
      WHERE t.id_tacho = $1`,
    [idTacho, lat, lng],
  )
  const m = rows[0]?.metros
  return m == null ? null : Math.round(Number(m))
}

export async function insertarValoracion(v) {
  const { rows } = await pool.query(
    `INSERT INTO public.valoracion_ciudadana
       (id_subzona, id_tacho, id_servicio, puntuacion, comentario,
        ip_hash, huella_hash, ubicacion, distancia_m, ubicacion_verificada)
     VALUES
       ($1, $2, $3, $4, $5, $6, $7,
        CASE WHEN $8::float8 IS NULL OR $9::float8 IS NULL THEN NULL
             ELSE ST_SetSRID(ST_MakePoint($9::float8, $8::float8), 4326) END,
        $10, $11)
     RETURNING id_valoracion`,
    [
      v.idSubzona, v.idTacho, v.idServicio, v.puntuacion, v.comentario,
      v.ipHash, v.huellaHash, v.lat, v.lng, v.distanciaM, v.verificada,
    ],
  )
  return rows[0].id_valoracion
}

/* Última posición de cada servicio en curso (señal de menos de 15 min).
   Solo lectura. No expone placa, conductor ni velocidad. */
export async function listarCamionesEnCurso() {
  const { rows } = await pool.query(
    `SELECT s.id_servicio,
            ST_Y(t.posicion_punto) AS lat,
            ST_X(t.posicion_punto) AS lng,
            FLOOR(EXTRACT(EPOCH FROM (now() - t.fecha_hora)))::int AS segundos
       FROM public.servicio_diario s
       JOIN LATERAL (
             SELECT h.posicion_punto, h.fecha_hora
               FROM public.historial_telemetria h
              WHERE h.id_servicio = s.id_servicio
              ORDER BY h.fecha_hora DESC
              LIMIT 1
            ) t ON true
      WHERE s.estado_servicio = 'EN_CURSO'
        AND t.fecha_hora > now() - interval '15 minutes'`,
  )
  return rows
}
