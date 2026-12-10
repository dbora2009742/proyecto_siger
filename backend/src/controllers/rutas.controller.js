import pool from '../config/db.js'
import {
  ErrorNegocio, transaccion, exigirSinEnCurso, generarServicios, sincronizarRuta,
} from '../utils/servicios.sync.js'

const TURNOS_VALIDOS = ['MAÑANA', 'TARDE', 'NOCHE']
const ORDEN_DIAS = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM']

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
  '23505': [409, 'Ya existe una ruta con ese código.'],
  '23503': [409, 'El equipo o la subzona indicada no existe.'],
  '23514': [400, 'Algún valor no cumple las reglas de la base de datos (días o fechas).'],
  '22001': [400, 'Algún texto excede la longitud permitida.'],
  '22007': [400, 'Una fecha no tiene un formato válido.'],
  '22008': [400, 'Una fecha no tiene un formato válido.'],
  '22P02': [400, 'Alguno de los valores enviados no es válido.'],
  '23502': [400, 'Falta un campo obligatorio.'],
}

const responderError = (res, err, etiqueta, fallback) => {
  if (err instanceof ErrorNegocio) return responder(res, err.status, err.message)
  console.error(`❌ rutas ${etiqueta}:`, err)
  const conocido = ERRORES_BD[err.code]
  if (conocido) return responder(res, conocido[0], conocido[1])
  responder(
    res, 500,
    process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`
  )
}

// Acepta MAÑANA o MANANA (sin Ñ) y devuelve el valor del enum
const normalizarTurno = (v) => {
  const t = texto(v).toUpperCase()
  return t === 'MANANA' ? 'MAÑANA' : t
}

// Acepta "LUN,MAR" o "LUNES,MARTES" (o un arreglo). Devuelve arreglo ordenado o null
const normalizarDias = (v) => {
  const lista = Array.isArray(v) ? v : texto(v).split(',')
  const set = new Set()
  for (const d of lista) {
    const k = texto(d).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 3)
    if (!ORDEN_DIAS.includes(k)) return null
    set.add(k)
  }
  return set.size ? ORDEN_DIAS.filter((d) => set.has(d)) : null
}

// '' / null / undefined -> { ok, valor: null }. Valida YYYY-MM-DD real
const leerFecha = (v) => {
  if (v == null || v === '') return { ok: true, valor: null }
  const s = texto(v).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return { ok: false }
  const d = new Date(`${s}T00:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return { ok: false }
  return { ok: true, valor: s }
}

// Lee y valida el body. Devuelve { error } o { datos }
const leerRuta = (b) => {
  const nombre = texto(b.nombre)
  const codigo = texto(b.codigo).toUpperCase()
  const turno = normalizarTurno(b.turno)
  const dias = normalizarDias(b.dias_semana)
  const idEquipo = aEntero(b.id_equipo)

  if (!nombre) return { error: 'El nombre de la ruta es obligatorio.' }
  if (nombre.length > 100) return { error: 'El nombre no puede superar 100 caracteres.' }
  if (!codigo) return { error: 'El código es obligatorio.' }
  if (codigo.length > 20) return { error: 'El código no puede superar 20 caracteres.' }
  if (!TURNOS_VALIDOS.includes(turno))
    return { error: `Turno inválido. Permitidos: ${TURNOS_VALIDOS.join(', ')}.` }
  if (!dias) return { error: 'Selecciona al menos un día válido de la semana.' }
  if (!idEquipo) return { error: 'Selecciona un equipo de trabajo.' }

  const fi = leerFecha(b.fecha_inicio)
  const ff = leerFecha(b.fecha_fin)
  if (!fi.ok) return { error: 'La fecha de inicio no es válida (AAAA-MM-DD).' }
  if (!ff.ok) return { error: 'La fecha de fin no es válida (AAAA-MM-DD).' }

  // subzonas: undefined = no tocar (en edición). Arreglo = reemplazar
  let ids
  if (b.subzonas !== undefined) {
    if (!Array.isArray(b.subzonas)) return { error: 'El campo subzonas debe ser una lista.' }
    const items = b.subzonas.map((sz, i) => ({
      id: aEntero(sz?.id_subzona),
      orden: Number(sz?.orden_secuencia) || i + 1,
    }))
    if (items.some((x) => x.id === null)) return { error: 'La lista de subzonas contiene IDs inválidos.' }
    items.sort((a, c) => a.orden - c.orden)
    ids = items.map((x) => x.id)
    if (new Set(ids).size !== ids.length) return { error: 'Hay subzonas repetidas.' }
  }

  return {
    datos: {
      nombre, codigo, turno, dias, idEquipo,
      fi: fi.valor,
      ff: ff.valor,
      ffEnviada: Object.prototype.hasOwnProperty.call(b, 'fecha_fin'),
      ids,
    },
  }
}

/* ── reglas de negocio (lanzan ErrorNegocio) ── */
const exigirEquipoExiste = async (client, idEquipo) => {
  const { rows: [eq] } = await client.query(
    `SELECT nombre, activo FROM equipo_trabajo WHERE id_equipo = $1`, [idEquipo]
  )
  if (!eq) throw new ErrorNegocio(404, 'El equipo seleccionado no existe.')
  return eq
}

// Reglas para una ruta ACTIVA: equipo vigente, sin cruce de turno+día y subzonas libres
const validarReglas = async (client, r) => {
  const eq = await exigirEquipoExiste(client, r.idEquipo)
  if (!eq.activo)
    throw new ErrorNegocio(409, `El equipo "${eq.nombre}" está inhabilitado. Elige otro o reactívalo.`)

  // 1) El equipo no puede tener dos rutas activas en el mismo turno y día (con vigencias cruzadas)
  const { rows: otras } = await client.query(
    `SELECT codigo, nombre, dias_semana
       FROM ruta_programada
      WHERE activa
        AND id_equipo = $1
        AND turno = $2
        AND id_ruta <> $3
        AND fecha_inicio <= COALESCE($5::date, 'infinity'::date)
        AND COALESCE(fecha_fin, 'infinity'::date) >= $4::date`,
    [r.idEquipo, r.turno, r.idRuta ?? 0, r.fi, r.ff]
  )
  for (const o of otras) {
    const comunes = o.dias_semana.split(',').filter((d) => r.dias.includes(d))
    if (comunes.length)
      throw new ErrorNegocio(
        409,
        `El equipo "${eq.nombre}" ya tiene la ruta ${o.codigo} (${o.nombre}) en el turno ${r.turno} los días ${comunes.join(', ')}. Cambia el turno, los días o el equipo.`
      )
  }

  // 2) Subzonas: existen, están ACTIVAS y no pertenecen a otra ruta activa
  const ids = r.idsSubzonas
  if (ids.length) {
    const { rows: sz } = await client.query(
      `SELECT id_subzona, codigo, nombre, estado FROM subzona WHERE id_subzona = ANY($1::int[])`, [ids]
    )
    if (sz.length !== ids.length)
      throw new ErrorNegocio(404, 'Alguna subzona seleccionada no existe.')
    const inactiva = sz.find((s) => s.estado !== 'ACTIVA')
    if (inactiva)
      throw new ErrorNegocio(409, `La subzona ${inactiva.codigo} (${inactiva.nombre}) está inactiva. Quítala de la ruta.`)

    const { rows: ocupadas } = await client.query(
      `SELECT s.codigo AS sub_codigo, s.nombre AS sub_nombre, r.codigo, r.nombre
         FROM ruta_subzona rs
         JOIN ruta_programada r ON r.id_ruta = rs.id_ruta
         JOIN subzona s ON s.id_subzona = rs.id_subzona
        WHERE rs.id_subzona = ANY($1::int[])
          AND r.activa
          AND (r.fecha_fin IS NULL OR r.fecha_fin >= (now() AT TIME ZONE 'America/Lima')::date)
          AND r.id_ruta <> $2`,
      [ids, r.idRuta ?? 0]
    )
    if (ocupadas.length) {
      const o = ocupadas[0]
      const extra = ocupadas.length > 1 ? ` (y ${ocupadas.length - 1} más)` : ''
      throw new ErrorNegocio(
        409,
        `La subzona ${o.sub_codigo} (${o.sub_nombre}) ya está en la ruta activa ${o.codigo} (${o.nombre})${extra}. Una subzona solo puede estar en una ruta activa.`
      )
    }
  }
}

const insertarSubzonas = (client, idRuta, ids) =>
  ids.length
    ? client.query(
        `INSERT INTO ruta_subzona (id_ruta, id_subzona, orden_secuencia)
         SELECT $1, t.id, t.ord
           FROM unnest($2::int[]) WITH ORDINALITY AS t(id, ord)`,
        [idRuta, ids]
      )
    : Promise.resolve()

/* ══════════════════════════════════════════════════════════
   GET /api/rutas
══════════════════════════════════════════════════════════ */
export const getRutas = async (req, res) => {
  try {
    const activa = texto(req.query.activa)
    const turno = normalizarTurno(req.query.turno)
    const buscar = texto(req.query.buscar).slice(0, 50)

    if (turno && !TURNOS_VALIDOS.includes(turno))
      return responder(res, 400, `Turno inválido. Permitidos: ${TURNOS_VALIDOS.join(', ')}.`)

    let query = `
      SELECT
        r.id_ruta, r.codigo, r.nombre, r.turno, r.dias_semana, r.activa,
        to_char(r.fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
        to_char(r.fecha_fin,    'YYYY-MM-DD') AS fecha_fin,
        e.id_equipo,
        e.nombre            AS equipo_nombre,
        e.activo            AS equipo_activo,
        u.nombres_apellidos AS responsable_nombre,
        v.placa,
        v.tipo_vehiculo,
        COUNT(rs.id_subzona)::int AS total_subzonas,
        EXISTS (
          SELECT 1 FROM servicio_diario sd
           WHERE sd.id_ruta = r.id_ruta AND sd.estado_servicio = 'EN_CURSO'
        ) AS en_curso
      FROM ruta_programada r
      JOIN equipo_trabajo e ON e.id_equipo   = r.id_equipo
      JOIN usuario        u ON u.id_usuario  = e.id_responsable
      JOIN vehiculo       v ON v.id_vehiculo = e.id_vehiculo
      LEFT JOIN ruta_subzona rs ON rs.id_ruta = r.id_ruta
      WHERE 1=1
    `
    const params = []

    if (activa === 'true' || activa === 'false') {
      params.push(activa === 'true')
      query += ` AND r.activa = $${params.length}`
    }
    if (turno) {
      params.push(turno)
      query += ` AND r.turno = $${params.length}`
    }
    if (buscar) {
      params.push(`%${escaparLike(buscar)}%`)
      query += ` AND (
        r.nombre ILIKE $${params.length} OR
        r.codigo ILIKE $${params.length} OR
        e.nombre ILIKE $${params.length}
      )`
    }

    query += ` GROUP BY r.id_ruta, e.id_equipo, u.nombres_apellidos, v.placa, v.tipo_vehiculo
               ORDER BY r.id_ruta ASC`

    const { rows } = await pool.query(query, params)
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'listar', 'Error al obtener rutas')
  }
}

