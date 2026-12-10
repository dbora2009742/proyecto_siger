import pool from '../config/db.js'
import {
  ErrorNegocio, transaccion, exigirSinEnCurso, sincronizarEquipo,
} from '../utils/servicios.sync.js'

// Mínimo de recolectores por equipo (0 = opcional)
const MIN_RECOLECTORES = 1

// Estados de vehículo que impiden asignarlo a un equipo.
const VEHICULO_NO_ASIGNABLE = ['BAJA', 'EN_MANTENIMIENTO']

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
  '23505': [409, 'El vehículo, responsable o conductor ya está asignado a otro equipo activo.'],
  '23503': [409, 'El vehículo, responsable o personal indicado no existe.'],
  '22001': [400, 'Algún texto excede la longitud permitida.'],
  '23502': [400, 'Falta un campo obligatorio.'],
  '22P02': [400, 'Alguno de los valores enviados no es válido.'],
}

const responderError = (res, err, etiqueta, fallback) => {
  if (err instanceof ErrorNegocio) return responder(res, err.status, err.message)
  console.error(`❌ equipos ${etiqueta}:`, err)
  const conocido = ERRORES_BD[err.code]
  if (conocido) return responder(res, conocido[0], conocido[1])
  responder(
    res, 500,
    process.env.NODE_ENV === 'production' ? fallback : `${fallback}: ${err.message}`
  )
}

const leerEquipo = (b) => {
  const nombre        = texto(b.nombre)
  const idVehiculo    = aEntero(b.id_vehiculo)
  const idResponsable = aEntero(b.id_responsable)
  const idConductor   = aEntero(b.id_conductor)

  const crudos = Array.isArray(b.ids_recolectores) ? b.ids_recolectores : []
  const idsRecolectores = crudos.map(aEntero)

  if (!nombre)        return { error: 'El nombre del equipo es obligatorio.' }
  if (nombre.length > 100) return { error: 'El nombre no puede superar 100 caracteres.' }
  if (!idVehiculo)    return { error: 'Selecciona un vehículo.' }
  if (!idResponsable) return { error: 'Selecciona un responsable de ruta.' }
  if (!idConductor)   return { error: 'Selecciona un conductor.' }
  if (idsRecolectores.some((x) => x === null))
    return { error: 'La lista de recolectores contiene IDs inválidos.' }
  if (new Set(idsRecolectores).size !== idsRecolectores.length)
    return { error: 'Hay recolectores repetidos.' }
  if (idsRecolectores.length < MIN_RECOLECTORES)
    return { error: `Selecciona al menos ${MIN_RECOLECTORES} recolector(es).` }

  return { datos: { nombre, idVehiculo, idResponsable, idConductor, idsRecolectores } }
}

// Devuelve null si es válido, o { status, mensaje }
const validarResponsable = async (idResponsable) => {
  const { rows: [u] } = await pool.query(
    `SELECT rol, activo FROM usuario WHERE id_usuario = $1`, [idResponsable]
  )
  if (!u || !u.activo) return { status: 404, mensaje: 'Responsable no encontrado o inactivo.' }
  if (u.rol !== 'RESPONSABLE_RUTA')
    return { status: 400, mensaje: 'El usuario seleccionado no tiene el rol RESPONSABLE_RUTA.' }
  return null
}

const validarVehiculo = async (idVehiculo) => {
  const { rows: [v] } = await pool.query(
    `SELECT placa, estado_vehiculo FROM vehiculo WHERE id_vehiculo = $1`, [idVehiculo]
  )
  if (!v) return { status: 404, mensaje: 'Vehículo no encontrado.' }
  if (VEHICULO_NO_ASIGNABLE.includes(v.estado_vehiculo))
    return {
      status: 409,
      mensaje: `El vehículo ${v.placa} no se puede asignar (estado: ${v.estado_vehiculo}).`,
    }
  return null
}

// Valida que todos los IDs existan, estén activos y sean del tipo esperado
const validarPersonal = async (ids, tipo) => {
  if (!ids.length) return null
  const { rows } = await pool.query(
    `SELECT id_personal, nombres_apellidos, tipo, activo
     FROM personal_operativo WHERE id_personal = ANY($1::int[])`,
    [ids]
  )
  if (rows.length !== ids.length)
    return { status: 404, mensaje: 'Alguna persona seleccionada no existe.' }

  const etiqueta = tipo === 'CONDUCTOR' ? 'conductor' : 'recolector'
  for (const p of rows) {
    if (p.tipo !== tipo)
      return { status: 400, mensaje: `${p.nombres_apellidos} no está registrado como ${etiqueta}.` }
    if (!p.activo)
      return { status: 409, mensaje: `${p.nombres_apellidos} está dado de baja.` }
  }
  return null
}

