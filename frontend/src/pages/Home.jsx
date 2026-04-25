import { useState, useRef } from 'react'
import { motion, AnimatePresence, useInView } from 'framer-motion'
import { MapPin, AlertTriangle, Database, ShieldCheck, Globe, ChevronRight, ArrowDown } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import HospitalCard from '../components/HospitalCard'
import AgentThinkingPanel from '../components/AgentThinkingPanel'
import { searchHospitals } from '../utils/api'

const EXAMPLE_QUERIES = [
  'Nearest facility in rural Bihar that can perform emergency appendectomy',
  'Districts in UP with no dialysis center within 50km',
  'ICU-capable hospitals in Rajasthan with 24/7 emergency and 10+ beds',
  'NABH-accredited hospitals in Maharashtra with oncology',
  'Emergency trauma centers near Patna with burn unit',
]

const STATS = [
  { label: 'Facilities Indexed', value: '10,000+' },
  { label: 'States Covered', value: '28' },
  { label: 'High Trust Records', value: '6,240' },
  { label: 'Medical Deserts Found', value: '847' },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Database,
    title: 'Structured Data Layer',
    body: 'Every hospital record is enriched, cross-referenced, and assigned a trust score based on source consistency.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Trust Scoring',
    body: 'Records are scored 0-100 based on data completeness, web verification, and cross-source agreement.',
  },
  {
    step: '03',
    icon: Globe,
    title: 'Natural Language Search',
    body: 'Describe what you need in plain language. The system parses your query and ranks facilities by relevance and trust.',
  },
]

