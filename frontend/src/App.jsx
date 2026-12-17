import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/auth/LoginPage'
import MainLayout from './components/layout/MainLayout'
import ResponsableLayout from './components/layout/ResponsableLayout'
import RutaProtegida from './components/auth/RutaProtegida'
import PortalLayout from './components/publico/PortalLayout'
import InicioPage from './pages/publico/InicioPage.jsx'
import EnConstruccionPage from './pages/publico/EnConstruccionPage'
import UsuariosPage from './pages/admin/usuarios/UsuariosPage'
import ZonificacionPage from './pages/admin/catastro/ZonificacionPage'
import MobiliarioPage from './pages/admin/MobiliarioPage'
import RecursosPage from './pages/admin/rutas/RecursosPage'
import RutasPage from './pages/admin/rutas/RutasPage'
import MiRutaPage from './pages/responsable/MiRutaPage'
import RecorridoPage from './pages/responsable/RecorridoPage'
import IncidenciasPage from './pages/responsable/IncidenciasPage'
import PerfilPage from './pages/responsable/PerfilPage'
import AulaAmbientalPage from './pages/admin/educacion/AulaAmbientalPage'
import MapaPage from './pages/publico/MapaPage'
import ValorarPage from './pages/publico/ValorarPage'
import EscanearPage from './pages/publico/EscanearPage'
import AulaPage from './pages/publico/AulaPage'
import BalanzaLayout from './components/layout/BalanzaLayout'
import BalanzaPage from './pages/balanza/BalanzaPage'
import PesajesAdminPage from './pages/admin/pesajes/PesajesAdminPage'
import FiscalizacionPage from './pages/admin/fiscalizacion/FiscalizacionPage'
import ReportesPage from './pages/admin/reportes/ReportesPage'
import DashboardPage from './pages/admin/dashboard/DashboardPage'
import SeguimientoPage from './pages/admin/seguimiento/SeguimientoPage'

const Placeholder = ({ titulo }) => (
  <div className="flex items-center justify-center h-64">
    <p className="text-gray-400 text-lg font-medium">{titulo} — próximamente</p>
  </div>
)

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Portal ciudadano (público, sin cuenta) */}
        <Route element={<PortalLayout />}>
          <Route index element={<InicioPage />} />
          <Route path="/mapa" element={<MapaPage />} />
          <Route path="/aula" element={<AulaPage />} />
          <Route path="/valorar/:codigo" element={<ValorarPage />} />
          <Route path="/escanear" element={<EscanearPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />

        {/* Administrador */}
        <Route element={<RutaProtegida roles={['ADMIN_FISCALIZADOR']} />}>
          <Route element={<MainLayout />}>
            <Route path="/dashboard"     element={<DashboardPage />} />
            <Route path="/usuarios"      element={<UsuariosPage />} />
            <Route path="/zonificacion"  element={<ZonificacionPage />} />
            <Route path="/mobiliario"    element={<MobiliarioPage />} />
            <Route path="/flota"         element={<RecursosPage />} />
            <Route path="/rutas"         element={<RutasPage />} />
            <Route path="/pesajes"       element={<PesajesAdminPage />} />
            <Route path="/fiscalizacion" element={<FiscalizacionPage />}/>
            <Route path="/reportes"      element={<ReportesPage />} />
            <Route path="/educacion"     element={<AulaAmbientalPage />} />
            <Route path="/seguimiento" element={<SeguimientoPage />} />

          </Route>
        </Route>

        {/* Responsable de ruta */}
        <Route element={<RutaProtegida roles={['RESPONSABLE_RUTA']} />}>
          <Route element={<ResponsableLayout />}>
            <Route path="/mi-ruta" element={<MiRutaPage />} />
            <Route path="/mi-ruta/servicio/:id" element={<RecorridoPage />} />
            <Route path="/mi-ruta/incidencias" element={<IncidenciasPage />} />
            <Route path="/mi-ruta/perfil" element={<PerfilPage />} />
          </Route>
        </Route>

                {/* Operador de balanza */}
        <Route element={<RutaProtegida roles={['OPERADOR_BALANZA']} />}>
          <Route element={<BalanzaLayout />}>
            <Route path="/balanza" element={<BalanzaPage />} />
          </Route>
        </Route>

        {/* Cualquier otra ruta vuelve al portal */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App