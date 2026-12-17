import pool from '../config/db.js'
import {
  ErrorNegocio, transaccion, hoyLima, asegurarMantenimiento,
} from '../utils/servicios.sync.js'
import { borrarArchivo } from '../middlewares/upload.middleware.js'


const ESTADOS = ['PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO', 'NO_EJECUTADO']
const TURNOS = ['MAÑANA', 'TARDE', 'NOCHE']
const ESTADOS_TACHO = ['BUENO', 'DETERIORADO', 'DAÑADO', 'ROBADO']
const TIPOS_INCIDENCIA = ['FALLA_MECANICA', 'VIA_BLOQUEADA', 'TACHO_DAÑADO', 'ACCIDENTE', 'OTRO']
const MAX_DIAS_RANGO = 62

const texto = (v) => (v == null ? '' : String(v).trim())
const aEntero = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}
const fechaValida = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? d : null
}
const esAdmin = (req) => req.usuario.rol === 'ADMIN_FISCALIZADOR'

const responder = (res, status, mensaje) =>
  res.status(status).json({ ok: false, mensaje, message: mensaje })

const responderError = (res, err, etiqueta, fallback) => {
  if (err instanceof ErrorNegocio) return responder(res, err.status, err.message)
  console.error(`❌ servicios ${etiqueta}:`, err)
  responder(res, 500, process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`)
}

/* ══════════ ADMINISTRADOR ══════════ */

/* GET /api/servicios?desde=YYYY-MM-DD&hasta=YYYY-MM-DD[&turno&estado&id_equipo&id_ruta] */
export const getServicios = async (req, res) => {
  const desde = texto(req.query.desde)
  const hasta = texto(req.query.hasta)
  const d1 = fechaValida(desde)
  const d2 = fechaValida(hasta)
  if (!d1 || !d2) return responder(res, 400, 'Indica "desde" y "hasta" con formato AAAA-MM-DD.')
  if (d2 < d1) return responder(res, 400, 'La fecha final no puede ser anterior a la inicial.')
  if ((d2 - d1) / 86400000 + 1 > MAX_DIAS_RANGO)
    return responder(res, 400, `El rango máximo es de ${MAX_DIAS_RANGO} días.`)

  const turno = texto(req.query.turno).toUpperCase().replace('MANANA', 'MAÑANA')
  const estado = texto(req.query.estado).toUpperCase()
  if (turno && !TURNOS.includes(turno)) return responder(res, 400, 'Turno inválido.')
  if (estado && !ESTADOS.includes(estado)) return responder(res, 400, 'Estado inválido.')

  try {
    // Si falla el mantenimiento no debe tumbar el calendario
    await asegurarMantenimiento().catch((e) => console.error('❌ mantenimiento servicios:', e))

    const params = [desde, hasta]
    let query = `
      SELECT s.id_servicio, s.id_ruta, s.id_equipo, s.turno,
             s.estado_servicio AS estado,
             to_char(s.fecha, 'YYYY-MM-DD') AS fecha,
             s.hora_inicio, s.hora_fin,
             s.motivo_cancelacion, s.cancelado_en,
             r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
             e.nombre AS equipo_nombre,
             v.placa,
             u.nombres_apellidos AS responsable_nombre
        FROM servicio_diario s
        JOIN ruta_programada r ON r.id_ruta = s.id_ruta
        JOIN equipo_trabajo  e ON e.id_equipo = s.id_equipo
        JOIN vehiculo        v ON v.id_vehiculo = s.id_vehiculo
        JOIN usuario         u ON u.id_usuario = s.id_responsable
       WHERE s.fecha BETWEEN $1::date AND $2::date`
    if (turno) { params.push(turno); query += ` AND s.turno = $${params.length}` }
    if (estado) { params.push(estado); query += ` AND s.estado_servicio = $${params.length}` }
    const idEquipo = aEntero(req.query.id_equipo)
    if (idEquipo) { params.push(idEquipo); query += ` AND s.id_equipo = $${params.length}` }
    const idRuta = aEntero(req.query.id_ruta)
    if (idRuta) { params.push(idRuta); query += ` AND s.id_ruta = $${params.length}` }
    query += ` ORDER BY s.fecha, s.turno, r.codigo`

    const { rows } = await pool.query(query, params)
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'listar', 'Error al obtener servicios')
  }
}

/* POST /api/servicios/:id/cancelar   Body: { motivo } */
export const cancelarServicio = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  const motivo = texto(req.body?.motivo)
  if (motivo.length < 5) return responder(res, 400, 'Escribe un motivo de al menos 5 caracteres.')
  if (motivo.length > 300) return responder(res, 400, 'El motivo no puede superar 300 caracteres.')

  try {
    const r = await transaccion(async (client) => {
      const { rows: [s] } = await client.query(
        `SELECT estado_servicio, to_char(fecha, 'YYYY-MM-DD') AS fecha
           FROM servicio_diario WHERE id_servicio = $1 FOR UPDATE`, [id]
      )
      if (!s) throw new ErrorNegocio(404, 'Servicio no encontrado.')
      if (s.estado_servicio !== 'PROGRAMADO')
        throw new ErrorNegocio(
          409,
          s.estado_servicio === 'EN_CURSO'
            ? 'El servicio está en curso y no se puede cancelar.'
            : `Solo se cancelan servicios programados. Estado actual: ${s.estado_servicio}.`
        )
      const hoy = await hoyLima(client)
      if (s.fecha < hoy) throw new ErrorNegocio(409, 'No se puede cancelar un servicio de una fecha pasada.')

      const { rows: [act] } = await client.query(
        `UPDATE servicio_diario
            SET estado_servicio = 'CANCELADO', motivo_cancelacion = $1,
                cancelado_por = $2, cancelado_en = now()
          WHERE id_servicio = $3
      RETURNING id_servicio, estado_servicio AS estado`,
        [motivo, req.usuario.id_usuario, id]
      )
      return act
    })
    res.json({ ok: true, data: r })
  } catch (err) {
    responderError(res, err, 'cancelar', 'Error al cancelar el servicio')
  }
}

/* POST /api/servicios/generar  → fuerza el mantenimiento (útil para pruebas) */
export const generarServicios = async (req, res) => {
  try {
    const r = await asegurarMantenimiento(true)
    res.json({ ok: true, data: r })
  } catch (err) {
    responderError(res, err, 'generar', 'Error al generar servicios')
  }
}

/* ══════════ RESPONSABLE DE RUTA ══════════ */

/* GET /api/servicios/hoy
   Responsable: solo los suyos. Admin: todos. */
export const getServiciosHoy = async (req, res) => {
  try {
    await asegurarMantenimiento().catch((e) => console.error('❌ mantenimiento servicios:', e))
    const hoy = await hoyLima()
    const params = [hoy]
    let filtro = ''
    if (!esAdmin(req)) {
      params.push(req.usuario.id_usuario)
      filtro = ` AND s.id_responsable = $2`
    }
    const { rows } = await pool.query(
      `SELECT s.id_servicio, s.id_ruta, s.turno, s.estado_servicio AS estado,
              to_char(s.fecha, 'YYYY-MM-DD') AS fecha,
              s.hora_inicio, s.hora_fin, s.km_inicial, s.km_final, s.galones_combustible,
              s.motivo_cancelacion,
              r.codigo AS ruta_codigo, r.nombre AS ruta_nombre,
              e.nombre AS equipo_nombre, v.placa, v.tipo_vehiculo,
              u.nombres_apellidos AS responsable_nombre,
              COALESCE((
                SELECT json_agg(json_build_object(
                         'id_subzona', z.id_subzona, 'codigo', z.codigo,
                         'nombre', z.nombre, 'orden', rs.orden_secuencia
                       ) ORDER BY rs.orden_secuencia)
                  FROM ruta_subzona rs JOIN subzona z ON z.id_subzona = rs.id_subzona
                 WHERE rs.id_ruta = s.id_ruta
              ), '[]'::json) AS subzonas
         FROM servicio_diario s
         JOIN ruta_programada r ON r.id_ruta = s.id_ruta
         JOIN equipo_trabajo  e ON e.id_equipo = s.id_equipo
         JOIN vehiculo        v ON v.id_vehiculo = s.id_vehiculo
         JOIN usuario         u ON u.id_usuario = s.id_responsable
        WHERE s.fecha = $1::date${filtro}
        ORDER BY s.turno, r.codigo`,
      params
    )
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'hoy', 'Error al obtener los servicios de hoy')
  }
}

// Carga el servicio bloqueado y valida que el usuario pueda operarlo
const cargarServicioOperable = async (client, req, id) => {
  const { rows: [s] } = await client.query(
    `SELECT s.id_servicio, s.id_ruta, s.id_vehiculo, s.id_responsable, s.estado_servicio,
            s.km_inicial, to_char(s.fecha, 'YYYY-MM-DD') AS fecha,
            v.placa, v.estado_vehiculo
       FROM servicio_diario s JOIN vehiculo v ON v.id_vehiculo = s.id_vehiculo
      WHERE s.id_servicio = $1 FOR UPDATE OF s`,
    [id]
  )
  if (!s) throw new ErrorNegocio(404, 'Servicio no encontrado.')
  if (!esAdmin(req) && s.id_responsable !== req.usuario.id_usuario)
    throw new ErrorNegocio(403, 'Este servicio no está asignado a ti.')
  return s
}

// Subzonas de la ruta que aún no tienen cierre ni omisión
const contarPendientes = async (client, s) => {
  const { rows: [r] } = await client.query(
    `SELECT count(*)::int AS n
       FROM ruta_subzona rs
      WHERE rs.id_ruta = $1
        AND NOT EXISTS (SELECT 1 FROM cierre_subzona c
                         WHERE c.id_servicio = $2 AND c.id_subzona = rs.id_subzona)`,
    [s.id_ruta, s.id_servicio]
  )
  return r.n
}

const exigirEnCurso = (s) => {
  if (s.estado_servicio !== 'EN_CURSO')
    throw new ErrorNegocio(409, `El servicio debe estar en curso. Estado actual: ${s.estado_servicio}.`)
}

const exigirSubzonaDeRuta = async (client, s, idSubzona) => {
  const { rows } = await client.query(
    `SELECT 1 FROM ruta_subzona WHERE id_ruta = $1 AND id_subzona = $2`, [s.id_ruta, idSubzona]
  )
  if (!rows.length) throw new ErrorNegocio(404, 'Esa subzona no pertenece a la ruta de este servicio.')
}

const exigirSinCierre = async (client, s, idSubzona) => {
  const { rows } = await client.query(
    `SELECT estado FROM cierre_subzona WHERE id_servicio = $1 AND id_subzona = $2`,
    [s.id_servicio, idSubzona]
  )
  if (rows.length)
    throw new ErrorNegocio(409, `Esta subzona ya fue registrada como ${rows[0].estado}.`)
}

// URL de foto opcional (la subida del archivo se resuelve aparte)
const fotoOpcional = (v) => {
  const t = texto(v)
  if (!t) return null
  if (t.length > 500) throw new ErrorNegocio(400, 'La URL de la foto es demasiado larga.')
  if (!/^(https?:\/\/|\/)/i.test(t)) throw new ErrorNegocio(400, 'La URL de la foto no es válida.')
  return t
}

const kmValido = (v) => {
  if (v === '' || v == null) return null
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 && n <= 9999999 ? n : null
}

/* POST /api/servicios/:id/iniciar   Body: { km_inicial, lat?, lng? } */
export const iniciarServicio = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  const km = kmValido(req.body?.km_inicial)
  if (km === null) return responder(res, 400, 'Ingresa el kilometraje inicial (número entero, 0 o más).')
  const lat = Number(req.body?.lat)
  const lng = Number(req.body?.lng)
  const hayGps = Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

  try {
    const r = await transaccion(async (client) => {
      const s = await cargarServicioOperable(client, req, id)
      if (s.estado_servicio !== 'PROGRAMADO')
        throw new ErrorNegocio(409, `Solo se inicia un servicio programado. Estado actual: ${s.estado_servicio}.`)
      const hoy = await hoyLima(client)
      if (s.fecha !== hoy) throw new ErrorNegocio(409, 'Solo se puede iniciar un servicio de hoy.')
      if (['BAJA', 'EN_MANTENIMIENTO'].includes(s.estado_vehiculo))
        throw new ErrorNegocio(409, `El vehículo ${s.placa} está ${s.estado_vehiculo} y no puede salir a servicio.`)

      const { rows: [otro] } = await client.query(
        `SELECT 1 FROM servicio_diario
          WHERE estado_servicio = 'EN_CURSO' AND id_servicio <> $1
            AND (id_responsable = $2 OR id_vehiculo = $3) LIMIT 1`,
        [id, s.id_responsable, s.id_vehiculo]
      )
      if (otro)
        throw new ErrorNegocio(409, 'Ya hay otro servicio en curso con este responsable o vehículo. Finalízalo primero.')

      // El odómetro no retrocede: el km inicial no puede ser menor al último km final del vehículo.
      const { rows: [previo] } = await client.query(
        `SELECT km_final FROM servicio_diario
          WHERE id_vehiculo = $1 AND estado_servicio = 'FINALIZADO' AND km_final IS NOT NULL
       ORDER BY hora_fin DESC, id_servicio DESC LIMIT 1`,
        [s.id_vehiculo]
      )
      if (previo && km < previo.km_final)
        throw new ErrorNegocio(
          400,
          `El km inicial (${km}) no puede ser menor al último km registrado de este vehículo (${previo.km_final}).`
        )

      const { rows: [act] } = await client.query(
        `UPDATE servicio_diario
            SET estado_servicio = 'EN_CURSO', hora_inicio = now(), km_inicial = $1,
                ubicacion_actual = CASE WHEN $3::boolean
                                        THEN ST_SetSRID(ST_MakePoint($5::float8, $4::float8), 4326)
                                        ELSE ubicacion_actual END
          WHERE id_servicio = $2
      RETURNING id_servicio, estado_servicio AS estado, hora_inicio, km_inicial`,
        [km, id, hayGps, hayGps ? lat : 0, hayGps ? lng : 0]
      )
      await client.query(
        `UPDATE vehiculo SET estado_vehiculo = 'EN_SERVICIO' WHERE id_vehiculo = $1`, [s.id_vehiculo]
      )
      return act
    })
    res.json({ ok: true, data: r })
  } catch (err) {
    responderError(res, err, 'iniciar', 'Error al iniciar el servicio')
  }
}

/* GET /api/servicios/:id/subzonas
   Subzonas de la ruta, con su cierre (si existe) y sus tachos operativos. */
export const getSubzonasServicio = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  try {
    const { rows: [s] } = await pool.query(
      `SELECT id_servicio, id_ruta, id_responsable, estado_servicio AS estado
         FROM servicio_diario WHERE id_servicio = $1`, [id]
    )
    if (!s) return responder(res, 404, 'Servicio no encontrado.')
    if (!esAdmin(req) && s.id_responsable !== req.usuario.id_usuario)
      return responder(res, 403, 'Este servicio no está asignado a ti.')

    const { rows } = await pool.query(
      `SELECT z.id_subzona, z.codigo, z.nombre, rs.orden_secuencia AS orden,
              c.estado AS cierre_estado, c.fecha_hora AS cierre_en,
              c.observacion, c.motivo_omision, c.foto_evidencia_url AS foto_url,
              COALESCE((
                SELECT json_agg(json_build_object(
                         'id_tacho', t.id_tacho,
                         'codigo', t.codigo_visible,
                         'tipo', t.tipo_tacho,
                         'direccion', t.direccion_referencia,
                         'estado_fisico', COALESCE(a.estado_fisico, t.estado_fisico),
                         'vaciado', a.vaciado,
                         'motivo', a.motivo
                       ) ORDER BY t.codigo_visible)
                  FROM tacho t
             LEFT JOIN asistencia_tacho a
                    ON a.id_tacho = t.id_tacho AND a.id_servicio = $1
                 WHERE t.id_subzona = z.id_subzona AND t.activo
                   AND (t.estado_operativo = 'OPERATIVO' OR a.id_asistencia IS NOT NULL)
              ), '[]'::json) AS tachos
         FROM ruta_subzona rs
         JOIN subzona z ON z.id_subzona = rs.id_subzona
    LEFT JOIN cierre_subzona c ON c.id_servicio = $1 AND c.id_subzona = z.id_subzona
        WHERE rs.id_ruta = $2
        ORDER BY rs.orden_secuencia`,
      [id, s.id_ruta]
    )
    const pendientes = rows.filter((r) => !r.cierre_estado).length
    res.json({ ok: true, data: { estado: s.estado, pendientes, subzonas: rows } })
  } catch (err) {
    responderError(res, err, 'subzonas', 'Error al obtener las subzonas')
  }
}

/* POST /api/servicios/:id/subzonas/:idSubzona/cerrar
   Body: { tachos?: [{ id_tacho, vaciado?, estado_fisico?, motivo? }], observacion?, foto_url? }
   Solo se envían las NOVEDADES: el resto de tachos queda vaciado y en BUENO. */
export const cerrarSubzona = async (req, res) => {
  const id = aEntero(req.params.id)
  const idSub = aEntero(req.params.idSubzona)
  if (!id || !idSub) return responder(res, 400, 'ID inválido.')
  const novedades = Array.isArray(req.body?.tachos) ? req.body.tachos : []
  const observacion = texto(req.body?.observacion)
  if (observacion.length > 500) return responder(res, 400, 'La observación no puede superar 500 caracteres.')

  try {
    const r = await transaccion(async (client) => {
      const s = await cargarServicioOperable(client, req, id)
      exigirEnCurso(s)
      await exigirSubzonaDeRuta(client, s, idSub)
      await exigirSinCierre(client, s, idSub)
      const foto = fotoOpcional(req.body?.foto_url)

      const { rows: tachos } = await client.query(
        `SELECT id_tacho FROM tacho
          WHERE id_subzona = $1 AND activo AND estado_operativo = 'OPERATIVO'`, [idSub]
      )
      const validos = new Set(tachos.map((t) => t.id_tacho))

      // Novedades indexadas por tacho (la última gana)
      const mapa = new Map()
      for (const n of novedades) {
        const idT = aEntero(n?.id_tacho)
        if (!idT || !validos.has(idT))
          throw new ErrorNegocio(400, `El tacho ${n?.id_tacho} no pertenece a esta subzona o no está operativo.`)
        const estado = texto(n.estado_fisico).toUpperCase() || 'BUENO'
        if (!ESTADOS_TACHO.includes(estado))
          throw new ErrorNegocio(400, `Estado físico inválido: ${n.estado_fisico}.`)
        let vaciado = n.vaciado !== false
        if (estado === 'ROBADO') vaciado = false
        let motivo = texto(n.motivo).slice(0, 200) || null
        if (estado === 'ROBADO' && !motivo) motivo = 'Tacho robado'
        mapa.set(idT, { vaciado, estado, motivo })
      }

      const ids = []; const vac = []; const est = []; const mot = []
      for (const idT of validos) {
        const n = mapa.get(idT) || { vaciado: true, estado: 'BUENO', motivo: null }
        ids.push(idT); vac.push(n.vaciado); est.push(n.estado); mot.push(n.motivo)
      }

      if (ids.length) {
        await client.query(
          `INSERT INTO asistencia_tacho
             (id_servicio, id_subzona, id_tacho, vaciado, estado_fisico, motivo, registrado_por)
           SELECT $1, $2, x.id, x.v, x.e::estado_fisico_tacho, x.m, $3
             FROM unnest($4::int[], $5::bool[], $6::text[], $7::text[]) AS x(id, v, e, m)`,
          [id, idSub, req.usuario.id_usuario, ids, vac, est, mot]
        )
        await client.query(
          `UPDATE tacho t
              SET estado_fisico = x.e::estado_fisico_tacho,
                  ultimo_vaciado = CASE WHEN x.v THEN now() ELSE t.ultimo_vaciado END,
                  estado_operativo = CASE WHEN x.e = 'ROBADO'
                                          THEN 'FUERA_DE_SERVICIO'::estado_operativo_tacho
                                          ELSE t.estado_operativo END
             FROM unnest($1::int[], $2::bool[], $3::text[]) AS x(id, v, e)
            WHERE t.id_tacho = x.id`,
          [ids, vac, est]
        )
      }

      const { rows: [cierre] } = await client.query(
        `INSERT INTO cierre_subzona
           (id_servicio, id_subzona, estado, observacion, foto_evidencia_url, cerrado_por)
         VALUES ($1, $2, 'CERRADA', $3, $4, $5)
      RETURNING id_cierre, id_subzona, estado, fecha_hora`,
        [id, idSub, observacion || null, foto, req.usuario.id_usuario]
      )
      const pendientes = await contarPendientes(client, s)
      return {
        ...cierre,
        tachos_total: ids.length,
        tachos_vaciados: vac.filter(Boolean).length,
        tachos_con_novedad: est.filter((e, i) => e !== 'BUENO' || !vac[i]).length,
        pendientes,
      }
    })
    res.json({ ok: true, data: r })
  } catch (err) {
    responderError(res, err, 'cerrar subzona', 'Error al cerrar la subzona')
  }
}

/* POST /api/servicios/:id/subzonas/:idSubzona/omitir   Body: { motivo, foto_url? } */
export const omitirSubzona = async (req, res) => {
  const id = aEntero(req.params.id)
  const idSub = aEntero(req.params.idSubzona)
  if (!id || !idSub) return responder(res, 400, 'ID inválido.')
  const motivo = texto(req.body?.motivo)
  if (motivo.length < 5) return responder(res, 400, 'Explica el motivo (mínimo 5 caracteres).')
  if (motivo.length > 300) return responder(res, 400, 'El motivo no puede superar 300 caracteres.')

  try {
    const r = await transaccion(async (client) => {
      const s = await cargarServicioOperable(client, req, id)
      exigirEnCurso(s)
      await exigirSubzonaDeRuta(client, s, idSub)
      await exigirSinCierre(client, s, idSub)
      const foto = fotoOpcional(req.body?.foto_url)

      const { rows: [cierre] } = await client.query(
        `INSERT INTO cierre_subzona
           (id_servicio, id_subzona, estado, motivo_omision, foto_evidencia_url, cerrado_por)
         VALUES ($1, $2, 'OMITIDA', $3, $4, $5)
      RETURNING id_cierre, id_subzona, estado, fecha_hora`,
        [id, idSub, motivo, foto, req.usuario.id_usuario]
      )
      return { ...cierre, pendientes: await contarPendientes(client, s) }
    })
    res.json({ ok: true, data: r })
  } catch (err) {
    responderError(res, err, 'omitir subzona', 'Error al omitir la subzona')
  }
}

/* POST /api/servicios/:id/incidencias   (multipart/form-data)
   Campos: tipo_incidencia, descripcion, lat?, lng?   Archivo: foto? */
export const crearIncidencia = async (req, res) => {
  const rechazar = (status, mensaje) => {
    borrarArchivo(req.file)
    return responder(res, status, mensaje)
  }

  const id = aEntero(req.params.id)
  if (!id) return rechazar(400, 'ID inválido.')
  const tipo = texto(req.body?.tipo_incidencia).toUpperCase()
  if (!TIPOS_INCIDENCIA.includes(tipo)) return rechazar(400, 'Tipo de incidencia inválido.')
  const descripcion = texto(req.body?.descripcion)
  if (descripcion.length < 5) return rechazar(400, 'Describe lo ocurrido (mínimo 5 caracteres).')
  if (descripcion.length > 500) return rechazar(400, 'La descripción no puede superar 500 caracteres.')
  const lat = Number(req.body?.lat)
  const lng = Number(req.body?.lng)
  const hayGps = req.body?.lat != null && req.body?.lng != null
    && req.body.lat !== '' && req.body.lng !== ''
    && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

  try {
    const r = await transaccion(async (client) => {
      const s = await cargarServicioOperable(client, req, id)
      exigirEnCurso(s)
      const foto = req.file
        ? `/uploads/incidencias/${req.file.filename}`
        : fotoOpcional(req.body?.foto_url)
      // Sin GPS en el envío, se usa la última ubicación conocida del servicio
      const { rows: [inc] } = await client.query(
        `INSERT INTO incidencia_operativa
           (id_servicio, reportado_por, tipo_incidencia, descripcion, foto_evidencia_url, ubicacion_punto)
         SELECT $1, $2, $3::tipo_incidencia, $4, $5,
                CASE WHEN $6::boolean
                     THEN ST_SetSRID(ST_MakePoint($8::float8, $7::float8), 4326)
                     ELSE sd.ubicacion_actual END
           FROM servicio_diario sd WHERE sd.id_servicio = $1
      RETURNING id_incidencia, tipo_incidencia, estado_incidencia AS estado,
                foto_evidencia_url AS foto_url, reportado_en`,
        [id, req.usuario.id_usuario, tipo, descripcion, foto, hayGps, hayGps ? lat : 0, hayGps ? lng : 0]
      )
      return inc
    })
    res.status(201).json({ ok: true, data: r })
  } catch (err) {
    borrarArchivo(req.file)
    responderError(res, err, 'incidencia', 'Error al registrar la incidencia')
  }
}


/* GET /api/servicios/:id/incidencias */
/* GET /api/servicios/:id/incidencias */
export const getIncidenciasServicio = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  try {
    const { rows: [s] } = await pool.query(
      `SELECT id_responsable FROM servicio_diario WHERE id_servicio = $1`, [id]
    )
    if (!s) return responder(res, 404, 'Servicio no encontrado.')
    if (!esAdmin(req) && s.id_responsable !== req.usuario.id_usuario)
      return responder(res, 403, 'Este servicio no está asignado a ti.')
    const { rows } = await pool.query(
      `SELECT id_incidencia, tipo_incidencia, descripcion, foto_evidencia_url AS foto_url,
              estado_incidencia AS estado, accion_tomada, reportado_en,
              ST_Y(ubicacion_punto) AS lat, ST_X(ubicacion_punto) AS lng
         FROM incidencia_operativa WHERE id_servicio = $1 ORDER BY reportado_en DESC`, [id]
    )
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'incidencias', 'Error al obtener las incidencias')
  }
}


/* POST /api/servicios/:id/finalizar   Body: { km_final, galones_combustible } */
const KM_MAX_POR_SERVICIO = 500

export const finalizarServicio = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  const km = kmValido(req.body?.km_final)
  if (km === null) return responder(res, 400, 'Ingresa el kilometraje final (número entero, 0 o más).')
  const galones = Number(req.body?.galones_combustible)
  if (!Number.isFinite(galones) || galones <= 0 || galones > 9999)
    return responder(res, 400, 'Ingresa los galones de combustible (mayor que 0).')

  try {
    const r = await transaccion(async (client) => {
      const s = await cargarServicioOperable(client, req, id)
      if (s.estado_servicio !== 'EN_CURSO')
        throw new ErrorNegocio(409, `Solo se finaliza un servicio en curso. Estado actual: ${s.estado_servicio}.`)
      if (s.km_inicial != null) {
        if (km <= s.km_inicial)
          throw new ErrorNegocio(400, `El km final (${km}) debe ser mayor al inicial (${s.km_inicial}).`)
        if (km - s.km_inicial > KM_MAX_POR_SERVICIO)
          throw new ErrorNegocio(
            400,
            `El recorrido (${km - s.km_inicial} km) supera el máximo permitido de ${KM_MAX_POR_SERVICIO} km. Revisa el dato.`
          )
      }

      const pendientes = await contarPendientes(client, s)
      if (pendientes > 0)
        throw new ErrorNegocio(
          409,
          `Faltan ${pendientes} subzona${pendientes === 1 ? '' : 's'} por cerrar u omitir antes de finalizar.`
        )

      const { rows: [act] } = await client.query(
        `UPDATE servicio_diario
            SET estado_servicio = 'FINALIZADO', hora_fin = now(),
                km_final = $1, galones_combustible = $2
          WHERE id_servicio = $3
      RETURNING id_servicio, estado_servicio AS estado, hora_fin, km_final, galones_combustible`,
        [km, galones, id]
      )
      await client.query(
        `UPDATE vehiculo SET estado_vehiculo = 'DISPONIBLE'
          WHERE id_vehiculo = $1 AND estado_vehiculo = 'EN_SERVICIO'
            AND NOT EXISTS (SELECT 1 FROM servicio_diario
                             WHERE id_vehiculo = $1 AND estado_servicio = 'EN_CURSO')`,
        [s.id_vehiculo]
      )
      return act
    })
    res.json({ ok: true, data: r })
  } catch (err) {
    responderError(res, err, 'finalizar', 'Error al finalizar el servicio')
  }
}

/* POST /api/servicios/:id/ubicacion   Body: { lat, lng, velocidad_kmh? }
   Actualiza el mapa en vivo en cada envío y guarda un punto en el historial
   como máximo cada 30 s. Sin transacción: se llama cada pocos segundos. */
export const enviarUbicacion = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  const lat = Number(req.body?.lat)
  const lng = Number(req.body?.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
    return responder(res, 400, 'Coordenadas inválidas.')

  // Velocidad opcional (km/h); si no es razonable se guarda como nula
  const vel = req.body?.velocidad_kmh == null ? NaN : Number(req.body.velocidad_kmh)
  const velocidad = Number.isFinite(vel) && vel >= 0 && vel <= 200 ? Math.round(vel * 10) / 10 : null

  try {
    const { rowCount } = await pool.query(
      `UPDATE servicio_diario
          SET ubicacion_actual = ST_SetSRID(ST_MakePoint($1::float8, $2::float8), 4326)
        WHERE id_servicio = $3 AND id_responsable = $4 AND estado_servicio = 'EN_CURSO'`,
      [lng, lat, id, req.usuario.id_usuario]
    )
    if (!rowCount)
      return responder(res, 409, 'El servicio no está en curso o no te pertenece. Se detuvo el rastreo.')

    // Un fallo en el historial no debe cortar el rastreo en vivo
    await pool.query(
      `INSERT INTO historial_telemetria (id_servicio, posicion_punto, velocidad_kmh)
       SELECT $1::int, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326), $4::numeric
        WHERE NOT EXISTS (
          SELECT 1 FROM historial_telemetria
           WHERE id_servicio = $1::int AND fecha_hora > now() - interval '30 seconds')`,
      [id, lng, lat, velocidad]
    ).catch((e) => console.error('❌ telemetría:', e.message))

    res.json({ ok: true })
  } catch (err) {
    responderError(res, err, 'ubicacion', 'Error al registrar la ubicación')
  }
}
/* GET /api/servicios/:id/recorrido
   Todo lo necesario para dibujar el mapa: posición actual, recorrido GPS,
   subzonas (polígonos), tachos e incidencias con coordenadas. */
export const getRecorridoServicio = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  try {
    const { rows: [s] } = await pool.query(
      `SELECT id_servicio, id_ruta, id_responsable, estado_servicio AS estado,
              ST_Y(ubicacion_actual) AS lat, ST_X(ubicacion_actual) AS lng
         FROM servicio_diario WHERE id_servicio = $1`, [id]
    )
    if (!s) return responder(res, 404, 'Servicio no encontrado.')
    if (!esAdmin(req) && s.id_responsable !== req.usuario.id_usuario)
      return responder(res, 403, 'Este servicio no está asignado a ti.')

    const [puntos, subzonas, tachos, incidencias] = await Promise.all([
      pool.query(
        `SELECT ST_Y(posicion_punto) AS lat, ST_X(posicion_punto) AS lng,
                velocidad_kmh, fecha_hora
           FROM historial_telemetria
          WHERE id_servicio = $1 ORDER BY fecha_hora LIMIT 3000`, [id]
      ),
      pool.query(
        `SELECT z.id_subzona, z.codigo, z.nombre, rs.orden_secuencia AS orden,
                c.estado::text AS cierre_estado,
                ST_AsGeoJSON(z.geometria_poligono)::json AS geojson
           FROM ruta_subzona rs
           JOIN subzona z ON z.id_subzona = rs.id_subzona
      LEFT JOIN cierre_subzona c ON c.id_servicio = $1 AND c.id_subzona = z.id_subzona
          WHERE rs.id_ruta = $2
          ORDER BY rs.orden_secuencia`, [id, s.id_ruta]
      ),
      pool.query(
        `SELECT t.id_tacho, t.codigo_visible AS codigo, t.id_subzona,
                COALESCE(a.estado_fisico, t.estado_fisico)::text AS estado_fisico,
                a.vaciado,
                ST_Y(t.ubicacion_punto) AS lat, ST_X(t.ubicacion_punto) AS lng
           FROM tacho t
           JOIN ruta_subzona rs ON rs.id_subzona = t.id_subzona AND rs.id_ruta = $2
      LEFT JOIN asistencia_tacho a ON a.id_tacho = t.id_tacho AND a.id_servicio = $1
          WHERE t.activo AND t.ubicacion_punto IS NOT NULL
            AND (t.estado_operativo = 'OPERATIVO' OR a.id_asistencia IS NOT NULL)`,
        [id, s.id_ruta]
      ),
      pool.query(
        `SELECT id_incidencia, tipo_incidencia::text AS tipo_incidencia, descripcion,
                estado_incidencia::text AS estado, reportado_en,
                ST_Y(ubicacion_punto) AS lat, ST_X(ubicacion_punto) AS lng
           FROM incidencia_operativa
          WHERE id_servicio = $1 AND ubicacion_punto IS NOT NULL
          ORDER BY reportado_en`, [id]
      ),
    ])

    res.json({
      ok: true,
      data: {
        estado: s.estado,
        posicion: s.lat != null && s.lng != null ? { lat: s.lat, lng: s.lng } : null,
        puntos: puntos.rows,
        subzonas: subzonas.rows,
        tachos: tachos.rows,
        incidencias: incidencias.rows,
      },
    })
  } catch (err) {
    responderError(res, err, 'recorrido', 'Error al obtener el recorrido')
  }
}
