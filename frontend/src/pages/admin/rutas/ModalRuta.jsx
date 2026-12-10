import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import Swal from 'sweetalert2'
import {
  crearRuta, editarRuta, getSubzonasDeRuta, getSubzonasDisponibles,
} from '../../../services/rutas.service'
import { getEquipos } from '../../../services/equipos.service'
// ⚠️ Ajusta esta ruta a donde esté tu recursosUi.jsx
import { ModalShell, INPUT, LABEL, BTN_PRIMARIO, BTN_SECUNDARIO, msgError } from './recursosUi'

const TURNOS = [
  { value: 'MAÑANA', label: '🌅 Mañana' },
  { value: 'TARDE',  label: '🌤 Tarde' },
  { value: 'NOCHE',  label: '🌙 Noche' },
]

const DIAS = [
  { k: 'LUN', label: 'Lun' }, { k: 'MAR', label: 'Mar' }, { k: 'MIE', label: 'Mié' },
  { k: 'JUE', label: 'Jue' }, { k: 'VIE', label: 'Vie' }, { k: 'SAB', label: 'Sáb' },
  { k: 'DOM', label: 'Dom' },
]

const sinTildes = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const leerDias = (txt) =>
  (txt ?? '')
    .split(',')
    .map((d) => sinTildes(d.trim().toUpperCase()).slice(0, 3))
    .filter((d) => DIAS.some((x) => x.k === d))

