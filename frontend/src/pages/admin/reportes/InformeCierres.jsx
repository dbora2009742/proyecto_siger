const NOMBRE_DICTAMEN = {
  CONFORME: 'Conforme',
  CON_DESVIOS: 'Con desvíos',
  PENDIENTE: 'Pendiente',
}

const nombreDictamen = (d) => NOMBRE_DICTAMEN[d] ?? d ?? 'Sin dato'
const verFecha = (iso) => (iso ? iso.split('-').reverse().join('/') : '—')
const nombreEstado = (e) => (e === 'OMITIDA' ? 'Omitida' : e === 'CERRADA' ? 'Cerrada' : e ?? '—')
const nombreTurno = (t) => (t ? t.charAt(0) + t.slice(1).toLowerCase() : '')

function Cifra({ titulo, valor }) {
  return (
    <div className="border border-slate-300 rounded px-3 py-2">
      <p className="text-[10px] font-semibold uppercase text-slate-500">{titulo}</p>
      <p className="text-lg font-extrabold">{valor}</p>
    </div>
  )
}

const TH = 'border border-slate-300 px-2 py-1 text-left'
const TD = 'border border-slate-300 px-2 py-1'

export const notasCierres = (datos, detalle) => {
  const notas = [
    'Los totales por dictamen respetan el periodo elegido y no dependen del filtro de dictamen.',
    'El porcentaje de conformidad se calcula solo sobre cierres ya dictaminados (conformes y con desvíos). Los pendientes no entran.',
    'Una subzona omitida es un cierre registrado sin recorrido; se muestra con su estado.',
  ]
  if (datos.cierres.length >= datos.limite)
    notas.push(`El listado se limita a ${datos.limite} cierres. Acota el periodo para ver el resto.`)
  return notas
}

export default function InformeCierres({ datos, detalle }) {
  const { resumen, cierres } = datos
  const dictaminados = resumen.CONFORME + resumen.CON_DESVIOS
  const total = dictaminados + resumen.PENDIENTE
  const conformidad = dictaminados ? `${Math.round((resumen.CONFORME / dictaminados) * 100)} %` : '—'
  const desvios = cierres.filter((c) => c.dictamen === 'CON_DESVIOS')

  return (
    <>
      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">1. Resumen</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <Cifra titulo="Cierres" valor={total} />
          <Cifra titulo="Conformes" valor={resumen.CONFORME} />
          <Cifra titulo="Con desvíos" valor={resumen.CON_DESVIOS} />
          <Cifra titulo="Pendientes" valor={resumen.PENDIENTE} />
          <Cifra titulo="Conformidad" valor={conformidad} />
        </div>
      </section>

      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">2. Cierres con desvíos</h2>
        <table className="tabla w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className={TH}>Fecha</th>
              <th className={TH}>Ruta</th>
              <th className={TH}>Subzona</th>
              <th className={TH}>Observación del fiscalizador</th>
              <th className={TH}>Dictaminó</th>
            </tr>
          </thead>
          <tbody>
            {desvios.length === 0 && (
              <tr><td colSpan={5} className={`${TD} py-3 text-center text-slate-500`}>
                Sin cierres con desvíos en el periodo.
              </td></tr>
            )}
            {desvios.map((c) => (
              <tr key={c.id_cierre}>
                <td className={`${TD} whitespace-nowrap`}>{verFecha(c.fecha)}</td>
                <td className={TD}>{c.ruta_codigo}</td>
                <td className={TD}>{c.subzona_codigo}</td>
                <td className={TD}>{c.observacion_fiscalizacion || 'Sin dato'}</td>
                <td className={TD}>{c.validado_por_nombre || 'Sin dato'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {detalle && (
        <section className="seccion">
          <h2 className="text-xs font-extrabold uppercase mb-2">3. Detalle de cierres</h2>
          <table className="tabla w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className={TH}>Fecha / turno</th>
                <th className={TH}>Ruta</th>
                <th className={TH}>Subzona</th>
                <th className={TH}>Responsable</th>
                <th className={TH}>Estado</th>
                <th className={TH}>Novedades</th>
                <th className={TH}>Dictamen</th>
              </tr>
            </thead>
            <tbody>
              {cierres.length === 0 && (
                <tr><td colSpan={7} className={`${TD} py-3 text-center text-slate-500`}>
                  Sin cierres en el periodo.
                </td></tr>
              )}
              {cierres.map((c) => (
                <tr key={c.id_cierre}>
                  <td className={`${TD} whitespace-nowrap`}>{verFecha(c.fecha)} · {nombreTurno(c.turno)}</td>
                  <td className={TD}>{c.ruta_codigo}</td>
                  <td className={TD}>{c.subzona_codigo}</td>
                  <td className={TD}>{c.responsable_nombre || 'Sin dato'}</td>
                  <td className={TD}>
                    {nombreEstado(c.estado)}
                    {c.estado === 'OMITIDA' && c.motivo_omision ? ` (${c.motivo_omision})` : ''}
                  </td>
                  <td className={TD}>
                    {c.novedades_tachos.length} de {c.tachos_total} tachos
                  </td>
                  <td className={`${TD} ${c.dictamen === 'CON_DESVIOS' ? 'font-bold' : ''}`}>
                    {nombreDictamen(c.dictamen)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
