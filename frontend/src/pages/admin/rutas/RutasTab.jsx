import { useCallback, useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import { getRutas, getResumenRutas, cambiarEstadoRuta } from '../../../services/rutas.service'
import ModalRuta from './ModalRuta'
// ⚠️ Ajusta esta ruta a donde esté tu recursosUi.jsx
import { INPUT, BTN_PRIMARIO, BTN_EDITAR, Toggle, msgError } from './recursosUi'

const DIAS = ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM']
const DIA_LABEL = { LUN: 'L', MAR: 'M', MIE: 'X', JUE: 'J', VIE: 'V', SAB: 'S', DOM: 'D' }

const TURNO_ESTILO = {
  'MAÑANA': 'bg-amber-50 text-amber-700 border-amber-200',
  TARDE: 'bg-orange-50 text-orange-700 border-orange-200',
  NOCHE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
}
const TURNO_LABEL = { 'MAÑANA': '🌅 Mañana', TARDE: '🌤 Tarde', NOCHE: '🌙 Noche' }

const fmt = (f) => (f ? f.split('-').reverse().join('/') : '')

function Resumen({ r }) {
  const items = [
    { t: 'Total', v: r.total },
    { t: 'Activas', v: r.activas },
    { t: 'Mañana', v: r.manana },
    { t: 'Tarde', v: r.tarde },
    { t: 'Noche', v: r.noche },
  ]
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
      {items.map((i) => (
        <div key={i.t} className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{i.t}</p>
          <p className="text-2xl font-extrabold text-slate-900">{i.v ?? 0}</p>
        </div>
      ))}
    </div>
  )
}

export default function RutasTab() {
  const [rutas, setRutas] = useState([])
  const [resumen, setResumen] = useState({})
  const [cargando, setCargando] = useState(true)
  const [buscar, setBuscar] = useState('')
  const [buscarAplicado, setBuscarAplicado] = useState('')
  const [turno, setTurno] = useState('')
  const [estado, setEstado] = useState('')
  const [modal, setModal] = useState(null) // null | 'nueva' | objeto ruta

  useEffect(() => {
    const t = setTimeout(() => setBuscarAplicado(buscar), 350)
    return () => clearTimeout(t)
  }, [buscar])

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = {}
      if (buscarAplicado) params.buscar = buscarAplicado
      if (turno) params.turno = turno
      if (estado) params.activa = estado
      const [rl, rs] = await Promise.all([getRutas(params), getResumenRutas()])
      setRutas(rl.data?.data ?? [])
      setResumen(rs.data?.data ?? {})
    } catch (err) {
      Swal.fire('Error', msgError(err, 'No se pudieron cargar las rutas'), 'error')
    } finally {
      setCargando(false)
    }
  }, [buscarAplicado, turno, estado])

  useEffect(() => { cargar() }, [cargar])

  const cambiarEstado = async (r) => {
    const activar = !r.activa
    const ok = await Swal.fire({
      title: activar ? '¿Activar ruta?' : '¿Desactivar ruta?',
      text: activar
        ? `Se revisará que ${r.codigo} no choque con otras rutas.`
        : `Las subzonas de ${r.codigo} quedarán libres para otras rutas.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: activar ? 'Activar' : 'Desactivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#00b488',
    })
    if (!ok.isConfirmed) return
    try {
      await cambiarEstadoRuta(r.id_ruta, activar)
      cargar()
    } catch (err) {
      Swal.fire('No se pudo cambiar', msgError(err, 'Error al cambiar el estado'), 'error')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Resumen r={resumen} />

      {/* Filtros */}
      <div className="flex flex-col lg:flex-row gap-2 bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
        <input
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="🔎 Buscar por código, nombre o equipo..."
          className={`${INPUT} lg:flex-1`}
        />
        <select value={turno} onChange={(e) => setTurno(e.target.value)} className={`${INPUT} lg:w-44`}>
          <option value="">Todos los turnos</option>
          <option value="MAÑANA">Mañana</option>
          <option value="TARDE">Tarde</option>
          <option value="NOCHE">Noche</option>
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className={`${INPUT} lg:w-40`}>
          <option value="">Todas</option>
          <option value="true">Activas</option>
          <option value="false">Inactivas</option>
        </select>
        <button onClick={() => setModal('nueva')} className={BTN_PRIMARIO}>＋ Nueva ruta</button>
      </div>

      {/* Lista */}
      {cargando ? (
        <div className="py-16 text-center text-slate-400 text-sm">Cargando rutas...</div>
      ) : rutas.length === 0 ? (
        <div className="py-16 text-center text-slate-400 text-sm bg-white border border-slate-200 rounded-xl">
          No hay rutas para mostrar.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {rutas.map((r) => {
            const dias = (r.dias_semana ?? '').split(',')
            return (
              <div
                key={r.id_ruta}
                className={`bg-white border rounded-xl p-4 shadow-sm flex flex-col gap-3 ${
                  r.activa ? 'border-slate-200' : 'border-slate-200 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-slate-400">{r.codigo}</p>
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{r.nombre}</h3>
                  </div>
                  <span className={`text-[11px] font-bold border rounded-md px-2 py-1 shrink-0 ${TURNO_ESTILO[r.turno] ?? ''}`}>
                    {TURNO_LABEL[r.turno] ?? r.turno}
                  </span>
                </div>

                <div className="flex gap-1.5">
                  {DIAS.map((d) => (
                    <span
                      key={d}
                      title={d}
                      className={`w-7 h-7 rounded-lg text-[11px] font-bold flex items-center justify-center border ${
                        dias.includes(d)
                          ? 'bg-emerald-50 border-[#00b488] text-teal-700'
                          : 'bg-slate-50 border-slate-200 text-slate-300'
                      }`}
                    >
                      {DIA_LABEL[d]}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                  <p>👥 <span className="font-semibold">{r.equipo_nombre}</span>
                    {!r.equipo_activo && <span className="ml-1 text-red-500 font-semibold">(inhabilitado)</span>}
                  </p>
                  <p>🚛 {r.placa} · {r.tipo_vehiculo}</p>
                  <p>👷 {r.responsable_nombre}</p>
                  <p>📍 {r.total_subzonas} subzona(s)</p>
                  <p className="sm:col-span-2">
                    📅 Desde {fmt(r.fecha_inicio)} · {r.fecha_fin ? `hasta ${fmt(r.fecha_fin)}` : 'sin fecha de fin'}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <Toggle activo={r.activa} onClick={() => cambiarEstado(r)} />
                  <button onClick={() => setModal(r)} className={BTN_EDITAR}>✏️ Editar</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <ModalRuta
          ruta={modal === 'nueva' ? null : modal}
          onClose={() => setModal(null)}
          onGuardado={() => { setModal(null); cargar() }}
        />
      )}
    </div>
  )
}