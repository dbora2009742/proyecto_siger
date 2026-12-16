import { useCallback, useEffect, useState } from 'react'
import { Eye, RefreshCw, X } from 'lucide-react'
import { getIncidencias, cambiarEstadoIncidencia } from '../../../services/fiscalizacion.service'
import { urlFoto } from '../../../services/servicios.service'

// Debe coincidir con el enum tipo_incidencia de la BD
const TIPOS = ['FALLA_MECANICA', 'VIA_BLOQUEADA', 'TACHO_DAÑADO', 'ACCIDENTE', 'OTRO']

const ESTADO = {
  ABIERTA:     { label: 'Abierta',     cls: 'bg-red-50 border-red-300 text-red-700' },
  EN_ATENCION: { label: 'En atención', cls: 'bg-amber-50 border-amber-300 text-amber-800' },
  RESUELTA:    { label: 'Resuelta',    cls: 'bg-emerald-50 border-emerald-400 text-emerald-800' },
  CERRADA:     { label: 'Cerrada',     cls: 'bg-slate-100 border-slate-300 text-slate-600' },
}

// Mismas transiciones que valida el backend
const SIGUIENTES = {
  ABIERTA:     ['EN_ATENCION', 'RESUELTA'],
  EN_ATENCION: ['RESUELTA'],
  RESUELTA:    ['CERRADA'],
  CERRADA:     [],
}

const SELECT =
  'border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00b488]/40'

const msgError = (err, fallback) =>
  err.response?.data?.mensaje || err.response?.data?.message || fallback

const NOMBRE_TIPO = {
  FALLA_MECANICA: 'Falla mecánica',
  VIA_BLOQUEADA:  'Vía bloqueada',
  TACHO_DAÑADO:   'Tacho dañado',
  ACCIDENTE:      'Accidente',
  OTRO:           'Otro',
}

const nombreTipo = (t) => NOMBRE_TIPO[t] ?? t


const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '—'

const SIN_DATO = <span className="text-gray-400 italic">Sin dato</span>

function Tarjeta({ titulo, valor, color }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm px-4 py-3">
      <p className="text-[11px] font-semibold uppercase text-slate-500">{titulo}</p>
      <p className={`text-2xl font-extrabold mt-1 ${color}`}>{valor}</p>
    </div>
  )
}

function Dato({ etiqueta, children }) {
  return (
    <div>
      <p className="text-[11px] uppercase text-gray-400">{etiqueta}</p>
      <p className="text-sm text-gray-700">{children}</p>
    </div>
  )
}

