import { useCallback, useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Polyline, GeoJSON, CircleMarker, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { getRecorrido } from '../../services/servicios.service'

const COLOR_SUBZONA = { CERRADA: '#16a34a', OMITIDA: '#f59e0b', PENDIENTE: '#3b82f6' }
const TIPOS = {
  FALLA_MECANICA: 'Falla mecánica', VIA_BLOQUEADA: 'Vía bloqueada',
  TACHO_DAÑADO: 'Tacho dañado', ACCIDENTE: 'Accidente', OTRO: 'Otro',
}

const pin = (emoji, tam = 30) =>
  L.divIcon({
    className: 'siger-pin',
    html: `<div style="font-size:${tam - 6}px;line-height:${tam}px;text-align:center;
                     width:${tam}px;height:${tam}px;border-radius:50%;background:#fff;
                     box-shadow:0 1px 4px rgba(0,0,0,.4)">${emoji}</div>`,
    iconSize: [tam, tam],
    iconAnchor: [tam / 2, tam / 2],
  })

const ICONO_CAMION = pin('🚛', 36)
const ICONO_INCIDENCIA = pin('⚠️', 30)

const colorTacho = (t) => {
  if (t.vaciado == null) return '#9ca3af'
  if (t.vaciado && t.estado_fisico === 'BUENO') return '#16a34a'
  return '#ef4444'
}

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : ''

/* Encuadra el mapa una sola vez con todo lo que haya para mostrar */
function Encuadre({ datos }) {
  const map = useMap()
  const hecho = useRef(false)
  useEffect(() => {
    if (hecho.current || !datos) return
    const grupo = L.featureGroup()
    datos.subzonas.forEach((z) => z.geojson && grupo.addLayer(L.geoJSON(z.geojson)))
    datos.puntos.forEach((p) => grupo.addLayer(L.marker([p.lat, p.lng])))
    if (datos.posicion) grupo.addLayer(L.marker([datos.posicion.lat, datos.posicion.lng]))
    const b = grupo.getBounds()
    if (b.isValid()) {
      map.fitBounds(b, { padding: [24, 24], maxZoom: 18 })
      hecho.current = true
    }
  }, [datos, map])
  return null
}

export default function MapaServicio({ idServicio, altura = 360, refrescarMs = 15000 }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    try {
      const { data } = await getRecorrido(idServicio)
      setDatos(data.data)
      setError('')
    } catch (err) {
      setError(err.response?.data?.mensaje || 'No se pudo cargar el mapa.')
    }
  }, [idServicio])

  useEffect(() => { cargar() }, [cargar])

  const enCurso = datos?.estado === 'EN_CURSO'
  useEffect(() => {
    if (!enCurso || !refrescarMs) return undefined
    const t = setInterval(cargar, refrescarMs)
    return () => clearInterval(t)
  }, [enCurso, refrescarMs, cargar])

  if (error) {
    return <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
  }
  if (!datos) return <p className="text-center text-gray-400 py-10">Cargando mapa…</p>

  const linea = datos.puntos.map((p) => [p.lat, p.lng])
  const hayAlgo = datos.subzonas.some((z) => z.geojson) || linea.length || datos.posicion

  return (
    <div className="flex flex-col gap-2">
      <div
  className="relative z-0 rounded-xl overflow-hidden shadow-sm border border-gray-100" style={{ height: altura, isolation: 'isolate' }}>

        <MapContainer
          center={[-12.5933, -69.1891]} zoom={14}
          style={{ height: '100%', width: '100%' }} scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Encuadre datos={datos} />

          {datos.subzonas.map((z) => {
            if (!z.geojson) return null
            const color = COLOR_SUBZONA[z.cierre_estado ?? 'PENDIENTE']
            return (
              <GeoJSON
                key={`${z.id_subzona}-${z.cierre_estado}`}
                data={z.geojson}
                style={{ color, weight: 2, fillColor: color, fillOpacity: 0.18 }}
              >
                <Popup>
                  <strong>{z.codigo}</strong>{z.nombre ? ` · ${z.nombre}` : ''}<br />
                  {z.cierre_estado ?? 'PENDIENTE'}
                </Popup>
              </GeoJSON>
            )
          })}

          {linea.length > 1 && <Polyline positions={linea} pathOptions={{ color: '#2563eb', weight: 4 }} />}

          {datos.tachos.map((t) => (
            <CircleMarker
              key={t.id_tacho} center={[t.lat, t.lng]} radius={5}
              pathOptions={{ color: '#fff', weight: 1, fillColor: colorTacho(t), fillOpacity: 1 }}
            >
              <Popup>
                <strong>{t.codigo}</strong><br />
                {t.estado_fisico}
                {t.vaciado != null && (t.vaciado ? ' · vaciado' : ' · no vaciado')}
              </Popup>
            </CircleMarker>
          ))}

          {datos.incidencias.map((i) => (
            <Marker key={i.id_incidencia} position={[i.lat, i.lng]} icon={ICONO_INCIDENCIA}>
              <Popup>
                <strong>{TIPOS[i.tipo_incidencia] ?? i.tipo_incidencia}</strong><br />
                {i.descripcion}<br />
                <small>{i.estado} · {hora(i.reportado_en)}</small>
              </Popup>
            </Marker>
          ))}

          {datos.posicion && (
            <Marker position={[datos.posicion.lat, datos.posicion.lng]} icon={ICONO_CAMION}>
              <Popup>Posición actual</Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {!hayAlgo && (
        <p className="text-xs text-gray-500 text-center">
          Aún no hay datos para mostrar en el mapa.
        </p>
      )}

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500 px-1">
        <span><span style={{ color: COLOR_SUBZONA.CERRADA }}>■</span> Cerrada</span>
        <span><span style={{ color: COLOR_SUBZONA.OMITIDA }}>■</span> Omitida</span>
        <span><span style={{ color: COLOR_SUBZONA.PENDIENTE }}>■</span> Pendiente</span>
        <span>🚛 Camión</span>
        <span>⚠️ Incidencia</span>
        {enCurso && <span>🔄 Se actualiza solo</span>}
      </div>
    </div>
  )
}