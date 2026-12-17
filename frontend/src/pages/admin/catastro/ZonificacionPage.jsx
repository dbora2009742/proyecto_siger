import { useEffect, useRef, useState, useCallback } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

import {
  getZonasMacro,
  getSubzonas,
  crearZonaMacro,
  crearSubzona,
  editarSubzona,
  cambiarEstado,
  actualizarGeometriaMacro,
} from '../../../services/zonificacion.service'

const COLORES = ['#00b488', '#2563eb', '#d97706', '#dc2626', '#7c3aed']
const colorPorZona = (id) => COLORES[(id - 1) % COLORES.length]

const LABEL = 'text-[11px] font-bold text-slate-500 uppercase tracking-wide'
const INPUT =
  'w-full border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#00b488]/40'

const esMovil = () => window.matchMedia('(max-width: 1023px)').matches

const NOMINATIM = 'https://nominatim.openstreetmap.org/search'
// Recuadro alrededor de Puerto Maldonado: oeste, norte, este, sur
const VIEWBOX = '-69.30,-12.50,-69.10,-12.70'

// Expande abreviaturas comunes: "av 28 de julio" → "Avenida 28 de julio"
const normalizarCalle = (q) =>
  q
    .trim()
    .replace(/\bav\.?(?=\s)/gi, 'Avenida')
    .replace(/\bjr\.?(?=\s)/gi, 'Jirón')
    .replace(/\bpsje\.?(?=\s)/gi, 'Pasaje')

/* ── Mantiene el mapa bien dibujado cuando cambia el tamaño de su contenedor ── */
function AjustarTamano() {
  const map = useMap()
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(map.getContainer())
    return () => ro.disconnect()
  }, [map])
  return null
}

/* ── Capas zonas macro ── */
function CapasMacro({ zonasMacro, macroResaltada }) {
  const map = useMap()
  const layersRef = useRef({})

  useEffect(() => {
    Object.values(layersRef.current).forEach(l => l.remove())
    layersRef.current = {}
    zonasMacro.forEach((z) => {
      if (!z.geojson) return
      const color = colorPorZona(z.id_zona_macro)
      const esSel = macroResaltada === z.id_zona_macro
      layersRef.current[z.id_zona_macro] = L.geoJSON(z.geojson, {
        interactive: false,
        style: {
          color,
          fillColor: color,
          fillOpacity: esSel ? 0.13 : 0.04,
          weight: esSel ? 3 : 1.5,
          dashArray: '8,5',
        },
      }).addTo(map)
    })
    return () => {
      Object.values(layersRef.current).forEach(l => l.remove())
      layersRef.current = {}
    }
  }, [zonasMacro, macroResaltada, map])

  return null
}

/* ── Capas subzonas ── */
function CapasSubzonas({ subzonas, seleccionada, onSeleccionar, interactivo }) {
  const map = useMap()
  const layersRef = useRef({})
  const onSelRef = useRef(onSeleccionar)

  // El callback cambia en cada render; se guarda en ref para no reconstruir las capas
  useEffect(() => { onSelRef.current = onSeleccionar }, [onSeleccionar])

  useEffect(() => {
    Object.values(layersRef.current).forEach(l => l.remove())
    layersRef.current = {}
    subzonas.forEach((s) => {
      if (!s.geojson) return
      const color  = colorPorZona(s.id_zona_macro)
      const activa = s.estado === 'ACTIVA'
      const esSel  = seleccionada?.id_subzona === s.id_subzona
      const layer = L.geoJSON(s.geojson, {
        // Mientras se dibuja, los polígonos no interceptan los clics
        interactive: interactivo,
        style: {
          color,
          fillColor: color,
          fillOpacity: esSel ? 0.38 : activa ? 0.18 : 0.06,
          weight: esSel ? 3 : 1.8,
          dashArray: activa ? null : '6,4',
        },
      })
      if (interactivo) {
        layer
          .bindTooltip(`<b>${s.codigo}</b><br/>${s.nombre}`, { sticky: true })
          .on('click', () => onSelRef.current(s))
      }
      layer.addTo(map)
      layersRef.current[s.id_subzona] = layer
    })
    return () => {
      Object.values(layersRef.current).forEach(l => l.remove())
      layersRef.current = {}
    }
  }, [subzonas, seleccionada, interactivo, map])

  return null
}

