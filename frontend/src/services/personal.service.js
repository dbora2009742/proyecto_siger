import axios from 'axios'

const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/api\/?$/, '') + '/api'

const authHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
})

export const getPersonal            = (params = {}) => axios.get(`${BASE}/personal`, { ...authHeader(), params })
export const getResumenPersonal     = ()            => axios.get(`${BASE}/personal/resumen`, authHeader())
export const crearPersonal          = (data)        => axios.post(`${BASE}/personal`, data, authHeader())
export const editarPersonal         = (id, data)    => axios.put(`${BASE}/personal/${id}`, data, authHeader())
export const cambiarEstadoPersonal  = (id, activo)  => axios.patch(`${BASE}/personal/${id}/estado`, { activo }, authHeader())