export default function ModalRuta({ ruta, onClose, onGuardado }) {
  const esEdicion = !!ruta
  const [equipos, setEquipos] = useState([])
  const [disponibles, setDisponibles] = useState([])
  const [seleccionadas, setSeleccionadas] = useState([])
  const [diasSel, setDiasSel] = useState(leerDias(ruta?.dias_semana))
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)

  const {
    register, handleSubmit, getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      nombre: ruta?.nombre ?? '',
      codigo: ruta?.codigo ?? '',
      turno: ruta?.turno ?? '',
      id_equipo: ruta?.id_equipo ?? '',
      fecha_inicio: ruta?.fecha_inicio ?? '',
      fecha_fin: ruta?.fecha_fin ?? '',
    },
  })

  useEffect(() => {
    const cargar = async () => {
      try {
        const [resEq, resDisp, resSel] = await Promise.all([
          getEquipos({ activo: 'true' }),
          getSubzonasDisponibles(esEdicion ? { incluir_ruta: ruta.id_ruta } : {}),
          esEdicion ? getSubzonasDeRuta(ruta.id_ruta) : Promise.resolve(null),
        ])
        setEquipos(resEq.data?.data ?? [])
        setDisponibles(resDisp.data?.data ?? [])
        if (resSel) setSeleccionadas(resSel.data?.data ?? [])
      } catch (err) {
        Swal.fire('Error', msgError(err, 'No se pudieron cargar los datos'), 'error')
      } finally {
        setCargando(false)
      }
    }
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleDia = (k) =>
    setDiasSel((prev) => (prev.includes(k) ? prev.filter((d) => d !== k) : [...prev, k]))

  /* ── subzonas ── */
  const idsSel = useMemo(() => new Set(seleccionadas.map((s) => s.id_subzona)), [seleccionadas])

  const filtradas = useMemo(() => {
    const q = sinTildes(busqueda.trim().toLowerCase())
    return disponibles
      .filter((s) => !idsSel.has(s.id_subzona))
      .filter(
        (s) =>
          !q ||
          sinTildes(`${s.codigo} ${s.nombre} ${s.zona_nombre ?? ''}`.toLowerCase()).includes(q)
      )
  }, [disponibles, idsSel, busqueda])

  const agregar = (s) => setSeleccionadas((prev) => [...prev, s])
  const quitar = (id) => setSeleccionadas((prev) => prev.filter((s) => s.id_subzona !== id))
  const mover = (i, delta) =>
    setSeleccionadas((prev) => {
      const j = i + delta
      if (j < 0 || j >= prev.length) return prev
      const copia = [...prev]
      ;[copia[i], copia[j]] = [copia[j], copia[i]]
      return copia
    })

  /* ── guardar ── */
  const onSubmit = async (data) => {
    if (diasSel.length === 0) {
      Swal.fire('Atención', 'Selecciona al menos un día de la semana', 'warning')
      return
    }
    const payload = {
      nombre: data.nombre.trim(),
      codigo: data.codigo.trim().toUpperCase(),
      turno: data.turno,
      dias_semana: DIAS.map((d) => d.k).filter((k) => diasSel.includes(k)).join(','),
      id_equipo: Number(data.id_equipo),
      fecha_inicio: data.fecha_inicio || undefined,
      fecha_fin: data.fecha_fin || '',
      subzonas: seleccionadas.map((s, i) => ({ id_subzona: s.id_subzona, orden_secuencia: i + 1 })),
    }
    try {
      if (esEdicion) {
        await editarRuta(ruta.id_ruta, payload)
        Swal.fire('Actualizado', 'Ruta editada correctamente', 'success')
      } else {
        await crearRuta(payload)
        Swal.fire('Creada', 'Ruta registrada correctamente', 'success')
      }
      onGuardado()
    } catch (err) {
      Swal.fire('No se pudo guardar', msgError(err, 'Error al guardar la ruta'), 'error')
    }
  }

  const equipoActualFuera =
    esEdicion && ruta.id_equipo && !equipos.some((e) => e.id_equipo === ruta.id_equipo)

  return (
    <ModalShell
      titulo={esEdicion ? 'Editar ruta programada' : 'Nueva ruta programada'}
      codigo="CU-REC-03"
      ancho="max-w-3xl"
      onClose={onClose}
    >
      {cargando ? (
        <div className="py-16 text-center text-slate-400 text-sm">Cargando datos...</div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="px-4 sm:px-6 py-5 flex flex-col gap-5">
          {/* Nombre + Código */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Nombre de la ruta <span className="text-red-500">*</span></label>
              <input
                {...register('nombre', { required: 'Campo requerido', maxLength: { value: 100, message: 'Máximo 100 caracteres' } })}
                placeholder="Ej. Ruta Casco Central"
                className={INPUT}
              />
              {errors.nombre && <p className="text-red-500 text-xs mt-1">{errors.nombre.message}</p>}
            </div>
            <div>
              <label className={LABEL}>Código <span className="text-red-500">*</span></label>
              <input
                {...register('codigo', { required: 'Campo requerido', maxLength: { value: 20, message: 'Máximo 20 caracteres' } })}
                placeholder="Ej. RUT-MDD-01"
                className={`${INPUT} font-mono uppercase`}
              />
              {errors.codigo && <p className="text-red-500 text-xs mt-1">{errors.codigo.message}</p>}
            </div>
          </div>

          {/* Turno + Equipo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Turno <span className="text-red-500">*</span></label>
              <select {...register('turno', { required: 'Selecciona un turno' })} className={INPUT}>
                <option value="">Seleccionar...</option>
                {TURNOS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              {errors.turno && <p className="text-red-500 text-xs mt-1">{errors.turno.message}</p>}
            </div>
            <div>
              <label className={LABEL}>Equipo de trabajo <span className="text-red-500">*</span></label>
              <select {...register('id_equipo', { required: 'Selecciona un equipo' })} className={INPUT}>
                <option value="">Seleccionar...</option>
                {equipoActualFuera && (
                  <option value={ruta.id_equipo}>{ruta.equipo_nombre} (inhabilitado)</option>
                )}
                {equipos.map((e) => (
                  <option key={e.id_equipo} value={e.id_equipo}>
                    {e.nombre}{e.placa ? ` — ${e.placa}` : ''}
                  </option>
                ))}
              </select>
              {errors.id_equipo && <p className="text-red-500 text-xs mt-1">{errors.id_equipo.message}</p>}
            </div>
          </div>

          {/* Días */}
          <div>
            <label className={LABEL}>Días de la semana <span className="text-red-500">*</span></label>
            <div className="flex flex-wrap gap-2">
              {DIAS.map((d) => (
                <button
                  key={d.k}
                  type="button"
                  onClick={() => toggleDia(d.k)}
                  className={`min-w-[3.25rem] px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                    diasSel.includes(d.k)
                      ? 'bg-emerald-50 border-[#00b488] text-teal-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="text-slate-400 text-xs mt-1.5">
              La ruta se repite cada semana en los días elegidos.
            </p>
          </div>

          {/* Vigencia */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Vigente desde</label>
              <input type="date" {...register('fecha_inicio')} className={INPUT} />
              <p className="text-slate-400 text-xs mt-1">Si lo dejas vacío, empieza hoy.</p>
            </div>
            <div>
              <label className={LABEL}>Vigente hasta (opcional)</label>
              <input
                type="date"
                {...register('fecha_fin', {
                  validate: (v) => {
                    const ini = getValues('fecha_inicio')
                    return !v || !ini || v >= ini || 'No puede ser anterior al inicio'
                  },
                })}
                className={INPUT}
              />
              {errors.fecha_fin
                ? <p className="text-red-500 text-xs mt-1">{errors.fecha_fin.message}</p>
                : <p className="text-slate-400 text-xs mt-1">Vacío = sin fecha de fin.</p>}
            </div>
          </div>

          {/* Subzonas */}
          <div>
            <label className={LABEL}>Subzonas de la ruta ({seleccionadas.length})</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Disponibles */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 flex flex-col gap-2">
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="🔎 Buscar subzona disponible..."
                  className={INPUT}
                />
                <div className="flex flex-col gap-1 max-h-52 overflow-y-auto">
                  {filtradas.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">
                      {disponibles.length === 0
                        ? 'No hay subzonas activas disponibles.'
                        : 'Sin resultados.'}
                    </p>
                  ) : (
                    filtradas.map((s) => (
                      <button
                        key={s.id_subzona}
                        type="button"
                        onClick={() => agregar(s)}
                        className="flex items-center gap-2 text-left text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-2 hover:border-[#00b488] hover:bg-emerald-50 transition-colors"
                      >
                        <span className="text-[#00b488] font-bold">＋</span>
                        <span className="font-mono text-slate-400 shrink-0">{s.codigo}</span>
                        <span className="text-slate-700 truncate">{s.nombre}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Seleccionadas */}
              <div className="border border-slate-200 rounded-xl p-3 bg-white flex flex-col gap-1 max-h-[17.5rem] overflow-y-auto">
                {seleccionadas.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    Aún no hay subzonas. Elige de la lista.
                  </p>
                ) : (
                  seleccionadas.map((s, i) => (
                    <div
                      key={s.id_subzona}
                      className="flex items-center gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5"
                    >
                      <span className="w-5 h-5 rounded-full bg-teal-100 text-teal-700 font-bold flex items-center justify-center text-[10px] shrink-0">
                        {i + 1}
                      </span>
                      <span className="font-mono text-slate-400 shrink-0">{s.codigo}</span>
                      <span className="text-slate-700 truncate flex-1">{s.nombre}</span>
                      {s.estado && s.estado !== 'ACTIVA' && (
                        <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 rounded px-1.5">Inactiva</span>
                      )}
                      <button type="button" onClick={() => mover(i, -1)} disabled={i === 0}
                        className="w-6 h-6 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30" aria-label="Subir">↑</button>
                      <button type="button" onClick={() => mover(i, 1)} disabled={i === seleccionadas.length - 1}
                        className="w-6 h-6 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30" aria-label="Bajar">↓</button>
                      <button type="button" onClick={() => quitar(s.id_subzona)}
                        className="w-6 h-6 rounded text-red-500 hover:bg-red-50" aria-label="Quitar">×</button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <p className="text-slate-400 text-xs mt-1.5">
              El orden de la lista es el orden de recorrido. Una subzona solo puede estar en una ruta activa.
            </p>
          </div>

          {/* Botones */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className={BTN_SECUNDARIO}>Cancelar</button>
            <button type="submit" disabled={isSubmitting} className={BTN_PRIMARIO}>
              {isSubmitting ? 'Guardando...' : esEdicion ? 'Guardar cambios' : 'Guardar ruta'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  )
}