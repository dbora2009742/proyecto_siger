import { useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText, Printer, RefreshCw } from 'lucide-react'
import { getValoraciones, getCierres, getIncidencias } from '../../../services/fiscalizacion.service'
import { getPesajes } from '../../../services/pesajes.service'
import HojaInforme from './HojaInforme'
import InformeValoraciones, { notasValoraciones } from './InformeValoraciones'
import InformeCierres, { notasCierres } from './InformeCierres'
import InformeIncidencias, { notasIncidencias } from './InformeIncidencias'
import InformePesajes, { notasPesajes } from './InformePesajes'

const INPUT =
  'border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00b488]/40'

const POR_PAGINA = 100
const TOPE_PESAJES = 500

/* Pide páginas de 100 hasta cubrir el periodo o llegar al tope */
const descargarPesajes = async (rango, estado) => {
  let items = []
  let resumen = null
  for (let pagina = 1; items.length < TOPE_PESAJES; pagina++) {
    const params = { ...rango, limite: POR_PAGINA, pagina }
    if (estado) params.estado = estado
    const { data } = await getPesajes(params)
    const cuerpo = data?.data ?? data
    resumen = cuerpo.resumen
    items = items.concat(cuerpo.items)
    if (cuerpo.items.length < POR_PAGINA || items.length >= resumen.total_registros) break
  }
  return { items: items.slice(0, TOPE_PESAJES), resumen, tope: TOPE_PESAJES }
}

/* Cada informe define cómo obtener sus datos y cómo se dibuja */
const INFORMES = [
  {
    id: 'valoraciones', label: 'Valoraciones', icono: '⭐',
    prefijo: 'VAL', titulo: 'Informe de valoraciones ciudadanas',
    obtener: (rango) => getValoraciones(rango),
    Componente: InformeValoraciones, notas: notasValoraciones,
  },
  {
    id: 'cierres', label: 'Cierres y dictámenes', icono: '✅',
    prefijo: 'CIE', titulo: 'Informe de cierres y dictámenes de fiscalización',
    obtener: (rango, f) => getCierres({ ...rango, dictamen: f.dictamen }),
    Componente: InformeCierres, notas: notasCierres,
    filtroDictamen: true,
  },
  {
    id: 'incidencias', label: 'Incidencias', icono: '⚠️',
    prefijo: 'INC', titulo: 'Informe de incidencias operativas',
    obtener: (rango, f) => {
      const params = { ...rango, estado: f.estadoInc }
      if (f.tipoInc) params.tipo = f.tipoInc
      return getIncidencias(params)
    },
    Componente: InformeIncidencias, notas: notasIncidencias,
    filtroIncidencias: true,
  },
  {
    id: 'pesajes', label: 'Pesajes', icono: '⚖️',
    prefijo: 'PES', titulo: 'Informe de pesajes y tickets de balanza',
    // Devuelve la misma forma que los demás: { data: { data } }
    obtener: async (rango, f) => ({
      data: { data: await descargarPesajes(rango, f.estadoPes === 'TODOS' ? '' : f.estadoPes) },
    }),
    Componente: InformePesajes, notas: notasPesajes,
    filtroPesajes: true,
  },
]

const PERIODOS = [
  { id: 'hoy',      label: 'Hoy' },
  { id: '7',        label: 'Últimos 7 días' },
  { id: 'mes',      label: 'Mes actual' },
  { id: 'personal', label: 'Rango personalizado' },
]

const DICTAMENES = [
  { id: 'TODOS',       label: 'Todos los dictámenes' },
  { id: 'CONFORME',    label: 'Conformes' },
  { id: 'CON_DESVIOS', label: 'Con desvíos' },
  { id: 'PENDIENTE',   label: 'Pendientes' },
]

const ESTADOS_INC = [
  { id: 'TODOS',       label: 'Todos los estados' },
  { id: 'ABIERTA',     label: 'Abiertas' },
  { id: 'EN_ATENCION', label: 'En atención' },
  { id: 'RESUELTA',    label: 'Resueltas' },
  { id: 'CERRADA',     label: 'Cerradas' },
]

