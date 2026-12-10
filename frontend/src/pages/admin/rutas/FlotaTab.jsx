import { useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import {
  listarVehiculos, resumenFlota, crearVehiculo, editarVehiculo, cambiarEstadoVehiculo,
} from '../../../services/flota.service'
import { INPUT, LABEL, BTN_PRIMARIO, BTN_SECUNDARIO, BTN_EDITAR, ModalShell } from './recursosUi'

const TIPOS = ['Compactador', 'Baranda', 'Motofurgón']

const ESTADOS = [
  { value: 'DISPONIBLE',       label: 'Disponible',    color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
  { value: 'EN_SERVICIO',      label: 'En Servicio',   color: 'bg-blue-100 text-blue-700',       dot: 'bg-blue-500' },
  { value: 'EN_MANTENIMIENTO', label: 'Mantenimiento', color: 'bg-amber-100 text-amber-700',     dot: 'bg-amber-500' },
  { value: 'BAJA',             label: 'Baja',          color: 'bg-red-100 text-red-700',         dot: 'bg-red-500' },
]

const FORM_VACIO = {
  placa: '', codigo_interno: '', tipo_vehiculo: '',
  capacidad_m3: '', tara_kg: '', estado_vehiculo: 'DISPONIBLE', kilometraje_actual: 0,
}

const Badge = ({ valor }) => {
  const e = ESTADOS.find((x) => x.value === valor)
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${e?.color ?? 'bg-slate-100 text-slate-500'}`}>
      {e?.label ?? valor}
    </span>
  )
}

export default function FlotaTab() {
  const [vehiculos, setVehiculos] = useState([])
  const [resumen, setResumen]     = useState(null)
  const [cargando, setCargando]   = useState(true)
  const [filtros, setFiltros]     = useState({ tipo: '', estado: '', buscar: '' })
  const [modal, setModal]         = useState(null)        // { modo, vehiculo }
  const [modalEstado, setModalEstado] = useState(null)    // vehiculo

  const cargar = async () => {
    setCargando(true)
    try {
      const [lista, res] = await Promise.all([listarVehiculos(filtros), resumenFlota()])
      setVehiculos(lista.ok ? lista.data : [])
      if (res.ok) setResumen(res.data)
      if (!lista.ok) Swal.fire('Error', lista.mensaje ?? 'No se pudo cargar la flota', 'error')
    } catch {
      Swal.fire('Error', 'No se pudo conectar con el servidor', 'error')
      setVehiculos([])
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(cargar, 300)
    return () => clearTimeout(t)
  }, [filtros])

  const aplicarEstado = async (nuevo) => {
    try {
      const res = await cambiarEstadoVehiculo(modalEstado.id_vehiculo, nuevo)
      if (!res.ok) return Swal.fire('No se pudo cambiar', res.mensaje ?? 'Error', 'error')
      setModalEstado(null)
      cargar()
    } catch {
      Swal.fire('Error', 'No se pudo conectar con el servidor', 'error')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Resumen */}
      {resumen && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total',         valor: resumen.total,            texto: 'text-slate-700',   dot: 'bg-slate-400' },
            { label: 'Disponibles',   valor: resumen.disponibles,      texto: 'text-emerald-700', dot: 'bg-emerald-500' },
            { label: 'En Servicio',   valor: resumen.en_servicio,      texto: 'text-blue-700',    dot: 'bg-blue-500' },
            { label: 'Mantenimiento', valor: resumen.en_mantenimiento, texto: 'text-amber-700',   dot: 'bg-amber-500' },
          ].map((c) => (
            <div key={c.label} className="rounded-xl px-4 py-3 flex items-center gap-3 border border-slate-200 bg-white shadow-sm">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${c.dot}`} />
              <div>
                <p className="text-xs text-slate-500 font-medium">{c.label}</p>
                <p className={`text-2xl font-extrabold ${c.texto}`}>{c.valor ?? 0}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
        <select
          value={filtros.tipo}
          onChange={(e) => setFiltros((f) => ({ ...f, tipo: e.target.value }))}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        >
          <option value="">Todos los tipos</option>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select
          value={filtros.estado}
          onChange={(e) => setFiltros((f) => ({ ...f, estado: e.target.value }))}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        >
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
        </select>
        <input
          type="text"
          placeholder="🔍 Buscar placa o código..."
          value={filtros.buscar}
          onChange={(e) => setFiltros((f) => ({ ...f, buscar: e.target.value }))}
          className="flex-1 min-w-[180px] text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        />
        {(filtros.tipo || filtros.estado || filtros.buscar) && (
          <button
            onClick={() => setFiltros({ tipo: '', estado: '', buscar: '' })}
            className="text-xs text-slate-400 hover:text-slate-600 underline text-left"
          >
            Limpiar
          </button>
        )}
        <button
          onClick={() => setModal({ modo: 'crear', vehiculo: { ...FORM_VACIO } })}
          className={`${BTN_PRIMARIO} sm:ml-auto`}
        >
          <span className="text-lg leading-none">+</span> Registrar Vehículo
        </button>
      </div>

      {/* Listado */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {cargando ? (
          <div className="py-12 text-center text-slate-400 text-sm">Cargando vehículos...</div>
        ) : vehiculos.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">No se encontraron vehículos</div>
        ) : (
          <>
            {/* Tabla (escritorio) */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {['Placa', 'Cód. Interno', 'Tipo', 'Capacidad', 'Tara (kg)', 'Kilometraje', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {vehiculos.map((v, i) => (
                    <tr key={v.id_vehiculo} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                      <td className="px-4 py-3 font-bold text-slate-800">{v.placa}</td>
                      <td className="px-4 py-3 text-slate-600">{v.codigo_interno ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-600">{v.tipo_vehiculo}</td>
                      <td className="px-4 py-3 text-slate-600">{v.capacidad_m3} m³</td>
                      <td className="px-4 py-3 text-slate-600">{Number(v.tara_kg).toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-600">{Number(v.kilometraje_actual).toLocaleString()} km</td>
                      <td className="px-4 py-3"><Badge valor={v.estado_vehiculo} /></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setModal({ modo: 'editar', vehiculo: { ...v } })} className={BTN_EDITAR}>✏️ Editar</button>
                          <button onClick={() => setModalEstado(v)} className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100">🔧 Estado</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas (celular y tablet) */}
            <div className="lg:hidden divide-y divide-slate-100">
              {vehiculos.map((v) => (
                <div key={v.id_vehiculo} className="p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-extrabold text-slate-900">{v.placa}</p>
                      <p className="text-xs text-slate-400 font-mono">{v.codigo_interno ?? 'Sin código'}</p>
                    </div>
                    <Badge valor={v.estado_vehiculo} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                    <p><span className="text-slate-400">Tipo:</span> {v.tipo_vehiculo}</p>
                    <p><span className="text-slate-400">Capacidad:</span> {v.capacidad_m3} m³</p>
                    <p><span className="text-slate-400">Tara:</span> {Number(v.tara_kg).toLocaleString()} kg</p>
                    <p><span className="text-slate-400">Km:</span> {Number(v.kilometraje_actual).toLocaleString()}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setModal({ modo: 'editar', vehiculo: { ...v } })} className={`${BTN_EDITAR} flex-1 text-center`}>✏️ Editar</button>
                    <button onClick={() => setModalEstado(v)} className="flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100">🔧 Estado</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="bg-emerald-50 border-t border-emerald-100 px-4 py-2.5 flex items-start gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1" />
          <p className="text-xs text-emerald-800">
            <b>Tara (kg):</b> dato oficial para el cálculo en balanza. Los vehículos en <b>Mantenimiento</b> o <b>Baja</b> no se pueden asignar a equipos.
          </p>
        </div>
      </div>

      {modal && (
        <ModalVehiculo
          modo={modal.modo}
          inicial={modal.vehiculo}
          onClose={() => setModal(null)}
          onGuardado={() => { setModal(null); cargar() }}
        />
      )}

      {modalEstado && (
        <ModalShell titulo="Cambiar estado" codigo={modalEstado.placa} ancho="max-w-sm" onClose={() => setModalEstado(null)}>
          <div className="px-5 py-5 flex flex-col gap-3">
            <p className="text-xs text-slate-500">Selecciona el nuevo estado operativo:</p>
            {ESTADOS.map((e) => {
              const actual = modalEstado.estado_vehiculo === e.value
              return (
                <button
                  key={e.value}
                  disabled={actual}
                  onClick={() => aplicarEstado(e.value)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold transition-all ${
                    actual
                      ? 'border-teal-400 bg-teal-50 text-teal-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-teal-50/50'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${e.dot}`} />
                  {e.label}
                  {actual && <span className="ml-auto text-xs text-teal-500 font-bold">actual</span>}
                </button>
              )
            })}
            <button onClick={() => setModalEstado(null)} className={`${BTN_SECUNDARIO} w-full`}>Cancelar</button>
          </div>
        </ModalShell>
      )}
    </div>
  )
}

function ModalVehiculo({ modo, inicial, onClose, onGuardado }) {
  const [v, setV] = useState(inicial)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const set = (campo) => (e) => setV((x) => ({ ...x, [campo]: e.target.value }))

  // Si el vehículo tiene un tipo fuera de la lista, se conserva en el select
  const tipos = v.tipo_vehiculo && !TIPOS.includes(v.tipo_vehiculo) ? [v.tipo_vehiculo, ...TIPOS] : TIPOS

  const guardar = async () => {
    setError('')
    if (!v.placa?.trim() || !v.tipo_vehiculo || !v.capacidad_m3 || !v.tara_kg) {
      return setError('Completa todos los campos obligatorios')
    }
    setGuardando(true)
    try {
      const res = modo === 'crear' ? await crearVehiculo(v) : await editarVehiculo(v.id_vehiculo, v)
      if (!res.ok) return setError(res.mensaje ?? 'Error al guardar')
      onGuardado()
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <ModalShell titulo={modo === 'crear' ? 'Registrar Vehículo' : 'Editar Vehículo'} codigo="CU-REC-01" onClose={onClose}>
      <div className="px-5 py-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL}>Placa <span className="text-red-500">*</span></label>
            <input value={v.placa} onChange={set('placa')} placeholder="Ej: ABC-123" className={INPUT} />
          </div>
          <div>
            <label className={LABEL}>Código interno</label>
            <input value={v.codigo_interno ?? ''} onChange={set('codigo_interno')} placeholder="Ej: CMP-04" className={INPUT} />
          </div>
        </div>

        <div>
          <label className={LABEL}>Tipo de unidad <span className="text-red-500">*</span></label>
          <select value={v.tipo_vehiculo} onChange={set('tipo_vehiculo')} className={INPUT}>
            <option value="">Seleccionar tipo...</option>
            {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL}>Capacidad (m³) <span className="text-red-500">*</span></label>
            <input type="number" inputMode="decimal" min="0" step="0.01" value={v.capacidad_m3} onChange={set('capacidad_m3')} placeholder="Ej: 8" className={INPUT} />
          </div>
          <div>
            <label className={LABEL}>Tara (kg) <span className="text-red-500">*</span></label>
            <input type="number" inputMode="numeric" min="0" value={v.tara_kg} onChange={set('tara_kg')} placeholder="Ej: 4200" className={INPUT} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL}>Kilometraje actual</label>
            <input type="number" inputMode="numeric" min="0" value={v.kilometraje_actual} onChange={set('kilometraje_actual')} className={INPUT} />
          </div>
          {modo === 'crear' && (
            <div>
              <label className={LABEL}>Estado inicial</label>
              <select value={v.estado_vehiculo} onChange={set('estado_vehiculo')} className={INPUT}>
                {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>
          )}
        </div>

        {modo === 'editar' && (
          <p className="text-xs text-slate-400">El estado se cambia desde el botón “Estado” de la lista.</p>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-700 font-medium">{error}</div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-3 border-t border-slate-100">
          <button onClick={onClose} className={BTN_SECUNDARIO}>Cancelar</button>
          <button onClick={guardar} disabled={guardando} className={BTN_PRIMARIO}>
            {guardando ? 'Guardando...' : '💾 Guardar Vehículo'}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}