// Simulador de GPS del responsable de ruta (solo desarrollo)
const API = process.env.API_URL ?? 'http://localhost:3001'
const CORREO = process.env.SIM_CORREO
const CLAVE = process.env.SIM_PASS
const SERVICIO_ID = process.env.SERVICIO_ID // opcional

// Origen y destino [lat, lng]. Cámbialos por puntos reales de Puerto Maldonado.
const ORIGEN = [-12.5931, -69.1892]
const DESTINO = [-12.6010, -69.1800]
const CADA_MS = Number(process.env.CADA_MS ?? 3000)

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

async function pedir(ruta, { token, metodo = 'GET', cuerpo } = {}) {
  const res = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const texto = await res.text()
  let json = null
  try { json = JSON.parse(texto) } catch { /* respuesta sin JSON */ }
  if (!res.ok) {
    throw new Error(`${metodo} ${ruta} → ${res.status}: ${json?.mensaje ?? json?.message ?? texto.slice(0, 150)}`)
  }
  return json
}

// 1) Ruta real por calles (OSRM público)
async function obtenerRuta() {
  const url = 'https://router.project-osrm.org/route/v1/driving/' +
    `${ORIGEN[1]},${ORIGEN[0]};${DESTINO[1]},${DESTINO[0]}?overview=full&geometries=geojson`
  const res = await fetch(url)
  if (!res.ok) throw new Error('OSRM respondió ' + res.status)
  const json = await res.json()
  return json.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng])
}

// 2) Login
async function iniciarSesion() {
  const r = await pedir('/api/auth/login', {
    metodo: 'POST',
    cuerpo: { correo: CORREO, password: CLAVE },
  })
  const token = r?.token ?? r?.data?.token
  if (!token) throw new Error('El login no devolvió token. Respuesta: ' + JSON.stringify(r).slice(0, 200))
  return token
}

// 3) Servicio en curso del responsable
async function buscarServicio(token) {
  if (SERVICIO_ID) return SERVICIO_ID
  const r = await pedir('/api/servicios/hoy', { token })
  const lista = Array.isArray(r) ? r : (r?.data ?? [])
  const s = lista.find((x) => (x.estado_servicio ?? x.estado) === 'EN_CURSO')
  if (!s) throw new Error('No hay un servicio EN_CURSO hoy. Inícialo desde la app del responsable.')
  return s.id_servicio
}

// 4) Enviar posición
const enviar = (token, id, [lat, lng]) =>
  pedir(`/api/servicios/${id}/ubicacion`, { token, metodo: 'POST', cuerpo: { lat, lng } })

async function main() {
  if (!CORREO || !CLAVE) throw new Error('Define SIM_CORREO y SIM_PASS')
  const ruta = await obtenerRuta()
  console.log(`Ruta obtenida: ${ruta.length} puntos`)
  const token = await iniciarSesion()
  const id = await buscarServicio(token)
  console.log('Servicio en curso:', id)
  for (const punto of ruta) {
    await enviar(token, id, punto)
    console.log('Enviado', punto.map((n) => n.toFixed(5)).join(', '))
    await dormir(CADA_MS)
  }
  console.log('Recorrido terminado')
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1) })