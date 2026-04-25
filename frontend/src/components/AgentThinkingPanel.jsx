import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Brain, CheckCircle, Search, Database, Globe, BarChart2, Loader2 } from 'lucide-react'

const STEP_ICONS = {
  query_parse: Brain,
  vector_search: Database,
  filter: BarChart2,
  trust_score: BarChart2,
  tavily: Globe,
  rank: CheckCircle,
  complete: CheckCircle,
  error: Search,
}

const STEP_COLORS = {
  query_parse: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  vector_search: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  filter: 'text-medmap-400 bg-medmap-500/10 border-medmap-500/20',
  trust_score: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  tavily: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  rank: 'text-slate-300 bg-slate-700/30 border-slate-700/30',
  complete: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  error: 'text-red-400 bg-red-500/10 border-red-500/20',
}

export default function AgentThinkingPanel({ steps, isStreaming }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [steps])

  if (steps.length === 0 && !isStreaming) {
    return (
      <div className="glass-card p-5 h-fit">
        <div className="flex items-center gap-2 mb-4">
          <Brain className="w-4 h-4 text-violet-400" />
          <h3 className="font-semibold text-white text-sm">Agent Reasoning</h3>
        </div>
        <div className="text-center py-8 text-slate-500">
          <Brain className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">Agent thinking will appear here as it reasons over the data</p>
        </div>
      </div>
    )
  }

  return (
    <div className="glass-card overflow-hidden h-fit max-h-[70vh] flex flex-col">
      <div className="flex items-center gap-2 p-4 border-b border-slate-800/50 flex-shrink-0">
        <div className={`w-2 h-2 rounded-full ${isStreaming ? 'bg-medmap-400 animate-pulse' : 'bg-emerald-400'}`} />
        <Brain className="w-4 h-4 text-violet-400" />
        <h3 className="font-semibold text-white text-sm">Agent Reasoning</h3>
        {isStreaming && (
          <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin ml-auto" />
        )}
      </div>

      <div className="overflow-y-auto flex-1 p-4 space-y-2.5">
        <AnimatePresence>
          {steps.map((step, i) => {
            const Icon = STEP_ICONS[step.type] || Brain
            const colorClass = STEP_COLORS[step.type] || STEP_COLORS.rank

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3 }}
                className={`flex items-start gap-2.5 text-xs rounded-lg px-3 py-2.5 border ${colorClass}`}
              >
                <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5">
                  <span className="font-mono text-slate-600">{String(i + 1).padStart(2, '0')}</span>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium mb-0.5">{step.title || step.type?.replace(/_/g, ' ')}</div>
                  {step.message && (
                    <div className="text-slate-400 leading-relaxed">{step.message}</div>
                  )}
                  {step.count !== undefined && (
                    <div className="font-mono text-slate-300 mt-0.5">{step.count} records</div>
                  )}
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>

        {isStreaming && (
          <div className="flex items-center gap-2 text-xs text-slate-500 px-3 py-2">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span className="cursor-blink">Reasoning</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  )
}
