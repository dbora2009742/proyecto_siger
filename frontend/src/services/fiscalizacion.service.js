import axios from 'axios'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/api\/?$/, '') + '/api'

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
})

export const getCierres = (params = {}) =>
  axios.get(`${BASE}/fiscalizacion/cierres`, { ...authHeader(), params })

export const dictaminarCierre = (id, dictamen, observacion) =>
  axios.post(
    `${BASE}/fiscalizacion/cierres/${id}/dictamen`,
    { dictamen, observacion },
    authHeader()
  )

export const getIncidencias = (params = {}) =>
  axios.get(`${BASE}/fiscalizacion/incidencias`, { ...authHeader(), params })

export const cambiarEstadoIncidencia = (id, estado, accion_tomada) =>
  axios.post(
    `${BASE}/fiscalizacion/incidencias/${id}/estado`,
    { estado, accion_tomada },
    authHeader()
  )

export const getValoraciones = (params = {}) =>
  axios.get(`${BASE}/fiscalizacion/valoraciones`, { ...authHeader(), params })
