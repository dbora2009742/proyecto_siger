import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  // Cierra el drawer móvil al navegar a otra ruta
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  // Cierra el drawer con la tecla Escape y bloquea el scroll del body mientras está abierto
  useEffect(() => {
    if (!mobileOpen) return

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [mobileOpen])

  // Al terminar la transición del sidebar (300ms) se dispara un resize
  // para que Leaflet recalcule el tamaño del mapa en ZonificacionPage
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'))
    }, 320)
    return () => clearTimeout(timer)
  }, [collapsed])

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f1f5f9' }}>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <Topbar
        collapsed={collapsed}
        onOpenMobile={() => setMobileOpen(true)}
      />

      <main
        className={`ml-0 pt-14 min-h-screen transition-all duration-300 ${
          collapsed ? 'lg:ml-16' : 'lg:ml-56'
        }`}
      >
        <div className="p-4 lg:p-6 min-w-0">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
