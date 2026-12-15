import { useEffect, useMemo, useState } from 'react'
import { GraduationCap, PlayCircle, FileText, ExternalLink, Eye, X, BookOpen } from 'lucide-react'
import { getAulaPublico, registrarVistaAula } from '../../services/publico.service'

const idYoutube = (url = '') => {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)
  return m ? m[1] : null
}

const esPdf = (url = '') => /\.pdf($|\?)/i.test(url)

const etiqueta = (c = '') => {
  const t = c.replace(/_/g, ' ').toLowerCase()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const miniaturaDe = (r) => r.miniatura_url ?? r.miniatura ?? r.imagen_portada_url ?? null

/* Recursos ya vistos en este dispositivo */
const CLAVE_VISTAS = 'siger_aula_vistas'
const leerVistas = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE_VISTAS)) ?? [] } catch { return [] }
}
const guardarVista = (id) => {
  try {
    const v = leerVistas()
    if (!v.includes(id)) localStorage.setItem(CLAVE_VISTAS, JSON.stringify([...v, id]))
  } catch { /* almacenamiento bloqueado: no pasa nada */ }
}

const LIMITE_TEXTO = 110

export default function AulaPage() {
  const [recursos, setRecursos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [filtro, setFiltro] = useState('TODAS')
  const [video, setVideo] = useState(null)
  const [expandidos, setExpandidos] = useState(() => new Set())

  useEffect(() => {
    let activo = true
    getAulaPublico()
      .then((res) => {
        const d = res.data?.data
        if (activo) setRecursos(Array.isArray(d) ? d : d?.recursos ?? [])
      })
      .catch(() => activo && setError('No pudimos cargar los recursos. Intenta de nuevo en unos minutos.'))
      .finally(() => activo && setCargando(false))
    return () => { activo = false }
  }, [])

  const categorias = useMemo(
    () => [...new Set(recursos.map((r) => r.categoria).filter(Boolean))],
    [recursos]
  )

  const visibles = filtro === 'TODAS' ? recursos : recursos.filter((r) => r.categoria === filtro)

  const alternarTexto = (id) =>
    setExpandidos((prev) => {
      const nuevo = new Set(prev)
      nuevo.has(id) ? nuevo.delete(id) : nuevo.add(id)
      return nuevo
    })

  const abrir = (r) => {
    // Solo la primera apertura en este dispositivo suma una visualización
    if (!leerVistas().includes(r.id_recurso)) {
      guardarVista(r.id_recurso)
      registrarVistaAula(r.id_recurso).catch(() => {})
      setRecursos((prev) =>
        prev.map((x) =>
          x.id_recurso === r.id_recurso ? { ...x, visualizaciones: (x.visualizaciones ?? 0) + 1 } : x
        )
      )
    }
    const yt = idYoutube(r.material_url)
    if (yt) setVideo({ id: yt, titulo: r.titulo })
    else window.open(r.material_url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <GraduationCap className="text-emerald-700" /> Aula Ambiental
        </h1>
        <p className="text-sm text-slate-500">
          Videos, guías y materiales para segregar, compostar y reciclar mejor.
        </p>
      </div>

      {categorias.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {['TODAS', ...categorias].map((c) => (
            <button
              key={c}
              onClick={() => setFiltro(c)}
              className={`text-sm font-semibold px-4 py-1.5 rounded-full border transition-colors ${
                filtro === c
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {c === 'TODAS' ? 'Todos' : etiqueta(c)}
            </button>
          ))}
        </div>
      )}

      {cargando && <p className="text-center text-slate-400 py-16">Cargando recursos…</p>}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {!cargando && !error && visibles.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <BookOpen size={32} className="mx-auto text-slate-300" />
          <p className="mt-3 font-bold text-slate-700">Aún no hay recursos publicados</p>
          <p className="text-sm text-slate-500">Pronto compartiremos materiales para ti.</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
        {visibles.map((r) => {
          const yt = idYoutube(r.material_url)
          const mini = miniaturaDe(r)
          const Icono = yt ? PlayCircle : esPdf(r.material_url) ? FileText : ExternalLink
          const accion = yt ? 'Ver video' : esPdf(r.material_url) ? 'Abrir PDF' : 'Abrir enlace'
          const largo = (r.descripcion ?? '').length > LIMITE_TEXTO
          const abierto = expandidos.has(r.id_recurso)

          return (
            <article
              key={r.id_recurso}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow flex flex-col"
            >
              <button
                type="button"
                onClick={() => abrir(r)}
                aria-label={`${accion}: ${r.titulo}`}
                className="relative h-40 w-full bg-emerald-50 flex items-center justify-center"
              >
                {mini ? (
                  <img src={mini} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  <Icono size={40} className="text-emerald-300" />
                )}
                {yt && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <PlayCircle size={48} className="text-white drop-shadow" />
                  </span>
                )}
              </button>

              <div className="p-4 flex flex-col flex-1">
                <span className="self-start text-[11px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                  {etiqueta(r.categoria)}
                </span>
                <h2 className="mt-2 font-extrabold text-slate-800 leading-snug">{r.titulo}</h2>

                {r.descripcion && (
                  <div className="mt-1">
                    <p className={`text-sm text-slate-500 whitespace-pre-line ${abierto ? '' : 'line-clamp-3'}`}>
                      {r.descripcion}
                    </p>
                    {largo && (
                      <button
                        type="button"
                        onClick={() => alternarTexto(r.id_recurso)}
                        aria-expanded={abierto}
                        className="mt-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        {abierto ? 'Leer menos' : 'Leer más'}
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-auto pt-3 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => abrir(r)}
                    className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800"
                  >
                    <Icono size={14} /> {accion}
                  </button>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Eye size={14} /> {r.visualizaciones ?? 0}
                  </span>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {video && (
        <div
          className="fixed inset-0 z-[2000] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setVideo(null)}
        >
          <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white mb-2">
              <p className="font-bold truncate pr-4">{video.titulo}</p>
              <button onClick={() => setVideo(null)} aria-label="Cerrar" className="p-1">
                <X />
              </button>
            </div>
            <div className="aspect-video rounded-xl overflow-hidden bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1`}
                title={video.titulo}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}