/* ── Dibujador ── */
function Dibujador({ activo, puntosActuales, onAgregarPunto, onCancelar }) {
  const map = useMap()
  const markersRef  = useRef([])
  const polylineRef = useRef(null)
  const activoRef   = useRef(false)

  useEffect(() => { activoRef.current = activo }, [activo])

  useEffect(() => {
    markersRef.current.forEach(m => m.remove())
    markersRef.current = []
    polylineRef.current?.remove()
    polylineRef.current = null

    if (!puntosActuales.length) return

    puntosActuales.forEach(([lat, lng]) => {
      markersRef.current.push(
        L.circleMarker([lat, lng], {
          radius: 6, color: '#00b488', fillColor: '#fff', fillOpacity: 1, weight: 2,
        }).addTo(map)
      )
    })

    if (puntosActuales.length > 1) {
      polylineRef.current = L.polyline(puntosActuales, {
        color: '#00b488', dashArray: '6,4', weight: 2,
      }).addTo(map)
    }
  }, [puntosActuales, map])

  useEffect(() => {
    if (activo) {
      map.getContainer().style.cursor = 'crosshair'
    } else {
      map.getContainer().style.cursor = ''
      markersRef.current.forEach(m => m.remove())
      markersRef.current = []
      polylineRef.current?.remove()
      polylineRef.current = null
    }
  }, [activo, map])

  useEffect(() => {
    if (!activo) return
    const handleClick = (e) => {
      if (!activoRef.current) return
      onAgregarPunto([e.latlng.lat, e.latlng.lng])
    }
    const handleKey = (e) => {
      if (e.key === 'Escape' && activoRef.current) onCancelar()
    }
    map.on('click', handleClick)
    window.addEventListener('keydown', handleKey)
    return () => {
      map.off('click', handleClick)
      window.removeEventListener('keydown', handleKey)
    }
  }, [activo, map, onAgregarPunto, onCancelar])

  return null
}

/* ── Validar auto-intersección (incluye el lado de cierre) ── */
function tieneLineasCruzadas(coords) {
  const cruzan = (p1, p2, p3, p4) => {
    const d = (p2[0]-p1[0])*(p4[1]-p3[1]) - (p2[1]-p1[1])*(p4[0]-p3[0])
    if (d === 0) return false
    const t = ((p3[0]-p1[0])*(p4[1]-p3[1]) - (p3[1]-p1[1])*(p4[0]-p3[0])) / d
    const u = ((p3[0]-p1[0])*(p2[1]-p1[1]) - (p3[1]-p1[1])*(p2[0]-p1[0])) / d
    return t > 0 && t < 1 && u > 0 && u < 1
  }
  const ring = [...coords, coords[0]]
  const n = ring.length - 1 // cantidad de lados
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const adyacentes = j === i + 1 || (i === 0 && j === n - 1)
      if (adyacentes) continue
      if (cruzan(ring[i], ring[i + 1], ring[j], ring[j + 1])) return true
    }
  }
  return false
}

