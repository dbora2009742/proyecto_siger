import * as repo from '../repositories/pesajes.repository.js'

export class ErrorPesaje extends Error {
  constructor(status, message) { super(message); this.status = status }
}

const entero = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isInteger(n) ? n : null
}
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const PESO_MAX_KG = 60000

export const pendientes = (diasCrudo) => {
  const dias = Math.min(Math.max(entero(diasCrudo) ?? 7, 1), 30)
  return repo.listarPendientes(dias)
}

export const registrar = async (idServicioCrudo, idUsuario, datos = {}) => {
  const idServicio = entero(idServicioCrudo)
  if (!idServicio || idServicio < 1) throw new ErrorPesaje(400, 'ID de servicio inválido.')

  const bruto = entero(datos.peso_bruto_kg)
  if (!bruto || bruto <= 0 || bruto > PESO_MAX_KG)
    throw new ErrorPesaje(400, `El peso bruto debe ser un entero entre 1 y ${PESO_MAX_KG} kg.`)

  const contingencia = datos.es_contingencia === true
  const motivo = String(datos.motivo_contingencia ?? '').trim()
  if (contingencia && motivo.length < 5)
    throw new ErrorPesaje(400, 'La contingencia requiere un motivo (mínimo 5 caracteres).')
  if (motivo.length > 300)
    throw new ErrorPesaje(400, 'El motivo no puede superar 300 caracteres.')

  let porcentaje = null
  if (datos.porcentaje_llenado !== undefined && datos.porcentaje_llenado !== null && datos.porcentaje_llenado !== '') {
    porcentaje = Number(datos.porcentaje_llenado)
    if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100)
      throw new ErrorPesaje(400, 'El porcentaje de llenado debe estar entre 0 y 100.')
  }

  try {
    return await repo.transaccion(async (client) => {
      const s = await repo.bloquearServicio(client, idServicio)
      if (!s) throw new ErrorPesaje(404, 'Servicio no encontrado.')
      if (s.estado !== 'FINALIZADO')
        throw new ErrorPesaje(409, `Solo se pesa un servicio finalizado. Estado actual: ${s.estado}.`)
      if (s.ya_pesado)
        throw new ErrorPesaje(409, 'Este servicio ya tiene un pesaje registrado.')
      if (bruto <= s.tara_kg)
        throw new ErrorPesaje(400, `El peso bruto debe ser mayor que la tara del vehículo (${s.tara_kg} kg).`)

      const volumen = porcentaje === null
        ? null
        : Math.round(Number(s.capacidad_m3) * porcentaje * 10) / 1000

      return repo.insertar(client, {
        idServicio, idUsuario, bruto, tara: s.tara_kg,
        contingencia, motivo: contingencia ? motivo : null,
        porcentaje, volumen,
      })
    })
  } catch (e) {
    if (e.code === '23505') throw new ErrorPesaje(409, 'Este servicio ya tiene un pesaje registrado.')
    throw e
  }
}

export const listar = async (q = {}) => {
  const f = {}
  if (q.desde) { if (!FECHA.test(q.desde)) throw new ErrorPesaje(400, 'Fecha "desde" inválida (AAAA-MM-DD).'); f.desde = q.desde }
  if (q.hasta) { if (!FECHA.test(q.hasta)) throw new ErrorPesaje(400, 'Fecha "hasta" inválida (AAAA-MM-DD).'); f.hasta = q.hasta }
  if (q.id_ruta) { f.idRuta = entero(q.id_ruta); if (!f.idRuta) throw new ErrorPesaje(400, 'Ruta inválida.') }
  if (q.estado) {
    if (!['REGISTRADO', 'ANULADO'].includes(q.estado)) throw new ErrorPesaje(400, 'Estado inválido.')
    f.estado = q.estado
  }
  const limite = Math.min(Math.max(entero(q.limite) ?? 20, 1), 100)
  const pagina = Math.max(entero(q.pagina) ?? 1, 1)

  const [items, resumen] = await Promise.all([
    repo.listar(f, limite, (pagina - 1) * limite),
    repo.totales(f),
  ])
  const netoKg = Number(resumen.neto_kg)
  return {
    items,
    resumen: { ...resumen, neto_kg: netoKg, neto_toneladas: Math.round(netoKg) / 1000 },
    pagina, limite,
  }
}

/* Pesajes de hoy registrados por el operador */
export const delOperador = (idUsuario) => {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
  return repo.listar({ desde: hoy, hasta: hoy, idUsuario }, 50, 0)
}

export const anular = async (idCrudo, idUsuario, motivoCrudo) => {
  const id = entero(idCrudo)
  if (!id || id < 1) throw new ErrorPesaje(400, 'ID inválido.')
  const motivo = String(motivoCrudo ?? '').trim()
  if (motivo.length < 5 || motivo.length > 300)
    throw new ErrorPesaje(400, 'El motivo de anulación debe tener entre 5 y 300 caracteres.')
  const r = await repo.anular(id, idUsuario, motivo)
  if (!r) throw new ErrorPesaje(404, 'Pesaje no encontrado o ya anulado.')
  return r
}