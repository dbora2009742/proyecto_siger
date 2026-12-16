export default function HojaInforme({ titulo, codigo, periodo, emitidoEn, emisor, notas = [], children }) {
  return (
    <article
      className="hoja bg-white text-slate-900 mx-auto w-full max-w-[210mm] min-h-[297mm] p-8 sm:p-[15mm]
                 border border-slate-200 shadow-md text-[13px] leading-relaxed
                 print:shadow-none print:border-0 print:p-0 print:max-w-none print:min-h-0"
    >
      {/* Encabezado institucional */}
      <header className="text-center border-b-2 border-slate-800 pb-3">
        <p className="text-sm font-extrabold tracking-wide uppercase">Municipalidad Provincial de Tambopata</p>
        <p className="text-xs text-slate-600">SIGER · Sistema de Gestión de Residuos</p>
        <h1 className="mt-2 text-base font-extrabold uppercase">{titulo}</h1>
      </header>

      {/* Datos del informe */}
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1 py-3 border-b border-slate-300 text-xs">
        <div><dt className="inline font-semibold">Código: </dt><dd className="inline">{codigo}</dd></div>
        <div><dt className="inline font-semibold">Periodo: </dt><dd className="inline">{periodo}</dd></div>
        <div><dt className="inline font-semibold">Emitido: </dt><dd className="inline">{emitidoEn} · {emisor}</dd></div>
      </dl>

      <div className="py-4 flex flex-col gap-5">{children}</div>

      {notas.length > 0 && (
        <section className="seccion border-t border-slate-300 pt-3">
          <h2 className="text-xs font-extrabold uppercase mb-1">Notas y limitaciones</h2>
          <ul className="list-disc pl-5 text-xs text-slate-700 space-y-0.5">
            {notas.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </section>
      )}

      <footer className="seccion mt-12 flex items-end justify-between text-xs text-slate-600">
        <div className="text-center">
          <div className="w-56 border-t border-slate-700 pt-1">Fiscalizador responsable</div>
        </div>
        <span>{codigo}</span>
      </footer>
    </article>
  )
}