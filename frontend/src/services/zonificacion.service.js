const API  = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
const BASE = `${API}/api/zonificacion`

const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('token')}`,
})

const fetchJSON = async (url, options = {}) => {
  let r
  try {
    r = await fetch(url, { ...options, headers: headers() })
  } catch {
    throw new Error('No hay conexión con el servidor.')
  }

  let j = null
  try { j = await r.json() } catch { /* respuesta sin JSON */ }

  // El middleware responde "mensaje"; los controllers de este módulo, "message"
  if (!r.ok || !j?.ok)
    throw new Error(j?.message ?? j?.mensaje ?? `Error ${r.status} del servidor.`)
  return j.data
}

/* ── Zonas Macro ── */
export const getZonasMacro = () => fetchJSON(`${BASE}/zonas-macro`)

export const crearZonaMacro = ({ codigo, nombre, descripcion }) =>
  fetchJSON(`${BASE}/zonas-macro`, {
    method: 'POST',
    body: JSON.stringify({ codigo, nombre, descripcion }),
  })

export const actualizarGeometriaMacro = (id, geojson) =>
  fetchJSON(`${BASE}/zonas-macro/${id}/geometria`, {
    method: 'PUT',
    body: JSON.stringify({ geojson }),
  })

/* ── Subzonas ── */
export const getSubzonas = () => fetchJSON(`${BASE}/subzonas`)

export const crearSubzona = (body) =>
  fetchJSON(`${BASE}/subzonas`, { method: 'POST', body: JSON.stringify(body) })

export const editarSubzona = (id, body) =>
  fetchJSON(`${BASE}/subzonas/${id}`, { method: 'PUT', body: JSON.stringify(body) })

export const cambiarEstado = (id, estado) =>
  fetchJSON(`${BASE}/subzonas/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  })