/* ══════════════════════════════════════════════════════════ */
export default function ZonificacionPage() {
  const [zonasMacro, setZonasMacro] = useState([])
  const [subzonas,   setSubzonas]   = useState([])
  const [cargando,   setCargando]   = useState(true)
  const [error,      setError]      = useState('')
  const [mapaListo,  setMapaListo]  = useState(false)

  // Panel
  const [modoPanel,       setModoPanel]       = useState(false)
  const [tipoPanel,       setTipoPanel]       = useState(null)
  const [subzonaEditando, setSubzonaEditando] = useState(null)

  // Macro nueva
  const [macroNuevaCodigo, setMacroNuevaCodigo] = useState('')
  const [macroNuevaNombre, setMacroNuevaNombre] = useState('')
  const [macroNuevaDesc,   setMacroNuevaDesc]   = useState('')

  // Macro polígono
  const [macroSelecId, setMacroSelecId] = useState('')

  // Subzona
  const [subMacroId, setSubMacroId] = useState('')
  const [subCodigo,  setSubCodigo]  = useState('')
  const [subNombre,  setSubNombre]  = useState('')

  // Dibujo
  const [dibujando,      setDibujando]      = useState(false)
  const [puntosActuales, setPuntosActuales] = useState([])
  const [geojsonListo,   setGeojsonListo]   = useState(null)

  // Mapa
  const [seleccionada, setSeleccionada] = useState(null)

  // Panel
  const [errorPanel, setErrorPanel] = useState('')
  const [guardando,  setGuardando]  = useState(false)
  const [subModoMacro, setSubModoMacro] = useState('nueva')

  const mapaRef  = useRef(null)
  const panelRef = useRef(null)
  
  // Buscador de calles
  const [mapa, setMapa]               = useState(null)
  const [busqueda, setBusqueda]       = useState('')
  const [resultados, setResultados]   = useState([])
  const [buscando, setBuscando]       = useState(false)
  const [msgBusqueda, setMsgBusqueda] = useState('')
  const marcadorBusqueda              = useRef(null)

  const buscarCalle = async (e) => {
    e.preventDefault()
    const q = normalizarCalle(busqueda)
    if (q.length < 3) return
    setBuscando(true); setMsgBusqueda(''); setResultados([])
    try {
      const params = new URLSearchParams({
        format: 'jsonv2', q, countrycodes: 'pe', viewbox: VIEWBOX,
        bounded: '1', limit: '6', 'accept-language': 'es',
      })
      const res = await fetch(`${NOMINATIM}?${params}`)
      if (!res.ok) throw new Error('busqueda')
      const data = await res.json()
      if (data.length === 0) setMsgBusqueda('Sin resultados. Prueba con otro nombre, por ejemplo "Avenida 28 de Julio".')
      setResultados(data)
    } catch {
      setMsgBusqueda('No se pudo buscar. Revisa tu conexión.')
    } finally {
      setBuscando(false)
    }
  }

  const irAResultado = (r) => {
    if (!mapa) return
    const lat = Number(r.lat)
    const lng = Number(r.lon)
    if (r.boundingbox) {
      const [s, n, o, e] = r.boundingbox.map(Number)
      mapa.fitBounds([[s, o], [n, e]], { maxZoom: 18 })
    } else {
      mapa.flyTo([lat, lng], 17)
    }
    marcadorBusqueda.current?.remove()
    marcadorBusqueda.current = L.circleMarker([lat, lng], {
      radius: 8, color: '#dc2626', fillColor: '#dc2626', fillOpacity: 0.35, weight: 2,
    }).addTo(mapa)
    setResultados([])
  }

  const limpiarBusqueda = () => {
    marcadorBusqueda.current?.remove()
    marcadorBusqueda.current = null
    setBusqueda(''); setResultados([]); setMsgBusqueda('')
  }


  const irA = (ref) => {
    if (!esMovil()) return
    requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  // En móvil, al abrir el panel la página baja hasta él
  useEffect(() => { if (modoPanel) irA(panelRef) }, [modoPanel])

  /* ── Carga ── */
  const cargar = useCallback(async () => {
    try {
      const [zm, sz] = await Promise.all([getZonasMacro(), getSubzonas()])
      setZonasMacro(zm)
      setSubzonas(sz)
      setMapaListo(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  /* ── Reset de dibujo ── */
  const resetDibujo = () => {
    setGeojsonListo(null)
    setPuntosActuales([])
    setDibujando(false)
  }

  /* ── Dibujo ── */
  const agregarPunto = useCallback((p) => setPuntosActuales(prev => [...prev, p]), [])
  const deshacerPunto = useCallback(() => setPuntosActuales(prev => prev.slice(0, -1)), [])

  const cerrarPoligono = useCallback(() => {
    if (puntosActuales.length < 3) {
      setErrorPanel('Necesitas al menos 3 puntos para cerrar el polígono.')
      return
    }
    const coords = puntosActuales.map(([lat, lng]) => [lng, lat]) // GeoJSON = [lng, lat]
    if (tieneLineasCruzadas(coords)) {
      setErrorPanel('El polígono tiene líneas cruzadas. Usa "Deshacer" para corregir o cancela el dibujo.')
      return
    }
    setGeojsonListo({ type: 'Polygon', coordinates: [[...coords, coords[0]]] })
    setPuntosActuales([])
    setDibujando(false)
    setErrorPanel('')
    irA(panelRef)
  }, [puntosActuales])

  const cancelarDibujo = useCallback(() => {
    setPuntosActuales([])
    setDibujando(false)
    irA(panelRef)
  }, [])

  const iniciarDibujo = () => {
    setPuntosActuales([])
    setGeojsonListo(null)
    setDibujando(true)
    setErrorPanel('')
    irA(mapaRef)
  }

  /* ── Abrir / cerrar panel ── */
  const limpiarCampos = () => {
    setMacroNuevaCodigo(''); setMacroNuevaNombre(''); setMacroNuevaDesc('')
    setMacroSelecId('')
    setSubMacroId(''); setSubCodigo(''); setSubNombre('')
    resetDibujo()
    setErrorPanel('')
  }

  const abrirNuevo = () => {
    setSubzonaEditando(null)
    setTipoPanel(null)
    setSubModoMacro('nueva')
    setSeleccionada(null)
    limpiarCampos()
    setModoPanel(true)
  }

  const abrirEdicion = (s) => {
    setSubzonaEditando(s)
    setTipoPanel('subzona')
    setSubMacroId(String(s.id_zona_macro))
    setSubCodigo(s.codigo)
    setSubNombre(s.nombre)
    resetDibujo()
    setErrorPanel('')
    setSeleccionada(s)
    setModoPanel(true)
  }

  const cancelar = () => {
    setModoPanel(false)
    setTipoPanel(null)
    setSubzonaEditando(null)
    setSeleccionada(null)
    limpiarCampos()
  }

  /* ── Guardar ── */
  const guardarMacroNueva = async () => {
    if (!macroNuevaCodigo.trim()) return setErrorPanel('El código es obligatorio.')
    if (!macroNuevaNombre.trim()) return setErrorPanel('El nombre es obligatorio.')
    setGuardando(true); setErrorPanel('')
    try {
      await crearZonaMacro({
        codigo:      macroNuevaCodigo.trim(),
        nombre:      macroNuevaNombre.trim(),
        descripcion: macroNuevaDesc.trim() || null,
      })
      cancelar(); cargar()
    } catch (e) {
      setErrorPanel(e.message)
    } finally {
      setGuardando(false)
    }
  }

  const guardarPoligonoMacro = async () => {
    if (!macroSelecId) return setErrorPanel('Selecciona una zona macro.')
    if (!geojsonListo) return setErrorPanel('Dibuja el polígono en el mapa.')
    setGuardando(true); setErrorPanel('')
    try {
      await actualizarGeometriaMacro(macroSelecId, geojsonListo)
      cancelar(); cargar()
    } catch (e) {
      setErrorPanel(e.message)
    } finally {
      setGuardando(false)
    }
  }

  const guardarSubzona = async () => {
    if (!subMacroId)       return setErrorPanel('Selecciona un sector.')
    if (!subCodigo.trim()) return setErrorPanel('El código es obligatorio.')
    if (!subNombre.trim()) return setErrorPanel('El nombre es obligatorio.')
    // El polígono solo es obligatorio al crear; al editar es opcional
    if (!subzonaEditando && !geojsonListo)
      return setErrorPanel('Debes dibujar y cerrar el polígono en el mapa.')

    setGuardando(true); setErrorPanel('')
    try {
      if (subzonaEditando) {
        await editarSubzona(subzonaEditando.id_subzona, {
          id_zona_macro: subMacroId,
          nombre:        subNombre.trim(),
          geojson:       geojsonListo ?? undefined,
        })
      } else {
        await crearSubzona({
          id_zona_macro: subMacroId,
          codigo:        subCodigo.trim(),
          nombre:        subNombre.trim(),
          geojson:       geojsonListo,
        })
      }
      cancelar(); cargar()
    } catch (e) {
      setErrorPanel(e.message)
    } finally {
      setGuardando(false)
    }
  }

  const guardar = () => {
    if (tipoPanel === 'macro') {
      subModoMacro === 'nueva' ? guardarMacroNueva() : guardarPoligonoMacro()
    } else {
      guardarSubzona()
    }
  }

  const toggleEstado = async (s) => {
    const nuevo = s.estado === 'ACTIVA' ? 'INACTIVA' : 'ACTIVA'
    try {
      await cambiarEstado(s.id_subzona, nuevo)
      cargar()
    } catch (e) {
      setError(e.message)
    }
  }

  const macroResaltada = subModoMacro === 'poligono' && macroSelecId
    ? Number(macroSelecId)
    : subMacroId ? Number(subMacroId) : null

  const plural = (n, s) => `${n} ${s}${n !== 1 ? 's' : ''}`

  /* ── Controles de dibujo dentro del panel ── */
  const controlesDibujo = (
    <>
      {!dibujando && !geojsonListo && (
        <button
          onClick={iniciarDibujo}
          className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold border border-[#00b488] text-[#00b488] bg-white hover:bg-emerald-50 transition-colors"
        >
          🖊️ {subzonaEditando ? 'Redibujar polígono' : 'Iniciar dibujo en mapa'}
        </button>
      )}

      {dibujando && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-[11px] text-amber-800">
          🖊️ <strong>Dibujando en el mapa…</strong> Usa la barra sobre el mapa para deshacer, cerrar o cancelar.
        </div>
      )}

      {geojsonListo && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 text-[11px] text-emerald-700 font-medium">
          ✅ Polígono listo ({geojsonListo.coordinates[0].length - 1} vértices)
          <button
            onClick={iniciarDibujo}
            className="ml-auto px-2 py-1 text-slate-500 hover:text-red-500 text-xs"
          >✕ Redibujar</button>
        </div>
      )}
    </>
  )

  /* ══════════════════════════════════════════════════════ */
  return (
    <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">
      {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                stroke="#00b488" strokeWidth="2" strokeLinejoin="round"/>
              <circle cx="12" cy="9" r="2.5" stroke="#00b488" strokeWidth="2"/>
              <path d="M7 20.5c0 0 1.5 1.5 5 1.5s5-1.5 5-1.5" stroke="#00b488" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">Zonificación territorial</h1>
            <p className="text-xs text-slate-500 mt-0.5">Gestión de zonas macro y subzonas con georreferenciación en mapa interactivo</p>
          </div>
        </div>
        <button
          onClick={abrirNuevo}
          className="flex items-center justify-center gap-2 bg-[#00b488] hover:bg-[#009e78] text-white font-bold text-sm px-5 py-3 sm:py-2.5 rounded-xl shadow transition-colors"
        >
          <span className="text-lg leading-none">+</span> Nueva Zona / Subzona
        </button>
      </div>

      {/* Error global */}
      {error && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3">
          <span><span className="font-bold">Error:</span> {error}</span>
          <button onClick={() => setError('')} className="ml-auto underline shrink-0">cerrar</button>
        </div>
      )}

      {/* Mapa + Panel */}
      <div className="flex flex-col lg:flex-row gap-4">

        {/* Mapa */}
        <div
          ref={mapaRef}
          className="relative isolate w-full lg:flex-1 h-[60vh] min-h-[340px] lg:h-[560px] rounded-xl overflow-hidden shadow-sm border border-slate-200 scroll-mt-20"
        >
          <MapContainer
            ref={setMapa}
            center={[-12.5931, -69.1892]}
            zoom={13}
            style={{ height: '100%', width: '100%' }}
            doubleClickZoom={false}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="© OpenStreetMap"
            />
            <AjustarTamano />
            {mapaListo && (
              <>
                <CapasMacro zonasMacro={zonasMacro} macroResaltada={macroResaltada} />
                <CapasSubzonas
                  subzonas={subzonas}
                  seleccionada={seleccionada}
                  onSeleccionar={abrirEdicion}
                  interactivo={!dibujando}
                />
              </>
            )}
            <Dibujador
              activo={dibujando}
              puntosActuales={puntosActuales}
              onAgregarPunto={agregarPunto}
              onCancelar={cancelarDibujo}
            />
          </MapContainer>
          
          {/* Buscador de calles */}
          <div className="absolute top-3 left-14 right-3 sm:right-auto sm:w-80 z-[1000]">
            <form onSubmit={buscarCalle} className="flex gap-1.5 bg-white/95 backdrop-blur rounded-xl border border-slate-200 shadow p-1.5">
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar calle… ej. Av 28 de Julio"
                className="min-w-0 flex-1 px-2 py-1.5 text-base sm:text-xs text-slate-700 bg-transparent focus:outline-none"
              />
              {busqueda && (
                <button type="button" onClick={limpiarBusqueda} aria-label="Limpiar"
                  className="px-2 text-slate-400 hover:text-red-500 text-xs">✕</button>
              )}
              <button type="submit" disabled={buscando || busqueda.trim().length < 3}
                className="px-3 rounded-lg bg-[#00b488] hover:bg-[#009e78] text-white text-xs font-bold disabled:opacity-50">
                {buscando ? '…' : '🔍'}
              </button>
            </form>

            {(resultados.length > 0 || msgBusqueda) && (
              <div className="mt-1.5 bg-white rounded-xl border border-slate-200 shadow overflow-hidden">
                {msgBusqueda && <p className="px-3 py-2 text-[11px] text-slate-500">{msgBusqueda}</p>}
                {resultados.map((r) => (
                  <button key={r.place_id} type="button" onClick={() => irAResultado(r)}
                    className="block w-full text-left px-3 py-2 text-[11px] text-slate-700 hover:bg-emerald-50 border-b border-slate-100 last:border-0">
                    <span className="font-bold">{r.name || r.display_name.split(',')[0]}</span>
                    <span className="block text-slate-400 truncate">{r.display_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Barra flotante de dibujo (fuera del MapContainer: sus clics no agregan puntos) */}
          {dibujando && (
            <div className="absolute inset-x-2 bottom-2 sm:left-auto sm:right-3 sm:bottom-3 sm:w-72 z-[1000] bg-white/95 backdrop-blur rounded-2xl border border-amber-200 shadow-lg p-3 flex flex-col gap-2">
              <p className="text-[11px] text-amber-800">
                🖊️ Toca el mapa para agregar vértices ·{' '}
                <strong>{plural(puntosActuales.length, 'punto')}</strong>
                {puntosActuales.length >= 3 && (
                  <span className="text-emerald-700 font-bold"> — listo para cerrar</span>
                )}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={deshacerPunto}
                  disabled={puntosActuales.length === 0}
                  className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                >↩ Deshacer</button>
                <button
                  onClick={cerrarPoligono}
                  disabled={puntosActuales.length < 3}
                  className="min-h-[44px] rounded-xl bg-[#00b488] text-white text-xs font-bold disabled:opacity-40 hover:bg-[#009e78] transition-colors"
                >✅ Cerrar</button>
              </div>
              <button
                onClick={cancelarDibujo}
                className="min-h-[40px] rounded-xl border border-red-200 text-xs font-bold text-red-500 hover:bg-red-50 transition-colors"
              >✕ Cancelar dibujo</button>
              {errorPanel && (
                <p className="text-[11px] text-red-600 font-medium">⚠️ {errorPanel}</p>
              )}
            </div>
          )}
        </div>

        {/* Panel */}
        {modoPanel && (
          <div
            ref={panelRef}
            className="w-full lg:w-80 lg:h-[560px] shrink-0 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden scroll-mt-20"
          >
            {/* Cabecera */}
            <div className="px-5 pt-5 pb-4 border-b border-slate-100 shrink-0">
              <h2 className="text-sm font-extrabold text-slate-800">
                {subzonaEditando ? '✏️ Editar Subzona' : '➕ Nueva Zona / Subzona'}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {subzonaEditando ? 'Modifica los datos de la subzona.' : 'Elige qué tipo de zona vas a registrar.'}
              </p>
            </div>

            {/* Cuerpo */}
            <div className="flex-1 lg:overflow-y-auto px-5 py-4 flex flex-col gap-4">

              {!subzonaEditando && (
                <div className="flex rounded-xl overflow-hidden border border-slate-200">
                  <button
                    onClick={() => { setTipoPanel('macro'); resetDibujo() }}
                    className={`flex-1 py-3 text-xs font-bold transition-colors ${
                      tipoPanel === 'macro' ? 'bg-[#00b488] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                    }`}
                  >🗺️ Zona Macro</button>
                  <button
                    onClick={() => { setTipoPanel('subzona'); resetDibujo() }}
                    className={`flex-1 py-3 text-xs font-bold border-l border-slate-200 transition-colors ${
                      tipoPanel === 'subzona' ? 'bg-[#00b488] text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                    }`}
                  >📍 Subzona</button>
                </div>
              )}

              {/* ══ ZONA MACRO ══ */}
              {tipoPanel === 'macro' && !subzonaEditando && (
                <>
                  <div className="flex rounded-lg overflow-hidden border border-slate-200 text-[11px]">
                    <button
                      onClick={() => { setSubModoMacro('nueva'); resetDibujo() }}
                      className={`flex-1 py-2.5 font-bold transition-colors ${
                        subModoMacro === 'nueva' ? 'bg-slate-700 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >Crear nueva</button>
                    <button
                      onClick={() => { setSubModoMacro('poligono'); resetDibujo() }}
                      className={`flex-1 py-2.5 font-bold border-l border-slate-200 transition-colors ${
                        subModoMacro === 'poligono' ? 'bg-slate-700 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >Dibujar polígono</button>
                  </div>

                  {subModoMacro === 'nueva' && (
                    <>
                      <div className="flex flex-col gap-1">
                        <label className={LABEL}>Código</label>
                        <input
                          value={macroNuevaCodigo}
                          onChange={e => setMacroNuevaCodigo(e.target.value.toUpperCase())}
                          placeholder="Ej. ZM-05"
                          className={`${INPUT} font-mono`}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className={LABEL}>Nombre</label>
                        <input
                          value={macroNuevaNombre}
                          onChange={e => setMacroNuevaNombre(e.target.value)}
                          placeholder="Nombre del sector"
                          className={INPUT}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className={LABEL}>
                          Descripción <span className="font-normal normal-case text-slate-400">(opcional)</span>
                        </label>
                        <textarea
                          value={macroNuevaDesc}
                          onChange={e => setMacroNuevaDesc(e.target.value)}
                          placeholder="Breve descripción del sector…"
                          rows={3}
                          className={`${INPUT} resize-none`}
                        />
                      </div>
                    </>
                  )}

                  {subModoMacro === 'poligono' && (
                    <>
                      <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-[11px] text-amber-800">
                        <strong>Nota:</strong> Selecciona la zona macro y dibuja su límite en el mapa.
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className={LABEL}>Zona Macro</label>
                        <select
                          value={macroSelecId}
                          onChange={e => { setMacroSelecId(e.target.value); resetDibujo() }}
                          className={INPUT}
                        >
                          <option value="">Selecciona una zona macro…</option>
                          {zonasMacro.map(z => (
                            <option key={z.id_zona_macro} value={z.id_zona_macro}>
                              {z.codigo} — {z.nombre}{z.geojson ? ' ✓' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      {macroSelecId && controlesDibujo}
                    </>
                  )}
                </>
              )}

              {/* ══ SUBZONA ══ */}
              {(tipoPanel === 'subzona' || subzonaEditando) && (
                <>
                  <div className="bg-sky-50 border border-sky-200 rounded-xl px-3 py-2.5 text-[11px] text-sky-800">
                    {subzonaEditando ? (
                      <>Redibuja el polígono <strong>solo si quieres cambiar su forma</strong>. Si no, se conserva el actual.</>
                    ) : (
                      <><strong>Obligatorio:</strong> dibuja el polígono en el mapa. Debe quedar <strong>dentro</strong> de la zona macro seleccionada.</>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className={LABEL}>Sector (Zona Macro)</label>
                    <select
                      value={subMacroId}
                      onChange={e => { setSubMacroId(e.target.value); resetDibujo() }}
                      className={INPUT}
                    >
                      <option value="">Selecciona un sector…</option>
                      {zonasMacro.map(z => (
                        <option key={z.id_zona_macro} value={z.id_zona_macro}>
                          {z.codigo} — {z.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className={LABEL}>Código</label>
                    <input
                      value={subCodigo}
                      onChange={e => setSubCodigo(e.target.value.toUpperCase())}
                      disabled={!!subzonaEditando}
                      placeholder="Ej. SZ-01"
                      className={`${INPUT} font-mono disabled:bg-slate-50 disabled:text-slate-400`}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className={LABEL}>Nombre</label>
                    <input
                      value={subNombre}
                      onChange={e => setSubNombre(e.target.value)}
                      placeholder="Nombre descriptivo"
                      className={INPUT}
                    />
                  </div>

                  {controlesDibujo}
                </>
              )}

              {/* Error del panel (mientras se dibuja, se muestra en la barra del mapa) */}
              {errorPanel && !dibujando && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 text-[11px] text-red-700 font-medium">
                  ⚠️ {errorPanel}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-slate-100 flex gap-2 shrink-0">
              <button
                onClick={cancelar}
                className="flex-1 py-3 sm:py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >Cancelar</button>
              <button
                onClick={guardar}
                disabled={guardando || !tipoPanel || dibujando}
                className="flex-1 py-3 sm:py-2.5 rounded-xl bg-[#00b488] hover:bg-[#009e78] text-white text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >{guardando ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </div>
        )}
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap gap-x-4 gap-y-2 px-1">
        {zonasMacro.map((z) => (
          <span key={z.id_zona_macro} className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <span
              className="inline-block w-3 h-3 rounded-sm shrink-0"
              style={{ backgroundColor: colorPorZona(z.id_zona_macro) }}
            />
            {z.codigo} — {z.nombre}
            {z.geojson
              ? <span className="text-emerald-500 font-bold ml-1">✓</span>
              : <span className="text-slate-300 ml-1">sin polígono</span>}
          </span>
        ))}
      </div>

      {/* Subzonas */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200">
          <span className="text-xs font-bold text-slate-500 tracking-wide uppercase">
            Subzonas registradas ({subzonas.length})
          </span>
        </div>

        {cargando ? (
          <div className="py-16 text-center text-slate-400 text-sm">Cargando subzonas…</div>
        ) : subzonas.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">No hay subzonas registradas aún.</div>
        ) : (
          <>
            {/* Móvil / tablet: tarjetas */}
            <div className="lg:hidden divide-y divide-slate-100">
              {subzonas.map((s) => (
                <div
                  key={s.id_subzona}
                  className={`px-4 py-4 flex flex-col gap-3 ${s.estado !== 'ACTIVA' ? 'bg-red-50/40' : 'bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-slate-700">{s.codigo}</p>
                      <p className="text-sm text-slate-800 font-semibold break-words">{s.nombre}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{s.zona_macro_codigo} — {s.zona_macro_nombre}</p>
                    </div>
                    <span className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-bold ${
                      s.estado === 'ACTIVA' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}>{s.estado}</span>
                  </div>
                  <div className="flex gap-4 text-xs text-slate-500">
                    <span>Área: <strong className="text-slate-700">{s.area_ha ?? '—'} ha</strong></span>
                    <span>Vértices: <strong className="text-slate-700">{s.num_vertices ?? '—'}</strong></span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => abrirEdicion(s)}
                      className="min-h-[44px] text-xs font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
                    >✏️ Editar</button>
                    <button
                      onClick={() => toggleEstado(s)}
                      className={`min-h-[44px] text-xs font-semibold rounded-xl border transition-colors ${
                        s.estado === 'ACTIVA'
                          ? 'border-red-200 text-red-500 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >{s.estado === 'ACTIVA' ? 'Desactivar' : 'Activar'}</button>
                  </div>
                </div>
              ))}
            </div>

            {/* Escritorio: tabla */}
            <div className="hidden lg:block">
              <div className="grid grid-cols-[1fr_2fr_2fr_1fr_1fr_1fr_1.4fr] gap-4 px-6 py-3 bg-slate-50 border-b border-slate-100">
                {['CÓDIGO','NOMBRE','SECTOR','ÁREA (ha)','VÉRTICES','ESTADO','ACCIONES'].map(h => (
                  <span key={h} className="text-[10.5px] font-bold text-slate-400 tracking-wide">{h}</span>
                ))}
              </div>
              {subzonas.map((s, i) => (
                <div
                  key={s.id_subzona}
                  className={`grid grid-cols-[1fr_2fr_2fr_1fr_1fr_1fr_1.4fr] gap-4 px-6 py-4 items-center border-b border-slate-50 transition-colors ${
                    s.estado !== 'ACTIVA' ? 'bg-red-50/40' : i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'
                  }`}
                >
                  <span className="font-mono text-xs font-bold text-slate-700">{s.codigo}</span>
                  <span className="text-xs text-slate-700">{s.nombre}</span>
                  <span className="text-xs text-slate-500">{s.zona_macro_codigo} — {s.zona_macro_nombre}</span>
                  <span className="text-xs text-slate-500">{s.area_ha ?? '—'}</span>
                  <span className="text-xs text-slate-500">{s.num_vertices ?? '—'}</span>
                  <span className={`inline-block px-2.5 py-1 rounded-full text-[10.5px] font-bold w-fit ${
                    s.estado === 'ACTIVA' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}>{s.estado}</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => abrirEdicion(s)}
                      className="text-[10.5px] font-semibold text-slate-600 border border-slate-200 rounded-lg px-2.5 py-1 hover:bg-slate-100 transition-colors"
                    >✏️ Editar</button>
                    <button
                      onClick={() => toggleEstado(s)}
                      className={`text-[10.5px] font-semibold rounded-lg px-2.5 py-1 border transition-colors ${
                        s.estado === 'ACTIVA'
                          ? 'border-red-200 text-red-500 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >{s.estado === 'ACTIVA' ? 'Desactivar' : 'Activar'}</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex items-start gap-2 px-4 sm:px-6 py-3 bg-emerald-50 border-t border-emerald-100">
          <div className="w-2 h-2 mt-1 rounded-full bg-emerald-500 shrink-0"/>
          <p className="text-[10.5px] text-emerald-800 font-medium">
            <strong>Tip:</strong> Toca un polígono en el mapa para editarlo. Usa la barra del mapa para cerrar el dibujo.
            <span className="hidden sm:inline">
              {' '}<kbd className="bg-white border border-emerald-200 rounded px-1">Esc</kbd> cancela el dibujo.
            </span>
          </p>
        </div>
      </div>

    </div>
  )
}
