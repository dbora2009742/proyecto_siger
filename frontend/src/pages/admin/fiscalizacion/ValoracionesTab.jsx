import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw, Star } from 'lucide-react'
import { getValoraciones } from '../../../services/fiscalizacion.service'

const SELECT =
  'border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00b488]/40'

const msgError = (err, fallback) =>
  err.response?.data?.mensaje || err.response?.data?.message || fallback

const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '—'

const colorPromedio = (p) =>
  p >= 4 ? 'text-emerald-600' : p >= 3 ? 'text-amber-600' : 'text-red-600'

function Estrellas({ valor }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${valor} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14}
              className={n <= valor ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
      ))}
    </span>
  )
}

function Tarjeta({ titulo, valor, color = 'text-slate-900' }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm px-4 py-3">
      <p className="text-[11px] font-semibold uppercase text-slate-500">{titulo}</p>
      <p className={`text-2xl font-extrabold mt-1 ${color}`}>{valor}</p>
    </div>
  )
}

export default function ValoracionesTab() {
  const [idSubzona, setIdSubzona] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [datos, setDatos] = useState(null)
  const [opciones, setOpciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const opcionesCargadas = useRef(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = {}
      if (idSubzona) params.id_subzona = idSubzona
      if (desde) params.desde = desde
      if (hasta) params.hasta = hasta
      const { data } = await getValoraciones(params)
      setDatos(data.data)
      // Las opciones se arman una sola vez, con la primera carga sin filtro de subzona
      if (!opcionesCargadas.current && !idSubzona) {
        setOpciones(data.data.por_subzona)
        opcionesCargadas.current = true
      }
      setError('')
    } catch (err) {
      setError(msgError(err, 'No se pudieron cargar las valoraciones'))
    } finally {
      setCargando(false)
    }
  }, [idSubzona, desde, hasta])

  useEffect(() => { cargar() }, [cargar])

  const r = datos?.resumen
  const porSubzona = datos?.por_subzona ?? []
  const lista = datos?.valoraciones ?? []

  return (
    <div className="flex flex-col gap-4">
      {r && (
  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
    <Tarjeta titulo="Promedio general"
             valor={r.total ? r.promedio.toFixed(2) : '—'}
             color={r.total ? colorPromedio(r.promedio) : 'text-slate-400'} />
    <Tarjeta titulo="Prom. verificadas"
             valor={r.promedio_verificadas != null ? r.promedio_verificadas.toFixed(2) : '—'}
             color={r.promedio_verificadas != null ? colorPromedio(r.promedio_verificadas) : 'text-slate-400'} />
    <Tarjeta titulo="Valoraciones" valor={r.total} />
    <Tarjeta titulo="Bajas (1 a 2 ★)" valor={r.bajas} color={r.bajas ? 'text-red-600' : 'text-slate-900'} />
    <Tarjeta titulo="Verificadas" valor={`${r.verificadas} de ${r.total}`} color="text-teal-700" />
  </div>
)}


      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl shadow-sm p-3">
        <select value={idSubzona} onChange={(e) => setIdSubzona(e.target.value)} className={SELECT}>
          <option value="">Todas las subzonas</option>
          {opciones.map((s) => (
            <option key={s.id_subzona} value={s.id_subzona}>
              {s.subzona_codigo} · {s.subzona_nombre}
            </option>
          ))}
        </select>
        <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)}
               className={SELECT} aria-label="Desde" />
        <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)}
               className={SELECT} aria-label="Hasta" />
        <button onClick={cargar}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-white bg-[#00b488] hover:opacity-90">
          <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <p className="px-4 pt-3 text-xs font-bold uppercase text-slate-500">
          Por subzona · de menor a mayor promedio
        </p>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Subzona</th>
              <th className="text-left px-4 py-3">Promedio</th>
              <th className="text-left px-4 py-3">Valoraciones</th>
              <th className="text-left px-4 py-3">Bajas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cargando && !datos && (
              <tr><td colSpan={4} className="text-center text-gray-400 py-8">Cargando…</td></tr>
            )}
            {!cargando && porSubzona.length === 0 && (
              <tr><td colSpan={4} className="text-center text-gray-400 py-8">
                No hay valoraciones para los filtros elegidos.
              </td></tr>
            )}
            {porSubzona.map((s) => (
              <tr key={s.id_subzona}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-gray-800">{s.subzona_codigo ?? '—'}</p>
                  <p className="text-xs text-gray-500">{s.subzona_nombre}</p>
                </td>
                <td className="px-4 py-3">
                  <span className={`font-bold ${colorPromedio(s.promedio)}`}>{s.promedio.toFixed(2)}</span>
                </td>
                <td className="px-4 py-3 text-gray-700">{s.total}</td>
                <td className={`px-4 py-3 ${s.bajas ? 'text-red-600 font-semibold' : 'text-gray-400'}`}>{s.bajas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <p className="px-4 pt-3 text-xs font-bold uppercase text-slate-500">Valoraciones recientes</p>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Fecha</th>
              <th className="text-left px-4 py-3">Subzona</th>
              <th className="text-left px-4 py-3">Puntuación</th>
              <th className="text-left px-4 py-3">Comentario</th>
              <th className="text-left px-4 py-3">Ubicación</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!cargando && lista.length === 0 && (
              <tr><td colSpan={5} className="text-center text-gray-400 py-8">Sin valoraciones.</td></tr>
            )}
            {lista.map((v) => (
              <tr key={v.id_valoracion} className={v.puntuacion <= 2 ? 'bg-red-50/50' : ''}>
                <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{fechaHora(v.fecha_hora)}</td>
                <td className="px-4 py-3 text-gray-800 font-semibold">{v.subzona_codigo ?? '—'}</td>
                <td className="px-4 py-3"><Estrellas valor={v.puntuacion} /></td>
                <td className="px-4 py-3 text-gray-700 max-w-xs">
                  {v.comentario || <span className="text-gray-400 italic">Sin comentario</span>}
                </td>
                <td className="px-4 py-3 text-xs">
                {v.ubicacion_verificada ? (
                 <span className="text-emerald-700">
                 Verificada{v.distancia_m != null ? ` · ${v.distancia_m} m` : ''}
                 </span>
                  ) : v.distancia_m != null ? (
                  <span className="text-amber-600">No verificada · {v.distancia_m} m</span>
                 ) : (
                 <span className="text-gray-400 italic">Sin dato</span>
                 )}
                </td>

              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {datos && lista.length >= datos.limite && (
        <p className="text-xs text-amber-600 text-center">
          Se muestran las primeras {datos.limite} valoraciones. Acota las fechas para ver el resto.
        </p>
      )}
    </div>
  )
}