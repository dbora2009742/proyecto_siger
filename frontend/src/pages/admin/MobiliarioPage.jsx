import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Polygon, Marker, Popup, ZoomControl, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { QRCodeSVG } from 'qrcode.react'
import { getTachos, crearTacho, editarTacho, darBajaTacho, getSubzonas } from '../../services/tachos.service'

/* ── fix íconos Leaflet con Vite ── */
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

/* ── colores e íconos (con caché para no recrearlos en cada render) ── */
const COLORES_TIPO = {
  ORGANICO:   '#16a34a',
  INORGANICO: '#2563eb',
  RECICLABLE: '#0891b2',
  PELIGROSO:  '#dc2626',
  GENERAL:    '#64748b',
}

const cacheIconos = {}
const crearIconoTacho = (tipo, esNuevo = false) => {
  const clave = `${tipo}-${esNuevo}`
  if (cacheIconos[clave]) return cacheIconos[clave]
  const color = esNuevo ? '#00b488' : (COLORES_TIPO[tipo] ?? '#64748b')
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42">
      <filter id="s"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.35"/></filter>
      <path filter="url(#s)" fill="${color}" stroke="white" stroke-width="2"
        d="M16 2 C7 2 2 9 2 16 C2 26 16 40 16 40 C16 40 30 26 30 16 C30 9 25 2 16 2Z"/>
      <circle fill="white" cx="16" cy="16" r="7"/>
      <text x="16" y="20" text-anchor="middle" font-size="9" font-weight="800" fill="${color}">♻</text>
    </svg>`
  cacheIconos[clave] = L.divIcon({
    html: svg, className: '', iconSize: [32, 42], iconAnchor: [16, 42], popupAnchor: [0, -44],
  })
  return cacheIconos[clave]
}

/* ── labels ── */
const LABEL_TIPO = {
  ORGANICO: 'Orgánico / Aprovechable',
  INORGANICO: 'Inorgánico',
  RECICLABLE: 'Reciclable',
  PELIGROSO: 'Peligroso',
  GENERAL: 'General',
}
const LABEL_EST_OP = {
  OPERATIVO: 'Operativo',
  FUERA_DE_SERVICIO: 'Fuera de servicio',
  EN_MANTENIMIENTO: 'En mantenimiento',
}
const LABEL_EST_FIS = { BUENO: 'Bueno', DETERIORADO: 'Deteriorado', DAÑADO: 'Dañado' }

/* ── capacidad sugerida al CREAR (al editar se conserva la real) ── */
const CAP_DEFAULT = {
  ORGANICO: 1100, INORGANICO: 240, RECICLABLE: 240,
  PELIGROSO: 120, GENERAL: 240,
}

const QR_BASE_URL = 'https://siger.tambopata.gob.pe/reporte/'

const LABEL = 'text-[10px] font-bold text-slate-500 uppercase tracking-wide'
const INPUT =
  'mt-1 w-full border border-slate-200 rounded-lg px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400'

const esMovil = () => window.matchMedia('(max-width: 1023px)').matches

const NOMINATIM = 'https://nominatim.openstreetmap.org/search'
// Recuadro alrededor de Puerto Maldonado: oeste, norte, este, sur
const VIEWBOX = '-69.30,-12.50,-69.10,-12.70'

const normalizarCalle = (q) =>
  q
    .trim()
    .replace(/\bav\.?(?=\s)/gi, 'Avenida')
    .replace(/\bjr\.?(?=\s)/gi, 'Jirón')
    .replace(/\bpsje\.?(?=\s)/gi, 'Pasaje')

/* ── Punto dentro de polígono (ray casting). ring = [[lng, lat], ...] ── */
function puntoEnPoligono(lat, lng, geojson) {
  const ring = geojson?.coordinates?.[0]
  if (!ring?.length) return false
  let dentro = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
      dentro = !dentro
  }
  return dentro
}

/* ══════════════════════════════════════════════════════════
   Sub-componentes del mapa
══════════════════════════════════════════════════════════ */
function AjustarTamano() {
  const map = useMap()
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(map.getContainer())
    return () => ro.disconnect()
  }, [map])
  return null
}

function ZoomASubzona({ coords }) {
  const map = useMap()
  useEffect(() => {
    if (!coords?.length) return
    map.fitBounds(L.latLngBounds(coords), { padding: [40, 40] })
  }, [coords, map])
  return null
}

function CapturaClic({ modoCaptura, onClic }) {
  useMapEvents({ click(e) { if (modoCaptura) onClic(e.latlng) } })
  return null
}

function BotonGeolocalizacion({ onUbicar, onError }) {
  const map = useMap()
  const ref = useRef(null)

  // Evita que el clic del botón llegue al mapa y cree un pin fantasma
  useEffect(() => {
    if (ref.current) {
      L.DomEvent.disableClickPropagation(ref.current)
      L.DomEvent.disableScrollPropagation(ref.current)
    }
  }, [])

  const handleClick = () => {
    if (!navigator.geolocation) return onError('Tu navegador no soporta geolocalización.')
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => {
        map.setView([latitude, longitude], 18)
        onUbicar({ lat: latitude, lng: longitude })
      },
      () => onError('No se pudo obtener la ubicación. Revisa los permisos (en celular se requiere HTTPS).')
    )
  }

  return (
    <div className="leaflet-top leaflet-right" style={{ marginTop: 80 }}>
      <div ref={ref} className="leaflet-control leaflet-bar">
        <button
          onClick={handleClick}
          title="Ubicar mi posición actual"
          style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'white', border: 'none', cursor: 'pointer', fontSize: 18 }}
        >🎯</button>
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   PÁGINA PRINCIPAL
══════════════════════════════════════════════════════════ */
export default function MobiliarioPage() {
  const [tachos,       setTachos]       = useState([])
  const [subzonas,     setSubzonas]     = useState([])
  const [subzonaSelId, setSubzonaSelId] = useState('')
  const [modoCaptura,  setModoCaptura]  = useState(false)
  const [pinPos,       setPinPos]       = useState(null)
  const [pinMovido,    setPinMovido]    = useState(false)
  const [form,         setForm]         = useState(null)
  const [editando,     setEditando]     = useState(null)
  const [cargando,     setCargando]     = useState(false)
  const [error,        setError]        = useState('')
  const [exito,        setExito]        = useState('')
  const [filtroBusq,   setFiltroBusq]   = useState('')
  const [filtroTipo,   setFiltroTipo]   = useState('')
  const [qrVista,      setQrVista]      = useState(null) // { uuid, codigo_visible, nuevo }

  const panelRef  = useRef(null)
  const qrWrapRef = useRef(null)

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


  const cargarDatos = useCallback(async () => {
    try {
      const [rT, rS] = await Promise.all([getTachos(), getSubzonas()])
      setTachos(rT.data)
      setSubzonas(rS.data)
    } catch (e) { setError(e.message) }
  }, [])

  useEffect(() => { cargarDatos() }, [cargarDatos])

  const irAlPanel = () => {
    if (!esMovil()) return
    setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
  }

  /* ── subzona elegida para ver (zoom) ── */
  const subzonaActual = subzonas.find(s => String(s.id_subzona) === String(subzonaSelId))
  const coordsSubzona = useMemo(
    () => subzonaActual?.geojson?.coordinates?.[0]?.map(([lng, lat]) => [lat, lng]) ?? [],
    [subzonaActual]
  )

  /* ── subzona detectada por el pin (misma regla que el backend: activa, menor id) ── */
  const subzonaDelPin = useMemo(() => {
    if (!pinPos) return null
    return [...subzonas]
      .filter(s => s.estado === 'ACTIVA' && s.geojson)
      .sort((a, b) => a.id_subzona - b.id_subzona)
      .find(s => puntoEnPoligono(pinPos.lat, pinPos.lng, s.geojson)) ?? null
  }, [pinPos, subzonas])

  const tachoEditado = editando ? tachos.find(t => t.id_tacho === editando) : null

  // Al editar sin mover el pin no se revalida la ubicación (el backend tampoco)
  const pinDentro = !pinPos ? null : (editando && !pinMovido ? true : !!subzonaDelPin)

  const subzonaMostrada = editando && !pinMovido && tachoEditado
    ? { codigo: tachoEditado.subzona_codigo, nombre: tachoEditado.subzona_nombre }
    : subzonaDelPin

  const formInicial = () => ({
    codigo_visible:       '',
    tipo_tacho:           'ORGANICO',
    capacidad_litros:     String(CAP_DEFAULT.ORGANICO),
    estado_fisico:        'BUENO',
    estado_operativo:     'OPERATIVO',
    direccion_referencia: '',
  })

  const cerrarForm = () => {
    setForm(null); setPinPos(null); setPinMovido(false)
    setEditando(null); setModoCaptura(false); setError('')
  }

  const ponerPin = useCallback((latlng) => {
    setPinPos({ lat: latlng.lat, lng: latlng.lng })
    setPinMovido(true)
    if (!panelRef.current) irAlPanel()
  }, [])

  /* ── clic en mapa ── */
  const handleClicMapa = useCallback((latlng) => {
    ponerPin(latlng)
    setForm(f => f ?? formInicial())
    setEditando(null)
    setError('')
  }, [ponerPin])

  /* ── guardar ── */
  const handleGuardar = async () => {
    const codigo = form.codigo_visible.trim()
    const capacidad = Number(form.capacidad_litros)
    if (!codigo)                   return setError('El código visible es obligatorio.')
    if (codigo.length > 20)        return setError('El código admite máximo 20 caracteres.')
    if (!Number.isInteger(capacidad) || capacidad <= 0)
                                   return setError('La capacidad debe ser un entero mayor a 0.')
    if (!pinPos)                   return setError('Toca el mapa para fijar la ubicación.')

    setCargando(true)
    setError('')
    try {
      const payload = {
        codigo_visible:       codigo,
        tipo_tacho:           form.tipo_tacho,
        capacidad_litros:     capacidad,
        estado_fisico:        form.estado_fisico,
        estado_operativo:     form.estado_operativo,
        direccion_referencia: form.direccion_referencia.trim() || null,
        // Al editar solo se envían coordenadas si el pin se movió
        ...(!editando || pinMovido ? { lat: pinPos.lat, lng: pinPos.lng } : {}),
      }
      if (editando) {
        await editarTacho(editando, payload)
        setExito('Tacho actualizado correctamente.')
      } else {
        const res = await crearTacho(payload)
        setQrVista({
          uuid: res.data?.codigo_qr,
          codigo_visible: res.data?.codigo_visible ?? codigo.toUpperCase(),
          nuevo: true,
        })
        setExito('Tacho registrado y QR generado correctamente.')
      }
      cerrarForm()
      await cargarDatos()
    } catch (e) { setError(e.message) }
    finally { setCargando(false) }
  }

  /* ── QR: descargar PNG (640 px, fondo blanco) ── */
  const descargarQR = () => {
    const svg = qrWrapRef.current?.querySelector('svg')
    if (!svg || !qrVista) return
    const data = new XMLSerializer().serializeToString(svg)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 640; canvas.height = 640
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, 640, 640)
      ctx.drawImage(img, 40, 40, 560, 560)
      const a = document.createElement('a')
      a.download = `QR-${qrVista.codigo_visible}.png`
      a.href = canvas.toDataURL('image/png')
      a.click()
    }
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(data)))
  }

  /* ── editar ── */
  const abrirEdicion = (t) => {
    setEditando(t.id_tacho)
    setPinPos({ lat: Number(t.lat), lng: Number(t.lng) })
    setPinMovido(false)
    setForm({
      codigo_visible:       t.codigo_visible,
      tipo_tacho:           t.tipo_tacho,
      capacidad_litros:     String(t.capacidad_litros),
      estado_fisico:        t.estado_fisico,
      estado_operativo:     t.estado_operativo,
      direccion_referencia: t.direccion_referencia ?? '',
    })
    setModoCaptura(false)
    setError('')
    setSubzonaSelId(String(t.id_subzona))
    irAlPanel()
  }

  /* ── baja ── */
  const handleBaja = async (t) => {
    if (!confirm(`¿Dar de baja el tacho ${t.codigo_visible}?\n\nDejará de aparecer en el inventario y no podrás reactivarlo desde aquí. Su código quedará reservado.`)) return
    try {
      await darBajaTacho(t.id_tacho)
      setExito('Tacho dado de baja.')
      if (editando === t.id_tacho) cerrarForm()
      await cargarDatos()
    } catch (e) { setError(e.message) }
  }

  /* ── tabla filtrada ── */
  const tachosFiltrados = tachos.filter(t => {
    const q = filtroBusq.trim().toLowerCase()
    const matchBusq = !q ||
      t.codigo_visible.toLowerCase().includes(q) ||
      t.subzona_nombre?.toLowerCase().includes(q) ||
      t.direccion_referencia?.toLowerCase().includes(q)
    return matchBusq && (!filtroTipo || t.tipo_tacho === filtroTipo)
  })

  const badgeOp = (e) => {
    const cfg = { OPERATIVO: 'bg-emerald-100 text-emerald-700', FUERA_DE_SERVICIO: 'bg-red-100 text-red-700', EN_MANTENIMIENTO: 'bg-amber-100 text-amber-700' }
    return <span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${cfg[e] ?? ''}`}>{LABEL_EST_OP[e]}</span>
  }
  const badgeTipo = (t) => {
    const cfg = { ORGANICO: 'bg-green-100 text-green-700', INORGANICO: 'bg-blue-100 text-blue-700', RECICLABLE: 'bg-cyan-100 text-cyan-700', PELIGROSO: 'bg-red-100 text-red-700', GENERAL: 'bg-slate-100 text-slate-600' }
    return <span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${cfg[t] ?? ''}`}>{LABEL_TIPO[t]}</span>
  }

  // Datos completos del tacho que se muestra en el modal QR (si ya está cargado)
  const tachoQR = qrVista ? tachos.find(t => t.codigo_qr === qrVista.uuid) : null

  /* ══════════════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════════════ */
  return (
      <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">

      {/* Estilos de impresión: solo se imprime la etiqueta del QR */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #etiqueta-qr, #etiqueta-qr * { visibility: visible !important; }
          #etiqueta-qr { position: fixed !important; left: 50%; top: 15mm; transform: translateX(-50%); box-shadow: none !important; }
          @page { margin: 10mm; }
        }
      `}</style>

      {/* ── Encabezado ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center text-2xl shrink-0">🗑️</div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">Tachos y Mobiliario Georreferenciado</h1>
            <p className="text-xs text-slate-500 mt-0.5">Fijación de coordenadas en vía pública · UUID automático · CU-CAT-02</p>
          </div>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap">
            ● Activos: {tachos.length}
          </span>
          <button
            onClick={() => { setModoCaptura(true); setForm(null); setPinPos(null); setPinMovido(false); setEditando(null); setError(''); if (esMovil()) window.scrollTo({ top: 0, behavior: 'smooth' }) }}
            className="flex items-center justify-center gap-2 bg-[#00b488] hover:bg-emerald-600 text-white font-bold px-4 py-3 sm:py-2.5 rounded-xl transition-colors text-sm"
          >
            <span className="text-lg leading-none">+</span> Registrar Tacho
          </button>
        </div>
      </div>

      {/* ── Alertas ── */}
      {error && !form && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm flex justify-between gap-3">
          <span>⚠️ {error}</span><button onClick={() => setError('')} className="shrink-0">✕</button>
        </div>
      )}
      {exito && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm flex justify-between gap-3">
          <span>✅ {exito}</span><button onClick={() => setExito('')} className="shrink-0">✕</button>
        </div>
      )}

      {/* ── Modal QR (post-guardado o desde la lista) ── */}
      {qrVista && (
        <div className="fixed inset-0 bg-black/40 z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl p-5 sm:p-6 flex flex-col items-center gap-4 w-full max-w-sm my-auto">
            {qrVista.nuevo && (
              <p className="font-extrabold text-slate-800 text-base">✅ Tacho Registrado</p>
            )}

            {/* Etiqueta imprimible */}
            <div id="etiqueta-qr" className="w-full border-2 border-emerald-500 rounded-2xl p-4 text-center bg-white">
              <p className="text-[11px] font-bold text-[#00b488] tracking-wide">🌿 SIGER · MUNICIPALIDAD PROVINCIAL DE TAMBOPATA</p>
              <p className="text-[10px] text-slate-500 mb-3">Sistema de Gestión de Residuos Sólidos Municipales</p>
              <div ref={qrWrapRef} className="inline-block p-3 bg-emerald-50 rounded-xl">
                <QRCodeSVG
                  value={`${QR_BASE_URL}${qrVista.uuid}`}
                  size={180}
                  fgColor="#0f172a"
                  bgColor="#f0fdf4"
                  level="H"
                />
              </div>
              <p className="text-2xl font-black text-slate-900 tracking-wider mt-2">{qrVista.codigo_visible}</p>
              {tachoQR && (
                <>
                  <span className="inline-block bg-emerald-100 text-emerald-800 text-[11px] font-bold px-3 py-0.5 rounded-full my-1">
                    {LABEL_TIPO[tachoQR.tipo_tacho]}
                  </span>
                  <div className="text-[11px] text-slate-600 text-left leading-relaxed mt-1">
                    <p><strong>Subzona:</strong> {tachoQR.subzona_codigo} – {tachoQR.subzona_nombre}</p>
                    <p><strong>Zona Macro:</strong> {tachoQR.zona_macro_nombre ?? '—'}</p>
                    <p><strong>Coordenadas:</strong> {Number(tachoQR.lat).toFixed(6)}, {Number(tachoQR.lng).toFixed(6)}</p>
                    {tachoQR.direccion_referencia && <p><strong>Referencia:</strong> {tachoQR.direccion_referencia}</p>}
                  </div>
                </>
              )}
              <p className="font-mono text-[9px] text-slate-400 mt-2 break-all">UUID: {qrVista.uuid}</p>
              <p className="text-[10px] text-slate-400 mt-1">Escanea para reportar · Puerto Maldonado, Madre de Dios</p>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full">
              <button onClick={descargarQR}
                className="min-h-[44px] bg-[#00b488] hover:bg-emerald-600 text-white font-bold rounded-xl text-xs">⬇ PNG</button>
              <button onClick={() => window.print()}
                className="min-h-[44px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-xl text-xs">🖨 Imprimir</button>
              <button onClick={() => setQrVista(null)}
                className="min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl text-xs">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Workspace: mapa + panel ── */}
      <div className="flex flex-col lg:flex-row gap-4">

        {/* ── Mapa ── */}
        <div className="relative isolate w-full lg:flex-1 h-[70vh] min-h-[420px] lg:h-[560px] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3 border-b border-slate-100 bg-white shrink-0">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Ver subzona:</span>
            <select
              value={subzonaSelId}
              onChange={e => setSubzonaSelId(e.target.value)}
              className="flex-1 min-w-[160px] text-base sm:text-sm border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="">— Todas las subzonas —</option>
              {subzonas.map(s => (
                <option key={s.id_subzona} value={s.id_subzona}>
                  {s.codigo} – {s.nombre}{s.estado !== 'ACTIVA' ? ' (inactiva)' : ''}
                </option>
              ))}
            </select>
            {modoCaptura && pinDentro === null && (
              <span className="w-full sm:w-auto sm:ml-auto flex items-center gap-2 bg-[#0b1329] text-teal-300 text-xs font-semibold px-3 py-1.5 rounded-full animate-pulse">
                <span className="w-2 h-2 rounded-full bg-teal-400 inline-block"></span>
                MODO CAPTURA — Toca la acera o calle
              </span>
            )}
            {pinDentro === false && (
              <span className="w-full sm:w-auto sm:ml-auto flex items-center gap-2 bg-red-50 text-red-600 text-xs font-semibold px-3 py-1.5 rounded-full border border-red-200">
                ⚠️ Fuera de las subzonas activas
              </span>
            )}
          </div>

          <div className="relative flex-1 min-h-0">
            <MapContainer
              ref={setMapa}
              center={[-12.5931, -69.1892]}
              zoom={14}

              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                maxZoom={19}
              />
              <ZoomControl position="topright" />
              <AjustarTamano />

              {coordsSubzona.length > 0 && <ZoomASubzona coords={coordsSubzona} />}

              {modoCaptura && (
                <BotonGeolocalizacion
                  onUbicar={(latlng) => { ponerPin(latlng); setForm(f => f ?? formInicial()); setEditando(null) }}
                  onError={setError}
                />
              )}

              {/* Polígonos de subzonas */}
              {subzonas.map(s => {
                const coords = s.geojson?.coordinates?.[0]?.map(([lng, lat]) => [lat, lng]) ?? []
                if (!coords.length) return null
                const esSel  = String(s.id_subzona) === String(subzonaSelId)
                const activa = s.estado === 'ACTIVA'
                return (
                  <Polygon key={s.id_subzona} positions={coords} interactive={false} pathOptions={{
                    color: esSel ? '#00b488' : '#94a3b8',
                    fillColor: esSel ? '#00b488' : '#94a3b8',
                    fillOpacity: esSel ? 0.08 : 0.03,
                    weight: esSel ? 2 : 1,
                    dashArray: esSel || !activa ? '6 4' : undefined,
                  }} />
                )
              })}

              {/* Marcadores de tachos existentes */}
              {tachos.map(t => (
                <Marker key={t.id_tacho} position={[Number(t.lat), Number(t.lng)]} icon={crearIconoTacho(t.tipo_tacho)}>
                  <Popup>
                    <div className="text-xs space-y-1 min-w-[160px]">
                      <p className="font-bold text-slate-800">{t.codigo_visible}</p>
                      <p className="text-slate-500">{t.subzona_codigo} – {t.subzona_nombre}</p>
                      <p>{LABEL_TIPO[t.tipo_tacho]} · {t.capacidad_litros} L</p>
                      <p className="font-mono text-slate-400">{Number(t.lat).toFixed(6)}, {Number(t.lng).toFixed(6)}</p>
                      <div className="flex gap-1.5 pt-1">
                        <button onClick={() => abrirEdicion(t)} className="flex-1 min-h-[36px] bg-[#00b488] text-white text-xs font-semibold rounded">Editar</button>
                        <button onClick={() => setQrVista({ uuid: t.codigo_qr, codigo_visible: t.codigo_visible })} className="flex-1 min-h-[36px] bg-slate-100 text-slate-600 text-xs font-semibold rounded">📱 QR</button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}

              {/* Pin nuevo arrastrable */}
              {pinPos && (
                <Marker
                  position={[pinPos.lat, pinPos.lng]}
                  icon={crearIconoTacho('GENERAL', true)}
                  draggable
                  eventHandlers={{
                    dragend(e) {
                      const { lat, lng } = e.target.getLatLng()
                      setPinPos({ lat, lng })
                      setPinMovido(true)
                    },
                  }}
                >
                  <Popup>
                    <span className="text-xs font-mono text-slate-600">
                      {pinPos.lat.toFixed(6)}, {pinPos.lng.toFixed(6)}
                    </span>
                  </Popup>
                </Marker>
              )}

              <CapturaClic modoCaptura={modoCaptura} onClic={handleClicMapa} />
            </MapContainer>

            {/* Buscador de calles */}
            <div className="absolute top-3 left-3 right-16 sm:right-auto sm:w-80 z-[1000]">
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

          </div>
        </div>

        {/* ══════════════ Panel formulario (CU-CAT-02) ══════════════ */}
        {form && (
          <div
            ref={panelRef}
            className="w-full lg:w-80 lg:max-h-[560px] shrink-0 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col lg:overflow-y-auto scroll-mt-20"
          >
            <div className="px-5 pt-4 pb-3 border-b border-slate-100">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {editando ? 'Editar Contenedor' : 'Registro de Contenedor'}
                  </p>
                  {tachoEditado && (
                    <p className="font-mono text-[10px] text-slate-400 mt-0.5 truncate">
                      UUID: {String(tachoEditado.codigo_qr).slice(0, 22)}…
                    </p>
                  )}
                </div>
                {!editando && (
                  <span className="shrink-0 bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap">
                    UUID AL GUARDAR
                  </span>
                )}
              </div>
            </div>

            <div className="px-5 py-4 space-y-3 flex-1">

              {/* Código + subzona detectada */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div>
                  <label className={LABEL}>Código Visible *</label>
                  <input
                    value={form.codigo_visible}
                    maxLength={20}
                    onChange={e => setForm(f => ({ ...f, codigo_visible: e.target.value.toUpperCase() }))}
                    placeholder="TCH-010"
                    className={`${INPUT} font-mono`}
                  />
                </div>
                <div>
                  <label className={LABEL}>Subzona Detectada</label>
                  <div className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-slate-50 flex items-center gap-1.5 min-h-[42px]">
                    {subzonaMostrada ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                        <span className="text-slate-700 font-semibold truncate">
                          {subzonaMostrada.codigo}: {subzonaMostrada.nombre}
                        </span>
                      </>
                    ) : (
                      <span className="text-slate-400">Sin detectar</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Coordenadas */}
              <div>
                <label className={LABEL}>Coordenadas Satelitales (WGS84)</label>
                <div className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-slate-50 font-mono text-slate-600 flex flex-wrap items-center gap-x-1 min-h-[42px]">
                  {pinPos ? (
                    <>
                      <span className="text-slate-400">Lat:</span><span>{pinPos.lat.toFixed(6)}</span>
                      <span className="text-slate-300 mx-1.5">|</span>
                      <span className="text-slate-400">Lng:</span><span>{pinPos.lng.toFixed(6)}</span>
                    </>
                  ) : (
                    <span className="text-slate-400">Toca el mapa…</span>
                  )}
                </div>
                {pinPos && <p className="text-[10px] text-slate-400 mt-1">Puedes arrastrar el pin para afinar la posición.</p>}
              </div>

              {/* Tipo + capacidad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div>
                  <label className={LABEL}>Tipo de Residuo *</label>
                  <select
                    value={form.tipo_tacho}
                    onChange={e => {
                      const v = e.target.value
                      setForm(f => ({
                        ...f,
                        tipo_tacho: v,
                        // Solo al crear se sugiere la capacidad; al editar se conserva la real
                        ...(editando ? {} : { capacidad_litros: String(CAP_DEFAULT[v] ?? 240) }),
                      }))
                    }}
                    className={INPUT}
                  >
                    {Object.entries(LABEL_TIPO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Capacidad (litros) *</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={form.capacidad_litros}
                    onChange={e => setForm(f => ({ ...f, capacidad_litros: e.target.value }))}
                    className={INPUT}
                  />
                </div>
              </div>

              {/* Estados */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <div>
                  <label className={LABEL}>Estado Físico</label>
                  <select
                    value={form.estado_fisico}
                    onChange={e => setForm(f => ({ ...f, estado_fisico: e.target.value }))}
                    className={INPUT}
                  >
                    {Object.entries(LABEL_EST_FIS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Estado Operativo</label>
                  <select
                    value={form.estado_operativo}
                    onChange={e => setForm(f => ({ ...f, estado_operativo: e.target.value }))}
                    className={INPUT}
                  >
                    {Object.entries(LABEL_EST_OP).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>

              {/* Referencia */}
              <div>
                <label className={LABEL}>Referencia de Ubicación</label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={form.direccion_referencia}
                  onChange={e => setForm(f => ({ ...f, direccion_referencia: e.target.value }))}
                  placeholder="Esq. Av. León Velarde con 2 de Mayo"
                  className={`${INPUT} resize-none`}
                />
                <p className="text-[10px] text-slate-400 mt-1 text-right">{form.direccion_referencia.length}/200</p>
              </div>

              {!editando && (
                <div className="bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 text-[11px] text-sky-800">
                  📱 El código QR se genera al guardar y podrás descargarlo o imprimirlo.
                </div>
              )}

              {pinPos && (
                <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold border ${
                  pinDentro === false
                    ? 'bg-red-50 border-red-200 text-red-600'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${pinDentro === false ? 'bg-red-500' : 'bg-emerald-500'}`}></span>
                  {pinDentro === false
                    ? 'La ubicación está fuera de las subzonas activas'
                    : 'Ubicación válida dentro de una subzona activa'}
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 text-xs text-red-700 font-medium">
                  ⚠️ {error}
                </div>
              )}
            </div>

            <div className="px-5 pb-5 pt-2 flex gap-2">
              <button
                onClick={cerrarForm}
                className="flex-1 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl text-sm transition-colors"
              >Cancelar</button>
              <button
                onClick={handleGuardar}
                disabled={cargando || pinDentro === false}
                title={pinDentro === false ? 'Mueve el marcador a una subzona activa' : ''}
                className="flex-1 min-h-[44px] bg-[#00b488] hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm transition-colors"
              >
                {cargando ? 'Guardando…' : editando ? 'Actualizar' : 'Guardar'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Inventario ── */}
       <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="font-extrabold text-slate-800 text-sm uppercase tracking-wide">
            Inventario de Tachos y Contenedores Urbanos
          </h2>
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <input
              value={filtroBusq}
              onChange={e => setFiltroBusq(e.target.value)}
              placeholder="Buscar código, subzona…"
              className="border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 sm:w-52"
            />
            <select
              value={filtroTipo}
              onChange={e => setFiltroTipo(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
            >
              <option value="">Todos los tipos</option>
              {Object.entries(LABEL_TIPO).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        </div>

        {tachosFiltrados.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-sm">
            {tachos.length === 0 ? 'No hay tachos registrados aún.' : 'Ningún tacho coincide con el filtro.'}
          </div>
        ) : (
          <>
            {/* Móvil / tablet: tarjetas */}
            <div className="lg:hidden divide-y divide-slate-100">
              {tachosFiltrados.map(t => (
                <div key={t.id_tacho} className="px-4 py-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="bg-emerald-50 text-emerald-700 font-bold text-xs px-2 py-1 rounded-md">{t.codigo_visible}</span>
                      <p className="text-sm text-slate-700 font-medium mt-2 break-words">{t.subzona_codigo} – {t.subzona_nombre}</p>
                      <p className="font-mono text-[11px] text-slate-400 mt-0.5">{Number(t.lat).toFixed(6)}, {Number(t.lng).toFixed(6)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {badgeTipo(t.tipo_tacho)}
                      {badgeOp(t.estado_operativo)}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button onClick={() => abrirEdicion(t)}
                      className="min-h-[44px] text-xs bg-slate-100 hover:bg-emerald-50 text-slate-600 font-semibold rounded-xl">Editar</button>
                    <button onClick={() => setQrVista({ uuid: t.codigo_qr, codigo_visible: t.codigo_visible })}
                      className="min-h-[44px] text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-xl">📱 QR</button>
                    <button onClick={() => handleBaja(t)}
                      className="min-h-[44px] text-xs bg-red-50 hover:bg-red-100 text-red-600 font-semibold rounded-xl">Baja</button>
                  </div>
                </div>
              ))}
            </div>

            {/* Escritorio: tabla */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 text-xs uppercase tracking-wide">
                    <th className="px-5 py-3 text-left font-semibold">Código</th>
                    <th className="px-5 py-3 text-left font-semibold">Subzona Asignada</th>
                    <th className="px-5 py-3 text-left font-semibold">Tipo de Residuo</th>
                    <th className="px-5 py-3 text-left font-semibold">Capacidad</th>
                    <th className="px-5 py-3 text-left font-semibold">Coordenadas GPS</th>
                    <th className="px-5 py-3 text-left font-semibold">Estado Operativo</th>
                    <th className="px-5 py-3 text-center font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {tachosFiltrados.map((t, i) => (
                    <tr key={t.id_tacho} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                      <td className="px-5 py-3">
                        <span className="bg-emerald-50 text-emerald-700 font-bold text-xs px-2 py-1 rounded-md">{t.codigo_visible}</span>
                      </td>
                      <td className="px-5 py-3 text-slate-700 font-medium">{t.subzona_codigo} – {t.subzona_nombre}</td>
                      <td className="px-5 py-3">{badgeTipo(t.tipo_tacho)}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">{t.capacidad_litros} L</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500">{Number(t.lat).toFixed(6)}, {Number(t.lng).toFixed(6)}</td>
                      <td className="px-5 py-3">{badgeOp(t.estado_operativo)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => abrirEdicion(t)}
                            className="text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 font-semibold px-3 py-1.5 rounded-lg transition-colors">Editar</button>
                          <button onClick={() => setQrVista({ uuid: t.codigo_qr, codigo_visible: t.codigo_visible })}
                            className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold px-3 py-1.5 rounded-lg transition-colors"
                            title="Ver, descargar o imprimir el QR">📱 QR</button>
                          <button onClick={() => handleBaja(t)}
                            className="text-xs bg-red-50 hover:bg-red-100 text-red-600 font-semibold px-3 py-1.5 rounded-lg transition-colors">Baja</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 sm:px-6 py-3 border-t border-slate-100 text-xs text-slate-400">
              Mostrando {tachosFiltrados.length} de {tachos.length} tachos activos
            </div>
          </>
        )}
      </div>
    </div>
  )
}
