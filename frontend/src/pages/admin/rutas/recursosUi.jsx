export const INPUT =
  'w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#00b488]/40 focus:border-[#00b488]'
export const LABEL = 'text-xs font-semibold text-slate-500 mb-1.5 block'
export const BTN_PRIMARIO =
  'flex items-center justify-center gap-2 bg-[#00b488] hover:bg-[#009e78] text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow transition-colors disabled:opacity-60'
export const BTN_SECUNDARIO =
  'px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-colors'

export const msgError = (err, defecto) =>
  err?.response?.data?.mensaje ?? err?.response?.data?.message ?? defecto

// Modal: en celular sube desde abajo, en pantallas grandes va centrado
export function ModalShell({ titulo, codigo, onClose, ancho = 'max-w-lg', children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0 bg-[#0b1329]/55" onClick={onClose} />
      <div className={`relative z-10 w-full ${ancho} max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-2xl bg-white`}>
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0b1329] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-sm font-extrabold text-white tracking-wide uppercase truncate">{titulo}</h2>
            {codigo && (
              <span className="bg-[#1e2c4a] text-[#2dd4bf] text-[10px] font-bold px-2.5 py-1 rounded-md shrink-0">
                {codigo}
              </span>
            )}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-2xl leading-none ml-3">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Toggle({ activo, onClick, textoOn = 'Activo', textoOff = 'Inactivo' }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2">
      <div className={`relative w-10 h-5 rounded-full transition-colors ${activo ? 'bg-[#00b488]' : 'bg-slate-300'}`}>
        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${activo ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </div>
      <span className={`text-xs font-semibold ${activo ? 'text-emerald-600' : 'text-red-500'}`}>
        {activo ? textoOn : textoOff}
      </span>
    </button>
  )
}

export const BTN_EDITAR =
  'text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg px-3 py-1.5 hover:bg-slate-100 transition-colors w-fit'