function FadeInSection({ children, delay = 0 }) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export default function Home() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [agentSteps, setAgentSteps] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const searchRef = useRef(null)

  const handleSearch = async (q) => {
    const searchQuery = q || query
    if (!searchQuery.trim()) return

    setIsSearching(true)
    setHasSearched(true)
    setResults([])
    setAgentSteps([])

    setTimeout(() => {
      searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 100)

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

      {/* ── Hero ─────────────────────────────────────────── */}
      {!hasSearched && (
        <section className="relative px-4 pt-24 pb-16 text-center overflow-hidden">
          {/* Subtle background pattern */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 60% 10%, #e0f2fe 0%, transparent 55%), radial-gradient(circle at 10% 80%, #f0f9ff 0%, transparent 50%)',
            }}
          />

          <motion.div
            className="relative max-w-4xl mx-auto"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="inline-block bg-medmap-50 border border-medmap-200 text-medmap-700 text-xs font-semibold tracking-widest uppercase px-4 py-2 rounded-full mb-8">
              India Healthcare Intelligence
            </div>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold text-slate-900 mb-6 leading-[1.08] tracking-tight">
              Find the right facility,<br />
              <span className="text-medmap-600">fast and reliably.</span>
            </h1>

            <p className="text-slate-500 text-lg sm:text-xl max-w-2xl mx-auto mb-12 leading-relaxed">
              Search 10,000 hospital records across India. Every result is trust-scored and source-verified.
            </p>
          </motion.div>

          {/* Search */}
          <motion.div
            className="relative max-w-4xl mx-auto"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <SearchBar
              query={query}
              setQuery={setQuery}
              onSearch={handleSearch}
              isSearching={isSearching}
            />

            {/* Example queries */}
            <div className="mt-5">
              <p className="text-xs text-slate-400 mb-3">Try an example query</p>
              <div className="flex flex-wrap justify-center gap-2">
                {EXAMPLE_QUERIES.map((q) => (
                  <button
                    key={q}
                    onClick={() => { setQuery(q); handleSearch(q) }}
                    className="text-xs bg-gray-50 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg transition-all duration-150 text-left"
                  >
                    {q.length > 55 ? q.slice(0, 55) + '...' : q}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Scroll nudge */}
          <motion.div
            className="mt-16 flex justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            <div className="flex flex-col items-center gap-1.5 text-slate-300 text-xs">
              <span>Scroll to learn more</span>
              <motion.div
                animate={{ y: [0, 5, 0] }}
                transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
              >
                <ArrowDown className="w-4 h-4" />
              </motion.div>
            </div>
          </motion.div>
        </section>
      )}

      {/* ── Stats Bar ──────────────────────────────────────── */}
      {!hasSearched && (
        <section className="border-y border-gray-100 bg-gray-50 py-12 px-4">
          <div className="max-w-4xl mx-auto">
            <FadeInSection>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-8">
                {STATS.map((stat) => (
                  <div key={stat.label} className="text-center">
                    <div className="text-3xl font-bold text-slate-900 font-mono mb-1">{stat.value}</div>
                    <div className="text-sm text-slate-500">{stat.label}</div>
                  </div>
                ))}
              </div>
            </FadeInSection>
          </div>
        </section>
      )}

      {/* ── How it works ───────────────────────────────────── */}
      {!hasSearched && (
        <section className="py-24 px-4">
          <div className="max-w-5xl mx-auto">
            <FadeInSection>
              <div className="text-center mb-16">
                <p className="section-label mb-3">How it works</p>
                <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
                  Structured, verified, searchable.
                </h2>
                <p className="text-slate-500 mt-4 max-w-xl mx-auto">
                  Three layers working together to give you results you can act on.
                </p>
              </div>
            </FadeInSection>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {HOW_IT_WORKS.map((item, i) => (
                <FadeInSection key={item.step} delay={i * 0.1}>
                  <div className="card p-7 h-full group hover:border-medmap-200 hover:shadow-md transition-all duration-200">
                    <div className="flex items-start justify-between mb-5">
                      <div className="w-10 h-10 rounded-xl bg-medmap-50 border border-medmap-100 flex items-center justify-center group-hover:bg-medmap-100 transition-colors">
                        <item.icon className="w-5 h-5 text-medmap-600" />
                      </div>
                      <span className="font-mono text-2xl font-bold text-gray-100">{item.step}</span>
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-2 text-base">{item.title}</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">{item.body}</p>
                  </div>
                </FadeInSection>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Coverage banner ────────────────────────────────── */}
      {!hasSearched && (
        <section className="bg-medmap-600 py-16 px-4">
          <FadeInSection>
            <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
              <div>
                <h3 className="text-white font-bold text-2xl mb-2">
                  Covering all 28 states and 8 UTs.
                </h3>
                <p className="text-medmap-200 text-sm">
                  From district hospitals to tier-1 specialty centers.
                </p>
              </div>
              <button
                onClick={() => { document.documentElement.scrollTo({ top: 0, behavior: 'smooth' }) }}
                className="flex-shrink-0 flex items-center gap-2 bg-white text-medmap-700 font-semibold px-6 py-3 rounded-xl hover:bg-medmap-50 transition-colors text-sm shadow-sm"
              >
                Search now <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </FadeInSection>
        </section>
      )}

      {/* ── Search anchor + results ─────────────────────────── */}
      <div ref={searchRef}>
        {hasSearched && (
          <div className="px-4 pt-8">
            <div className="max-w-4xl mx-auto">
              <SearchBar
                query={query}
                setQuery={setQuery}
                onSearch={handleSearch}
                isSearching={isSearching}
              />
            </div>
          </div>
        )}

        <AnimatePresence>
          {hasSearched && (
            <motion.div
              className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {/* Query steps */}
              <div className="lg:col-span-1">
                <AgentThinkingPanel steps={agentSteps} isStreaming={isSearching} />
              </div>

              {/* Results */}
              <div className="lg:col-span-2 space-y-4">
                {isSearching && results.length === 0 && (
                  <div className="card p-8 text-center">
                    <div className="w-10 h-10 border-2 border-medmap-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-slate-500 text-sm">Searching across 10,000 records...</p>
                  </div>
                )}

                {results.length > 0 && (
                  <>
                    <div className="flex items-center justify-between py-1">
                      <h2 className="text-base font-semibold text-slate-900">
                        {results.length} facilities found
                      </h2>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> ranked by trust - distance
                      </span>
                    </div>
                    {results.map((hospital, i) => (
                      <motion.div
                        key={hospital.id || i}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.07 }}
                      >
                        <HospitalCard hospital={hospital} rank={i + 1} />
                      </motion.div>
                    ))}
                  </>
                )}

                {!isSearching && hasSearched && results.length === 0 && agentSteps.length > 0 && (
                  <div className="card p-8 text-center">
                    <AlertTriangle className="w-9 h-9 text-amber-400 mx-auto mb-3" />
                    <p className="text-slate-700 font-medium">No facilities matched your query</p>
                    <p className="text-slate-400 text-sm mt-1">Try broadening your search criteria</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
