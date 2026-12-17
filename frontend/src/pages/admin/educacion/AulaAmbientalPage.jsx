import { useEffect, useState, useCallback, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import {
  getRecursos, crearRecurso, editarRecurso, publicarRecurso, eliminarRecurso, urlArchivo,
} from '../../../services/recursos.service'

const CATEGORIAS = {
  SEGREGACION: { label: 'Segregación', clase: 'bg-green-100 text-green-700' },
  COMPOSTAJE:  { label: 'Compostaje',  clase: 'bg-amber-100 text-amber-700' },
  RECICLAJE:   { label: 'Reciclaje',   clase: 'bg-cyan-100 text-cyan-700' },
  OTRO:        { label: 'Otro',        clase: 'bg-slate-100 text-slate-600' },
}

const LABEL = 'text-[10px] font-bold text-slate-500 uppercase tracking-wide'
const INPUT =
  'mt-1 w-full border border-slate-200 rounded-lg px-3 py-2.5 text-base sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400'
const ERR = 'text-[11px] text-red-600 mt-1'

const VACIO = { titulo: '', categoria: 'RECICLAJE', descripcion: '', enlace: '', publicado: false }

export default function AulaAmbientalPage() {
  const [recursos, setRecursos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')
  const [filtroCat, setFiltroCat] = useState('')
  const [buscar, setBuscar] = useState('')
  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState(null) // recurso completo
  const [archivo, setArchivo] = useState(null)

  const { register, handleSubmit, reset, formState: { errors } } = useForm({ defaultValues: VACIO })

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = {}
      if (filtroCat) params.categoria = filtroCat
      if (buscar.trim()) params.buscar = buscar.trim()
      const r = await getRecursos(params)
      setRecursos(r.data)
    } catch (e) { setError(e.message) }
    finally { setCargando(false) }
  }, [filtroCat, buscar])

  useEffect(() => {
    const t = setTimeout(cargar, 300) // espera a que termine de escribir
    return () => clearTimeout(t)
  }, [cargar])

  const vistaPrevia = useMemo(
    () => (archivo ? URL.createObjectURL(archivo) : urlArchivo(editando?.imagen_portada_url)),
    [archivo, editando]
  )

  const abrirNuevo = () => {
    setEditando(null); setArchivo(null); reset(VACIO); setError(''); setModal(true)
  }

  const abrirEdicion = (r) => {
    setEditando(r); setArchivo(null); setError('')
    // Si el material es la propia imagen, no se muestra como enlace
    const esEnlace = r.material_url !== r.imagen_portada_url
    reset({
      titulo: r.titulo,
      categoria: r.categoria,
      descripcion: r.descripcion ?? '',
      enlace: esEnlace ? r.material_url : '',
      publicado: r.publicado,
    })
    setModal(true)
  }

  const cerrar = () => { setModal(false); setEditando(null); setArchivo(null); setError('') }

  const elegirArchivo = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
      return setError('La imagen debe ser JPG, PNG o WEBP.')
    if (f.size > 5 * 1024 * 1024) return setError('La imagen no puede pesar más de 5 MB.')
    setError(''); setArchivo(f)
  }

  const onSubmit = async (v) => {
    const tieneMaterial = v.enlace.trim() || archivo || editando
    if (!tieneMaterial) return setError('Sube una imagen o indica un enlace para el material.')

    const fd = new FormData()
    fd.append('titulo', v.titulo.trim())
    fd.append('categoria', v.categoria)
    if (v.descripcion.trim()) fd.append('descripcion', v.descripcion.trim())
    if (v.enlace.trim()) fd.append('enlace', v.enlace.trim())
    fd.append('publicado', String(!!v.publicado))
    if (archivo) fd.append('imagen', archivo)

    setGuardando(true); setError('')
    try {
      if (editando) {
        await editarRecurso(editando.id_recurso, fd)
        setExito('Recurso actualizado correctamente.')
      } else {
        await crearRecurso(fd)
        setExito('Recurso creado correctamente.')
      }
      cerrar()
      await cargar()
    } catch (e) { setError(e.message) }
    finally { setGuardando(false) }
  }

  const alternarPublicado = async (r) => {
    try {
      await publicarRecurso(r.id_recurso, !r.publicado)
      setExito(r.publicado ? 'Recurso ocultado al público.' : 'Recurso publicado.')
      await cargar()
    } catch (e) { setError(e.message) }
  }

  const eliminar = async (r) => {
    if (!confirm(`¿Eliminar "${r.titulo}"?\n\nEsta acción no se puede deshacer.`)) return
    try {
      await eliminarRecurso(r.id_recurso)
      setExito('Recurso eliminado.')
      await cargar()
    } catch (e) { setError(e.message) }
  }

  const publicados = recursos.filter((r) => r.publicado).length

  return (
    <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">

      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center text-2xl shrink-0">🌱</div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">Aula Ambiental</h1>
            <p className="text-xs text-slate-500 mt-0.5">Material educativo para el ciudadano · Segregación, compostaje y reciclaje</p>
          </div>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap">
            ● Publicados: {publicados}/{recursos.length}
          </span>
          <button onClick={abrirNuevo}
            className="flex items-center justify-center gap-2 bg-[#00b488] hover:bg-emerald-600 text-white font-bold px-4 py-3 sm:py-2.5 rounded-xl transition-colors text-sm">
            <span className="text-lg leading-none">+</span> Nuevo recurso
          </button>
        </div>
      </div>

      {/* Alertas */}
      {error && !modal && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm flex justify-between gap-3">
          <span>⚠️ {error}</span><button onClick={() => setError('')} className="shrink-0">✕</button>
        </div>
      )}
      {exito && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm flex justify-between gap-3">
          <span>✅ {exito}</span><button onClick={() => setExito('')} className="shrink-0">✕</button>
        </div>
      )}

      {/* Filtros */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 px-4 py-3 flex flex-col sm:flex-row gap-2 sm:gap-3">
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por título…"
          className="border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 sm:w-64" />
        <select value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)}
          className="border border-slate-200 rounded-lg px-3 py-2 sm:py-1.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400">
          <option value="">Todas las categorías</option>
          {Object.entries(CATEGORIAS).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
        </select>
      </div>

      {/* Lista */}
      {cargando ? (
        <div className="text-center py-10 text-slate-400 text-sm">Cargando recursos…</div>
      ) : recursos.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 text-center py-12 text-slate-400 text-sm">
          {filtroCat || buscar ? 'Ningún recurso coincide con el filtro.' : 'Aún no hay recursos. Crea el primero con “Nuevo recurso”.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {recursos.map((r) => (
              <div key={r.id_recurso} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
              <div className="relative h-40 bg-slate-100">
                {r.imagen_portada_url ? (
  <img
    src={urlArchivo(r.imagen_portada_url)}
    alt={r.titulo}
    referrerPolicy="no-referrer"
    className="w-full h-full object-cover"
  />
) : (
  <div className="w-full h-full flex items-center justify-center text-4xl">
    {r.material_url?.startsWith('http') ? '🔗' : '♻️'}
  </div>
)}

                <span className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-semibold ${CATEGORIAS[r.categoria]?.clase}`}>
                  {CATEGORIAS[r.categoria]?.label}
                </span>
                <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-semibold ${r.publicado ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white'}`}>
                  {r.publicado ? 'Publicado' : 'Borrador'}
                </span>
              </div>

              <div className="p-4 flex flex-col gap-2 flex-1">
                <h3 className="font-bold text-slate-800 text-sm break-words">{r.titulo}</h3>
                {r.descripcion && <p className="text-xs text-slate-500 line-clamp-2">{r.descripcion}</p>}
                <p className="text-[11px] text-slate-400 mt-auto">👁 {r.visualizaciones} visualizaciones</p>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <button onClick={() => abrirEdicion(r)}
                    className="min-h-[40px] text-xs bg-slate-100 hover:bg-emerald-50 text-slate-600 font-semibold rounded-xl">Editar</button>
                  <button onClick={() => alternarPublicado(r)}
                    className="min-h-[40px] text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-xl">
                    {r.publicado ? 'Ocultar' : 'Publicar'}
                  </button>
                  <a href={urlArchivo(r.material_url)} target="_blank" rel="noreferrer"
                    className="min-h-[40px] flex items-center justify-center text-xs bg-sky-50 hover:bg-sky-100 text-sky-700 font-semibold rounded-xl">Abrir</a>
                  <button onClick={() => eliminar(r)}
                    className="min-h-[40px] text-xs bg-red-50 hover:bg-red-100 text-red-600 font-semibold rounded-xl">Borrar</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de formulario */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSubmit(onSubmit)} noValidate
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg my-auto flex flex-col">
            <div className="px-5 pt-4 pb-3 border-b border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                {editando ? 'Editar recurso' : 'Nuevo recurso'}
              </p>
            </div>

            <div className="px-5 py-4 space-y-3">
              <div>
                <label className={LABEL}>Título *</label>
                <input className={INPUT} maxLength={200} placeholder="Las 3R: reducir, reutilizar, reciclar"
                  {...register('titulo', {
                    required: 'El título es obligatorio',
                    minLength: { value: 3, message: 'Mínimo 3 caracteres' },
                  })} />
                {errors.titulo && <p className={ERR}>{errors.titulo.message}</p>}
              </div>

              <div>
                <label className={LABEL}>Categoría *</label>
                <select className={INPUT} {...register('categoria', { required: true })}>
                  {Object.entries(CATEGORIAS).map(([v, c]) => <option key={v} value={v}>{c.label}</option>)}
                </select>
              </div>

              <div>
                <label className={LABEL}>Descripción</label>
                <textarea rows={3} maxLength={1000} className={`${INPUT} resize-none`}
                  {...register('descripcion', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
              </div>

              <div>
                <label className={LABEL}>Imagen / post (JPG, PNG, WEBP · máx. 5 MB)</label>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirArchivo}
                  className="mt-1 w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-emerald-700" />
                {vistaPrevia && (
                  <img src={vistaPrevia} alt="Vista previa" className="mt-2 h-32 w-full object-cover rounded-xl border border-slate-200" />
                )}
              </div>

              <div>
                <label className={LABEL}>Enlace (video, PDF…) — opcional si subes imagen</label>
                <input className={INPUT} maxLength={500} placeholder="https://youtube.com/…"
                  {...register('enlace', {
                    validate: (v) => !v.trim() || /^https?:\/\/\S+$/i.test(v.trim()) || 'Debe empezar con http:// o https://',
                  })} />
                {errors.enlace && <p className={ERR}>{errors.enlace.message}</p>}
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="w-4 h-4 accent-emerald-600" {...register('publicado')} />
                Publicar para los ciudadanos
              </label>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 text-xs text-red-700 font-medium">⚠️ {error}</div>
              )}
            </div>

            <div className="px-5 pb-5 pt-2 flex gap-2">
              <button type="button" onClick={cerrar}
                className="flex-1 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl text-sm">Cancelar</button>
              <button type="submit" disabled={guardando}
                className="flex-1 min-h-[44px] bg-[#00b488] hover:bg-emerald-600 disabled:opacity-40 text-white font-bold rounded-xl text-sm">
                {guardando ? 'Guardando…' : editando ? 'Actualizar' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}