import * as repo from '../repositories/fiscalizacion.repository.js'

export class ErrorFiscalizacion extends Error {
  constructor(status, mensaje) {
    super(mensaje)
    this.status = status
  }
}

const DICTAMENES_FILTRO = ['PENDIENTE', 'CONFORME', 'CON_DESVIOS']
const DICTAMENES_EMITIBLES = ['CONFORME', 'CON_DESVIOS']
const ESTADOS_CIERRE = ['CERRADA', 'OMITIDA']
const MAX_DIAS_RANGO = 62
const LIMITE = 200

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

export const listar = async (q) => {
  const desde = texto(q.desde)
  const hasta = texto(q.hasta)
  const d1 = desde ? fechaValida(desde) : null
  const d2 = hasta ? fechaValida(hasta) : null
  if (desde && !d1) throw new ErrorFiscalizacion(400, 'Fecha "desde" inválida (AAAA-MM-DD).')
  if (hasta && !d2) throw new ErrorFiscalizacion(400, 'Fecha "hasta" inválida (AAAA-MM-DD).')
  if (d1 && d2) {
    if (d2 < d1) throw new ErrorFiscalizacion(400, 'La fecha final no puede ser anterior a la inicial.')
    if ((d2 - d1) / 86400000 + 1 > MAX_DIAS_RANGO)
      throw new ErrorFiscalizacion(400, `El rango máximo es de ${MAX_DIAS_RANGO} días.`)
  }

  // Sin parámetro: solo pendientes. "TODOS" quita el filtro.
  const dictRaw = texto(q.dictamen).toUpperCase()
  let dictamen = 'PENDIENTE'
  if (dictRaw === 'TODOS') dictamen = null
  else if (dictRaw) {
    if (!DICTAMENES_FILTRO.includes(dictRaw)) throw new ErrorFiscalizacion(400, 'Dictamen inválido.')
    dictamen = dictRaw
  }

  const estado = texto(q.estado).toUpperCase()
  if (estado && !ESTADOS_CIERRE.includes(estado)) throw new ErrorFiscalizacion(400, 'Estado de cierre inválido.')

  const filtros = {
    desde: desde || null,
    hasta: hasta || null,
    idRuta: q.id_ruta ? aEntero(q.id_ruta) : null,
    estado: estado || null,
  }
  if (q.id_ruta && !filtros.idRuta) throw new ErrorFiscalizacion(400, 'Ruta inválida.')

  const [cierres, conteo] = await Promise.all([
    repo.listarCierres(filtros, dictamen, LIMITE),
    repo.resumenCierres(filtros),
  ])

  const resumen = { PENDIENTE: 0, CONFORME: 0, CON_DESVIOS: 0 }
  for (const f of conteo) if (f.dictamen in resumen) resumen[f.dictamen] = f.total
  return { cierres, resumen, limite: LIMITE }
}

export const dictaminar = async (idParam, body, idUsuario) => {
  const id = aEntero(idParam)
  if (!id) throw new ErrorFiscalizacion(400, 'ID inválido.')

  const dictamen = texto(body?.dictamen).toUpperCase()
  if (!DICTAMENES_EMITIBLES.includes(dictamen))
    throw new ErrorFiscalizacion(400, 'El dictamen debe ser CONFORME o CON_DESVIOS.')

  const observacion = texto(body?.observacion)
  if (observacion.length > 300)
    throw new ErrorFiscalizacion(400, 'La observación no puede superar 300 caracteres.')
  if (dictamen === 'CON_DESVIOS' && observacion.length < 5)
    throw new ErrorFiscalizacion(400, 'Si hay desvíos, explica la observación (mínimo 5 caracteres).')

  const fila = await repo.dictaminarCierre(id, dictamen, observacion || null, idUsuario)
  if (fila) return fila

  // No se actualizó: o no existe, o ya fue dictaminado
  const actual = await repo.buscarDictamenActual(id)
  if (!actual) throw new ErrorFiscalizacion(404, 'Cierre no encontrado.')
  throw new ErrorFiscalizacion(409, `Este cierre ya fue dictaminado como ${actual.dictamen}.`)
}

/* ═════════ INCIDENCIAS ═════════ */

const ESTADOS_INC = ['ABIERTA', 'EN_ATENCION', 'RESUELTA', 'CERRADA']
const TIPOS_INC = ['FALLA_MECANICA', 'VIA_BLOQUEADA', 'TACHO_DAÑADO', 'ACCIDENTE', 'OTRO']
const TRANSICIONES = {
  ABIERTA:     ['EN_ATENCION', 'RESUELTA'],
  EN_ATENCION: ['RESUELTA'],
  RESUELTA:    ['CERRADA'],
  CERRADA:     [],
}

