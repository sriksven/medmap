import { useState } from 'react'
import { motion } from 'framer-motion'
import { Filter, Layers } from 'lucide-react'
import MapDashboard from '../components/MapDashboard'
import TrustScoreBadge from '../components/TrustScoreBadge'

const TRUST_FILTERS = ['All', 'High Trust', 'Medium Trust', 'Low Trust']
const SPECIALTY_FILTERS = ['All Specialties', 'ICU', 'Surgery', 'Dialysis', 'Oncology', 'NICU', 'Trauma', 'Emergency']

const TRUST_DOT = {
  'High Trust': 'bg-emerald-500',
  'Medium Trust': 'bg-amber-400',
  'Low Trust': 'bg-red-500',
}

export default function MapPage() {
  const [trustFilter, setTrustFilter] = useState('All')
  const [specialtyFilter, setSpecialtyFilter] = useState('All Specialties')
  const [selectedHospital, setSelectedHospital] = useState(null)
  const [showDeserts, setShowDeserts] = useState(true)

  return (
    <div className="h-[calc(100vh-4rem)] flex">
      {/* Left Sidebar */}
      <div className="w-72 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-hidden z-10">
        <div className="p-4 border-b border-gray-100">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2 text-sm">
            <Filter className="w-4 h-4 text-medmap-600" />
            Filters
          </h2>
        </div>

        <div className="p-4 space-y-6 overflow-y-auto flex-1">
          {/* Trust Score Filter */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
              Trust Score
            </label>
            <div className="space-y-1">
              {TRUST_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setTrustFilter(f)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-150 flex items-center gap-2 ${
                    trustFilter === f
                      ? 'bg-medmap-50 text-medmap-700 border border-medmap-200 font-medium'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-gray-50'
                  }`}
                >
                  {TRUST_DOT[f] && (
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${TRUST_DOT[f]}`} />
                  )}
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Specialty Filter */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
              Specialty
            </label>
            <div className="space-y-1">
              {SPECIALTY_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setSpecialtyFilter(f)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                    specialtyFilter === f
                      ? 'bg-medmap-50 text-medmap-700 border border-medmap-200 font-medium'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-gray-50'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Layers */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
              Layers
            </label>
            <button
              onClick={() => setShowDeserts(!showDeserts)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition-all duration-150 border ${
                showDeserts
                  ? 'bg-red-50 text-red-700 border-red-200 font-medium'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-gray-50 border-transparent'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Medical Desert Overlay
            </button>
          </div>

          {/* Legend */}
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
              Legend
            </label>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-slate-600 text-xs">High Trust (75-100)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="text-slate-600 text-xs">Medium Trust (40-74)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <span className="text-slate-600 text-xs">Low Trust (0-39)</span>
              </div>
              {showDeserts && (
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded bg-red-200 border border-red-300" />
                  <span className="text-slate-600 text-xs">Medical Desert Zone</span>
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
            className="absolute top-4 right-4 w-80 card p-5 shadow-lg"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <div className="flex items-start justify-between mb-3">
              <h3 className="font-semibold text-slate-900 text-sm leading-tight pr-2">
                {selectedHospital.name}
              </h3>
              <button
                onClick={() => setSelectedHospital(null)}
                className="text-slate-400 hover:text-slate-600 flex-shrink-0 text-lg leading-none"
              >
                ×
              </button>
            </div>
            <TrustScoreBadge score={selectedHospital.trust_score} size="lg" />
            <div className="mt-3 space-y-1 text-xs text-slate-500">
              <div>{selectedHospital.city}, {selectedHospital.state}</div>
              <div className="font-mono">PIN: {selectedHospital.pin_code}</div>
            </div>
            {selectedHospital.capabilities && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {selectedHospital.capabilities.map((cap) => (
                  <span key={cap} className="text-xs bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-full text-slate-600">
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
