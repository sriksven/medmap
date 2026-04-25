import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, ChevronDown, Globe, CheckCircle, XCircle, AlertCircle } from 'lucide-react'
import TrustScoreBadge from './TrustScoreBadge'

const CapabilityIcon = ({ available }) => {
  if (available === true) return <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
  if (available === false) return <XCircle className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" />
  return <AlertCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
}

const CAPABILITIES = ['icu', 'surgery', 'emergency_24h', 'dialysis', 'nicu', 'oncology', 'trauma', 'blood_bank']
const CAPABILITY_LABELS = {
  icu: 'ICU', surgery: 'Surgery', emergency_24h: '24/7 Emergency', dialysis: 'Dialysis',
  nicu: 'NICU', oncology: 'Oncology', trauma: 'Trauma', blood_bank: 'Blood Bank',
}

export default function HospitalCard({ hospital, rank }) {
  const [expanded, setExpanded] = useState(false)

  const {
    name, city, state, pin_code, trust_score, trust_flags = [],
    capabilities = {}, bed_count, accreditation,
    tavily_verified, tavily_summary, extraction_source, distance_km,
  } = hospital

  const flagCount = trust_flags.length

  return (
    <div className="card overflow-hidden hover:border-gray-300 hover:shadow-md transition-all duration-200">
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-slate-500 text-sm font-mono font-semibold flex-shrink-0 mt-0.5">
              {rank}
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-slate-900 text-base leading-tight truncate">{name}</h3>
              <div className="flex items-center gap-1.5 text-slate-500 text-xs mt-1">
                <MapPin className="w-3 h-3 flex-shrink-0" />
                <span>{city}, {state}</span>
                <span className="text-gray-300">|</span>
                <span className="font-mono">PIN {pin_code}</span>
                {distance_km && (
                  <>
                    <span className="text-gray-300">|</span>
                    <span className="text-medmap-600 font-medium">{distance_km} km</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <TrustScoreBadge score={trust_score} size="sm" />
        </div>

        {/* Capabilities */}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 mb-4">
          {CAPABILITIES.map((cap) => (
            <div key={cap} className="flex items-center gap-1.5 text-xs text-slate-500">
              <CapabilityIcon available={capabilities[cap]} />
              {CAPABILITY_LABELS[cap]}
            </div>
          ))}
        </div>

        {/* Tags */}
        <div className="flex items-center gap-2 flex-wrap">
          {bed_count && (
            <span className="text-xs bg-gray-100 border border-gray-200 px-2.5 py-1 rounded-full text-slate-600">
              {bed_count} beds
            </span>
          )}
          {accreditation && (
            <span className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-1 rounded-full">
              {accreditation}
            </span>
          )}
          {tavily_verified && (
            <span className="text-xs bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-1 rounded-full flex items-center gap-1">
              <Globe className="w-3 h-3" /> Web Verified
            </span>
          )}
          {flagCount > 0 && (
            <span className="text-xs bg-red-50 border border-red-200 text-red-600 px-2.5 py-1 rounded-full">
              {flagCount} data flag{flagCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Expand toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs text-slate-400 hover:text-slate-600 hover:bg-gray-50 border-t border-gray-100 transition-all duration-200"
      >
        {expanded ? 'Hide detail' : 'Why this trust score?'}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t border-gray-100"
          >
            <div className="p-5 space-y-4 bg-gray-50">
              {trust_flags.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Data Flags
                  </h4>
                  <div className="space-y-1.5">
                    {trust_flags.map((flag, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                        <AlertCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0 mt-0.5" />
                        {flag}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tavily_summary && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-500" /> Web Verification
                  </h4>
                  <p className="text-xs text-slate-600 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 leading-relaxed">
                    {tavily_summary}
                  </p>
                </div>
              )}

              {extraction_source && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Source
                  </h4>
                  <p className="text-xs text-slate-500 font-mono bg-white border border-gray-200 rounded-lg px-3 py-2 leading-relaxed">
                    {extraction_source}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
