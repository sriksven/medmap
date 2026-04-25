import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MapPin, ChevronDown, ExternalLink, Globe, CheckCircle, XCircle, AlertCircle } from 'lucide-react'
import TrustScoreBadge from './TrustScoreBadge'

const CapabilityIcon = ({ available }) => {
  if (available === true) return <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
  if (available === false) return <XCircle className="w-4 h-4 text-red-400/60 flex-shrink-0" />
  return <AlertCircle className="w-4 h-4 text-amber-400/60 flex-shrink-0" />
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
    capabilities = {}, staff_count, bed_count, accreditation,
    tavily_verified, tavily_summary, extraction_source, distance_km,
  } = hospital

  const flagCount = trust_flags.length

  return (
    <div className="glass-card overflow-hidden hover:border-slate-600/50 transition-colors duration-200">
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 text-sm font-mono flex-shrink-0 mt-0.5">
              {rank}
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-white text-base leading-tight truncate">{name}</h3>
              <div className="flex items-center gap-1.5 text-slate-400 text-xs mt-1">
                <MapPin className="w-3 h-3 flex-shrink-0" />
                <span>{city}, {state}</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono">PIN {pin_code}</span>
                {distance_km && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-medmap-400">{distance_km} km</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <TrustScoreBadge score={trust_score} size="sm" />
        </div>

        {/* Quick capabilities */}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 mb-3">
          {CAPABILITIES.map((cap) => (
            <div key={cap} className="flex items-center gap-1.5 text-xs text-slate-400">
              <CapabilityIcon available={capabilities[cap]} />
              {CAPABILITY_LABELS[cap]}
            </div>
          ))}
        </div>

        {/* Meta row */}
        <div className="flex items-center gap-3 flex-wrap">
          {bed_count && (
            <span className="text-xs bg-slate-800 px-2.5 py-1 rounded-full text-slate-300">
              🛏 {bed_count} beds
            </span>
          )}
          {accreditation && (
            <span className="text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full">
              ✓ {accreditation}
            </span>
          )}
          {tavily_verified && (
            <span className="text-xs bg-blue-500/10 border border-blue-500/20 text-blue-400 px-2.5 py-1 rounded-full flex items-center gap-1">
              <Globe className="w-3 h-3" /> Web Verified
            </span>
          )}
          {flagCount > 0 && (
            <span className="text-xs bg-red-500/10 border border-red-500/20 text-red-400 px-2.5 py-1 rounded-full">
              ⚠ {flagCount} contradiction{flagCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Expand button */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs text-slate-500 hover:text-slate-300 hover:bg-slate-800/50 border-t border-slate-800/50 transition-all duration-200"
      >
        {expanded ? 'Less detail' : 'Why this trust score?'}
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
            className="overflow-hidden border-t border-slate-800/50"
          >
            <div className="p-5 space-y-4">
              {/* Trust flags */}
              {trust_flags.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">
                    Contradictions Detected
                  </h4>
                  <div className="space-y-1.5">
                    {trust_flags.map((flag, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-red-300 bg-red-500/5 border border-red-500/10 rounded-lg px-3 py-2">
                        <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                        {flag}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tavily verification */}
              {tavily_summary && (
                <div>
                  <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" /> Web Verification Result
                  </h4>
                  <p className="text-xs text-slate-300 bg-blue-500/5 border border-blue-500/10 rounded-lg px-3 py-2 leading-relaxed">
                    {tavily_summary}
                  </p>
                </div>
              )}

              {/* Source trace */}
              {extraction_source && (
                <div>
                  <h4 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">
                    Extraction Source
                  </h4>
                  <p className="text-xs text-slate-500 font-mono bg-slate-800/50 rounded-lg px-3 py-2 leading-relaxed">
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
