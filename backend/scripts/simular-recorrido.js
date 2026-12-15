/*
// Simula a un responsable de ruta recorriendo un servicio.
// Uso (desde backend/):  node scripts/simular-recorrido.js <id_servicio>
// Solo contra la rama de pruebas. Se niega a correr si el host no coincide.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import pg from 'pg'

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') })

const API = process.env.SIM_API_URL || 'http://localhost:3001/api'
const USUARIO = process.env.SIM_USUARIO
const PASSWORD = process.env.SIM_PASSWORD
const HOST_OK = process.env.SIM_HOST_PERMITIDO
const CAMPO_USUARIO = process.env.SIM_CAMPO_USUARIO || 'correo'
const INTERVALO = Number(process.env.SIM_INTERVALO_MS || 3000)
const PASOS = Number(process.env.SIM_PASOS_POR_TRAMO || 8)
const KM_INICIAL = Number(process.env.SIM_KM_INICIAL || 45000)
const KM_RECORRIDO = Number(process.env.SIM_KM_RECORRIDO || 12)
const idServicio = Number(process.argv[2])

const salir = (m) => { console.error(`✖ ${m}`); process.exit(1) }
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

/* ── Protecciones ── */
/*
if (!idServicio) salir('Indica el id del servicio: node scripts/simular-recorrido.js 18')
if (!USUARIO || !PASSWORD) salir('Define SIM_USUARIO y SIM_PASSWORD en backend/.env')
if (!HOST_OK) salir('Define SIM_HOST_PERMITIDO (parte del host de seed-prueba) en backend/.env')
if (!process.env.DATABASE_URL?.includes(HOST_OK))
  salir('DATABASE_URL NO coincide con la rama de pruebas. Abortado para no tocar producción.')
if (!/localhost|127\.0\.0\.1/.test(API) && process.env.SIM_PERMITIR_REMOTO !== 'si')
  salir('La API no es local. Si es tu backend de pruebas, define SIM_PERMITIR_REMOTO=si')

/* ── Cliente HTTP ── */
/*
let token = ''
const http = async (metodo, ruta, cuerpo) => {
  const res = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(`${metodo} ${ruta} → ${res.status}: ${json.message || json.mensaje || JSON.stringify(json)}`)
  }
  return json
}

/* ── Centroides de las subzonas (solo lectura) ── */
/*
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const centroides = async (ids) => {
  const { rows } = await pool.query(
    `SELECT id_subzona,
            ST_Y(ST_PointOnSurface(geometria_poligono)) AS lat,
            ST_X(ST_PointOnSurface(geometria_poligono)) AS lng
       FROM subzona WHERE id_subzona = ANY($1::int[])`,
    [ids]
  )
  return new Map(rows.map((r) => [r.id_subzona, { lat: Number(r.lat), lng: Number(r.lng) }]))
}

/* ── Estado del servicio ── */
/*
let iniciado = false
let finalizado = false

const enviarPosicion = (lat, lng) =>
  http('POST', `/servicios/${idServicio}/ubicacion`, {
    lat,
    lng,
    velocidad_kmh: 20 + Math.round(Math.random() * 10),
  })

const finalizar = async () => {
  if (!iniciado || finalizado) return
  finalizado = true
  const km = KM_INICIAL + KM_RECORRIDO
  try {
    // Se envían los nombres más comunes; el backend toma el que reconoce
    await http('POST', `/servicios/${idServicio}/finalizar`, {
      km_final: km,
      kilometraje_final: km,
      kilometraje: km,
    })
    console.log('🏁 Servicio finalizado')
  } catch (e) {
    console.warn('No se pudo finalizar:', e.message)
  }
}

process.on('SIGINT', async () => {
  console.log('\nInterrumpido…')
  await finalizar()
  await pool.end()
  process.exit(0)
})

const main = async () => {
  // 1. Login
  const login = await http('POST', '/auth/login', { [CAMPO_USUARIO]: USUARIO, password: PASSWORD })
  token = login.token ?? login.data?.token
  if (!token) salir('El login no devolvió token. Revisa la respuesta de /auth/login.')
  console.log('✔ Sesión iniciada')

  // 2. Iniciar servicio (si falla, se aborta sin intentar finalizar)
  await http('POST', `/servicios/${idServicio}/iniciar`, {
    km_inicial: KM_INICIAL,
    kilometraje_inicial: KM_INICIAL,
    kilometraje: KM_INICIAL,
  })
  iniciado = true
  console.log(`✔ Servicio ${idServicio} en curso`)

  // 3. Subzonas pendientes, en orden
  const sub = await http('GET', `/servicios/${idServicio}/subzonas`)
  const lista = (sub.data?.subzonas ?? sub.data ?? sub.subzonas ?? [])
    .filter((s) => !s.cierre_estado)
    .sort((a, b) => a.orden - b.orden)
  if (!lista.length) {
    console.log('No hay subzonas pendientes.')
    return
  }
  const cen = await centroides(lista.map((s) => s.id_subzona))

  // 4. Punto de partida: ~400 m antes de la primera subzona
  const primera = cen.get(lista[0].id_subzona)
  if (!primera) throw new Error(`Sin geometría para ${lista[0].codigo}`)
  let actual = { lat: primera.lat + 0.0035, lng: primera.lng - 0.0035 }

  // Posición inicial: el camión aparece en el mapa de inmediato
  await enviarPosicion(actual.lat, actual.lng)
  console.log('📍 Posición inicial enviada')
  await espera(INTERVALO)

  // 5. Recorrido
  for (const s of lista) {
    const destino = cen.get(s.id_subzona)
    if (!destino) {
      console.warn(`Sin geometría para ${s.codigo}, se omite el trayecto`)
      continue
    }
    console.log(`→ Rumbo a ${s.codigo} · ${s.nombre}`)
    for (let i = 1; i <= PASOS; i++) {
      const t = i / PASOS
      await enviarPosicion(
        actual.lat + (destino.lat - actual.lat) * t,
        actual.lng + (destino.lng - actual.lng) * t
      )
      await espera(INTERVALO)
    }
    actual = destino
    await http('POST', `/servicios/${idServicio}/subzonas/${s.id_subzona}/cerrar`, {
      tachos: [],
      observacion: 'Simulación de demostración',
    })
    console.log(`  ✔ ${s.codigo} cerrada`)
  }
}

main()
  .catch((e) => console.error('✖', e.message))
  .finally(async () => {
    await finalizar()
    await pool.end()
  })
    */
  