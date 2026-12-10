import axios from 'axios'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/api\/?$/, '') + '/api'

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
})

/* Convierte "/uploads/..." en una URL completa del backend */
export const urlFoto = (ruta) => {
  if (!ruta) return null
  if (/^https?:\/\//i.test(ruta)) return ruta
  return BASE.replace(/\/api$/, '') + ruta
}

/* Administrador */
export const getServicios = (params = {}) =>
  axios.get(`${BASE}/servicios`, { ...authHeader(), params })
export const cancelarServicio = (id, motivo) =>
  axios.post(`${BASE}/servicios/${id}/cancelar`, { motivo }, authHeader())

/* Responsable de ruta */
export const getServiciosHoy = () =>
  axios.get(`${BASE}/servicios/hoy`, authHeader())
export const iniciarServicio = (id, datos) =>
  axios.post(`${BASE}/servicios/${id}/iniciar`, datos, authHeader())
export const finalizarServicio = (id, datos) =>
  axios.post(`${BASE}/servicios/${id}/finalizar`, datos, authHeader())
export const enviarUbicacion = (id, datos) =>
  axios.post(`${BASE}/servicios/${id}/ubicacion`, datos, authHeader())

/* Recorrido: subzonas, tachos e incidencias */
export const getSubzonasServicio = (id) =>
  axios.get(`${BASE}/servicios/${id}/subzonas`, authHeader())
export const cerrarSubzona = (id, idSubzona, datos) =>
  axios.post(`${BASE}/servicios/${id}/subzonas/${idSubzona}/cerrar`, datos, authHeader())
export const omitirSubzona = (id, idSubzona, motivo) =>
  axios.post(`${BASE}/servicios/${id}/subzonas/${idSubzona}/omitir`, { motivo }, authHeader())
export const getIncidencias = (id) =>
  axios.get(`${BASE}/servicios/${id}/incidencias`, authHeader())
/* `formData` lleva: tipo_incidencia, descripcion, lat?, lng?, foto? */
export const crearIncidencia = (id, formData) =>
  axios.post(`${BASE}/servicios/${id}/incidencias`, formData, authHeader())
export const getRecorrido = (id) =>
  axios.get(`${BASE}/servicios/${id}/recorrido`, authHeader())

