import { Menu } from 'lucide-react'

export default function Topbar({ collapsed = false, onOpenMobile }) {
  const usuario = JSON.parse(localStorage.getItem('usuario') || '{}')

  const rolLabel = {
    ADMIN_FISCALIZADOR: 'Administrador',
    RESPONSABLE_RUTA:   'Responsable de Ruta',
    OPERADOR_BALANZA:   'Operador de Balanza',
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 h-14 flex items-center justify-between lg:justify-end
        px-4 lg:px-6 z-40 border-b border-slate-200 transition-all duration-300
        ${collapsed ? 'lg:left-16' : 'lg:left-56'}`}
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Hamburguesa (solo móvil) */}
      <button
        onClick={onOpenMobile}
        aria-label="Abrir menú"
        className="lg:hidden p-2 -ml-2 rounded-lg text-gray-600 hover:bg-slate-100
          transition-all duration-150"
      >
        <Menu size={22} />
      </button>

      {/* Usuario */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="text-right min-w-0">
          <p className="text-sm font-semibold text-gray-700 leading-tight truncate max-w-[160px] sm:max-w-xs">
            {usuario.nombres_apellidos || 'Usuario'}
          </p>
          <p className="text-xs text-gray-400 truncate max-w-[160px] sm:max-w-xs">
            {rolLabel[usuario.rol] || usuario.rol}
          </p>
        </div>
        <div
          className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-white font-bold text-sm"
          style={{ backgroundColor: '#00b488' }}
        >
          {(usuario.nombres_apellidos || 'U').charAt(0).toUpperCase()}
        </div>
      </div>
    </header>
  )
}