export const listarIncidencias = async (q) => {
  const desde = texto(q.desde)
  const hasta = texto(q.hasta)
  const d1 = desde ? fechaValida(desde) : null
  const d2 = hasta ? fechaValida(hasta) : null
  if (desde && !d1) throw new ErrorFiscalizacion(400, 'Fecha "desde" inválida (AAAA-MM-DD).')
  if (hasta && !d2) throw new ErrorFiscalizacion(400, 'Fecha "hasta" inválida (AAAA-MM-DD).')
  if (d1 && d2) {
    if (d2 < d1) throw new ErrorFiscalizacion(400, 'La fecha final no puede ser anterior a la inicial.')
    if ((d2 - d1) / 86400000 + 1 > MAX_DIAS_RANGO)
      throw new ErrorFiscalizacion(400, `El rango máximo es de ${MAX_DIAS_RANGO} días.`)
  }

  // Sin parámetro: ABIERTA + EN_ATENCION. "TODOS" quita el filtro.
  const estRaw = texto(q.estado).toUpperCase()
  let estados = ['ABIERTA', 'EN_ATENCION']
  if (estRaw === 'TODOS') estados = null
  else if (estRaw && estRaw !== 'ACTIVAS') {
    if (!ESTADOS_INC.includes(estRaw)) throw new ErrorFiscalizacion(400, 'Estado inválido.')
    estados = [estRaw]
  }

  const tipo = texto(q.tipo).toUpperCase()
  if (tipo && !TIPOS_INC.includes(tipo)) throw new ErrorFiscalizacion(400, 'Tipo de incidencia inválido.')

  const idRuta = q.id_ruta ? aEntero(q.id_ruta) : null
  if (q.id_ruta && !idRuta) throw new ErrorFiscalizacion(400, 'Ruta inválida.')

  const filtros = { desde: desde || null, hasta: hasta || null, idRuta, tipo: tipo || null }

  const [incidencias, conteo] = await Promise.all([
    repo.listarIncidencias(filtros, estados, LIMITE),
    repo.resumenIncidencias(filtros),
  ])

  const resumen = { ABIERTA: 0, EN_ATENCION: 0, RESUELTA: 0, CERRADA: 0 }
  for (const f of conteo) if (f.estado in resumen) resumen[f.estado] = f.total
  return { incidencias, resumen, limite: LIMITE }
}

export const cambiarEstado = async (idParam, body, idUsuario) => {
  const id = aEntero(idParam)
  if (!id) throw new ErrorFiscalizacion(400, 'ID inválido.')

  const nuevo = texto(body?.estado).toUpperCase()
  if (!ESTADOS_INC.includes(nuevo)) throw new ErrorFiscalizacion(400, 'Estado inválido.')

  const accion = texto(body?.accion_tomada)
  if (accion.length < 5)
    throw new ErrorFiscalizacion(400, 'Describe la acción tomada (mínimo 5 caracteres).')
  if (accion.length > 300)
    throw new ErrorFiscalizacion(400, 'La acción tomada no puede superar 300 caracteres.')

  const actual = await repo.buscarIncidencia(id)
  if (!actual) throw new ErrorFiscalizacion(404, 'Incidencia no encontrada.')
  if (!TRANSICIONES[actual.estado].includes(nuevo))
    throw new ErrorFiscalizacion(409, `No se puede pasar de ${actual.estado} a ${nuevo}.`)

  const fila = await repo.cambiarEstadoIncidencia(id, actual.estado, nuevo, `[${nuevo}] ${accion}`, idUsuario)
  if (!fila)
    throw new ErrorFiscalizacion(409, 'La incidencia cambió mientras la editabas. Actualiza la lista.')
  return fila
}

/* ═════════ VALORACIONES ═════════ */

export const listarValoraciones = async (q) => {
  const desde = texto(q.desde)
  const hasta = texto(q.hasta)
  const d1 = desde ? fechaValida(desde) : null
  const d2 = hasta ? fechaValida(hasta) : null
  if (desde && !d1) throw new ErrorFiscalizacion(400, 'Fecha "desde" inválida (AAAA-MM-DD).')
  if (hasta && !d2) throw new ErrorFiscalizacion(400, 'Fecha "hasta" inválida (AAAA-MM-DD).')
  if (d1 && d2) {
    if (d2 < d1) throw new ErrorFiscalizacion(400, 'La fecha final no puede ser anterior a la inicial.')
    if ((d2 - d1) / 86400000 + 1 > MAX_DIAS_RANGO)
      throw new ErrorFiscalizacion(400, `El rango máximo es de ${MAX_DIAS_RANGO} días.`)
  }

  const idSubzona = q.id_subzona ? aEntero(q.id_subzona) : null
  if (q.id_subzona && !idSubzona) throw new ErrorFiscalizacion(400, 'Subzona inválida.')

  const filtros = { desde: desde || null, hasta: hasta || null, idSubzona }

  const [resumen, porSubzona, valoraciones] = await Promise.all([
    repo.resumenValoraciones(filtros),
    repo.valoracionesPorSubzona(filtros),
    repo.listarValoraciones(filtros, LIMITE),
  ])
  return { resumen, por_subzona: porSubzona, valoraciones, limite: LIMITE }
}

