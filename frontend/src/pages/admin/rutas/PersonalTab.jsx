import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import Swal from 'sweetalert2'
import { getPersonal, crearPersonal, editarPersonal, cambiarEstadoPersonal } from '../../../services/personal.service'
import { INPUT, LABEL, BTN_PRIMARIO, BTN_SECUNDARIO, BTN_EDITAR, ModalShell, Toggle, msgError } from './recursosUi'

const TIPOS = [
  { value: 'CONDUCTOR',  label: 'Conductor',  color: 'bg-blue-100 text-blue-700' },
  { value: 'RECOLECTOR', label: 'Recolector', color: 'bg-emerald-100 text-emerald-700' },
]

const TipoBadge = ({ tipo }) => {
  const t = TIPOS.find((x) => x.value === tipo)
  return (
    <span className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${t?.color ?? 'bg-slate-100 text-slate-500'}`}>
      {t?.label ?? tipo}
    </span>
  )
}

export default function PersonalTab() {
  const [lista, setLista]       = useState([])
  const [cargando, setCargando] = useState(true)
  const [filtros, setFiltros]   = useState({ tipo: '', activo: '', buscar: '' })
  const [modal, setModal]       = useState(false)
  const [editando, setEditando] = useState(null)

  const cargar = async () => {
    setCargando(true)
    try {
      const params = {}
      if (filtros.tipo)        params.tipo   = filtros.tipo
      if (filtros.activo !== '') params.activo = filtros.activo
      if (filtros.buscar)      params.buscar = filtros.buscar
      const res = await getPersonal(params)
      setLista(res.data?.data ?? [])
    } catch (err) {
      Swal.fire('Error', msgError(err, 'No se pudo cargar el personal'), 'error')
      setLista([])
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(cargar, 300)
    return () => clearTimeout(t)
  }, [filtros])

  const handleToggle = async (p) => {
    const baja = p.activo
    const { isConfirmed } = await Swal.fire({
      title: baja ? '¿Dar de baja?' : '¿Reactivar?',
      text: p.nombres_apellidos,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: baja ? '#ef4444' : '#00b488',
      cancelButtonText: 'Cancelar',
      confirmButtonText: baja ? 'Sí, dar de baja' : 'Sí, reactivar',
    })
    if (!isConfirmed) return
    try {
      await cambiarEstadoPersonal(p.id_personal, !p.activo)
      cargar()
    } catch (err) {
      Swal.fire('No se pudo cambiar', msgError(err, 'Error al cambiar el estado'), 'error')
    }
  }

  const abrir = (p = null) => { setEditando(p); setModal(true) }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
        <select
          value={filtros.tipo}
          onChange={(e) => setFiltros((f) => ({ ...f, tipo: e.target.value }))}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        >
          <option value="">Todos los tipos</option>
          {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select
          value={filtros.activo}
          onChange={(e) => setFiltros((f) => ({ ...f, activo: e.target.value }))}
          className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        >
          <option value="">Todos</option>
          <option value="true">Activos</option>
          <option value="false">De baja</option>
        </select>
        <input
          type="text"
          placeholder="🔍 Buscar por nombre o DNI..."
          value={filtros.buscar}
          onChange={(e) => setFiltros((f) => ({ ...f, buscar: e.target.value }))}
          className="flex-1 min-w-[180px] text-sm border border-slate-200 rounded-lg px-3 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-300"
        />
        <button onClick={() => abrir()} className={`${BTN_PRIMARIO} sm:ml-auto`}>
          <span className="text-lg leading-none">+</span> Registrar Personal
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {cargando ? (
          <div className="py-12 text-center text-slate-400 text-sm">Cargando personal...</div>
        ) : lista.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">No se encontró personal</div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {['Nombre', 'DNI', 'Teléfono', 'Tipo', 'Equipos activos', 'Estado', 'Acciones'].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p, i) => (
                    <tr key={p.id_personal} className={!p.activo ? 'bg-red-50/40' : i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                      <td className={`px-4 py-3 font-semibold ${p.activo ? 'text-slate-900' : 'text-slate-400'}`}>{p.nombres_apellidos}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{p.dni}</td>
                      <td className="px-4 py-3 text-slate-600">{p.telefono ?? '—'}</td>
                      <td className="px-4 py-3"><TipoBadge tipo={p.tipo} /></td>
                      <td className="px-4 py-3 text-slate-600">{p.equipos_activos}</td>
                      <td className="px-4 py-3"><Toggle activo={p.activo} onClick={() => handleToggle(p)} textoOff="De baja" /></td>
                      <td className="px-4 py-3"><button onClick={() => abrir(p)} className={BTN_EDITAR}>✏️ Editar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {lista.map((p) => (
                <div key={p.id_personal} className={`p-4 flex flex-col gap-3 ${!p.activo ? 'bg-red-50/40' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className={`text-sm font-bold ${p.activo ? 'text-slate-900' : 'text-slate-400'}`}>{p.nombres_apellidos}</p>
                      <p className="text-xs text-slate-400 font-mono">DNI {p.dni}{p.telefono ? ` · ${p.telefono}` : ''}</p>
                    </div>
                    <TipoBadge tipo={p.tipo} />
                  </div>
                  <p className="text-xs text-slate-500">Equipos activos: <b>{p.equipos_activos}</b></p>
                  <div className="flex items-center justify-between">
                    <Toggle activo={p.activo} onClick={() => handleToggle(p)} textoOff="De baja" />
                    <button onClick={() => abrir(p)} className={BTN_EDITAR}>✏️ Editar</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="bg-emerald-50 border-t border-emerald-100 px-4 py-2.5 flex items-start gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1" />
          <p className="text-xs text-emerald-800">
            Este personal <b>no accede al sistema</b>. Solo el responsable de ruta tiene cuenta. Dar de baja conserva el historial.
          </p>
        </div>
      </div>

      {modal && (
        <ModalPersonal
          persona={editando}
          onClose={() => { setModal(false); setEditando(null) }}
          onGuardado={() => { setModal(false); setEditando(null); cargar() }}
        />
      )}
    </div>
  )
}

function ModalPersonal({ persona, onClose, onGuardado }) {
  const esEdicion = !!persona
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      dni: persona?.dni ?? '',
      nombres_apellidos: persona?.nombres_apellidos ?? '',
      tipo: persona?.tipo ?? '',
      telefono: persona?.telefono ?? '',
    },
  })

  const onSubmit = async (d) => {
    const payload = {
      dni: d.dni.trim(),
      nombres_apellidos: d.nombres_apellidos.trim(),
      tipo: d.tipo,
      telefono: d.telefono?.trim() || null,
    }
    try {
      if (esEdicion) await editarPersonal(persona.id_personal, payload)
      else await crearPersonal(payload)
      Swal.fire(esEdicion ? 'Actualizado' : 'Registrado', 'Datos guardados correctamente', 'success')
      onGuardado()
    } catch (err) {
      Swal.fire('Error', msgError(err, 'Error al guardar'), 'error')
    }
  }

  return (
    <ModalShell titulo={esEdicion ? 'Editar Personal' : 'Registrar Personal'} codigo="CU-REC-02" onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} className="px-5 py-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL}>DNI <span className="text-red-500">*</span></label>
            <input
              inputMode="numeric" maxLength={8} placeholder="8 dígitos"
              {...register('dni', { required: 'Campo requerido', pattern: { value: /^\d{8}$/, message: 'Debe tener 8 dígitos' } })}
              className={`${INPUT} font-mono`}
            />
            {errors.dni && <p className="text-red-500 text-xs mt-1">{errors.dni.message}</p>}
          </div>
          <div>
            <label className={LABEL}>Teléfono</label>
            <input inputMode="tel" maxLength={15} {...register('telefono')} className={INPUT} />
          </div>
        </div>

        <div>
          <label className={LABEL}>Nombres y apellidos <span className="text-red-500">*</span></label>
          <input maxLength={150} {...register('nombres_apellidos', { required: 'Campo requerido' })} className={INPUT} />
          {errors.nombres_apellidos && <p className="text-red-500 text-xs mt-1">{errors.nombres_apellidos.message}</p>}
        </div>

        <div>
          <label className={LABEL}>Función <span className="text-red-500">*</span></label>
          <select {...register('tipo', { required: 'Selecciona una función' })} className={INPUT}>
            <option value="">Seleccionar...</option>
            {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          {errors.tipo && <p className="text-red-500 text-xs mt-1">{errors.tipo.message}</p>}
        </div>

        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
          <span className="text-amber-500 text-sm">⚠</span>
          <p className="text-[11px] text-amber-800">
            Una persona tiene una sola función. No se puede cambiar mientras esté asignada a un equipo.
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className={BTN_SECUNDARIO}>Cancelar</button>
          <button type="submit" disabled={isSubmitting} className={BTN_PRIMARIO}>
            {isSubmitting ? 'Guardando...' : esEdicion ? 'Guardar Cambios' : 'Guardar'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}