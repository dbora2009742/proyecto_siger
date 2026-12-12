import { useState } from 'react'
import RutasTab from './RutasTab'
import CalendarioTab from './CalendarioTab'
import SeguimientoPage from '../seguimiento/SeguimientoPage'

const TABS = [
  { id: 'rutas',       label: '🗺️ Rutas',       lista: true },
  { id: 'calendario',  label: '📅 Calendario',  lista: true },
  { id: 'seguimiento', label: '📡 Seguimiento', lista: true },
]

export default function RutasPage() {
  const [tab, setTab] = useState('rutas')

  return (
    <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">
      <div className="flex items-center gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center shrink-0 text-2xl">🗺️</div>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
            Rutas Programadas
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Programación semanal, calendario de servicios y seguimiento diario
          </p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto bg-white border border-slate-200 rounded-xl p-2 shadow-sm">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => t.lista && setTab(t.id)}
            disabled={!t.lista}
            className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === t.id
                ? 'bg-emerald-50 border border-[#00b488] text-teal-700'
                : t.lista
                  ? 'bg-slate-50 border border-slate-200 text-slate-500 hover:bg-slate-100'
                  : 'bg-slate-50 border border-dashed border-slate-200 text-slate-300 cursor-not-allowed'
            }`}
          >
            {t.label}{!t.lista && ' · Próximamente'}
          </button>
        ))}
      </div>

      {tab === 'rutas'       && <RutasTab />}
      {tab === 'calendario'  && <CalendarioTab />}
      {tab === 'seguimiento' && <SeguimientoPage />}
    </div>
  )
}