// Un recurso solo puede estar en UN equipo activo.
// idEquipo = equipo que se edita (se excluye). Pasa null / [] en lo que no quieras validar.
const validarDisponibilidad = async ({
  idEquipo = null,
  idVehiculo = null,
  idResponsable = null,
  idConductor = null,
  idsRecolectores = [],
}) => {
  const excl = idEquipo ?? 0

  if (idVehiculo) {
    const { rows: [r] } = await pool.query(
      `SELECT nombre FROM equipo_trabajo
       WHERE activo = true AND id_vehiculo = $1 AND id_equipo <> $2 LIMIT 1`,
      [idVehiculo, excl]
    )
    if (r) return { status: 409, mensaje: `El vehículo ya está asignado al equipo activo "${r.nombre}".` }
  }
  if (idResponsable) {
    const { rows: [r] } = await pool.query(
      `SELECT nombre FROM equipo_trabajo
       WHERE activo = true AND id_responsable = $1 AND id_equipo <> $2 LIMIT 1`,
      [idResponsable, excl]
    )
    if (r) return { status: 409, mensaje: `El responsable ya lidera el equipo activo "${r.nombre}".` }
  }
  if (idConductor) {
    const { rows: [r] } = await pool.query(
      `SELECT nombre FROM equipo_trabajo
       WHERE activo = true AND id_conductor = $1 AND id_equipo <> $2 LIMIT 1`,
      [idConductor, excl]
    )
    if (r) return { status: 409, mensaje: `El conductor ya pertenece al equipo activo "${r.nombre}".` }
  }
  if (idsRecolectores.length) {
    const { rows: [r] } = await pool.query(
      `SELECT p.nombres_apellidos, e.nombre
       FROM equipo_recolector er
       JOIN equipo_trabajo e ON e.id_equipo = er.id_equipo
       JOIN personal_operativo p ON p.id_personal = er.id_personal
       WHERE e.activo = true AND er.id_personal = ANY($1::int[]) AND e.id_equipo <> $2
       LIMIT 1`,
      [idsRecolectores, excl]
    )
    if (r) return { status: 409, mensaje: `${r.nombres_apellidos} ya pertenece al equipo activo "${r.nombre}".` }
  }
  return null
}

// Foto en JSON del personal del equipo (formato de integrantes_detalle)
const armarIntegrantes = async (client, idConductor, idsRecolectores) => {
  const { rows } = await client.query(
    `SELECT id_personal, nombres_apellidos, dni
     FROM personal_operativo WHERE id_personal = ANY($1::int[])`,
    [[idConductor, ...idsRecolectores]]
  )
  const porId = new Map(rows.map((r) => [r.id_personal, r]))
  const item = (id, rol) => {
    const p = porId.get(id)
    return { nombre: p.nombres_apellidos, dni: p.dni, rol }
  }
  return JSON.stringify([
    item(idConductor, 'CONDUCTOR'),
    ...idsRecolectores.map((id) => item(id, 'RECOLECTOR')),
  ])
}

const guardarRecolectores = async (client, idEquipo, ids) => {
  await client.query(`DELETE FROM equipo_recolector WHERE id_equipo = $1`, [idEquipo])
  if (ids.length)
    await client.query(
      `INSERT INTO equipo_recolector (id_equipo, id_personal)
       SELECT $1, unnest($2::int[])`,
      [idEquipo, ids]
    )
}

