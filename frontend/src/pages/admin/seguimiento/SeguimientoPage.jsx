import { useCallback, useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, X, Eye, Octagon } from 'lucide-react'
import { getSeguimiento, finalizarForzado } from '../../../services/seguimiento.service'
import { getIncidencias, urlFoto } from '../../../services/servicios.service'
import MapaServicio from '../../../components/map/MapaServicio'
import { useSearchParams } from 'react-router-dom'

const REFRESCO_MS = 30000

const ESTADO = {
  PROGRAMADO:   { label: 'Programado',   cls: 'bg-sky-50 border-sky-300 text-sky-800' },
  EN_CURSO:     { label: 'En curso',     cls: 'bg-amber-50 border-amber-400 text-amber-800' },
  FINALIZADO:   { label: 'Finalizado',   cls: 'bg-emerald-50 border-emerald-400 text-emerald-800' },
  CANCELADO:    { label: 'Cancelado',    cls: 'bg-red-50 border-red-300 text-red-700' },
  NO_EJECUTADO: { label: 'No ejecutado', cls: 'bg-slate-100 border-slate-300 text-slate-500' },
}

const TIPOS = {
  FALLA_MECANICA: 'Falla mecánica', VIA_BLOQUEADA: 'Vía bloqueada',
  TACHO_DAÑADO: 'Tacho dañado', ACCIDENTE: 'Accidente', OTRO: 'Otro',
}

const hoyLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '—'

const msgError = (err, fallback) =>
  err.response?.data?.mensaje || err.response?.data?.message || fallback

const SELECT =
  'border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-green-500/40'

function Tarjeta({ icono: Icono, titulo, valor, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icono size={20} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-800 leading-none">{valor}</p>
        <p className="text-xs text-gray-500 mt-1">{titulo}</p>
      </div>
    </div>
  )
}

function BarraAvance({ s }) {
  return (
    <div className="min-w-[110px]">
      <div className="flex justify-between text-[11px] text-gray-500 mb-1">
        <span>{s.subzonas_hechas}/{s.subzonas_total}</span>
        <span>{s.avance_pct}%</span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full bg-green-500 transition-all" style={{ width: `${s.avance_pct}%` }} />
      </div>
      {s.subzonas_omitidas > 0 && (
        <p className="text-[10px] text-amber-600 mt-1">{s.subzonas_omitidas} omitida(s)</p>
      )}
    </div>
  )
}

function Senal({ s }) {
  if (s.estado !== 'EN_CURSO') return <span className="text-gray-300">—</span>
  const min = s.minutos_sin_senal ?? 0
  if (s.alerta_sin_senal)
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
        <AlertTriangle size={12} /> {min} min sin señal
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
      <span className="w-2 h-2 rounded-full bg-emerald-500" /> {min < 1 ? 'Activo' : `Hace ${min} min`}
    </span>
  )
}

