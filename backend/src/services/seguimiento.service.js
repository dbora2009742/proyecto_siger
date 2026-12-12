import { ErrorNegocio, transaccion, hoyLima } from '../utils/servicios.sync.js'
import * as repo from '../repositories/seguimiento.repository.js'

export const UMBRAL_SIN_SENAL_MIN = 10

export const listarSeguimiento = async (filtros) => {
  const fecha = filtros.fecha ?? (await hoyLima())
  const filas = await repo.listarServiciosDia({ ...filtros, fecha })

  const data = filas.map((f) => {
    const hechas = f.subzonas_cerradas + f.subzonas_omitidas
    return {
      ...f,
      subzonas_hechas: hechas,
      avance_pct: f.subzonas_total ? Math.round((hechas * 100) / f.subzonas_total) : 0,
      alerta_sin_senal:
        f.estado === 'EN_CURSO' && (f.minutos_sin_senal ?? 0) > UMBRAL_SIN_SENAL_MIN,
    }
  })

  const resumen = {
    total: data.length,
    en_curso: data.filter((d) => d.estado === 'EN_CURSO').length,
    finalizados: data.filter((d) => d.estado === 'FINALIZADO').length,
    programados: data.filter((d) => d.estado === 'PROGRAMADO').length,
    con_alerta: data.filter((d) => d.alerta_sin_senal).length,
    incidencias_abiertas: data.reduce((a, d) => a + d.incidencias_abiertas, 0),
  }
  return { fecha, umbral_sin_senal_min: UMBRAL_SIN_SENAL_MIN, resumen, servicios: data }
}

export const finalizarForzado = async (idServicio, idAdmin, motivo) =>
  transaccion(async (client) => {
    const s = await repo.bloquearServicio(client, idServicio)
    if (!s) throw new ErrorNegocio(404, 'Servicio no encontrado.')
    if (s.estado !== 'EN_CURSO')
      throw new ErrorNegocio(409, `Solo se fuerza un servicio en curso. Estado actual: ${s.estado}.`)

    const omitidas = await repo.omitirSubzonasPendientes(
      client, s, idAdmin, `Finalización forzada por administrador: ${motivo}`
    )
    const act = await repo.marcarFinalizado(client, idServicio)
    await repo.liberarVehiculo(client, s.id_vehiculo)
    await repo.registrarConstancia(client, idServicio, idAdmin, motivo, omitidas.length)
    return { ...act, subzonas_omitidas: omitidas.length }
  })