/* ══════════════════════════════════════════════════════════
   GET /api/equipos
   RESPONSABLE_RUTA solo ve sus propios equipos
══════════════════════════════════════════════════════════ */
export const getEquipos = async (req, res) => {
  try {
    const activo = texto(req.query.activo)
    const buscar = texto(req.query.buscar).slice(0, 50)

    let query = `
      SELECT
        e.id_equipo,
        e.nombre,
        e.integrantes_detalle,
        e.activo,
        v.id_vehiculo,
        v.placa,
        v.codigo_interno,
        v.tipo_vehiculo,
        v.capacidad_m3,
        v.estado_vehiculo,
        u.id_usuario        AS id_responsable,
        u.nombres_apellidos AS responsable_nombre,
        u.dni               AS responsable_dni,
        u.correo            AS responsable_correo,
        c.id_personal       AS id_conductor,
        c.nombres_apellidos AS conductor_nombre,
        c.dni               AS conductor_dni,
        c.activo            AS conductor_activo,
        COALESCE((
          SELECT json_agg(json_build_object(
                   'id_personal', p.id_personal,
                   'nombres_apellidos', p.nombres_apellidos,
                   'dni', p.dni,
                   'activo', p.activo
                 ) ORDER BY p.nombres_apellidos)
          FROM equipo_recolector er
          JOIN personal_operativo p ON p.id_personal = er.id_personal
          WHERE er.id_equipo = e.id_equipo
        ), '[]'::json) AS recolectores
      FROM equipo_trabajo e
      JOIN vehiculo v ON v.id_vehiculo = e.id_vehiculo
      JOIN usuario  u ON u.id_usuario  = e.id_responsable
      LEFT JOIN personal_operativo c ON c.id_personal = e.id_conductor
      WHERE 1=1
    `
    const params = []

    if (req.usuario?.rol === 'RESPONSABLE_RUTA') {
      params.push(req.usuario.id_usuario)
      query += ` AND e.id_responsable = $${params.length}`
    }
    if (activo === 'true' || activo === 'false') {
      params.push(activo === 'true')
      query += ` AND e.activo = $${params.length}`
    }
    if (buscar) {
      params.push(`%${escaparLike(buscar)}%`)
      query += ` AND (
        e.nombre            ILIKE $${params.length} OR
        u.nombres_apellidos ILIKE $${params.length} OR
        v.placa             ILIKE $${params.length} OR
        c.nombres_apellidos ILIKE $${params.length}
      )`
    }
    query += ` ORDER BY e.id_equipo ASC`

    const { rows } = await pool.query(query, params)
    res.json({ ok: true, data: rows })
  } catch (err) {
    responderError(res, err, 'listar', 'Error al obtener equipos')
  }
}

/* ══════════════════════════════════════════════════════════
   POST /api/equipos
   Body: nombre, id_vehiculo, id_responsable, id_conductor, ids_recolectores[]
══════════════════════════════════════════════════════════ */
export const crearEquipo = async (req, res) => {
  const { error, datos } = leerEquipo(req.body)
  if (error) return responder(res, 400, error)

  try {
    const checks = [
      await validarResponsable(datos.idResponsable),
      await validarVehiculo(datos.idVehiculo),
      await validarPersonal([datos.idConductor], 'CONDUCTOR'),
      await validarPersonal(datos.idsRecolectores, 'RECOLECTOR'),
      await validarDisponibilidad({
        idVehiculo: datos.idVehiculo,
        idResponsable: datos.idResponsable,
        idConductor: datos.idConductor,
        idsRecolectores: datos.idsRecolectores,
      }),
    ]
    const fallo = checks.find(Boolean)
    if (fallo) return responder(res, fallo.status, fallo.mensaje)

    const nuevo = await transaccion(async (client) => {
      const integrantes = await armarIntegrantes(client, datos.idConductor, datos.idsRecolectores)
      const { rows: [eq] } = await client.query(
        `INSERT INTO equipo_trabajo
           (nombre, id_vehiculo, id_responsable, id_conductor, integrantes_detalle, activo)
         VALUES ($1, $2, $3, $4, $5::jsonb, true)
         RETURNING *`,
        [datos.nombre, datos.idVehiculo, datos.idResponsable, datos.idConductor, integrantes]
      )
      await guardarRecolectores(client, eq.id_equipo, datos.idsRecolectores)
      return eq
    })

    res.status(201).json({ ok: true, data: nuevo })
  } catch (err) {
    responderError(res, err, 'crear', 'Error al crear equipo')
  }
}

