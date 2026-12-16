import { useCallback, useEffect, useState } from 'react'
import { ClipboardCheck, RefreshCw, X } from 'lucide-react'
import { getCierres, dictaminarCierre } from '../../../services/fiscalizacion.service'
import { urlFoto } from '../../../services/servicios.service'

const DICTAMEN = {
  PENDIENTE:   { label: 'Pendiente',   cls: 'bg-amber-50 border-amber-300 text-amber-800' },
  CONFORME:    { label: 'Conforme',    cls: 'bg-emerald-50 border-emerald-400 text-emerald-800' },
  CON_DESVIOS: { label: 'Con desvíos', cls: 'bg-red-50 border-red-300 text-red-700' },
}

const ESTADO_CIERRE = {
  CERRADA: { label: 'Cerrada', cls: 'bg-green-100 text-green-700' },
  OMITIDA: { label: 'Omitida', cls: 'bg-amber-100 text-amber-700' },
}

const SELECT =
  'border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00b488]/40'

const msgError = (err, fallback) =>
  err.response?.data?.mensaje || err.response?.data?.message || fallback

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '—'

const SIN_DATO = <span className="text-gray-400 italic">Sin dato</span>

function Tarjeta({ titulo, valor, color = 'text-slate-900' }) {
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

/* ── Modal de dictamen ── */
function ModalDictamen({ cierre, onCerrar, onGuardado }) {
  const [dictamen, setDictamen] = useState('')
  const [observacion, setObservacion] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  const pendiente = cierre.dictamen === 'PENDIENTE'
  const foto = urlFoto(cierre.foto_url)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !enviando && onCerrar()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCerrar, enviando])

  const guardar = async () => {
    if (!dictamen) return setError('Elige un dictamen.')
    if (dictamen === 'CON_DESVIOS' && observacion.trim().length < 5)
      return setError('Si hay desvíos, explica la observación (mínimo 5 caracteres).')
    setEnviando(true)
    setError('')
    try {
      await dictaminarCierre(cierre.id_cierre, dictamen, observacion.trim())
      onGuardado()
    } catch (err) {
      setError(msgError(err, 'No se pudo registrar el dictamen.'))
      setEnviando(false)
    }
  }

  const novedades = cierre.novedades_tachos ?? []

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-3"
         onClick={() => !enviando && onCerrar()}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto"
           onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between p-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-800">
              {cierre.subzona_codigo} · {cierre.subzona_nombre}
            </h3>
            <p className="text-xs text-gray-500">
              {cierre.ruta_codigo} · {cierre.fecha} · Turno {cierre.turno}
            </p>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Dato etiqueta="Responsable">{cierre.responsable_nombre}</Dato>
            <Dato etiqueta="Registrado por">{cierre.cerrado_por_nombre ?? SIN_DATO}</Dato>
            <Dato etiqueta="Hora">{hora(cierre.fecha_hora)}</Dato>
            <Dato etiqueta="Rúbrica de limpieza">{cierre.rubrica_limpieza ?? SIN_DATO}</Dato>
            <Dato etiqueta="Puntaje del operario">{cierre.puntaje_operario ?? SIN_DATO}</Dato>
            <Dato etiqueta="Estado del cierre">
              {ESTADO_CIERRE[cierre.estado]?.label ?? cierre.estado}
            </Dato>
          </div>

          {cierre.estado === 'OMITIDA' ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-amber-800 mb-1">Motivo de la omisión</p>
              <p className="text-sm text-amber-900">{cierre.motivo_omision ?? SIN_DATO}</p>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-semibold text-gray-600 mb-1">Observación del operario</p>
                <p className="text-sm text-gray-700">{cierre.observacion ?? SIN_DATO}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-600 mb-1">
                  Tachos: {cierre.tachos_total} registrados · {novedades.length} con novedad
                </p>
                {novedades.length === 0 ? (
                  <p className="text-sm text-emerald-700">Todos vaciados y en buen estado.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {novedades.map((n) => (
                      <li key={n.id_tacho} className="border border-gray-100 rounded-lg px-3 py-2 text-sm">
                        <strong className="text-gray-800">{n.codigo}</strong>
                        <span className="text-gray-500"> · {n.estado_fisico}</span>
                        <span className={n.vaciado ? 'text-emerald-600' : 'text-red-600'}>
                          {' '}· {n.vaciado ? 'vaciado' : 'no vaciado'}
                        </span>
                        {n.motivo && <p className="text-xs text-gray-500 mt-0.5">{n.motivo}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          <div>
            <p className="text-xs font-semibold text-gray-600 mb-1">Evidencia fotográfica</p>
            {foto ? (
              <a href={foto} target="_blank" rel="noreferrer">
                <img src={foto} alt="Evidencia del cierre" loading="lazy"
                     className="max-h-64 rounded-lg border border-gray-200 object-cover" />
              </a>
            ) : (
              <p className="text-sm">{SIN_DATO}</p>
            )}
          </div>

          <hr className="border-gray-100" />

          {pendiente ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-gray-700">Dictamen del fiscalizador</p>
              <div className="flex gap-2">
                {['CONFORME', 'CON_DESVIOS'].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDictamen(d)}
                    className={`flex-1 py-2.5 rounded-lg border text-sm font-semibold transition ${
                      dictamen === d ? DICTAMEN[d].cls + ' ring-2 ring-offset-1 ring-gray-300'
                                     : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {DICTAMEN[d].label}
                  </button>
                ))}
              </div>
              <textarea
                rows={3} maxLength={300} value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder={dictamen === 'CON_DESVIOS'
                  ? 'Describe los desvíos (obligatorio)'
                  : 'Observación (opcional)'}
                className={SELECT + ' w-full'}
              />
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-600">
                  {error}
                </div>
              )}
              <div className="flex gap-2 justify-end">
                <button onClick={onCerrar} disabled={enviando}
                        className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-600">
                  Cancelar
                </button>
                <button onClick={guardar} disabled={enviando}
                        className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#00b488] hover:opacity-90 disabled:opacity-60">
                  {enviando ? 'Guardando…' : 'Registrar dictamen'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-gray-700">Dictamen emitido</p>
              <span className={`self-start border rounded-full px-2.5 py-0.5 text-xs font-semibold ${DICTAMEN[cierre.dictamen]?.cls}`}>
                {DICTAMEN[cierre.dictamen]?.label ?? cierre.dictamen}
              </span>
              <p className="text-sm text-gray-600 mt-1">
                {cierre.observacion_fiscalizacion ?? 'Sin observación.'}
              </p>
              <p className="text-xs text-gray-400">
                Validado por {cierre.validado_por_nombre ?? '—'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ── Pestaña Cierres ── */
export default function CierresTab() {
  const [dictamen, setDictamen] = useState('PENDIENTE')
  const [estado, setEstado] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [sel, setSel] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = { dictamen }
      if (estado) params.estado = estado
      if (desde) params.desde = desde
      if (hasta) params.hasta = hasta
      const { data } = await getCierres(params)
      setDatos(data.data)
      setError('')
    } catch (err) {
      setError(msgError(err, 'No se pudieron cargar los cierres'))
    } finally {
      setCargando(false)
    }
  }, [dictamen, estado, desde, hasta])

  useEffect(() => { cargar() }, [cargar])

  const r = datos?.resumen
  const cierres = datos?.cierres ?? []

  return (
    <div className="flex flex-col gap-4">
      {r && (
        <div className="grid grid-cols-3 gap-3">
          <Tarjeta titulo="Por validar" valor={r.PENDIENTE} color="text-amber-600" />
          <Tarjeta titulo="Conformes" valor={r.CONFORME} color="text-emerald-600" />
          <Tarjeta titulo="Con desvíos" valor={r.CON_DESVIOS} color="text-red-600" />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl shadow-sm p-3">
        <select value={dictamen} onChange={(e) => setDictamen(e.target.value)} className={SELECT}>
          <option value="PENDIENTE">Por validar</option>
          <option value="CONFORME">Conformes</option>
          <option value="CON_DESVIOS">Con desvíos</option>
          <option value="TODOS">Todos</option>
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={SELECT}>
          <option value="">Cerradas y omitidas</option>
          <option value="CERRADA">Solo cerradas</option>
          <option value="OMITIDA">Solo omitidas</option>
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
              <th className="text-left px-4 py-3">Fecha</th>
              <th className="text-left px-4 py-3">Subzona</th>
              <th className="text-left px-4 py-3">Ruta</th>
              <th className="text-left px-4 py-3">Responsable</th>
              <th className="text-left px-4 py-3">Cierre</th>
              <th className="text-left px-4 py-3">Dictamen</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cargando && !datos && (
              <tr><td colSpan={7} className="text-center text-gray-400 py-10">Cargando…</td></tr>
            )}
            {!cargando && cierres.length === 0 && (
              <tr><td colSpan={7} className="text-center text-gray-400 py-10">
                No hay cierres para los filtros elegidos.
              </td></tr>
            )}
            {cierres.map((c) => {
              const e = ESTADO_CIERRE[c.estado]
              const d = DICTAMEN[c.dictamen]
              return (
                <tr key={c.id_cierre}>
                  <td className="px-4 py-3 text-gray-700">
                    {c.fecha}
                    <p className="text-[11px] text-gray-400">{c.turno}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">{c.subzona_codigo}</p>
                    <p className="text-xs text-gray-500">{c.subzona_nombre}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{c.ruta_codigo}</td>
                  <td className="px-4 py-3 text-gray-700">{c.responsable_nombre}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${e?.cls}`}>{e?.label ?? c.estado}</span>
                    {c.novedades_tachos?.length > 0 && (
                      <p className="text-[11px] text-orange-600 mt-1">
                        {c.novedades_tachos.length} tacho(s) con novedad
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`border rounded-full px-2 py-0.5 text-xs font-semibold ${d?.cls}`}>
                      {d?.label ?? c.dictamen}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setSel(c)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-gray-700 hover:bg-slate-50">
                      <ClipboardCheck size={14} />
                      {c.dictamen === 'PENDIENTE' ? 'Revisar' : 'Ver'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {datos && cierres.length >= datos.limite && (
        <p className="text-xs text-amber-600 text-center">
          Se muestran los primeros {datos.limite} resultados. Acota las fechas para ver el resto.
        </p>
      )}

      {sel && (
        <ModalDictamen
          cierre={sel}
          onCerrar={() => setSel(null)}
          onGuardado={() => { setSel(null); cargar() }}
        />
      )}
    </div>
  )
}