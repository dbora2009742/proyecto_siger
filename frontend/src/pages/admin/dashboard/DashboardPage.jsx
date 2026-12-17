import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getResumenDashboard } from '../../../services/dashboard.service'

const RUTAS = {
  fiscalizacion: '/fiscalizacion',
  reportes: '/reportes',
  seguimiento: '/seguimiento',
}

const REFRESCO_MS = 60_000
const ALTO_BARRA_MAX = 120 // px

const fmtKg = (kg) =>
  Number(kg ?? 0).toLocaleString('es-PE', { maximumFractionDigits: 0 })

const fmtToneladas = (kg) =>
  (Number(kg ?? 0) / 1000).toLocaleString('es-PE', { maximumFractionDigits: 2 })

const diaCorto = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric' })
}

const fmtHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Sin dato'
const diaLima = (iso) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(iso))

const fmtSinSenal = (min) => {
  if (min == null) return 'Sin dato'
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`
}

const nombreTipo = (t) =>
  (t ?? '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())

function Tarjeta({ titulo, valor, detalle, acento = 'text-slate-900' }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className={`mt-1 text-2xl sm:text-3xl font-extrabold ${acento}`}>{valor}</p>
      {detalle && <p className="mt-1 text-xs text-slate-500">{detalle}</p>}
    </div>
  )
}

function Alerta({ tono, children }) {
  const estilos = {
    rojo: 'border-red-200 bg-red-50 text-red-800',
    ambar: 'border-amber-200 bg-amber-50 text-amber-800',
  }
  return (
    <div className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm ${estilos[tono]}`}>
      {children}
    </div>
  )
}