/* ── Modal de gestión ── */
function ModalIncidencia({ inc, onCerrar, onGuardado }) {
  const siguientes = SIGUIENTES[inc.estado] ?? []
  const [nuevo, setNuevo] = useState(siguientes[0] ?? '')
  const [accion, setAccion] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const foto = urlFoto(inc.foto_url)
  const historial = (inc.accion_tomada ?? '').split('\n').filter(Boolean)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !enviando && onCerrar()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCerrar, enviando])

  const guardar = async () => {
    if (accion.trim().length < 5) return setError('Describe la acción tomada (mínimo 5 caracteres).')
    setEnviando(true)
    setError('')
    try {
      await cambiarEstadoIncidencia(inc.id_incidencia, nuevo, accion.trim())
      onGuardado()
    } catch (err) {
      setError(msgError(err, 'No se pudo actualizar la incidencia.'))
      setEnviando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-3"
         onClick={() => !enviando && onCerrar()}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto"
           onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between p-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-800">{nombreTipo(inc.tipo_incidencia)}</h3>
            <p className="text-xs text-gray-500">
              {inc.ruta_codigo} · {inc.fecha_servicio} · Turno {inc.turno}
            </p>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Dato etiqueta="Reportada por">{inc.reportado_por_nombre ?? SIN_DATO}</Dato>
            <Dato etiqueta="Fecha y hora">{fechaHora(inc.reportado_en)}</Dato>
            <Dato etiqueta="Atendida por">{inc.atendido_por_nombre ?? SIN_DATO}</Dato>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-600 mb-1">Descripción</p>
            <p className="text-sm text-gray-700">{inc.descripcion ?? SIN_DATO}</p>
          </div>

          {inc.lat != null && inc.lng != null && (
            <a href={`https://www.openstreetmap.org/?mlat=${inc.lat}&mlon=${inc.lng}#map=18/${inc.lat}/${inc.lng}`}
               target="_blank" rel="noreferrer"
               className="text-sm text-teal-700 underline w-fit">
              Ver ubicación en el mapa
            </a>
          )}

          <div>
            <p className="text-xs font-semibold text-gray-600 mb-1">Evidencia fotográfica</p>
            {foto ? (
              <a href={foto} target="_blank" rel="noreferrer">
                <img src={foto} alt="Evidencia de la incidencia" loading="lazy"
                     className="max-h-64 rounded-lg border border-gray-200 object-cover" />
              </a>
            ) : (
              <p className="text-sm">{SIN_DATO}</p>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-600 mb-1">Acciones registradas</p>
            {historial.length === 0 ? (
              <p className="text-sm">{SIN_DATO}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {historial.map((l, i) => (
                  <li key={i} className="border border-gray-100 rounded-lg px-3 py-2 text-sm text-gray-700">{l}</li>
                ))}
              </ul>
            )}
          </div>

          <hr className="border-gray-100" />

          {siguientes.length === 0 ? (
            <p className="text-sm text-gray-500">Incidencia cerrada: no admite más cambios.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-gray-700">
                Estado actual: <span className="font-normal">{ESTADO[inc.estado]?.label}</span>
              </p>
              <div className="flex gap-2">
                {siguientes.map((s) => (
                  <button key={s} onClick={() => setNuevo(s)}
                    className={`flex-1 py-2.5 rounded-lg border text-sm font-semibold transition ${
                      nuevo === s ? ESTADO[s].cls + ' ring-2 ring-offset-1 ring-gray-300'
                                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}>
                    Pasar a {ESTADO[s].label.toLowerCase()}
                  </button>
                ))}
              </div>
              <textarea rows={3} maxLength={300} value={accion}
                onChange={(e) => setAccion(e.target.value)}
                placeholder="Acción tomada (obligatorio)"
                className={SELECT + ' w-full'} />
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-600">{error}</div>
              )}
              <div className="flex gap-2 justify-end">
                <button onClick={onCerrar} disabled={enviando}
                        className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-600">
                  Cancelar
                </button>
                <button onClick={guardar} disabled={enviando}
                        className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#00b488] hover:opacity-90 disabled:opacity-60">
                  {enviando ? 'Guardando…' : 'Guardar cambio'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ── Pestaña Incidencias ── */
export default function IncidenciasTab() {
  const [estado, setEstado] = useState('ACTIVAS')
  const [tipo, setTipo] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [sel, setSel] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = { estado }
      if (tipo) params.tipo = tipo
      if (desde) params.desde = desde
      if (hasta) params.hasta = hasta
      const { data } = await getIncidencias(params)
      setDatos(data.data)
      setError('')
    } catch (err) {
      setError(msgError(err, 'No se pudieron cargar las incidencias'))
    } finally {
      setCargando(false)
    }
  }, [estado, tipo, desde, hasta])

  useEffect(() => { cargar() }, [cargar])

  const r = datos?.resumen
  const lista = datos?.incidencias ?? []

  return (
    <div className="flex flex-col gap-4">
      {r && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Tarjeta titulo="Abiertas" valor={r.ABIERTA} color="text-red-600" />
          <Tarjeta titulo="En atención" valor={r.EN_ATENCION} color="text-amber-600" />
          <Tarjeta titulo="Resueltas" valor={r.RESUELTA} color="text-emerald-600" />
          <Tarjeta titulo="Cerradas" valor={r.CERRADA} color="text-slate-600" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl shadow-sm p-3">
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={SELECT}>
          <option value="ACTIVAS">Abiertas y en atención</option>
          <option value="RESUELTA">Resueltas</option>
          <option value="CERRADA">Cerradas</option>
          <option value="TODOS">Todas</option>
        </select>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={SELECT}>
          <option value="">Todos los tipos</option>
          {TIPOS.map((t) => <option key={t} value={t}>{nombreTipo(t)}</option>)}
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
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Reportada</th>
              <th className="text-left px-4 py-3">Ruta</th>
              <th className="text-left px-4 py-3">Tipo</th>
              <th className="text-left px-4 py-3">Reportó</th>
              <th className="text-left px-4 py-3">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cargando && !datos && (
              <tr><td colSpan={6} className="text-center text-gray-400 py-10">Cargando…</td></tr>
            )}
            {!cargando && lista.length === 0 && (
              <tr><td colSpan={6} className="text-center text-gray-400 py-10">
                No hay incidencias para los filtros elegidos.
              </td></tr>
            )}
            {lista.map((i) => (
              <tr key={i.id_incidencia}>
                <td className="px-4 py-3 text-gray-700">{fechaHora(i.reportado_en)}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-gray-800">{i.ruta_codigo}</p>
                  <p className="text-xs text-gray-500">{i.ruta_nombre}</p>
                </td>
                <td className="px-4 py-3 text-gray-700">{nombreTipo(i.tipo_incidencia)}</td>
                <td className="px-4 py-3 text-gray-700">{i.reportado_por_nombre ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className={`border rounded-full px-2 py-0.5 text-xs font-semibold ${ESTADO[i.estado]?.cls}`}>
                    {ESTADO[i.estado]?.label ?? i.estado}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => setSel(i)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-gray-700 hover:bg-slate-50">
                    <Eye size={14} />
                    {SIGUIENTES[i.estado]?.length ? 'Gestionar' : 'Ver'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {datos && lista.length >= datos.limite && (
        <p className="text-xs text-amber-600 text-center">
          Se muestran los primeros {datos.limite} resultados. Acota las fechas para ver el resto.
        </p>
      )}

      {sel && (
        <ModalIncidencia
          inc={sel}
          onCerrar={() => setSel(null)}
          onGuardado={() => { setSel(null); cargar() }}
        />
      )}
    </div>
  )
}