/* ══════════════════════════════════════════════════════════
   GET /api/rutas/resumen
══════════════════════════════════════════════════════════ */
export const getResumenRutas = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*)::int                                      AS total,
        COUNT(*) FILTER (WHERE activa)::int                AS activas,
        COUNT(*) FILTER (WHERE turno = 'MAÑANA')::int      AS manana,
        COUNT(*) FILTER (WHERE turno = 'TARDE')::int       AS tarde,
        COUNT(*) FILTER (WHERE turno = 'NOCHE')::int       AS noche
      FROM ruta_programada
    `)
    res.json({ ok: true, data: rows[0] })
  } catch (err) {
    responderError(res, err, 'resumen', 'Error al obtener resumen')
  }
}

/* ══════════════════════════════════════════════════════════
   GET /api/rutas/subzonas-disponibles?incluir_ruta=ID
   Subzonas ACTIVAS que no están en otra ruta activa y vigente.
   Al editar, incluye las de la propia ruta.
══════════════════════════════════════════════════════════ */
export const getSubzonasDisponibles = async (req, res) => {
  try {
    const incluirRuta = aEntero(req.query.incluir_ruta) ?? 0
    const { rows } = await pool.query(
      `SELECT s.id_subzona, s.codigo, s.nombre, z.nombre AS zona_nombre
         FROM subzona s
         JOIN zona_macro z ON z.id_zona_macro = s.id_zona_macro
        WHERE s.estado = 'ACTIVA'
          AND NOT EXISTS (
            SELECT 1
              FROM ruta_subzona rs
              JOIN ruta_programada r ON r.id_ruta = rs.id_ruta
             WHERE rs.id_subzona = s.id_subzona
               AND r.activa
               AND (r.fecha_fin IS NULL OR r.fecha_fin >= (now() AT TIME ZONE 'America/Lima')::date)
               AND r.id_ruta <> $1::int
          )
        ORDER BY s.codigo ASC`,
      [incluirRuta]
    )
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'subzonas-disponibles', 'Error al obtener subzonas disponibles')
  }
}

/* ══════════════════════════════════════════════════════════
   POST /api/rutas
   Body: nombre, codigo, turno, dias_semana, id_equipo,
         fecha_inicio?, fecha_fin?, subzonas[{id_subzona, orden_secuencia}]
   Genera los servicios de los próximos días.
══════════════════════════════════════════════════════════ */
export const crearRuta = async (req, res) => {
  const { error, datos } = leerRuta(req.body)
  if (error) return responder(res, 400, error)

  try {
    const nueva = await transaccion(async (client) => {
      const { rows: [{ hoy }] } = await client.query(
        `SELECT to_char((now() AT TIME ZONE 'America/Lima')::date, 'YYYY-MM-DD') AS hoy`
      )
      const fi = datos.fi ?? hoy
      if (datos.ff && datos.ff < fi)
        throw new ErrorNegocio(400, 'La fecha de fin no puede ser anterior a la fecha de inicio.')

      const { rows: [dup] } = await client.query(
        `SELECT id_ruta FROM ruta_programada WHERE codigo = $1`, [datos.codigo]
      )
      if (dup) throw new ErrorNegocio(409, `Ya existe una ruta con el código ${datos.codigo}.`)

      const ids = datos.ids ?? []
      await validarReglas(client, {
        idRuta: null, idEquipo: datos.idEquipo, turno: datos.turno,
        dias: datos.dias, fi, ff: datos.ff, idsSubzonas: ids,
      })

      const { rows: [ruta] } = await client.query(
        `INSERT INTO ruta_programada
           (nombre, codigo, turno, dias_semana, id_equipo, creado_por, activa, fecha_inicio, fecha_fin)
         VALUES ($1, $2, $3, $4, $5, $6, true, $7::date, $8::date)
         RETURNING id_ruta, codigo, nombre, turno, dias_semana, id_equipo, activa`,
        [datos.nombre, datos.codigo, datos.turno, datos.dias.join(','),
         datos.idEquipo, req.usuario.id_usuario, fi, datos.ff]
      )
      await insertarSubzonas(client, ruta.id_ruta, ids)
      await generarServicios(client, ruta.id_ruta)
      return ruta
    })

    res.status(201).json({ ok: true, data: nueva })
  } catch (err) {
    responderError(res, err, 'crear', 'Error al crear ruta')
  }
}

/* ══════════════════════════════════════════════════════════
   PUT /api/rutas/:id
   Si "subzonas" no se envía, se conservan las actuales.
   Bloquea si hay un servicio EN_CURSO y re-sincroniza los futuros.
══════════════════════════════════════════════════════════ */
export const editarRuta = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')

  const { error, datos } = leerRuta(req.body)
  if (error) return responder(res, 400, error)

  try {
    const editada = await transaccion(async (client) => {
      const { rows: [actual] } = await client.query(
        `SELECT activa,
                to_char(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                to_char(fecha_fin,    'YYYY-MM-DD') AS fecha_fin
           FROM ruta_programada WHERE id_ruta = $1 FOR UPDATE`,
        [id]
      )
      if (!actual) throw new ErrorNegocio(404, 'Ruta no encontrada.')

      await exigirSinEnCurso(client, { idRuta: id }, 'editar la ruta')

      const fi = datos.fi ?? actual.fecha_inicio
      const ff = datos.ffEnviada ? datos.ff : actual.fecha_fin
      if (ff && ff < fi)
        throw new ErrorNegocio(400, 'La fecha de fin no puede ser anterior a la fecha de inicio.')

      const { rows: [dup] } = await client.query(
        `SELECT id_ruta FROM ruta_programada WHERE codigo = $1 AND id_ruta <> $2`,
        [datos.codigo, id]
      )
      if (dup) throw new ErrorNegocio(409, `Ya existe otra ruta con el código ${datos.codigo}.`)

      let ids = datos.ids
      if (ids === undefined) {
        const { rows } = await client.query(
          `SELECT id_subzona FROM ruta_subzona WHERE id_ruta = $1 ORDER BY orden_secuencia`, [id]
        )
        ids = rows.map((x) => x.id_subzona)
      }

      // Una ruta inactiva se edita libremente; las reglas se revisan al reactivarla
      if (actual.activa) {
        await validarReglas(client, {
          idRuta: id, idEquipo: datos.idEquipo, turno: datos.turno,
          dias: datos.dias, fi, ff, idsSubzonas: ids,
        })
      } else {
        await exigirEquipoExiste(client, datos.idEquipo)
      }

      const { rows: [ruta] } = await client.query(
        `UPDATE ruta_programada
            SET nombre = $1, codigo = $2, turno = $3, dias_semana = $4,
                id_equipo = $5, fecha_inicio = $6::date, fecha_fin = $7::date
          WHERE id_ruta = $8
      RETURNING id_ruta, codigo, nombre, turno, dias_semana, id_equipo, activa`,
        [datos.nombre, datos.codigo, datos.turno, datos.dias.join(','),
         datos.idEquipo, fi, ff, id]
      )

      if (datos.ids !== undefined) {
        await client.query(`DELETE FROM ruta_subzona WHERE id_ruta = $1`, [id])
        await insertarSubzonas(client, id, ids)
      }

      await sincronizarRuta(client, id)
      return ruta
    })

    res.json({ ok: true, data: editada })
  } catch (err) {
    responderError(res, err, 'editar', 'Error al editar ruta')
  }
}

/* ══════════════════════════════════════════════════════════
   PATCH /api/rutas/:id/estado
   Al reactivar se revalidan equipo, turno y subzonas.
   Bloquea si hay un servicio EN_CURSO y re-sincroniza los futuros.
══════════════════════════════════════════════════════════ */
export const cambiarEstadoRuta = async (req, res) => {
  const id = aEntero(req.params.id)
  const { activa } = req.body
  if (!id) return responder(res, 400, 'ID inválido.')
  if (typeof activa !== 'boolean') return responder(res, 400, 'El campo activa debe ser booleano.')

  try {
    const resultado = await transaccion(async (client) => {
      const { rows: [ruta] } = await client.query(
        `SELECT id_ruta, id_equipo, turno, dias_semana, activa,
                to_char(fecha_inicio, 'YYYY-MM-DD') AS fecha_inicio,
                to_char(fecha_fin,    'YYYY-MM-DD') AS fecha_fin
           FROM ruta_programada WHERE id_ruta = $1 FOR UPDATE`,
        [id]
      )
      if (!ruta) throw new ErrorNegocio(404, 'Ruta no encontrada.')

      await exigirSinEnCurso(
        client, { idRuta: id }, activa ? 'reactivar la ruta' : 'desactivar la ruta'
      )

      if (activa && !ruta.activa) {
        const { rows } = await client.query(
          `SELECT id_subzona FROM ruta_subzona WHERE id_ruta = $1`, [id]
        )
        try {
          await validarReglas(client, {
            idRuta: id, idEquipo: ruta.id_equipo, turno: ruta.turno,
            dias: ruta.dias_semana.split(','), fi: ruta.fecha_inicio, ff: ruta.fecha_fin,
            idsSubzonas: rows.map((x) => x.id_subzona),
          })
        } catch (e) {
          if (e instanceof ErrorNegocio)
            throw new ErrorNegocio(e.status, `No se puede reactivar: ${e.message}`)
          throw e
        }
      }

      const { rows: [act] } = await client.query(
        `UPDATE ruta_programada SET activa = $1 WHERE id_ruta = $2
         RETURNING id_ruta, codigo, nombre, activa`,
        [activa, id]
      )

      await sincronizarRuta(client, id)
      return act
    })

    res.json({ ok: true, data: resultado })
  } catch (err) {
    responderError(res, err, 'estado', 'Error al cambiar estado de la ruta')
  }
}

/* ══════════════════════════════════════════════════════════
   GET /api/rutas/:id/subzonas
══════════════════════════════════════════════════════════ */
export const getSubzonasDeRuta = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')
  try {
    const { rows } = await pool.query(
      `SELECT rs.id_ruta_subzona, rs.orden_secuencia,
              s.id_subzona, s.codigo, s.nombre, s.estado
         FROM ruta_subzona rs
         JOIN subzona s ON s.id_subzona = rs.id_subzona
        WHERE rs.id_ruta = $1
        ORDER BY rs.orden_secuencia ASC`,
      [id]
    )
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'subzonas', 'Error al obtener subzonas de la ruta')
  }
}