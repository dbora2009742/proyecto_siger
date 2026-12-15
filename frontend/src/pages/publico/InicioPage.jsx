import { Link } from 'react-router-dom'
import { MapPin, GraduationCap, QrCode, Star, HeartHandshake, ArrowRight, ScanLine } from 'lucide-react'
import heroImg from '../../assets/portal/hero-puente.jpg'
import selvaImg from '../../assets/portal/selva-rio.jpg'

const PASOS = [
  { icon: QrCode, titulo: 'Escanea', texto: 'el código QR del punto de residuos de tu zona.', color: 'bg-emerald-900 text-white', anillo: 'bg-emerald-900' },
  { icon: Star, titulo: 'Califica', texto: 'cómo fue el servicio de limpieza.', color: 'bg-amber-300 text-emerald-950', anillo: 'bg-amber-300' },
  { icon: HeartHandshake, titulo: 'Ayuda', texto: 'a mejorar el servicio con tu opinión.', color: 'bg-teal-600 text-white', anillo: 'bg-teal-600' },
]

export default function InicioPage() {
  return (
    <div>

      {/* Portada a todo el ancho */}
      <section className="relative overflow-hidden min-h-[480px] sm:min-h-[600px] flex items-end md:items-center">
        <img
          src={heroImg}
          alt="Puente sobre el río Madre de Dios, Puerto Maldonado"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-emerald-950/95 via-emerald-950/65 to-emerald-950/10" />

        <div className="relative w-full max-w-5xl mx-auto px-6 pt-24 pb-12">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase bg-white/15 backdrop-blur-sm text-emerald-50 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
              Portal ciudadano · Puerto Maldonado
            </span>

            <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold leading-tight text-white">
              Tambopata más limpia,
              <span className="block text-amber-300">mejor para todos</span>
            </h1>

            <p className="mt-4 text-sm sm:text-base text-emerald-50/90">
              Consulta el recojo de residuos sólidos de tu zona, aprende a cuidar nuestra selva
              y participa con tu valoración. Sin crear cuenta.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/escanear"
                className="inline-flex items-center gap-2 bg-amber-300 hover:bg-amber-200 text-emerald-950 font-bold px-6 py-3 rounded-full transition-colors">
                <ScanLine size={18} /> Escanear QR y calificar
              </Link>
              <a href="#como-valorar"
                className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white font-semibold px-6 py-3 rounded-full transition-colors">
                ¿Cómo valorar?
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Contenido centrado */}
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">

        {/* Accesos */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link to="/mapa"
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all flex flex-col">
            <span className="w-12 h-12 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <MapPin size={24} className="group-hover:animate-bounce" />
            </span>
            <h2 className="mt-4 text-lg font-extrabold text-slate-800">Mapa del día</h2>
            <p className="mt-1 text-sm text-slate-500">
              Conoce qué zonas tendrán recojo hoy y cuáles ya fueron atendidas.
            </p>
            <span className="mt-auto pt-4 inline-flex items-center gap-1 text-sm font-bold text-emerald-700">
              Ver mapa <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>

          <Link to="/aula"
            className="group relative overflow-hidden rounded-2xl shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all min-h-[220px] flex">
            <img src={selvaImg} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
            <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/50 to-emerald-950/10" />
            <div className="relative p-6 mt-auto text-white">
              <span className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <GraduationCap size={24} />
              </span>
              <h2 className="mt-3 text-lg font-extrabold">Aula Ambiental</h2>
              <p className="mt-1 text-sm text-emerald-50/90">
                Aprende a segregar, compostar y reciclar para proteger nuestro entorno.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-amber-300">
                Explorar <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </Link>
        </section>

        {/* Cómo valorar */}
        <section id="como-valorar" className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm scroll-mt-24">
          <h2 className="text-lg font-extrabold text-slate-800">¿Cómo valorar el servicio?</h2>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
            {PASOS.map(({ icon: Icono, titulo, texto, color, anillo }, i) => (
              <div key={titulo} className="flex sm:flex-col items-center sm:text-center gap-4">
                <span className="relative shrink-0">
                  <span
                    className={`absolute inset-0 rounded-full opacity-40 animate-ping ${anillo}`}
                    style={{ animationDelay: `${i * 0.8}s`, animationDuration: '2.4s' }}
                  />
                  <span className={`relative w-14 h-14 rounded-full flex items-center justify-center ${color}`}>
                    <Icono size={26} />
                  </span>
                </span>
                <p className="text-sm text-slate-600">
                  <span className="font-extrabold text-slate-800">{i + 1}. {titulo}</span> {texto}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 text-center">
            <Link to="/escanear"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-5 py-3 rounded-xl transition-colors">
              <ScanLine size={18} /> Escanear QR y calificar
            </Link>
          </div>

          <p className="mt-6 text-xs text-slate-400 border-t border-slate-100 pt-3">
            Tu valoración es anónima: no pedimos tu nombre y no guardamos tu IP. Si compartes tu
            ubicación, solo se usa para comprobar que estás cerca del punto de residuos.
          </p>
        </section>
      </div>
    </div>
  )
}