const TIPOS_INC = [
  { id: '',               label: 'Todos los tipos' },
  { id: 'FALLA_MECANICA', label: 'Falla mecánica' },
  { id: 'VIA_BLOQUEADA',  label: 'Vía bloqueada' },
  { id: 'TACHO_DAÑADO',   label: 'Tacho dañado' },
  { id: 'ACCIDENTE',      label: 'Accidente' },
  { id: 'OTRO',           label: 'Otro' },
]

const ESTADOS_PES = [
  { id: 'TODOS',      label: 'Todos los estados' },
  { id: 'REGISTRADO', label: 'Registrados' },
  { id: 'ANULADO',    label: 'Anulados' },
]

/* ── Fechas (siempre en hora de Lima, como texto AAAA-MM-DD) ── */
const hoyLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())

const restarDias = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

const rangoDe = (periodo, desdeP, hastaP) => {
  const hoy = hoyLima()
  if (periodo === 'hoy') return { desde: hoy, hasta: hoy }
  if (periodo === '7')   return { desde: restarDias(hoy, 6), hasta: hoy }
  if (periodo === 'mes') return { desde: `${hoy.slice(0, 8)}01`, hasta: hoy }
  return { desde: desdeP, hasta: hastaP }
}

const verFecha = (iso) => (iso ? iso.split('-').reverse().join('/') : '')

const textoPeriodo = ({ desde, hasta }) =>
  desde && hasta ? `${verFecha(desde)} al ${verFecha(hasta)}`
  : desde ? `Desde el ${verFecha(desde)}`
  : hasta ? `Hasta el ${verFecha(hasta)}`
  : 'Todo el historial'

const fechaEmision = (d) =>
  d.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })

const codigoInforme = (prefijo, d) => {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d).reduce((a, x) => ({ ...a, [x.type]: x.value }), {})
  return `REP-${prefijo}-${p.year}${p.month}${p.day}-${p.hour}${p.minute}`
}

/* Ajusta aquí si tu sesión guarda el nombre en otro lugar */
const emisorActual = () => {
  try {
    const u = JSON.parse(localStorage.getItem('usuario') || 'null')
    return u?.nombres_apellidos || u?.nombre || 'Administrador'
  } catch {
    return 'Administrador'
  }
}

const msgError = (err, fallback) =>
  err.response?.data?.mensaje || err.response?.data?.message || fallback

const CSS_IMPRESION = `
@page { size: A4 portrait; margin: 15mm; }
@media print {
  body > #root { display: none !important; }
  body { background: #fff !important; }
  .tabla thead { display: table-header-group; }
  .tabla tr { break-inside: avoid; }
  .seccion { break-inside: avoid; }
  .hoja { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`

