import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import Swal from 'sweetalert2'
import { crearEquipo, editarEquipo, getSelectores } from '../../../services/equipos.service'
import { INPUT, LABEL, BTN_PRIMARIO, BTN_SECUNDARIO, ModalShell, msgError } from './recursosUi'

export default function ModalEquipo({ equipo, onClose, onGuardado }) {
  const esEdicion = !!equipo
  const [sel, setSel] = useState({ vehiculos: [], responsables: [], conductores: [], recolectores: [] })
  const [cargando, setCargando] = useState(true)
  const [recSel, setRecSel] = useState((equipo?.recolectores ?? []).map((r) => r.id_personal))
  const [busca, setBusca] = useState('')
  const [errRec, setErrRec] = useState('')

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      nombre:         equipo?.nombre ?? '',
      id_responsable: equipo?.id_responsable ?? '',
      id_vehiculo:    equipo?.id_vehiculo ?? '',
      id_conductor:   equipo?.id_conductor ?? '',
    },
  })

  useEffect(() => {
    const params = esEdicion
      ? {
          incluir_equipo:       equipo.id_equipo,
          incluir_vehiculo:     equipo.id_vehiculo,
          incluir_responsable:  equipo.id_responsable,
          incluir_conductor:    equipo.id_conductor ?? undefined,
          incluir_recolectores: (equipo.recolectores ?? []).map((r) => r.id_personal).join(',') || undefined,
        }
      : {}
    getSelectores(params)
      .then((res) => {
        const d = res.data?.data ?? {}
        setSel({
          vehiculos:    d.vehiculos ?? [],
          responsables: d.responsables ?? [],
          conductores:  d.conductores ?? [],
          recolectores: d.recolectores ?? [],
        })
      })
      .catch(() => Swal.fire('Error', 'No se pudieron cargar los selectores', 'error'))
      .finally(() => setCargando(false))
  }, [])

  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return sel.recolectores
    return sel.recolectores.filter(
      (r) => r.nombres_apellidos.toLowerCase().includes(q) || r.dni.includes(q)
    )
  }, [busca, sel.recolectores])

  const porId = (id) => sel.recolectores.find((r) => r.id_personal === id)

  const toggleRec = (id) => {
    setErrRec('')
    setRecSel((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const onSubmit = async (d) => {
    if (recSel.length === 0) return setErrRec('Selecciona al menos un recolector')
    const payload = {
      nombre:           d.nombre.trim(),
      id_vehiculo:      Number(d.id_vehiculo),
      id_responsable:   Number(d.id_responsable),
      id_conductor:     Number(d.id_conductor),
      ids_recolectores: recSel,
    }
    try {
      if (esEdicion) await editarEquipo(equipo.id_equipo, payload)
      else await crearEquipo(payload)
      Swal.fire(esEdicion ? 'Actualizado' : 'Creado', 'Equipo guardado correctamente', 'success')
      onGuardado()
    } catch (err) {
      Swal.fire('Error', msgError(err, 'Error al guardar el equipo'), 'error')
    }
  }

  return (
    <ModalShell
      titulo={esEdicion ? 'Editar equipo de trabajo' : 'Nuevo equipo de trabajo'}
      codigo="CU-REC-03"
      ancho="max-w-2xl"
      onClose={onClose}
    >
      {cargando ? (
        <div className="py-16 text-center text-slate-400 text-sm">Cargando selectores...</div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="px-5 py-5 flex flex-col gap-5">
          <div>
            <label className={LABEL}>Nombre de la cuadrilla <span className="text-red-500">*</span></label>
            <input
              maxLength={100}
              {...register('nombre', { required: 'Campo requerido' })}
              placeholder="Ej. Cuadrilla Tambopata 1"
              className={INPUT}
            />
            {errors.nombre && <p className="text-red-500 text-xs mt-1">{errors.nombre.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Responsable de ruta <span className="text-red-500">*</span></label>
              <select {...register('id_responsable', { required: 'Selecciona un responsable' })} className={INPUT}>
                <option value="">Seleccionar...</option>
                {sel.responsables.map((r) => (
                  <option key={r.id_usuario} value={r.id_usuario}>{r.nombres_apellidos} — {r.dni}</option>
                ))}
              </select>
              {errors.id_responsable && <p className="text-red-500 text-xs mt-1">{errors.id_responsable.message}</p>}
              {sel.responsables.length === 0 && (
                <p className="text-amber-600 text-xs mt-1">No hay responsables libres. Crea un usuario con rol RESPONSABLE_RUTA.</p>
              )}
            </div>

            <div>
              <label className={LABEL}>Vehículo <span className="text-red-500">*</span></label>
              <select {...register('id_vehiculo', { required: 'Selecciona un vehículo' })} className={INPUT}>
                <option value="">Seleccionar...</option>
                {sel.vehiculos.map((v) => (
                  <option key={v.id_vehiculo} value={v.id_vehiculo}>
                    {v.placa} · {v.tipo_vehiculo} · {v.capacidad_m3}m³
                    {v.estado_vehiculo === 'EN_SERVICIO' ? ' (en servicio)' : ''}
                    {['BAJA', 'EN_MANTENIMIENTO'].includes(v.estado_vehiculo) ? ` (${v.estado_vehiculo.toLowerCase()})` : ''}
                  </option>
                ))}
              </select>
              {errors.id_vehiculo && <p className="text-red-500 text-xs mt-1">{errors.id_vehiculo.message}</p>}
              {sel.vehiculos.length === 0 && (
                <p className="text-amber-600 text-xs mt-1">No hay vehículos libres. Registra uno en la pestaña Flota.</p>
              )}
            </div>
          </div>

          <div>
            <label className={LABEL}>Conductor <span className="text-red-500">*</span></label>
            <select {...register('id_conductor', { required: 'Selecciona un conductor' })} className={INPUT}>
              <option value="">Seleccionar...</option>
              {sel.conductores.map((c) => (
                <option key={c.id_personal} value={c.id_personal}>
                  {c.nombres_apellidos} — {c.dni}{c.activo ? '' : ' (de baja)'}
                </option>
              ))}
            </select>
            {errors.id_conductor && <p className="text-red-500 text-xs mt-1">{errors.id_conductor.message}</p>}
            {sel.conductores.length === 0 && (
              <p className="text-amber-600 text-xs mt-1">No hay conductores libres. Regístralos en la pestaña Personal.</p>
            )}
          </div>

          <div>
            <label className={LABEL}>
              Recolectores <span className="text-red-500">*</span>
              <span className="text-slate-400 font-normal"> · {recSel.length} seleccionado(s)</span>
            </label>

            {recSel.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {recSel.map((id) => {
                  const r = porId(id)
                  return (
                    <span key={id} className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-teal-700 text-xs font-semibold pl-2.5 pr-1.5 py-1 rounded-full">
                      {r?.nombres_apellidos ?? `#${id}`}
                      <button type="button" onClick={() => toggleRec(id)} className="w-4 h-4 rounded-full hover:bg-emerald-200 leading-none">×</button>
                    </span>
                  )
                })}
              </div>
            )}

            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="🔍 Buscar recolector por nombre o DNI..."
              className={`${INPUT} mb-2`}
            />
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {visibles.length === 0 ? (
                <p className="p-3 text-xs text-slate-400 text-center">
                  {sel.recolectores.length === 0
                    ? 'No hay recolectores libres. Regístralos en la pestaña Personal.'
                    : 'Sin resultados'}
                </p>
              ) : (
                visibles.map((r) => (
                  <label key={r.id_personal} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={recSel.includes(r.id_personal)}
                      onChange={() => toggleRec(r.id_personal)}
                      className="w-4 h-4 accent-[#00b488]"
                    />
                    <span className="text-sm text-slate-800 flex-1">{r.nombres_apellidos}</span>
                    <span className="text-[11px] text-slate-400 font-mono">{r.dni}{r.activo ? '' : ' · baja'}</span>
                  </label>
                ))
              )}
            </div>
            {errRec && <p className="text-red-500 text-xs mt-1">{errRec}</p>}
          </div>

          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
            <span className="text-amber-500 text-sm">⚠</span>
            <p className="text-[11px] text-amber-800">
              Solo se ofrecen vehículos y personal <b>sin equipo activo</b>. Un integrante solo puede estar en un equipo a la vez. No se muestran vehículos en <b>Baja</b> ni <b>Mantenimiento</b>.
            </p>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className={BTN_SECUNDARIO}>Cancelar</button>
            <button type="submit" disabled={isSubmitting} className={BTN_PRIMARIO}>
              {isSubmitting ? 'Guardando...' : esEdicion ? 'Guardar Cambios' : 'Guardar Equipo'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  )
}