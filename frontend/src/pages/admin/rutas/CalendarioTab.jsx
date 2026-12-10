import { useCallback, useEffect, useMemo, useState } from 'react'
import Swal from 'sweetalert2'
import { getServicios, cancelarServicio } from '../../../services/servicios.service'
// ⚠️ Ajusta esta ruta a donde esté tu recursosUi.jsx
import { ModalShell, INPUT, BTN_PRIMARIO, BTN_SECUNDARIO, msgError } from './recursosUi'

const TURNOS = [
  { k: 'MAÑANA', label: '🌅 Mañana' },
  { k: 'TARDE', label: '🌤 Tarde' },
  { k: 'NOCHE', label: '🌙 Noche' },
]
const DIAS_CORTO = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']

const ESTADO = {
  PROGRAMADO:   { label: 'Programado',   cls: 'bg-sky-50 border-sky-300 text-sky-800' },
  EN_CURSO:     { label: 'En curso',     cls: 'bg-amber-50 border-amber-400 text-amber-800' },
  FINALIZADO:   { label: 'Finalizado',   cls: 'bg-emerald-50 border-emerald-400 text-emerald-800' },
  CANCELADO:    { label: 'Cancelado',    cls: 'bg-red-50 border-red-300 text-red-700 line-through' },
  NO_EJECUTADO: { label: 'No ejecutado', cls: 'bg-slate-100 border-slate-300 text-slate-500' },
}

/* ── fechas (todo en UTC para evitar desfases de zona horaria) ── */
const aISO = (d) => d.toISOString().slice(0, 10)
const deISO = (s) => new Date(`${s}T00:00:00Z`)
const sumar = (d, n) => new Date(d.getTime() + n * 86400000)
const lunesDe = (d) => sumar(d, -((d.getUTCDay() + 6) % 7))
const hoyLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
const corto = (d) => `${d.getUTCDate()} ${MESES[d.getUTCMonth()].slice(0, 3)}`

function Bloque({ s, onClick, compacto }) {
  const e = ESTADO[s.estado] ?? ESTADO.PROGRAMADO
  return (
    <button
      onClick={() => onClick(s)}
      title={`${s.ruta_codigo} · ${s.ruta_nombre} · ${e.label}`}
      className={`w-full text-left border rounded-lg px-2 py-1 text-[11px] font-semibold leading-tight hover:shadow transition ${e.cls}`}
    >
      <span className="block truncate">{s.ruta_codigo}</span>
      {!compacto && <span className="block truncate font-normal opacity-80">{s.equipo_nombre}</span>}
    </button>
  )
}