/* ══════════════════════════════════════════════════════════
   PUT /api/equipos/:id
   Solo se revalida lo que cambió (evita bloquear por personal dado de baja).
   Bloquea si hay un servicio EN_CURSO y re-sincroniza los servicios futuros.
══════════════════════════════════════════════════════════ */
export const editarEquipo = async (req, res) => {
  const id = aEntero(req.params.id)
  if (!id) return responder(res, 400, 'ID inválido.')

  const { error, datos } = leerEquipo(req.body)
  if (error) return responder(res, 400, error)

  try {
    const { rows: [actual] } = await pool.query(
      `SELECT id_vehiculo, id_responsable, id_conductor, activo
       FROM equipo_trabajo WHERE id_equipo = $1`,
      [id]
    )
    if (!actual) return responder(res, 404, 'Equipo no encontrado.')

    const { rows: recActuales } = await pool.query(
      `SELECT id_personal FROM equipo_recolector WHERE id_equipo = $1`, [id]
    )
    const yaEstaban = new Set(recActuales.map((r) => r.id_personal))
    const recNuevos = datos.idsRecolectores.filter((x) => !yaEstaban.has(x))

    const checks = []
    if (actual.id_responsable !== datos.idResponsable)
      checks.push(await validarResponsable(datos.idResponsable))
    if (actual.id_vehiculo !== datos.idVehiculo)
      checks.push(await validarVehiculo(datos.idVehiculo))
    if (actual.id_conductor !== datos.idConductor)
      checks.push(await validarPersonal([datos.idConductor], 'CONDUCTOR'))
    checks.push(await validarPersonal(recNuevos, 'RECOLECTOR'))

    // Solo importa la exclusividad si el equipo está activo
    if (actual.activo) {
      checks.push(await validarDisponibilidad({
        idEquipo: id,
        idVehiculo:    actual.id_vehiculo    !== datos.idVehiculo    ? datos.idVehiculo    : null,
        idResponsable: actual.id_responsable !== datos.idResponsable ? datos.idResponsable : null,
        idConductor:   actual.id_conductor   !== datos.idConductor   ? datos.idConductor   : null,
        idsRecolectores: recNuevos,
      }))
    }

    const fallo = checks.find(Boolean)
    if (fallo) return responder(res, fallo.status, fallo.mensaje)

    const actualizado = await transaccion(async (client) => {
      await exigirSinEnCurso(client, { idEquipo: id }, 'editar el equipo')

      const integrantes = await armarIntegrantes(client, datos.idConductor, datos.idsRecolectores)
      const { rows: [eq] } = await client.query(
        `UPDATE equipo_trabajo
         SET nombre = $1, id_vehiculo = $2, id_responsable = $3,
             id_conductor = $4, integrantes_detalle = $5::jsonb
         WHERE id_equipo = $6
         RETURNING *`,
        [datos.nombre, datos.idVehiculo, datos.idResponsable, datos.idConductor, integrantes, id]
      )
      await guardarRecolectores(client, id, datos.idsRecolectores)
      // Los servicios futuros toman el vehículo y responsable nuevos
      await sincronizarEquipo(client, id)
      return eq
    })

    res.json({ ok: true, data: actualizado })
  } catch (err) {
    responderError(res, err, 'editar', 'Error al editar equipo')
  }
}

/* ══════════════════════════════════════════════════════════
   PATCH /api/equipos/:id/estado
   Al reactivar se comprueba que todo siga vigente y libre
══════════════════════════════════════════════════════════ */
export const cambiarEstadoEquipo = async (req, res) => {
  const id = aEntero(req.params.id)
  const { activo } = req.body
  if (!id) return responder(res, 400, 'ID inválido.')
  if (typeof activo !== 'boolean') return responder(res, 400, 'El campo activo debe ser booleano.')

  try {
    const { rows: [equipo] } = await pool.query(
      `SELECT id_vehiculo, id_responsable, id_conductor, activo
       FROM equipo_trabajo WHERE id_equipo = $1`,
      [id]
    )
    if (!equipo) return responder(res, 404, 'Equipo no encontrado.')

    if (!activo && equipo.activo) {
      await exigirSinEnCurso(pool, { idEquipo: id }, 'inhabilitar el equipo')

      const { rows: rutas } = await pool.query(
        `SELECT codigo FROM ruta_programada
         WHERE id_equipo = $1 AND activa = true ORDER BY codigo`,
        [id]
      )
      if (rutas.length)
        return responder(
          res, 409,
          `No se puede inhabilitar: el equipo tiene ${rutas.length} ruta(s) activa(s) (${rutas.map((r) => r.codigo).join(', ')}). Desactívalas o asígnalas a otro equipo primero.`
        )
    }

    if (activo && !equipo.activo) {
      const errVeh = await validarVehiculo(equipo.id_vehiculo)
      if (errVeh)
        return responder(res, 409, `No se puede reactivar: ${errVeh.mensaje} Reasigna otro vehículo desde Editar.`)

      const errResp = await validarResponsable(equipo.id_responsable)
      if (errResp)
        return responder(res, 409, `No se puede reactivar: ${errResp.mensaje} Reasigna otro responsable desde Editar.`)

      if (!equipo.id_conductor)
        return responder(res, 409, 'No se puede reactivar: el equipo no tiene conductor. Asígnalo desde Editar.')

      const { rows: bajas } = await pool.query(
        `SELECT nombres_apellidos FROM personal_operativo
         WHERE activo = false
           AND (id_personal = $2
                OR id_personal IN (SELECT id_personal FROM equipo_recolector WHERE id_equipo = $1))`,
        [id, equipo.id_conductor]
      )
      if (bajas.length)
        return responder(
          res, 409,
          `No se puede reactivar: ${bajas.map((b) => b.nombres_apellidos).join(', ')} está(n) dado(s) de baja. Reasigna desde Editar.`
        )

      const { rows: recs } = await pool.query(
        `SELECT id_personal FROM equipo_recolector WHERE id_equipo = $1`, [id]
      )
      const errDisp = await validarDisponibilidad({
        idEquipo: id,
        idVehiculo: equipo.id_vehiculo,
        idResponsable: equipo.id_responsable,
        idConductor: equipo.id_conductor,
        idsRecolectores: recs.map((r) => r.id_personal),
      })
      if (errDisp)
        return responder(res, 409, `No se puede reactivar: ${errDisp.mensaje}`)
    }

    const { rows: [actualizado] } = await pool.query(
      `UPDATE equipo_trabajo SET activo = $1 WHERE id_equipo = $2 RETURNING *`, [activo, id]
    )
    res.json({ ok: true, data: actualizado })
  } catch (err) {
    responderError(res, err, 'estado', 'Error al cambiar estado del equipo')
  }
}

