import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, TileLayer, GeoJSON, CircleMarker, Circle, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { RefreshCw, CircleCheck, Clock, TriangleAlert, Truck, LocateFixed } from 'lucide-react'
import { getServiciosHoyPublico, getCamionesPublico } from '../../services/publico.service'

const CENTRO_PUERTO_MALDONADO = [-12.6, -69.19]

const ESTADO_SUBZONA = {
  CERRADA:   { texto: 'Atendida',    color: '#16a34a', clase: 'bg-green-100 text-green-700' },
  OMITIDA:   { texto: 'No atendida', color: '#f59e0b', clase: 'bg-amber-100 text-amber-700' },
  PENDIENTE: { texto: 'Pendiente',   color: '#0284c7', clase: 'bg-sky-100 text-sky-700' },
}

const ESTADO_SERVICIO = {
  PROGRAMADO: { texto: 'Programado', clase: 'bg-slate-100 text-slate-700' },
  EN_CURSO:   { texto: 'En curso',   clase: 'bg-emerald-100 text-emerald-700' },
  FINALIZADO: { texto: 'Finalizado', clase: 'bg-green-100 text-green-700' },
}

const TURNOS = { MAÑANA: 'Mañana', TARDE: 'Tarde', NOCHE: 'Noche' }

const infoSubzona = (estado) => ESTADO_SUBZONA[estado] ?? ESTADO_SUBZONA.PENDIENTE

/* Ícono del camión (divIcon: no depende de imágenes externas) */
const iconoCamion = L.divIcon({
  className: '',
  html: '<div style="font-size:26px;line-height:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))">🚛</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
})

/* Ajusta a las subzonas una sola vez; vuela a la posición del usuario si existe */
function AjustarVista({ features, pos }) {
  const map = useMap()
  const yaAjusto = useRef(false)

  useEffect(() => {
    if (yaAjusto.current || !features.length) return
    const bounds = L.geoJSON(features).getBounds()
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 })
      yaAjusto.current = true
    }
  }, [features, map])

  useEffect(() => {
    if (pos && !pos.fuera) map.flyTo([pos.lat, pos.lng], 16)
  }, [pos, map])

  return null
}

/* ¿El punto está dentro del polígono? (ray casting) */
const puntoEnGeo = (lng, lat, geo) => {
  const polys = geo.type === 'MultiPolygon' ? geo.coordinates : [geo.coordinates]
  return polys.some((poly) => {
    const ring = poly[0]
    let dentro = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]
      const [xj, yj] = ring[j]
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro
    }
    return dentro
  })
}

