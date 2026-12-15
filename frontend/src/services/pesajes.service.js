import axios from 'axios'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/api\/?$/, '') + '/api'

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
})

/* Operador de balanza */
export const getPendientes = () =>
  axios.get(`${BASE}/pesajes/pendientes`, authHeader())
export const getMisPesajes = () =>
  axios.get(`${BASE}/pesajes/mios`, authHeader())
export const registrarPesaje = (idServicio, datos) =>
  axios.post(`${BASE}/pesajes/servicio/${idServicio}`, datos, authHeader())

/* Administrador */
export const getPesajes = (params = {}) =>
  axios.get(`${BASE}/pesajes`, { ...authHeader(), params })
export const anularPesaje = (id, motivo) =>
  axios.post(`${BASE}/pesajes/${id}/anular`, { motivo }, authHeader())