export default function CalendarioTab() {
  const hoy = hoyLima()
  const [vista, setVista] = useState('semana')
  const [ancla, setAncla] = useState(hoy) // cualquier fecha dentro del periodo visible
  const [servicios, setServicios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [turno, setTurno] = useState('')
  const [detalle, setDetalle] = useState(null)

  // Rango visible
  const { desde, hasta, dias } = useMemo(() => {
    const a = deISO(ancla)
    if (vista === 'semana') {
      const ini = lunesDe(a)
      return { desde: aISO(ini), hasta: aISO(sumar(ini, 6)), dias: Array.from({ length: 7 }, (_, i) => aISO(sumar(ini, i))) }
    }
    const primero = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 1))
    const ultimo = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 0))
    const ini = lunesDe(primero)
    const fin = sumar(lunesDe(ultimo), 6)
    const n = Math.round((fin - ini) / 86400000) + 1
    return { desde: aISO(ini), hasta: aISO(fin), dias: Array.from({ length: n }, (_, i) => aISO(sumar(ini, i))) }
  }, [ancla, vista])

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = { desde, hasta }
      if (turno) params.turno = turno
      const res = await getServicios(params)
      setServicios(res.data?.data ?? [])
    } catch (err) {
      Swal.fire('Error', msgError(err, 'No se pudo cargar el calendario'), 'error')
    } finally {
      setCargando(false)
    }
  }, [desde, hasta, turno])

  useEffect(() => { cargar() }, [cargar])

  const porDia = useMemo(() => {
    const m = {}
    for (const s of servicios) (m[s.fecha] ??= []).push(s)
    return m
  }, [servicios])

  const mover = (delta) => {
    const a = deISO(ancla)
    if (vista === 'semana') setAncla(aISO(sumar(a, 7 * delta)))
    else setAncla(aISO(new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + delta, 1))))
  }

  const titulo = useMemo(() => {
    const a = deISO(ancla)
    if (vista === 'mes') return `${MESES[a.getUTCMonth()]} ${a.getUTCFullYear()}`
    return `${corto(deISO(desde))} – ${corto(deISO(hasta))} ${deISO(hasta).getUTCFullYear()}`
  }, [ancla, vista, desde, hasta])

  const cancelar = async (s) => {
    const { value: motivo, isConfirmed } = await Swal.fire({
      title: `Cancelar ${s.ruta_codigo}`,
      text: `Servicio del ${s.fecha.split('-').reverse().join('/')}. La ruta seguirá igual los demás días.`,
      input: 'textarea',
      inputPlaceholder: 'Motivo (ej. Feriado, camión averiado)',
      inputAttributes: { maxlength: 300 },
      showCancelButton: true,
      confirmButtonText: 'Cancelar servicio',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#dc2626',
      inputValidator: (v) => (!v || v.trim().length < 5 ? 'Escribe un motivo de al menos 5 caracteres' : null),
    })
    if (!isConfirmed) return
    try {
      await cancelarServicio(s.id_servicio, motivo.trim())
      setDetalle(null)
      cargar()
    } catch (err) {
      Swal.fire('No se pudo cancelar', msgError(err, 'Error al cancelar el servicio'), 'error')
    }
  }

  const hora = (t) =>
    t ? new Date(t).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' }) : '—'

  return (
    <div className="flex flex-col gap-4">
      {/* Barra de controles */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2 bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
        <div className="flex items-center gap-2">
          <button onClick={() => mover(-1)} className={BTN_SECUNDARIO} aria-label="Anterior">←</button>
          <button onClick={() => setAncla(hoy)} className={BTN_SECUNDARIO}>Hoy</button>
          <button onClick={() => mover(1)} className={BTN_SECUNDARIO} aria-label="Siguiente">→</button>
        </div>
        <h3 className="text-sm font-extrabold text-slate-900 capitalize lg:flex-1 lg:px-2">{titulo}</h3>
        <select value={turno} onChange={(e) => setTurno(e.target.value)} className={`${INPUT} lg:w-44`}>
          <option value="">Todos los turnos</option>
          {TURNOS.map((t) => <option key={t.k} value={t.k}>{t.label}</option>)}
        </select>
        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
          {[['semana', 'Semana'], ['mes', 'Mes']].map(([k, l]) => (
            <button
              key={k}
              onClick={() => setVista(k)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                vista === k ? 'bg-white text-teal-700 shadow' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Leyenda */}
      <div className="flex flex-wrap gap-2 text-[11px]">
        {Object.values(ESTADO).map((e) => (
          <span key={e.label} className={`border rounded-md px-2 py-0.5 font-semibold ${e.cls.replace('line-through', '')}`}>{e.label}</span>
        ))}
      </div>

      {cargando ? (
        <div className="py-16 text-center text-slate-400 text-sm">Cargando calendario...</div>
      ) : vista === 'semana' ? (
        /* ── SEMANA: columnas = días, filas = turnos ── */
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[88px_repeat(7,minmax(0,1fr))] border-b border-slate-200">
              <div />
              {dias.map((d, i) => (
                <div key={d} className={`px-2 py-2 text-center border-l border-slate-100 ${d === hoy ? 'bg-emerald-50' : ''}`}>
                  <p className="text-[11px] font-semibold text-slate-500">{DIAS_CORTO[i]}</p>
                  <p className={`text-sm font-extrabold ${d === hoy ? 'text-teal-700' : 'text-slate-900'}`}>
                    {deISO(d).getUTCDate()}
                  </p>
                </div>
              ))}
            </div>
            {TURNOS.filter((t) => !turno || t.k === turno).map((t) => (
              <div key={t.k} className="grid grid-cols-[88px_repeat(7,minmax(0,1fr))] border-b border-slate-100 last:border-0">
                <div className="px-2 py-3 text-[11px] font-bold text-slate-500">{t.label}</div>
                {dias.map((d) => {
                  const items = (porDia[d] ?? []).filter((s) => s.turno === t.k)
                  return (
                    <div key={d} className={`border-l border-slate-100 p-1.5 flex flex-col gap-1 min-h-[64px] ${d === hoy ? 'bg-emerald-50/40' : ''}`}>
                      {items.map((s) => <Bloque key={s.id_servicio} s={s} onClick={setDetalle} />)}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* ── MES: cuadrícula de fechas ── */
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 border-b border-slate-200">
              {DIAS_CORTO.map((d) => (
                <div key={d} className="px-2 py-2 text-center text-[11px] font-semibold text-slate-500">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {dias.map((d) => {
                const delMes = deISO(d).getUTCMonth() === deISO(ancla).getUTCMonth()
                const items = porDia[d] ?? []
                return (
                  <div
                    key={d}
                    className={`border-b border-l border-slate-100 p-1.5 min-h-[96px] flex flex-col gap-1 ${
                      !delMes ? 'bg-slate-50/70' : d === hoy ? 'bg-emerald-50/40' : ''
                    }`}
                  >
                    <p className={`text-[11px] font-bold ${d === hoy ? 'text-teal-700' : delMes ? 'text-slate-700' : 'text-slate-300'}`}>
                      {deISO(d).getUTCDate()}
                    </p>
                    {items.slice(0, 3).map((s) => <Bloque key={s.id_servicio} s={s} onClick={setDetalle} compacto />)}
                    {items.length > 3 && (
                      <button
                        onClick={() => { setVista('semana'); setAncla(d) }}
                        className="text-[10px] font-bold text-teal-700 text-left hover:underline"
                      >
                        +{items.length - 3} más
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Detalle del servicio */}
      {detalle && (
        <ModalShell titulo="Detalle del servicio" codigo={detalle.ruta_codigo} onClose={() => setDetalle(null)}>
          <div className="px-5 py-5 flex flex-col gap-3 text-sm text-slate-700">
            <span className={`w-fit border rounded-md px-2.5 py-1 text-xs font-bold ${(ESTADO[detalle.estado] ?? ESTADO.PROGRAMADO).cls.replace('line-through', '')}`}>
              {(ESTADO[detalle.estado] ?? ESTADO.PROGRAMADO).label}
            </span>
            <p className="font-extrabold text-slate-900">{detalle.ruta_nombre}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <p>📅 {detalle.fecha.split('-').reverse().join('/')}</p>
              <p>🕒 {TURNOS.find((t) => t.k === detalle.turno)?.label}</p>
              <p>👥 {detalle.equipo_nombre}</p>
              <p>🚛 {detalle.placa}</p>
              <p className="sm:col-span-2">👷 Responsable: {detalle.responsable_nombre}</p>
              {(detalle.hora_inicio || detalle.hora_fin) && (
                <p className="sm:col-span-2">⏱ Inicio {hora(detalle.hora_inicio)} · Fin {hora(detalle.hora_fin)}</p>
              )}
            </div>
            {detalle.estado === 'CANCELADO' && detalle.motivo_cancelacion && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-800">
                <span className="font-bold">Motivo:</span> {detalle.motivo_cancelacion}
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-3 border-t border-slate-100">
              <button onClick={() => setDetalle(null)} className={BTN_SECUNDARIO}>Cerrar</button>
              {detalle.estado === 'PROGRAMADO' && detalle.fecha >= hoy && (
                <button
                  onClick={() => cancelar(detalle)}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
                >
                  Cancelar este día
                </button>
              )}
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  )
}