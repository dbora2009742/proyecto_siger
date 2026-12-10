import { useState } from 'react'
import FlotaTab from './FlotaTab'
import PersonalTab from './PersonalTab'
import EquiposTab from './EquiposTab'

const TABS = [
  { id: 'flota',    label: '🚛 Flota' },
  { id: 'personal', label: '👷 Personal' },
  { id: 'equipos',  label: '👥 Equipos' },
]

export default function RecursosPage() {
  const [tab, setTab] = useState('flota')

  return (
    <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">
      <div className="flex items-center gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="w-11 h-11 rounded-xl bg-teal-100 flex items-center justify-center shrink-0 text-2xl">🚛</div>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
            Personal y Recursos Operativos
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Flota vehicular, conductores, recolectores y cuadrillas de trabajo
          </p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto bg-white border border-slate-200 rounded-xl p-2 shadow-sm">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
              tab === t.id
                ? 'bg-emerald-50 border border-[#00b488] text-teal-700'
                : 'bg-slate-50 border border-slate-200 text-slate-500 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'flota'    && <FlotaTab />}
      {tab === 'personal' && <PersonalTab />}
      {tab === 'equipos'  && <EquiposTab />}
    </div>
  )
}