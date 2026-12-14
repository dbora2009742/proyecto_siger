import { useEffect, useState } from 'react'
import { NavLink, Link, Outlet, useLocation } from 'react-router-dom'
import { House, MapPin, GraduationCap, LogIn } from 'lucide-react'
import logo from '../../assets/logo.png'

const ENLACES = [
  { to: '/', label: 'Inicio', icon: House, end: true },
  { to: '/mapa', label: 'Mapa del día', icon: MapPin },
  { to: '/aula', label: 'Aula Ambiental', icon: GraduationCap },
]

const claseEscritorio = ({ isActive }) =>
  `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
    isActive ? 'bg-white/20 text-white' : 'text-emerald-50 hover:bg-white/10'
  }`

const claseMovil = ({ isActive }) =>
  `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
    isActive ? 'text-emerald-700' : 'text-slate-500'
  }`

export default function PortalLayout() {
  const { pathname } = useLocation()
  const esInicio = pathname === '/'
  const [bajó, setBajó] = useState(false)

  useEffect(() => {
    const onScroll = () => setBajó(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const transparente = esInicio && !bajó

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">

      {/* Cabecera: transparente sobre la foto, sólida al bajar */}
      <header
        className={`fixed top-0 inset-x-0 z-[1100] transition-colors duration-300 ${
          transparente
            ? 'bg-gradient-to-b from-black/60 to-transparent'
            : 'bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 shadow-md'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <img src={logo} alt="SIGER" className="h-10 w-auto shrink-0" />
            <span className="hidden sm:block text-[11px] text-emerald-50 truncate">
              Municipalidad Provincial de Tambopata
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <nav className="hidden sm:flex items-center gap-1">
              {ENLACES.map(({ to, label, icon: Icono, end }) => (
                <NavLink key={to} to={to} end={end} className={claseEscritorio}>
                  <Icono size={16} /> {label}
                </NavLink>
              ))}
            </nav>

            <Link to="/login"
              className="flex items-center gap-2 bg-white text-emerald-800 hover:bg-emerald-50 font-bold text-sm px-3 sm:px-4 py-2 rounded-xl shadow-sm transition-colors whitespace-nowrap">
              <LogIn size={16} />
              <span>Personal<span className="hidden sm:inline"></span></span>
            </Link>
          </div>
        </div>
      </header>

      {/* En Inicio la foto llega hasta arriba; en las demás páginas se deja espacio */}
      <main className={`flex-1 w-full pb-20 sm:pb-0 ${esInicio ? '' : 'pt-16'}`}>
        <Outlet />
      </main>

      <footer className="hidden sm:block bg-emerald-900 text-emerald-100">
        <div className="max-w-5xl mx-auto px-4 py-5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <img src={logo} alt="" className="h-6 w-auto opacity-90" />
            <span>© {new Date().getFullYear()} Municipalidad Provincial de Tambopata</span>
          </div>
          <span className="text-emerald-300">Gestión de residuos sólidos</span>
        </div>
      </footer>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-[1100] bg-white border-t border-slate-200 flex shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
        {ENLACES.map(({ to, label, icon: Icono, end }) => (
          <NavLink key={to} to={to} end={end} className={claseMovil}>
            <Icono size={20} /> {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}