export default function MapaPage() {
  const [servicios, setServicios] = useState([])
  const [camiones, setCamiones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [actualizado, setActualizado] = useState(null)
  const [pos, setPos] = useState(null)
  const [errUbi, setErrUbi] = useState('')
  const [buscando, setBuscando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const res = await getServiciosHoyPublico()
      setServicios(res.data?.data?.servicios ?? [])
      setActualizado(new Date())
      setError('')
    } catch {
      setError('No pudimos cargar la información. Intenta de nuevo en unos minutos.')
    } finally {
      setCargando(false)
    }
  }, [])

  const cargarCamiones = useCallback(async () => {
    try {
      const res = await getCamionesPublico()
      setCamiones(res.data?.data?.camiones ?? [])
    } catch {
      setCamiones([]) // si falla, el mapa sigue funcionando sin camiones
    }
  }, [])

  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 60000) // estados cada minuto
    return () => clearInterval(t)
  }, [cargar])

  useEffect(() => {
    cargarCamiones()
    const t = setInterval(cargarCamiones, 10000) // camiones cada 10 s
    return () => clearInterval(t)
  }, [cargarCamiones])

  const actualizarTodo = () => {
    cargar()
    cargarCamiones()
  }

  /* Una feature por subzona, con sus datos en properties */
  const features = useMemo(
    () =>
      servicios.flatMap((s) =>
        s.subzonas
          .filter((z) => z.geojson)
          .map((z) => ({
            type: 'Feature',
            geometry: z.geojson,
            properties: {
              id: z.id, codigo: z.codigo, nombre: z.nombre,
              estado: z.estado, ruta: s.ruta, turno: s.turno,
            },
          }))
      ),
    [servicios]
  )

  const conteo = useMemo(() => {
    const c = { CERRADA: 0, OMITIDA: 0, PENDIENTE: 0 }
    servicios.forEach((s) => s.subzonas.forEach((z) => { c[z.estado] = (c[z.estado] ?? 0) + 1 }))
    return c
  }, [servicios])

  /* Camiones con los datos de su ruta (solo los que corresponden a servicios de hoy) */
  const camionesVisibles = useMemo(
    () =>
      camiones
        .map((c) => ({ ...c, servicio: servicios.find((s) => s.id === c.id_servicio) }))
        .filter((c) => c.servicio),
    [camiones, servicios]
  )

  const ubicarme = () => {
    if (!navigator.geolocation) {
      setErrUbi('Tu navegador no permite obtener la ubicación.')
      return
    }
    setBuscando(true)
    setErrUbi('')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const lat = p.coords.latitude
        const lng = p.coords.longitude
        const centro = features.length ? L.geoJSON(features).getBounds().getCenter() : null
        const fuera = centro ? L.latLng(lat, lng).distanceTo(centro) > 30000 : false
        setPos({ lat, lng, precision: p.coords.accuracy, fuera })
        setBuscando(false)
      },
      (e) => {
        setErrUbi(
          e.code === 1
            ? 'No diste permiso de ubicación. Actívalo en tu navegador para usar esta función.'
            : 'No pudimos obtener tu ubicación. Intenta de nuevo.'
        )
        setBuscando(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    )
  }

  /* Subzona del día donde está parado el usuario */
  const zonaUsuario = useMemo(() => {
    if (!pos || pos.fuera) return null
    return features.find((f) => puntoEnGeo(pos.lng, pos.lat, f.geometry))?.properties ?? null
  }, [pos, features])

  const estilo = (feature) => {
    const { color } = infoSubzona(feature.properties.estado)
    return { color, weight: 2, fillColor: color, fillOpacity: 0.35 }
  }

  const alCadaFeature = (feature, layer) => {
    const p = feature.properties
    const { texto } = infoSubzona(p.estado)
    layer.bindPopup(
      `<strong>${p.codigo}${p.nombre ? ' · ' + p.nombre : ''}</strong><br/>` +
      `${p.ruta} · Turno ${TURNOS[p.turno] ?? p.turno}<br/>` +
      `Estado: <strong>${texto}</strong>`
    )
  }

  // La key fuerza a redibujar cuando cambia algún estado
  const llaveMapa = features.map((f) => `${f.properties.id}-${f.properties.estado}`).join('|')

  const fecha = new Date().toLocaleDateString('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">

      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Mapa del día</h1>
          <p className="text-sm text-slate-500 capitalize">{fecha}</p>
        </div>
        <button
          onClick={actualizarTodo}
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
        >
          <RefreshCw size={16} /> Actualizar
          {actualizado && (
            <span className="text-xs font-normal text-slate-400">
              · {actualizado.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Resumen */}
      {!cargando && !error && servicios.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Resumen icono={CircleCheck} valor={conteo.CERRADA} texto="Atendidas" color="text-green-600" />
          <Resumen icono={Clock} valor={conteo.PENDIENTE} texto="Pendientes" color="text-sky-600" />
          <Resumen icono={TriangleAlert} valor={conteo.OMITIDA} texto="No atendidas" color="text-amber-600" />
        </div>
      )}

      {cargando && <p className="text-center text-slate-400 py-16">Cargando mapa…</p>}

      {!cargando && !error && servicios.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <Truck size={32} className="mx-auto text-slate-300" />
          <p className="mt-3 font-bold text-slate-700">Hoy no hay recojo programado</p>
          <p className="text-sm text-slate-500">Vuelve a consultar mañana.</p>
        </div>
      )}

      {/* Mapa */}
      {!cargando && !error && servicios.length > 0 && (
        <>
          {/* Ubicación del ciudadano */}
          <div className="space-y-2">
            <button
              onClick={ubicarme}
              disabled={buscando}
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 rounded-xl"
            >
              <LocateFixed size={16} />
              {buscando ? 'Buscando tu ubicación…' : 'Ver mi ubicación'}
            </button>

            {errUbi && <p className="text-sm text-red-600">{errUbi}</p>}

            {pos?.fuera && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                Parece que estás fuera de Puerto Maldonado, así que no movimos el mapa.
              </p>
            )}

            {pos && !pos.fuera && (
              <p className={`text-sm rounded-xl px-3 py-2 border ${
                zonaUsuario
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                {zonaUsuario
                  ? `Tu zona (${zonaUsuario.codigo}) tiene recojo hoy: ${zonaUsuario.ruta}, turno ${TURNOS[zonaUsuario.turno] ?? zonaUsuario.turno}.`
                  : 'Tu ubicación no está en una subzona con recojo programado hoy.'}
              </p>
            )}

            {camionesVisibles.length > 0 && (
              <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                🚛 {camionesVisibles.length === 1
                  ? 'Hay 1 camión recolector en ruta ahora.'
                  : `Hay ${camionesVisibles.length} camiones recolectores en ruta ahora.`}
              </p>
            )}
          </div>

          <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm h-[55vh] min-h-[340px] relative z-0">
            <MapContainer
              center={CENTRO_PUERTO_MALDONADO}
              zoom={14}
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <GeoJSON key={llaveMapa} data={{ type: 'FeatureCollection', features }}
                style={estilo} onEachFeature={alCadaFeature} />
              <AjustarVista features={features} pos={pos} />

              {/* Camiones en curso */}
              {camionesVisibles.map((c) => (
                <Marker key={c.id_servicio} position={[c.lat, c.lng]} icon={iconoCamion}>
                  <Popup>
                    <strong>{c.servicio.ruta}</strong><br />
                    Turno {TURNOS[c.servicio.turno] ?? c.servicio.turno}<br />
                    {c.segundos < 90
                      ? 'Señal en vivo'
                      : `Última señal hace ${Math.round(c.segundos / 60)} min`}
                  </Popup>
                </Marker>
              ))}

              {/* Ubicación del ciudadano */}
              {pos && !pos.fuera && (
                <>
                  <Circle center={[pos.lat, pos.lng]} radius={pos.precision}
                    pathOptions={{ color: '#2563eb', weight: 1, fillOpacity: 0.1 }} />
                  <CircleMarker center={[pos.lat, pos.lng]} radius={8}
                    pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }} />
                </>
              )}
            </MapContainer>
          </div>

          {/* Leyenda */}
          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            {Object.values(ESTADO_SUBZONA).map((e) => (
              <span key={e.texto} className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: e.color }} />
                {e.texto}
              </span>
            ))}
            <span className="inline-flex items-center gap-2">🚛 Camión en ruta</span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-blue-600 border-2 border-white shadow" />
              Tu ubicación
            </span>
          </div>

          {/* Detalle por ruta */}
          <div className="space-y-3">
            {servicios.map((s) => {
              const est = ESTADO_SERVICIO[s.estado] ?? ESTADO_SERVICIO.PROGRAMADO
              return (
                <section key={s.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-extrabold text-slate-800">{s.ruta}</h2>
                      <p className="text-sm text-slate-500">Turno {TURNOS[s.turno] ?? s.turno}</p>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${est.clase}`}>
                      {est.texto}
                    </span>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-100">
                    {s.subzonas.map((z) => {
                      const e = infoSubzona(z.estado)
                      return (
                        <li key={z.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                          <span className="text-slate-700">
                            <strong>{z.codigo}</strong>{z.nombre ? ` · ${z.nombre}` : ''}
                          </span>
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${e.clase}`}>
                            {e.texto}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function Resumen({ icono: Icono, valor, texto, color }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-sm text-center">
      <Icono size={20} className={`mx-auto ${color}`} />
      <p className="mt-1 text-2xl font-extrabold text-slate-800">{valor}</p>
      <p className="text-[11px] text-slate-500">{texto}</p>
    </div>
  )
}