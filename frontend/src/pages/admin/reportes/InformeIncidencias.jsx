const NOMBRE_TIPO = {
  FALLA_MECANICA: 'Falla mecánica',
  VIA_BLOQUEADA:  'Vía bloqueada',
  TACHO_DAÑADO:   'Tacho dañado',
  ACCIDENTE:      'Accidente',
  OTRO:           'Otro',
}

const NOMBRE_ESTADO = {
  ABIERTA: 'Abierta',
  EN_ATENCION: 'En atención',
  RESUELTA: 'Resuelta',
  CERRADA: 'Cerrada',
}

const nombreTipo = (t) => NOMBRE_TIPO[t] ?? t ?? 'Sin dato'
const nombreEstado = (e) => NOMBRE_ESTADO[e] ?? e ?? 'Sin dato'

const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '—'

const TH = 'border border-slate-300 px-2 py-1 text-left'
const TD = 'border border-slate-300 px-2 py-1 align-top'

function Cifra({ titulo, valor }) {
  return (
    <div className="border border-slate-300 rounded px-3 py-2">
      <p className="text-[10px] font-semibold uppercase text-slate-500">{titulo}</p>
      <p className="text-lg font-extrabold">{valor}</p>
    </div>
  )
}

export const notasIncidencias = (datos) => {
  const notas = [
    'Los totales por estado corresponden a todo el periodo y no dependen de los filtros de tipo ni de estado... salvo el filtro de tipo, que sí los acota.',
    'El conteo por tipo se calcula sobre las incidencias listadas en este informe.',
    'La tasa de resolución es (resueltas + cerradas) / total de incidencias del periodo.',
    'Las acciones registradas se muestran tal como las anotó el fiscalizador, una por línea.',
  ]
  if (datos.incidencias.length >= datos.limite)
    notas.push(`El listado se limita a ${datos.limite} incidencias, por lo que el conteo por tipo puede ser parcial. Acota el periodo.`)
  return notas
}

export default function InformeIncidencias({ datos, detalle }) {
  const { resumen, incidencias } = datos
  const total = resumen.ABIERTA + resumen.EN_ATENCION + resumen.RESUELTA + resumen.CERRADA
  const tasa = total ? `${Math.round(((resumen.RESUELTA + resumen.CERRADA) / total) * 100)} %` : '—'

  // Conteo por tipo a partir del listado
  const porTipo = {}
  for (const i of incidencias) {
    const t = i.tipo_incidencia
    porTipo[t] ??= { total: 0, activas: 0, finalizadas: 0 }
    porTipo[t].total += 1
    if (i.estado === 'ABIERTA' || i.estado === 'EN_ATENCION') porTipo[t].activas += 1
    else porTipo[t].finalizadas += 1
  }
  const filasTipo = Object.entries(porTipo).sort((a, b) => b[1].total - a[1].total)

  return (
    <>
      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">1. Resumen</h2>
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <Cifra titulo="Incidencias" valor={total} />
          <Cifra titulo="Abiertas" valor={resumen.ABIERTA} />
          <Cifra titulo="En atención" valor={resumen.EN_ATENCION} />
          <Cifra titulo="Resueltas" valor={resumen.RESUELTA} />
          <Cifra titulo="Cerradas" valor={resumen.CERRADA} />
          <Cifra titulo="Tasa resolución" valor={tasa} />
        </div>
      </section>

      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">2. Incidencias por tipo</h2>
        <table className="tabla w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className={TH}>Tipo</th>
              <th className={`${TH} text-right`}>Total</th>
              <th className={`${TH} text-right`}>Activas</th>
              <th className={`${TH} text-right`}>Resueltas o cerradas</th>
            </tr>
          </thead>
          <tbody>
            {filasTipo.length === 0 && (
              <tr><td colSpan={4} className={`${TD} py-3 text-center text-slate-500`}>
                Sin incidencias en el periodo.
              </td></tr>
            )}
            {filasTipo.map(([tipo, c]) => (
              <tr key={tipo}>
                <td className={TD}>{nombreTipo(tipo)}</td>
                <td className={`${TD} text-right font-semibold`}>{c.total}</td>
                <td className={`${TD} text-right`}>{c.activas}</td>
                <td className={`${TD} text-right`}>{c.finalizadas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {detalle && (
        <section className="seccion">
          <h2 className="text-xs font-extrabold uppercase mb-2">3. Detalle de incidencias</h2>
          <table className="tabla w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className={TH}>Reportada</th>
                <th className={TH}>Ruta</th>
                <th className={TH}>Tipo / estado</th>
                <th className={TH}>Descripción</th>
                <th className={TH}>Acciones registradas</th>
                <th className={TH}>Reportó / atendió</th>
              </tr>
            </thead>
            <tbody>
              {incidencias.length === 0 && (
                <tr><td colSpan={6} className={`${TD} py-3 text-center text-slate-500`}>
                  Sin incidencias en el periodo.
                </td></tr>
              )}
              {incidencias.map((i) => (
                <tr key={i.id_incidencia}>
                  <td className={`${TD} whitespace-nowrap`}>{fechaHora(i.reportado_en)}</td>
                  <td className={TD}>{i.ruta_codigo}</td>
                  <td className={TD}>
                    <p className="font-semibold">{nombreTipo(i.tipo_incidencia)}</p>
                    <p>{nombreEstado(i.estado)}</p>
                  </td>
                  <td className={TD}>{i.descripcion || 'Sin dato'}</td>
                  <td className={`${TD} whitespace-pre-line`}>{i.accion_tomada || 'Sin acciones'}</td>
                  <td className={TD}>
                    <p>{i.reportado_por_nombre || 'Sin dato'}</p>
                    <p className="text-slate-500">{i.atendido_por_nombre || 'Sin atender'}</p>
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