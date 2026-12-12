import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, Map, Trash2, Truck,
  Route, Scale, ClipboardList, BarChart2, BookOpen, LogOut,
  ChevronLeft, X, Activity
} from 'lucide-react'
import logo from '../../assets/logo.png'

const menu = [
  { label: 'Dashboard',            icon: LayoutDashboard, path: '/dashboard' },
  { label: 'Usuarios y Permisos',  icon: Users,           path: '/usuarios' },
  { label: 'Zonificación',         icon: Map,             path: '/zonificacion' },
  { label: 'Mobiliario Urbano',    icon: Trash2,          path: '/mobiliario' },
  { label: 'Personal y Recursos',  icon: Truck,           path: '/flota' },
  { label: 'Rutas Programadas',    icon: Route,           path: '/rutas' },
  { label: 'Seguimiento',          icon: Activity,        path: '/seguimiento' },
  { label: 'Pesajes',              icon: Scale,           path: '/pesajes' },
  { label: 'Fiscalización',        icon: ClipboardList,   path: '/fiscalizacion' },
  { label: 'Reportes',             icon: BarChart2,       path: '/reportes' },
  { label: 'Aula Virtual',         icon: BookOpen,        path: '/educacion' },
]

export default function Sidebar({
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  const navigate = useNavigate()
  const [tooltip, setTooltip] = useState(null) // { label, top }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('usuario')
    navigate('/login')
  }

  // Tooltip solo cuando el sidebar está colapsado (desktop).
  // Se renderiza fuera del <nav> para que overflow-y-auto no lo recorte.
  const showTooltip = (e, label) => {
    if (!collapsed) return
    const rect = e.currentTarget.getBoundingClientRect()
    setTooltip({ label, top: rect.top + rect.height / 2 })
  }

  const hideTooltip = () => setTooltip(null)

  const handleCollapseClick = () => {
    hideTooltip()
    onToggleCollapse?.()
  }

  const labelClass = collapsed ? 'lg:hidden' : ''
  const itemLayout = collapsed ? 'lg:justify-center lg:px-0' : ''

  return (
    <>
      {/* Overlay móvil */}
      <div
        onClick={onCloseMobile}
        aria-hidden="true"
        className={`fixed inset-0 z-[45] bg-black/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        className={`fixed top-0 left-0 h-screen w-56 flex flex-col z-50
          transition-all duration-300 ease-in-out
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
          ${collapsed ? 'lg:w-16' : 'lg:w-56'}`}
        style={{ backgroundColor: '#0d1f2d' }}
      >
        {/* Logo + controles */}
        <div className="relative flex flex-col items-center py-6 gap-1 border-b border-white/10">
          {/* Cerrar drawer (solo móvil) */}
          <button
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
            className="lg:hidden absolute top-2 right-2 p-1.5 rounded-lg text-white/60
              hover:text-white hover:bg-white/10 transition-all duration-150"
          >
            <X size={18} />
          </button>

          <img
            src={logo}
            alt="SIGER"
            className={`object-contain transition-all duration-300 w-14 ${
              collapsed ? 'lg:w-9' : 'lg:w-14'
            }`}
          />
          <span className="text-white font-bold text-lg tracking-widest"></span>

          {/* Colapsar / expandir (solo desktop) */}
          <button
            onClick={handleCollapseClick}
            aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}
            className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6
              items-center justify-center rounded-full border border-white/20
              text-white/70 hover:text-white hover:bg-[#00b488] hover:border-[#00b488]
              transition-all duration-150 shadow-md"
            style={{ backgroundColor: '#0d1f2d' }}
          >
            <ChevronLeft
              size={14}
              className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Navegación */}
        <nav
          className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3 flex flex-col gap-1"
          onScroll={hideTooltip}
        >
          {menu.map(({ label, icon: Icon, path }) => (
            <NavLink
              key={path}
              to={path}
              onClick={onCloseMobile}
              onMouseEnter={(e) => showTooltip(e, label)}
              onMouseLeave={hideTooltip}
              onFocus={(e) => showTooltip(e, label)}
              onBlur={hideTooltip}
              aria-label={label}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${itemLayout}
                ${isActive
                  ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                  : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={17}
                    className={`shrink-0 ${isActive ? 'text-green-400' : 'text-white/50'}`}
                  />
                  <span className={`whitespace-nowrap ${labelClass}`}>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Cerrar sesión */}
        <div className="px-3 py-5 border-t border-white/10">
          <button
            onClick={handleLogout}
            onMouseEnter={(e) => showTooltip(e, 'Cerrar sesión')}
            onMouseLeave={hideTooltip}
            onFocus={(e) => showTooltip(e, 'Cerrar sesión')}
            onBlur={hideTooltip}
            aria-label="Cerrar sesión"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
              text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all duration-150 w-full ${itemLayout}`}
          >
            <LogOut size={17} className="shrink-0" />
            <span className={`whitespace-nowrap ${labelClass}`}>Cerrar sesión</span>
          </button>
        </div>

        {/* Tooltip (solo desktop y colapsado) */}
        {collapsed && tooltip && (
          <div
            role="tooltip"
            className="hidden lg:block fixed left-[72px] -translate-y-1/2 z-[60] px-2.5 py-1.5
              rounded-md text-xs font-medium text-white whitespace-nowrap shadow-lg
              border border-white/10 pointer-events-none"
            style={{ top: tooltip.top, backgroundColor: '#0b1329' }}
          >
            {tooltip.label}
          </div>
        )}
      </aside>
    </>
  )
}