/* ══════════════════════════════════════════════════════════
   GET /api/equipos/selectores
   Solo ofrece recursos libres (sin equipo activo).
   Al editar, conserva los del propio equipo:
   ?incluir_equipo=ID&incluir_vehiculo=ID&incluir_responsable=ID
   &incluir_conductor=ID&incluir_recolectores=1,2,3
══════════════════════════════════════════════════════════ */
export const getSelectores = async (req, res) => {
  try {
    const incEq   = aEntero(req.query.incluir_equipo)
    const incVeh  = aEntero(req.query.incluir_vehiculo)
    const incResp = aEntero(req.query.incluir_responsable)
    const incCond = aEntero(req.query.incluir_conductor)
    const incRecs = texto(req.query.incluir_recolectores)
      .split(',').map(aEntero).filter(Boolean)
    const excl = incEq ?? 0

    const { rows: vehiculos } = await pool.query(
      `SELECT v.id_vehiculo, v.placa, v.codigo_interno, v.tipo_vehiculo,
              v.capacidad_m3, v.estado_vehiculo
       FROM vehiculo v
       WHERE (v.estado_vehiculo IN ('DISPONIBLE', 'EN_SERVICIO') OR v.id_vehiculo = $1::int)
         AND NOT EXISTS (SELECT 1 FROM equipo_trabajo e
                         WHERE e.activo AND e.id_vehiculo = v.id_vehiculo AND e.id_equipo <> $2::int)
       ORDER BY v.placa ASC`,
      [incVeh, excl]
    )

    const { rows: responsables } = await pool.query(
      `SELECT u.id_usuario, u.nombres_apellidos, u.dni
       FROM usuario u
       WHERE u.rol = 'RESPONSABLE_RUTA' AND (u.activo = true OR u.id_usuario = $1::int)
         AND NOT EXISTS (SELECT 1 FROM equipo_trabajo e
                         WHERE e.activo AND e.id_responsable = u.id_usuario AND e.id_equipo <> $2::int)
       ORDER BY u.nombres_apellidos ASC`,
      [incResp, excl]
    )

    const { rows: conductores } = await pool.query(
      `SELECT p.id_personal, p.nombres_apellidos, p.dni, p.activo
       FROM personal_operativo p
       WHERE p.tipo = 'CONDUCTOR' AND (p.activo = true OR p.id_personal = $1::int)
         AND NOT EXISTS (SELECT 1 FROM equipo_trabajo e
                         WHERE e.activo AND e.id_conductor = p.id_personal AND e.id_equipo <> $2::int)
       ORDER BY p.nombres_apellidos ASC`,
      [incCond, excl]
    )

    const { rows: recolectores } = await pool.query(
      `SELECT p.id_personal, p.nombres_apellidos, p.dni, p.activo
       FROM personal_operativo p
       WHERE p.tipo = 'RECOLECTOR' AND (p.activo = true OR p.id_personal = ANY($1::int[]))
         AND NOT EXISTS (SELECT 1 FROM equipo_recolector er
                         JOIN equipo_trabajo e ON e.id_equipo = er.id_equipo
                         WHERE e.activo AND er.id_personal = p.id_personal AND e.id_equipo <> $2::int)
       ORDER BY p.nombres_apellidos ASC`,
      [incRecs, excl]
    )

    res.json({ ok: true, data: { vehiculos, responsables, conductores, recolectores } })
  } catch (err) {
    responderError(res, err, 'selectores', 'Error al obtener selectores')
  }
}