export default function ReportesPage() {
  const [informe, setInforme] = useState('valoraciones')
  const [periodo, setPeriodo] = useState('mes')
  const [desdeP, setDesdeP] = useState('')
  const [hastaP, setHastaP] = useState('')
  const [dictamen, setDictamen] = useState('TODOS')
  const [estadoInc, setEstadoInc] = useState('TODOS')
  const [tipoInc, setTipoInc] = useState('')
  const [estadoPes, setEstadoPes] = useState('TODOS')
  const [detalle, setDetalle] = useState(true)
  const [generando, setGenerando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)

  const def = INFORMES.find((i) => i.id === informe)

  const generar = async () => {
    const rango = rangoDe(periodo, desdeP, hastaP)
    if (periodo === 'personal' && rango.desde && rango.hasta && rango.hasta < rango.desde) {
      setError('La fecha final no puede ser anterior a la inicial.')
      return
    }
    setGenerando(true)
    setError('')
    try {
      const params = {}
      if (rango.desde) params.desde = rango.desde
      if (rango.hasta) params.hasta = rango.hasta
      const { data } = await def.obtener(params, { dictamen, estadoInc, tipoInc, estadoPes })
      const ahora = new Date()
      setResultado({
        def,
        datos: data.data,
        detalle,
        periodo: textoPeriodo(rango),
        codigo: codigoInforme(def.prefijo, ahora),
        emitidoEn: fechaEmision(ahora),
        emisor: emisorActual(),
      })
    } catch (err) {
      setResultado(null)
      setError(msgError(err, 'No se pudo generar el informe'))
    } finally {
      setGenerando(false)
    }
  }

  const Contenido = resultado?.def.Componente

  const hoja = resultado && (
    <HojaInforme
      titulo={resultado.def.titulo}
      codigo={resultado.codigo}
      periodo={resultado.periodo}
      emitidoEn={resultado.emitidoEn}
      emisor={resultado.emisor}
      notas={resultado.def.notas(resultado.datos, resultado.detalle)}
    >
      <Contenido datos={resultado.datos} detalle={resultado.detalle} />
    </HojaInforme>
  )

  return (
    <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">
      <style>{CSS_IMPRESION}</style>

      <div className="flex items-center gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center shrink-0 text-2xl">📄</div>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">Reportes</h1>
          <p className="text-xs text-slate-500 mt-0.5">Informes imprimibles y guardables como PDF</p>
        </div>
      </div>

      {/* 1. Tipo de informe */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {INFORMES.map((i) => (
          <button
            key={i.id}
            onClick={() => { setInforme(i.id); setResultado(null); setError('') }}
            className={`text-left rounded-xl border px-4 py-3 shadow-sm transition-colors ${
              informe === i.id
                ? 'bg-emerald-50 border-[#00b488]'
                : 'bg-white border-slate-200 hover:bg-slate-50'
            }`}
          >
            <p className="text-lg">{i.icono}</p>
            <p className="text-xs font-bold mt-1">{i.label}</p>
          </button>
        ))}
      </div>

      {/* 2. Filtros */}
      <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl shadow-sm p-3">
        <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className={INPUT} aria-label="Periodo">
          {PERIODOS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>

        {periodo === 'personal' && (
          <>
            <input type="date" value={desdeP} onChange={(e) => setDesdeP(e.target.value)} className={INPUT} aria-label="Desde" />
            <input type="date" value={hastaP} onChange={(e) => setHastaP(e.target.value)} className={INPUT} aria-label="Hasta" />
          </>
        )}

        {def.filtroDictamen && (
          <select value={dictamen} onChange={(e) => setDictamen(e.target.value)} className={INPUT} aria-label="Dictamen">
            {DICTAMENES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        )}

        {def.filtroIncidencias && (
          <>
            <select value={tipoInc} onChange={(e) => setTipoInc(e.target.value)} className={INPUT} aria-label="Tipo">
              {TIPOS_INC.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <select value={estadoInc} onChange={(e) => setEstadoInc(e.target.value)} className={INPUT} aria-label="Estado">
              {ESTADOS_INC.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </>
        )}

        {def.filtroPesajes && (
          <select value={estadoPes} onChange={(e) => setEstadoPes(e.target.value)} className={INPUT} aria-label="Estado del ticket">
            {ESTADOS_PES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        )}

        <label className="inline-flex items-center gap-2 text-sm text-slate-600 px-2">
          <input type="checkbox" checked={detalle} onChange={(e) => setDetalle(e.target.checked)} />
          Incluir detalle
        </label>

        <button onClick={generar} disabled={generando}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-white bg-[#00b488] hover:opacity-90 disabled:opacity-60">
          {generando ? <RefreshCw size={15} className="animate-spin" /> : <FileText size={15} />}
          Generar informe
        </button>

        {resultado && (
          <button onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-teal-700 bg-white border border-[#00b488] hover:bg-emerald-50 ml-auto">
            <Printer size={15} /> Imprimir / Guardar PDF
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {/* 3. Vista previa */}
      {!resultado && !error && (
        <div className="text-center text-sm text-slate-400 py-12">
          Elige el periodo y pulsa «Generar informe» para ver la vista previa.
        </div>
      )}
      {resultado && <div className="overflow-x-auto">{hoja}</div>}

      {/* Copia que solo existe al imprimir, fuera del layout */}
      {resultado && createPortal(<div id="zona-impresion" className="hidden print:block">{hoja}</div>, document.body)}
    </div>
  )
}