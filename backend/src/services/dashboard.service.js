import * as repo from '../repositories/dashboard.repository.js'

/* Minutos sin señal a partir de los cuales un camión se marca como «sin señal» */
const UMBRAL_SIN_SENAL_MIN = 10

export const obtenerResumen = async () => {
  const [servicios, camiones, pesajes, incidencias, cierres, valoraciones] =
    await Promise.all([
      repo.serviciosHoy(),
      repo.camionesActivos(),
      repo.pesajesUltimosDias(),
      repo.incidenciasActivas(),
      repo.cierresPendientes(),
      repo.valoracionesMes(),
    ])

  const hoy = pesajes[pesajes.length - 1]

  return {
    generado_en: new Date().toISOString(),
    servicios,
    camiones: {
      umbral_sin_senal_min: UMBRAL_SIN_SENAL_MIN,
      sin_senal: camiones.filter((c) => c.minutos_sin_senal >= UMBRAL_SIN_SENAL_MIN).length,
      items: camiones.map((c) => ({
        ...c,
        sin_senal: c.minutos_sin_senal >= UMBRAL_SIN_SENAL_MIN,
      })),
    },
    pesajes: {
      neto_hoy_kg: hoy?.neto_kg ?? 0,
      tickets_hoy: hoy?.tickets ?? 0,
      por_dia: pesajes,
    },
    incidencias,
    cierres,
    valoraciones,
  }
}