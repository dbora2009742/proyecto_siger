import axios from 'axios'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/api\/?$/, '') + '/api'

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
})

/* params: { fecha, turno, estado, id_equipo, id_ruta } (todos opcionales) */
export const getSeguimiento = (params = {}) =>
  axios.get(`${BASE}/seguimiento`, { ...authHeader(), params })

export const finalizarForzado = (id, motivo) =>
  axios.post(`${BASE}/seguimiento/${id}/finalizar-forzado`, { motivo }, authHeader())