function Panel({ titulo, enlace, children }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">{titulo}</h2>
        {enlace && (
          <Link to={enlace.to} className="text-xs font-bold text-teal-700 hover:underline whitespace-nowrap">
            {enlace.texto}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

function GraficoPesajes({ datos }) {
  const max = Math.max(...datos.map((d) => d.neto_kg), 1)
  return (
    <div className="flex items-end gap-2 sm:gap-3 h-44">
      {datos.map((d) => {
        const alto = d.neto_kg > 0 ? Math.max(Math.round((d.neto_kg / max) * ALTO_BARRA_MAX), 6) : 3
        return (
          <div key={d.fecha} className="flex flex-1 flex-col items-center justify-end gap-1 h-full">
            <span className="text-[10px] text-slate-500 h-3">
              {d.neto_kg > 0 ? `${fmtKg(d.neto_kg)} kg` : ''}
            </span>
            <div
              className={`w-full max-w-10 rounded-t ${d.neto_kg > 0 ? 'bg-emerald-500' : 'bg-slate-200'}`}
              style={{ height: `${alto}px` }}
              title={`${d.fecha}: ${fmtKg(d.neto_kg)} kg en ${d.tickets} ticket(s)`}
            />
            <span className="text-[10px] capitalize text-slate-600">{diaCorto(d.fecha)}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function DashboardPage() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    try {
      const res = await getResumenDashboard()
      setDatos(res.data.data)
      setError('')
    } catch (e) {
      setError(e.response?.data?.mensaje || 'No se pudo cargar el resumen.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
    const id = setInterval(cargar, REFRESCO_MS)
    return () => clearInterval(id)
  }, [cargar])

  const Encabezado = (
    <div className="flex items-center gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
      <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center shrink-0 text-2xl">📊</div>
      <div className="min-w-0 flex-1">
        <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
          Dashboard
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Resumen operativo del día
          {datos && ` · Actualizado ${fmtHora(datos.generado_en)} · se refresca cada minuto`}
        </p>
      </div>
      <button
        type="button"
        onClick={cargar}
        className="shrink-0 px-3 py-2 rounded-lg text-xs font-bold bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
      >
        Actualizar
      </button>
    </div>
  )

  const contenedor = 'flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100'

  if (cargando) {
    return (
      <div className={contenedor}>
        {Encabezado}
        <p className="text-sm text-slate-500">Cargando resumen…</p>
      </div>
    )
  }

  if (!datos) {
    return (
      <div className={contenedor}>
        {Encabezado}
        <Alerta tono="rojo">{error || 'Sin datos.'}</Alerta>
      </div>
    )
  }

  const { servicios, camiones, pesajes, incidencias, cierres, valoraciones } = datos
  const incActivas = (incidencias.abiertas ?? 0) + (incidencias.en_atencion ?? 0)
  const hayAlertas =
    servicios.arrastrados > 0 || camiones.sin_senal > 0 || incActivas > 0 || cierres.total > 0

  return (
    <div className={contenedor}>
      {Encabezado}

      {error && <Alerta tono="ambar">{error} Se muestran los últimos datos cargados.</Alerta>}

      {hayAlertas && (
        <div className="flex flex-col gap-2">
                    {servicios.arrastrados > 0 && (() => {
            const viejo = camiones.items
              .filter((c) => c.hora_inicio)
              .sort((a, b) => new Date(a.hora_inicio) - new Date(b.hora_inicio))[0]
            const destino = viejo
              ? `${RUTAS.seguimiento}?fecha=${diaLima(viejo.hora_inicio)}&estado=EN_CURSO`
              : RUTAS.seguimiento
            return (
              <Alerta tono="rojo">
                ⚠️ {servicios.arrastrados} servicio(s) siguen <strong>en curso desde un día anterior</strong>.{' '}
                <Link to={destino} className="font-bold underline">Revisar y finalizar</Link>
              </Alerta>
            )
          })()}

          {camiones.sin_senal > 0 && (
            <Alerta tono="ambar">
              📡 {camiones.sin_senal} camión(es) llevan más de {camiones.umbral_sin_senal_min} min sin señal.
            </Alerta>
          )}
          {incActivas > 0 && (
            <Alerta tono="ambar">
              🚨 {incActivas} incidencia(s) activa(s): {incidencias.abiertas} abierta(s) y{' '}
              {incidencias.en_atencion} en atención.
            </Alerta>
          )}
          {cierres.total > 0 && (
            <Alerta tono="ambar">
              📝 {cierres.total} cierre(s) de subzona esperan dictamen de fiscalización.
            </Alerta>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <Tarjeta
          titulo="Servicios de hoy"
          valor={servicios.total}
          detalle={`${servicios.programados} programados · ${servicios.finalizados} finalizados`}
        />
        <Tarjeta
          titulo="En curso ahora"
          valor={servicios.en_curso}
          detalle={servicios.arrastrados > 0 ? `${servicios.arrastrados} arrastrado(s)` : 'Todos de hoy'}
          acento="text-emerald-700"
        />
        <Tarjeta
          titulo="Neto de hoy"
          valor={`${fmtKg(pesajes.neto_hoy_kg)} kg`}
          detalle={`${pesajes.tickets_hoy} ticket(s) · ${fmtToneladas(pesajes.neto_hoy_kg)} t`}
        />
        <Tarjeta
          titulo="Cierres por dictaminar"
          valor={cierres.total}
          acento={cierres.total > 0 ? 'text-amber-600' : 'text-slate-900'}
        />
        <Tarjeta
          titulo="Incidencias activas"
          valor={incActivas}
          acento={incActivas > 0 ? 'text-red-600' : 'text-slate-900'}
        />
        <Tarjeta
          titulo="Valoración del mes"
          valor={valoraciones.promedio != null ? `${valoraciones.promedio.toFixed(2)} ★` : 'Sin dato'}
          detalle={`${valoraciones.total} valoración(es) · ${valoraciones.bajas} baja(s)`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Residuos pesados · últimos 7 días (neto)" enlace={{ to: RUTAS.reportes, texto: 'Ver reportes' }}>
          <GraficoPesajes datos={pesajes.por_dia} />
        </Panel>

        <Panel titulo="Camiones en curso">
          {camiones.items.length === 0 ? (
            <p className="text-sm text-slate-500">No hay camiones en servicio ahora.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {camiones.items.map((c) => (
                <li key={c.id_servicio} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">
                      {c.ruta_codigo} · {c.ruta_nombre}
                    </p>
                    <p className="text-xs text-slate-500">
                      {c.placa} · turno {c.turno?.toLowerCase()} · inicio {fmtHora(c.hora_inicio)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${
                      c.sin_senal ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {c.sin_senal ? `Sin señal ${fmtSinSenal(c.minutos_sin_senal)}` : 'Con señal'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Incidencias activas recientes" enlace={{ to: RUTAS.fiscalizacion, texto: 'Ir a Fiscalización' }}>
          {incidencias.ultimas.length === 0 ? (
            <p className="text-sm text-slate-500">Sin incidencias activas. 🎉</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {incidencias.ultimas.map((i) => (
                <li key={i.id_incidencia} className="py-2 text-sm">
                  <p className="font-bold text-slate-800">{nombreTipo(i.tipo_incidencia)}</p>
                  <p className="text-xs text-slate-500">
                    {i.ruta_codigo} · {i.estado === 'ABIERTA' ? 'Abierta' : 'En atención'} ·{' '}
                    {fmtHora(i.reportado_en)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel titulo="Cierres pendientes de dictamen" enlace={{ to: RUTAS.fiscalizacion, texto: 'Ir a Fiscalización' }}>
          {cierres.ultimos.length === 0 ? (
            <p className="text-sm text-slate-500">No hay cierres pendientes.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cierres.ultimos.map((c) => (
                <li key={c.id_cierre} className="py-2 text-sm">
                  <p className="font-bold text-slate-800">
                    {c.subzona_codigo} · {c.subzona_nombre}
                  </p>
                  <p className="text-xs text-slate-500">
                    {c.ruta_codigo} · {c.fecha} · {c.estado === 'OMITIDA' ? 'Omitida' : 'Cerrada'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}