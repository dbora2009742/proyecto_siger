import { useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import { getEquipos, cambiarEstadoEquipo } from '../../../services/equipos.service'
import ModalEquipo from './ModalEquipo'
import { INPUT, BTN_PRIMARIO, BTN_EDITAR, Toggle, msgError } from './recursosUi'

const Conductor = ({ eq }) =>
  eq.id_conductor ? (
    <div>
      <p className="text-sm text-slate-800">{eq.conductor_nombre}</p>
      <p className="text-[10.5px] text-slate-400 font-mono">DNI {eq.conductor_dni}{eq.conductor_activo === false ? ' · de baja' : ''}</p>
    </div>
  ) : (
    <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">Sin conductor</span>
  )

const Recolectores = ({ lista = [] }) =>
  lista.length === 0 ? (
    <span className="text-xs text-slate-400">—</span>
  ) : (
    <div className="flex flex-wrap gap-1">
      {lista.map((r) => (
        <span
          key={r.id_personal}
          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${r.activo ? 'bg-slate-100 text-slate-700' : 'bg-red-50 text-red-500 line-through'}`}
        >
          {r.nombres_apellidos}
        </span>
      ))}
    </div>
  )

export default function EquiposTab() {
  const [equipos, setEquipos]   = useState([])
  const [cargando, setCargando] = useState(true)
  const [activo, setActivo]     = useState('')
  const [buscar, setBuscar]     = useState('')
  const [modal, setModal]       = useState(false)
  const [editando, setEditando] = useState(null)

  const cargar = async () => {
    setCargando(true)
    try {
      const params = {}
      if (activo !== '') params.activo = activo
      if (buscar) params.buscar = buscar
      const res = await getEquipos(params)
      setEquipos(res.data?.data ?? [])
    } catch (err) {
      Swal.fire('Error', msgError(err, 'No se pudieron cargar los equipos'), 'error')
      setEquipos([])
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(cargar, 300)
    return () => clearTimeout(t)
  }, [activo, buscar])

  const handleToggle = async (eq) => {
    const { isConfirmed } = await Swal.fire({
      title: eq.activo ? '¿Inhabilitar equipo?' : '¿Activar equipo?',
      text: eq.nombre,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: eq.activo ? '#ef4444' : '#00b488',
      cancelButtonText: 'Cancelar',
      confirmButtonText: eq.activo ? 'Sí, inhabilitar' : 'Sí, activar',
    })
    if (!isConfirmed) return
    try {
      await cambiarEstadoEquipo(eq.id_equipo, !eq.activo)
      cargar()
    } catch (err) {
      Swal.fire('No se pudo cambiar', msgError(err, 'Error al cambiar el estado'), 'error')
    }
  }

  const abrir = (eq = null) => { setEditando(eq); setModal(true) }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
        <select
          value={activo}
          onChange={(e) => setActivo(e.target.value)}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        >
          <option value="">Todos</option>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
        </select>
        <input
          type="text"
          placeholder="🔍 Buscar cuadrilla, responsable, conductor o placa..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          className="flex-1 min-w-[180px] text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        />
        <button onClick={() => abrir()} className={`${BTN_PRIMARIO} sm:ml-auto`}>
          <span className="text-lg leading-none">+</span> Nuevo Equipo
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {cargando ? (
          <div className="py-12 text-center text-slate-400 text-sm">Cargando equipos...</div>
        ) : equipos.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">No se encontraron equipos</div>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {['Cuadrilla', 'Responsable', 'Vehículo', 'Conductor', 'Recolectores', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {equipos.map((eq, i) => (
                    <tr key={eq.id_equipo} className={`align-top ${!eq.activo ? 'bg-red-50/40' : i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}`}>
                      <td className="px-4 py-3">
                        <p className={`font-bold ${eq.activo ? 'text-slate-900' : 'text-slate-400'}`}>{eq.nombre}</p>
                        <p className="text-[10.5px] text-slate-400 font-mono">EQ-{String(eq.id_equipo).padStart(3, '0')}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{eq.responsable_nombre}</p>
                        <p className="text-[10.5px] text-slate-400 font-mono">DNI {eq.responsable_dni}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{eq.placa}</p>
                        <p className="text-[10.5px] text-slate-400">{eq.tipo_vehiculo} · {eq.capacidad_m3}m³</p>
                      </td>
                      <td className="px-4 py-3"><Conductor eq={eq} /></td>
                      <td className="px-4 py-3 max-w-[260px]"><Recolectores lista={eq.recolectores} /></td>
                      <td className="px-4 py-3"><Toggle activo={eq.activo} onClick={() => handleToggle(eq)} /></td>
                      <td className="px-4 py-3"><button onClick={() => abrir(eq)} className={BTN_EDITAR}>✏️ Editar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:hidden divide-y divide-slate-100">
              {equipos.map((eq) => (
                <div key={eq.id_equipo} className={`p-4 flex flex-col gap-3 ${!eq.activo ? 'bg-red-50/40' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`text-sm font-bold ${eq.activo ? 'text-slate-900' : 'text-slate-400'}`}>{eq.nombre}</p>
                      <p className="text-[10.5px] text-slate-400 font-mono">EQ-{String(eq.id_equipo).padStart(3, '0')}</p>
                    </div>
                    <Toggle activo={eq.activo} onClick={() => handleToggle(eq)} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div><p className="text-slate-400 mb-0.5">Responsable</p><p className="text-slate-800">{eq.responsable_nombre}</p></div>
                    <div><p className="text-slate-400 mb-0.5">Vehículo</p><p className="text-slate-800">{eq.placa} · {eq.tipo_vehiculo}</p></div>
                    <div><p className="text-slate-400 mb-0.5">Conductor</p><Conductor eq={eq} /></div>
                    <div><p className="text-slate-400 mb-1">Recolectores</p><Recolectores lista={eq.recolectores} /></div>
                  </div>
                  <button onClick={() => abrir(eq)} className={`${BTN_EDITAR} w-full text-center`}>✏️ Editar</button>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="bg-emerald-50 border-t border-emerald-100 px-4 py-2.5 flex items-start gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1" />
          <p className="text-xs text-emerald-800">
            Inhabilitar un equipo no elimina su historial y libera a sus integrantes y su vehículo. Cada integrante pertenece a un solo equipo activo; un equipo puede cubrir varios turnos, sin cruzarse.

          </p>
        </div>
      </div>

      {modal && (
        <ModalEquipo
          equipo={editando}
          onClose={() => { setModal(false); setEditando(null) }}
          onGuardado={() => { setModal(false); setEditando(null); cargar() }}
        />
      )}
    </div>
  )
}