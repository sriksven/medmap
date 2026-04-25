import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Sparkles, MapPin, AlertTriangle, ChevronRight } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import HospitalCard from '../components/HospitalCard'
import AgentThinkingPanel from '../components/AgentThinkingPanel'
import { searchHospitals } from '../utils/api'

const EXAMPLE_QUERIES = [
  'Find nearest facility in rural Bihar that can perform emergency appendectomy with full-time anesthesiologist',
  'Which districts in UP have no dialysis center within 50km?',
  'Show all ICU-capable hospitals in Rajasthan with 24/7 emergency and at least 10 beds',
  'Hospitals in Maharashtra with NABH accreditation and oncology department',
  'Emergency trauma centers near Patna with burn unit',
]

const STATS = [
  { label: 'Facilities Indexed', value: '10,000+', color: 'text-medmap-400' },
  { label: 'States Covered', value: '28', color: 'text-violet-400' },
  { label: 'High Trust Records', value: '6,240', color: 'text-emerald-400' },
  { label: 'Medical Deserts Found', value: '847', color: 'text-red-400' },
]

export default function Home() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [agentSteps, setAgentSteps] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  const handleSearch = async (q) => {
    const searchQuery = q || query
    if (!searchQuery.trim()) return

    setIsSearching(true)
    setHasSearched(true)
    setResults([])
    setAgentSteps([])

    try {
      const data = await searchHospitals(searchQuery, (step) => {
        setAgentSteps((prev) => [...prev, step])
      })
      setResults(data.results || [])
    } catch (err) {
      console.error('Search failed:', err)
      setAgentSteps((prev) => [...prev, { type: 'error', message: 'Search failed. Please try again.' }])
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)]">
      {/* Hero */}
      {!hasSearched && (
        <motion.div
          className="flex flex-col items-center justify-center px-4 pt-20 pb-12 text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 bg-medmap-900/50 border border-medmap-700/30 text-medmap-400 text-xs font-mono px-4 py-2 rounded-full mb-8">
            <Sparkles className="w-3.5 h-3.5" />
            Agentic Healthcare Intelligence · World Bank Hackathon 2025
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-white mb-4 leading-tight tracking-tight">
            The Reasoning Layer<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-medmap-400 to-violet-400">
              for Indian Healthcare
            </span>
          </h1>

          <p className="text-slate-400 text-lg sm:text-xl max-w-2xl mb-12 leading-relaxed">
            Find the care. Trust the data. Save the time.{' '}
            <span className="text-slate-300">10,000 hospital records, verified and trust-scored by AI.</span>
          </p>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-12 w-full max-w-3xl">
            {STATS.map((stat) => (
              <div key={stat.label} className="glass-card p-4 text-center">
                <div className={`text-2xl font-bold font-mono mb-1 ${stat.color}`}>{stat.value}</div>
                <div className="text-xs text-slate-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Search Section */}
      <div className={`px-4 ${hasSearched ? 'pt-8' : ''}`}>
        <div className="max-w-4xl mx-auto">
          <SearchBar
            query={query}
            setQuery={setQuery}
            onSearch={handleSearch}
            isSearching={isSearching}
          />

          {/* Example queries */}
          {!hasSearched && (
            <div className="mt-4">
              <p className="text-xs text-slate-500 mb-3 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" /> Try these queries
              </p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_QUERIES.map((q) => (
                  <button
                    key={q}
                    onClick={() => { setQuery(q); handleSearch(q) }}
                    className="text-xs bg-slate-800/80 hover:bg-slate-700 border border-slate-700/50 text-slate-300 hover:text-white px-3 py-2 rounded-lg transition-all duration-200 text-left"
                  >
                    {q.length > 60 ? q.slice(0, 60) + '…' : q}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results Area */}
      <AnimatePresence>
        {hasSearched && (
          <motion.div
            className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {/* Agent Thinking Panel */}
            <div className="lg:col-span-1">
              <AgentThinkingPanel steps={agentSteps} isStreaming={isSearching} />
            </div>

            {/* Results */}
            <div className="lg:col-span-2 space-y-4">
              {isSearching && results.length === 0 && (
                <div className="glass-card p-8 text-center">
                  <div className="w-12 h-12 border-2 border-medmap-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                  <p className="text-slate-400">Agent is reasoning over 10,000 records…</p>
                </div>
              )}

              {results.length > 0 && (
                <>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-white">
                      {results.length} facilities found
                    </h2>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> ranked by trust · distance
                    </span>
                  </div>
                  {results.map((hospital, i) => (
                    <motion.div
                      key={hospital.id || i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                    >
                      <HospitalCard hospital={hospital} rank={i + 1} />
                    </motion.div>
                  ))}
                </>
              )}

              {!isSearching && hasSearched && results.length === 0 && agentSteps.length > 0 && (
                <div className="glass-card p-8 text-center">
                  <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
                  <p className="text-slate-300 font-medium">No facilities found matching your query</p>
                  <p className="text-slate-500 text-sm mt-1">Try broadening your search criteria</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
