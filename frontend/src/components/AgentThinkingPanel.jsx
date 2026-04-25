import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, Search, Database, Globe, BarChart2, Loader2, List } from 'lucide-react'

const STEP_ICONS = {
  query_parse: Search,
  vector_search: Database,
  filter: BarChart2,
  trust_score: BarChart2,
  tavily: Globe,
  rank: CheckCircle,
  complete: CheckCircle,
  error: List,
}

const STEP_STYLES = {
  query_parse:   'text-slate-700 bg-gray-50 border-gray-200',
  vector_search: 'text-blue-700 bg-blue-50 border-blue-200',
  filter:        'text-medmap-700 bg-medmap-50 border-medmap-200',
  trust_score:   'text-amber-700 bg-amber-50 border-amber-200',
  tavily:        'text-emerald-700 bg-emerald-50 border-emerald-200',
  rank:          'text-slate-600 bg-gray-50 border-gray-200',
  complete:      'text-emerald-700 bg-emerald-50 border-emerald-200',
  error:         'text-red-700 bg-red-50 border-red-200',
}

export default function AgentThinkingPanel({ steps, isStreaming }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [steps])

  if (steps.length === 0 && !isStreaming) {
    return (
      <div className="card p-5 h-fit">
        <div className="flex items-center gap-2 mb-4">
          <List className="w-4 h-4 text-slate-400" />
          <h3 className="font-semibold text-slate-700 text-sm">Query Steps</h3>
        </div>
        <div className="text-center py-8 text-slate-400">
          <List className="w-8 h-8 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Search steps will appear here when you run a query.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="card overflow-hidden h-fit max-h-[70vh] flex flex-col">
      <div className="flex items-center gap-2 p-4 border-b border-gray-100 flex-shrink-0">
        <div className={`w-2 h-2 rounded-full ${isStreaming ? 'bg-medmap-500 animate-pulse' : 'bg-emerald-500'}`} />
        <List className="w-4 h-4 text-slate-400" />
        <h3 className="font-semibold text-slate-700 text-sm">Query Steps</h3>
        {isStreaming && (
          <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin ml-auto" />
        )}
      </div>

      <div className="overflow-y-auto flex-1 p-4 space-y-2">
        <AnimatePresence>
          {steps.map((step, i) => {
            const Icon = STEP_ICONS[step.type] || List
            const styleClass = STEP_STYLES[step.type] || STEP_STYLES.rank

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className={`flex items-start gap-2.5 text-xs rounded-lg px-3 py-2.5 border ${styleClass}`}
              >
                <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5">
                  <span className="font-mono text-gray-400">{String(i + 1).padStart(2, '0')}</span>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium mb-0.5">{step.title || step.type?.replace(/_/g, ' ')}</div>
                  {step.message && (
                    <div className="text-slate-500 leading-relaxed">{step.message}</div>
                  )}
                  {step.count !== undefined && (
                    <div className="font-mono text-slate-600 mt-0.5">{step.count} records</div>
                  )}
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>

        {isStreaming && (
          <div className="flex items-center gap-2 text-xs text-slate-400 px-3 py-2">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span className="cursor-blink">Processing</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  )
}
