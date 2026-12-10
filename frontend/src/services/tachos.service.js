const API  = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
const BASE = `${API}/api`

const fetchJSON = async (url, options = {}) => {
  const token = localStorage.getItem('token')

  let res
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new Error('No hay conexión con el servidor.')
  }

  let data = null
  try { data = await res.json() } catch { /* respuesta sin JSON */ }

  // El middleware responde "mensaje"; los controllers, "message"
  if (!res.ok || data?.ok === false)
    throw new Error(data?.message ?? data?.mensaje ?? `Error ${res.status} del servidor.`)
  return data
}

export const getTachos     = ()         => fetchJSON(`${BASE}/tachos`)
export const crearTacho    = (body)     => fetchJSON(`${BASE}/tachos`, { method: 'POST', body: JSON.stringify(body) })
export const editarTacho   = (id, body) => fetchJSON(`${BASE}/tachos/${id}`, { method: 'PUT', body: JSON.stringify(body) })
export const cambiarEstado = (id, estado_operativo) =>
  fetchJSON(`${BASE}/tachos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado_operativo }) })
export const darBajaTacho  = (id)       => fetchJSON(`${BASE}/tachos/${id}`, { method: 'DELETE' })
export const getSubzonas   = ()         => fetchJSON(`${BASE}/zonificacion/subzonas`)
