import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Filter, Layers, Info } from 'lucide-react'
import MapDashboard from '../components/MapDashboard'
import TrustScoreBadge from '../components/TrustScoreBadge'

const TRUST_FILTERS = ['All', 'High Trust', 'Medium Trust', 'Low Trust']
const SPECIALTY_FILTERS = ['All Specialties', 'ICU', 'Surgery', 'Dialysis', 'Oncology', 'NICU', 'Trauma', 'Emergency']

export default function MapPage() {
  const [trustFilter, setTrustFilter] = useState('All')
  const [specialtyFilter, setSpecialtyFilter] = useState('All Specialties')
  const [selectedHospital, setSelectedHospital] = useState(null)
  const [showDeserts, setShowDeserts] = useState(true)

  return (
    <div className="h-[calc(100vh-4rem)] flex">
      {/* Left Sidebar */}
      <div className="w-80 flex-shrink-0 bg-slate-900/90 backdrop-blur border-r border-slate-800 flex flex-col overflow-hidden z-10">
        <div className="p-4 border-b border-slate-800">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Filter className="w-4 h-4 text-medmap-400" />
            Filters
          </h2>
        </div>

        <div className="p-4 space-y-5 overflow-y-auto flex-1">
          {/* Trust Score Filter */}
          <div>
            <label className="text-xs font-medium text-slate-400 uppercase tracking-wider block mb-2">
              Trust Score
            </label>
            <div className="space-y-1.5">
              {TRUST_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setTrustFilter(f)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                    trustFilter === f
                      ? 'bg-medmap-600/20 text-medmap-400 border border-medmap-600/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {f === 'High Trust' && '🟢 '}
                  {f === 'Medium Trust' && '🟡 '}
                  {f === 'Low Trust' && '🔴 '}
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Specialty Filter */}
          <div>
            <label className="text-xs font-medium text-slate-400 uppercase tracking-wider block mb-2">
              Specialty
            </label>
            <div className="space-y-1.5">
              {SPECIALTY_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setSpecialtyFilter(f)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                    specialtyFilter === f
                      ? 'bg-violet-600/20 text-violet-400 border border-violet-600/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Layers */}
          <div>
            <label className="text-xs font-medium text-slate-400 uppercase tracking-wider block mb-2">
              Map Layers
            </label>
            <button
              onClick={() => setShowDeserts(!showDeserts)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-all duration-150 ${
                showDeserts
                  ? 'bg-red-600/20 text-red-400 border border-red-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Medical Desert Overlay
            </button>
          </div>

          {/* Legend */}
          <div>
            <label className="text-xs font-medium text-slate-400 uppercase tracking-wider block mb-2">
              Legend
            </label>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-slate-400">High Trust (75–100)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <span className="text-slate-400">Medium Trust (40–74)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-slate-400">Low Trust (0–39)</span>
              </div>
              {showDeserts && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-red-900/60" />
                  <span className="text-slate-400">Medical Desert Zone</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <MapDashboard
          trustFilter={trustFilter}
          specialtyFilter={specialtyFilter}
          showDeserts={showDeserts}
          onSelectHospital={setSelectedHospital}
        />

        {/* Hospital Detail Panel */}
        {selectedHospital && (
          <motion.div
            className="absolute top-4 right-4 w-80 glass-card p-5 shadow-2xl"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div className="flex items-start justify-between mb-3">
              <h3 className="font-semibold text-white text-sm leading-tight pr-2">
                {selectedHospital.name}
              </h3>
              <button
                onClick={() => setSelectedHospital(null)}
                className="text-slate-500 hover:text-slate-300 flex-shrink-0"
              >
                ✕
              </button>
            </div>
            <TrustScoreBadge score={selectedHospital.trust_score} size="lg" />
            <div className="mt-3 space-y-1.5 text-xs text-slate-400">
              <div>{selectedHospital.city}, {selectedHospital.state}</div>
              <div className="font-mono">PIN: {selectedHospital.pin_code}</div>
            </div>
            {selectedHospital.capabilities && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {selectedHospital.capabilities.map((cap) => (
                  <span key={cap} className="text-xs bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full text-slate-300">
                    {cap}
                  </span>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}