/* ── Modal de detalle: mapa + incidencias ── */
function ModalDetalle({ servicio, onCerrar }) {
  const [incidencias, setIncidencias] = useState(null)

  useEffect(() => {
    let vivo = true
    getIncidencias(servicio.id_servicio)
      .then(({ data }) => {
        if (!vivo) return
        const lista = Array.isArray(data.data) ? data.data : data.data?.incidencias ?? []
        setIncidencias(lista)
      })
      .catch(() => vivo && setIncidencias([]))
    return () => { vivo = false }
  }, [servicio.id_servicio])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCerrar])

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-3"
      onClick={onCerrar}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-800">{servicio.ruta_codigo} · {servicio.ruta_nombre}</h3>
            <p className="text-xs text-gray-500">
              {servicio.equipo_nombre} · {servicio.placa} · {servicio.responsable_nombre}
            </p>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          <MapaServicio idServicio={servicio.id_servicio} altura={380} />

          <div>
            <h4 className="font-semibold text-sm text-gray-700 mb-2">Incidencias</h4>
            {incidencias === null && <p className="text-sm text-gray-400">Cargando…</p>}
            {incidencias?.length === 0 && (
              <p className="text-sm text-gray-400">Sin incidencias reportadas.</p>
            )}
            <ul className="flex flex-col gap-2">
              {incidencias?.map((i) => {
                const foto = urlFoto(i.foto_url ?? i.foto ?? i.evidencia_url ?? i.url_foto)
                return (
                  <li key={i.id_incidencia} className="border border-gray-100 rounded-lg p-3 text-sm">
                    <div className="flex justify-between gap-2">
                      <strong className="text-gray-800">
                        {TIPOS[i.tipo_incidencia] ?? i.tipo_incidencia}
                      </strong>
                      <span className="text-xs text-gray-500">
                        {i.estado ?? i.estado_incidencia} · {hora(i.reportado_en)}
                      </span>
                    </div>
                    <p className="text-gray-600 mt-1">{i.descripcion}</p>
                    {foto && (
                      <a href={foto} target="_blank" rel="noreferrer" className="inline-block mt-2">
                        <img
                          src={foto}
                          alt="Evidencia de la incidencia"
                          loading="lazy"
                          className="h-28 w-auto rounded-lg border border-gray-200 object-cover hover:opacity-90"
                        />
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SeguimientoPage() {
  const [params] = useSearchParams()
  const [fecha, setFecha] = useState(params.get('fecha') || hoyLima())
  const [turno, setTurno] = useState('')
  const [estado, setEstado] = useState(params.get('estado') || '')
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [detalle, setDetalle] = useState(null)

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true)
    try {
      const params = {}
      if (fecha) params.fecha = fecha
      if (turno) params.turno = turno
      if (estado) params.estado = estado
      const { data } = await getSeguimiento(params)
      setDatos(data.data)
      setError('')
    } catch (err) {
      setError(msgError(err, 'No se pudo cargar el seguimiento'))
    } finally {
      setCargando(false)
    }
  }, [fecha, turno, estado])

  useEffect(() => { cargar() }, [cargar])

  // Refresco automático solo si se mira el día de hoy
  useEffect(() => {
    if (fecha !== hoyLima()) return undefined
    const t = setInterval(() => cargar(true), REFRESCO_MS)
    return () => clearInterval(t)
  }, [fecha, cargar])

  const forzar = async (s) => {
    const { value: motivo, isConfirmed } = await Swal.fire({
      title: `Finalizar ${s.ruta_codigo} a la fuerza`,
      html: `Las <b>${s.subzonas_total - s.subzonas_hechas}</b> subzona(s) pendientes se marcarán como
             <b>omitidas</b> y el servicio quedará <b>finalizado</b>. Esta acción no se puede deshacer.`,
      icon: 'warning',
      input: 'textarea',
      inputPlaceholder: 'Motivo (ej. camión averiado sin señal)',
      inputAttributes: { maxlength: 300 },
      showCancelButton: true,
      confirmButtonText: 'Finalizar servicio',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#dc2626',
      inputValidator: (v) =>
        !v || v.trim().length < 5 ? 'Escribe un motivo de al menos 5 caracteres' : null,
    })
    if (!isConfirmed) return
    try {
      await finalizarForzado(s.id_servicio, motivo.trim())
      await Swal.fire('Listo', 'El servicio fue finalizado.', 'success')
      cargar(true)
    } catch (err) {
      Swal.fire('Error', msgError(err, 'No se pudo finalizar el servicio'), 'error')
    }
  }

  const r = datos?.resumen
  const servicios = datos?.servicios ?? []

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Seguimiento de servicios</h1>
          <p className="text-sm text-gray-500">
            Alerta cuando un servicio en curso supera {datos?.umbral_sin_senal_min ?? 10} min sin señal GPS.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={SELECT} />
          <select value={turno} onChange={(e) => setTurno(e.target.value)} className={SELECT}>
            <option value="">Todos los turnos</option>
            <option value="MAÑANA">Mañana</option>
            <option value="TARDE">Tarde</option>
            <option value="NOCHE">Noche</option>
          </select>
          <select value={estado} onChange={(e) => setEstado(e.target.value)} className={SELECT}>
            <option value="">Todos los estados</option>
            {Object.entries(ESTADO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button
            onClick={() => cargar()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-white bg-[#00b488] hover:opacity-90"
          >
            <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {r && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Tarjeta icono={Activity} titulo="Servicios del día" valor={r.total} color="bg-sky-50 text-sky-600" />
          <Tarjeta icono={Clock} titulo="En curso" valor={r.en_curso} color="bg-amber-50 text-amber-600" />
          <Tarjeta icono={CheckCircle2} titulo="Finalizados" valor={r.finalizados} color="bg-emerald-50 text-emerald-600" />
          <Tarjeta icono={AlertTriangle} titulo="Sin señal" valor={r.con_alerta} color="bg-red-50 text-red-600" />
          <Tarjeta icono={Octagon} titulo="Incidencias abiertas" valor={r.incidencias_abiertas} color="bg-orange-50 text-orange-600" />
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              <th className="text-left px-4 py-3">Ruta</th>
              <th className="text-left px-4 py-3">Equipo / Vehículo</th>
              <th className="text-left px-4 py-3">Responsable</th>
              <th className="text-left px-4 py-3">Turno</th>
              <th className="text-left px-4 py-3">Estado</th>
              <th className="text-left px-4 py-3">Avance</th>
              <th className="text-left px-4 py-3">Señal</th>
              <th className="text-center px-4 py-3">Inc.</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {cargando && !datos && (
              <tr><td colSpan={9} className="text-center text-gray-400 py-10">Cargando…</td></tr>
            )}
            {!cargando && servicios.length === 0 && (
              <tr><td colSpan={9} className="text-center text-gray-400 py-10">
                No hay servicios para los filtros elegidos.
              </td></tr>
            )}
            {servicios.map((s) => {
              const e = ESTADO[s.estado] ?? ESTADO.PROGRAMADO
              return (
                <tr key={s.id_servicio} className={s.alerta_sin_senal ? 'bg-red-50/40' : ''}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-800">{s.ruta_codigo}</p>
                    <p className="text-xs text-gray-500">{s.ruta_nombre}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-700">{s.equipo_nombre}</p>
                    <p className="text-xs text-gray-500">{s.placa}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{s.responsable_nombre}</td>
                  <td className="px-4 py-3 text-gray-600">{s.turno}</td>
                  <td className="px-4 py-3">
                    <span className={`border rounded-full px-2 py-0.5 text-xs font-semibold ${e.cls}`}>{e.label}</span>
                    {s.hora_inicio && (
                      <p className="text-[11px] text-gray-400 mt-1">
                        {hora(s.hora_inicio)}{s.hora_fin ? ` – ${hora(s.hora_fin)}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3"><BarraAvance s={s} /></td>
                  <td className="px-4 py-3"><Senal s={s} /></td>
                  <td className="px-4 py-3 text-center">
                    {s.incidencias_abiertas > 0 ? (
                      <span className="inline-block min-w-[22px] rounded-full bg-orange-100 text-orange-700 text-xs font-bold px-1.5 py-0.5">
                        {s.incidencias_abiertas}
                      </span>
                    ) : <span className="text-gray-300">0</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setDetalle(s)}
                        title="Ver mapa e incidencias"
                        className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600"
                      >
                        <Eye size={15} />
                      </button>
                      {s.estado === 'EN_CURSO' && (
                        <button
                          onClick={() => forzar(s)}
                          title="Finalizar a la fuerza"
                          className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          <Octagon size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {fecha === hoyLima() && (
        <p className="text-xs text-gray-400 text-center">Se actualiza solo cada 30 segundos.</p>
      )}

      {detalle && <ModalDetalle servicio={detalle} onCerrar={() => setDetalle(null)} />}
    </div>
  )
}