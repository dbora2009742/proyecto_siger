import axios from 'axios'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const cfg = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })

// Devuelve el cuerpo { ok, data } o lanza Error con el mensaje del backend
const ejecutar = async (peticion) => {
  try {
    return (await peticion).data
  } catch (e) {
    throw new Error(e.response?.data?.mensaje || e.message)
  }
}

export const urlArchivo = (u) => (u?.startsWith('/uploads') ? `${API}${u}` : u)

export const getRecursos = (params) =>
  ejecutar(axios.get(`${API}/api/recursos`, { ...cfg(), params }))

export const crearRecurso = (formData) =>
  ejecutar(axios.post(`${API}/api/recursos`, formData, cfg()))

export const editarRecurso = (id, formData) =>
  ejecutar(axios.put(`${API}/api/recursos/${id}`, formData, cfg()))

export const publicarRecurso = (id, publicado) =>
  ejecutar(axios.patch(`${API}/api/recursos/${id}/publicar`, { publicado }, cfg()))

export const eliminarRecurso = (id) =>
  ejecutar(axios.delete(`${API}/api/recursos/${id}`, cfg()))