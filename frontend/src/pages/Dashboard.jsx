import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, TrendingDown, AlertTriangle, Download, Map, Users, RefreshCw } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { getDashboardStats } from '../utils/api'

const FALLBACK_TRUST = [
  { name: 'High Trust', value: 6240, color: '#22c55e' },
  { name: 'Medium Trust', value: 2860, color: '#f59e0b' },
  { name: 'Low Trust', value: 900, color: '#ef4444' },
]

const FALLBACK_DESERTS = [
  { district: 'Sheohar, Bihar', pop: 656916, facilities: 1, gap: 'Critical' },
  { district: 'Pratapgarh, Rajasthan', pop: 868231, facilities: 2, gap: 'Critical' },
  { district: 'Arwal, Bihar', pop: 700843, facilities: 1, gap: 'Critical' },
  { district: 'Kaimur, Bihar', pop: 1626900, facilities: 3, gap: 'Severe' },
  { district: 'Shrawasti, UP', pop: 1117361, facilities: 2, gap: 'Severe' },
  { district: 'Balrampur, UP', pop: 1681513, facilities: 4, gap: 'Severe' },
  { district: 'Sitamarhi, Bihar', pop: 3419622, facilities: 7, gap: 'High' },
  { district: 'Khagaria, Bihar', pop: 1657599, facilities: 4, gap: 'High' },
  { district: 'Supaul, Bihar', pop: 2228397, facilities: 5, gap: 'High' },
  { district: 'Bahraich, UP', pop: 3487731, facilities: 9, gap: 'High' },
]

const FALLBACK_SPECIALTY = [
  { specialty: 'Dialysis', covered: 34, uncovered: 66 },
  { specialty: 'Oncology', covered: 21, uncovered: 79 },
  { specialty: 'Trauma', covered: 48, uncovered: 52 },
  { specialty: 'Neonatal ICU', covered: 42, uncovered: 58 },
  { specialty: 'Cardiac Surgery', covered: 19, uncovered: 81 },
  { specialty: 'Neurosurgery', covered: 15, uncovered: 85 },
]

const FALLBACK_STATES = [
  { state: 'Bihar', total: 1240, high: 480, medium: 560, low: 200 },
  { state: 'UP', total: 2180, high: 980, medium: 940, low: 260 },
  { state: 'Rajasthan', total: 980, high: 520, medium: 340, low: 120 },
  { state: 'MP', total: 860, high: 430, medium: 320, low: 110 },
  { state: 'Maharashtra', total: 1420, high: 980, medium: 340, low: 100 },
  { state: 'Gujarat', total: 760, high: 560, medium: 160, low: 40 },
]

const GAP_COLORS = {
  Critical: 'text-red-700 bg-red-50 border-red-200',
  Severe: 'text-orange-700 bg-orange-50 border-orange-200',
  High: 'text-amber-700 bg-amber-50 border-amber-200',
}

const CHART_TOOLTIP = {
  contentStyle: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' },
  labelStyle: { color: '#475569' },
  itemStyle: { color: '#1e293b' },
}

const StatCard = ({ icon: Icon, label, value, sub, iconBg, iconColor }) => (
  <div className="card p-5">
    <div className="flex items-center gap-3 mb-3">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconBg}`}>
        <Icon className={`w-4 h-4 ${iconColor}`} />
      </div>
      <span className="text-sm text-slate-500">{label}</span>
    </div>
    <div className="text-3xl font-bold font-mono text-slate-900">{value}</div>
    {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
  </div>
)

function formatPop(n) {
  if (!n) return '-'
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`
  return n.toLocaleString()
}

function formatLarge(n) {
  if (!n) return '-'
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(0)}M+`
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`
  return n.toString()
}

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [liveData, setLiveData] = useState(false)

  async function loadStats() {
    setLoading(true)
    const data = await getDashboardStats()
    if (data) {
      setStats(data)
      setLiveData(true)
    }
    setLoading(false)
  }

  useEffect(() => { loadStats() }, [])

  const trustDist = stats?.trust_distribution || FALLBACK_TRUST
  const stateData = stats?.state_data?.map(r => ({
    ...r,
    state: r.state?.length > 12 ? r.state.slice(0, 10) + '...' : r.state,
  })) || FALLBACK_STATES
  const specialtyGaps = stats?.specialty_gaps?.map(g => ({
    specialty: g.specialty, covered: g.covered, uncovered: g.uncovered,
  })) || FALLBACK_SPECIALTY
  const desertDistricts = stats?.desert_districts || FALLBACK_DESERTS
  const summary = stats?.summary || {}
  const totalFacilities = stats?.total_facilities || 10000

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-medmap-600" />
            Policy Intelligence Dashboard
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Healthcare gap analysis | {totalFacilities.toLocaleString()} facilities
            {liveData && <span className="ml-2 text-emerald-600 text-xs font-medium">Live data</span>}
            {!liveData && !loading && <span className="ml-2 text-amber-600 text-xs font-medium">Demo data</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadStats}
            disabled={loading}
            className="btn-ghost flex items-center gap-2 text-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <button className="btn-ghost flex items-center gap-2 text-sm">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </motion.div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Map}
          label="Medical Deserts"
          value={summary.medical_deserts ?? 847}
          sub="Districts with critical gaps"
          iconBg="bg-red-50"
          iconColor="text-red-500"
        />
        <StatCard
          icon={AlertTriangle}
          label="Low Trust Records"
          value={(summary.low_trust_records ?? trustDist.find(t => t.name === 'Low Trust')?.value ?? 900).toLocaleString()}
          sub="Flagged for verification"
          iconBg="bg-amber-50"
          iconColor="text-amber-500"
        />
        <StatCard
          icon={Users}
          label="Population at Risk"
          value={formatLarge(summary.population_at_risk ?? 142000000)}
          sub="In underserved districts"
          iconBg="bg-blue-50"
          iconColor="text-blue-500"
        />
        <StatCard
          icon={TrendingDown}
          label="Low-Trust Facilities"
          value={(summary.districts_no_icu ?? 312).toLocaleString()}
          sub="Score below threshold"
          iconBg="bg-red-50"
          iconColor="text-red-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trust Distribution Pie */}
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900 mb-4 text-sm">Trust Score Distribution</h3>
          {loading ? (
            <div className="flex items-center justify-center h-[220px]">
              <div className="w-8 h-8 border-2 border-medmap-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={trustDist}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {trustDist.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip {...CHART_TOOLTIP} />
                <Legend formatter={(val) => <span className="text-slate-500 text-xs">{val}</span>} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Specialty Coverage */}
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-semibold text-slate-900 mb-4 text-sm">Specialty Coverage Gap (% Facilities)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={specialtyGaps} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 100]} />
              <YAxis type="category" dataKey="specialty" tick={{ fill: '#64748b', fontSize: 11 }} width={95} />
              <Tooltip {...CHART_TOOLTIP} />
              <Bar dataKey="covered" stackId="a" fill="#22c55e" name="Covered %" />
              <Bar dataKey="uncovered" stackId="a" fill="#fca5a5" name="Gap %" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* State Breakdown */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 mb-4 text-sm">Facility Trust Score by State</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={stateData} margin={{ top: 0, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="state" tick={{ fill: '#64748b', fontSize: 12 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <Tooltip {...CHART_TOOLTIP} />
            <Legend formatter={(val) => <span className="text-slate-500 text-xs capitalize">{val}</span>} />
            <Bar dataKey="high" name="High Trust" fill="#22c55e" stackId="a" />
            <Bar dataKey="medium" name="Medium Trust" fill="#f59e0b" stackId="a" />
            <Bar dataKey="low" name="Low Trust" fill="#ef4444" stackId="a" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Most Underserved Districts */}
      <div className="card p-5">
        <h3 className="font-semibold text-slate-900 mb-4 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" />
          Top 10 Most Underserved Districts
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 text-xs uppercase tracking-wider border-b border-gray-100">
                <th className="pb-3 pr-4">#</th>
                <th className="pb-3 pr-4">District</th>
                <th className="pb-3 pr-4">Population</th>
                <th className="pb-3 pr-4">Facilities</th>
                <th className="pb-3">Gap Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {desertDistricts.map((row, i) => (
                <tr key={row.district} className="text-slate-700 hover:bg-gray-50 transition-colors">
                  <td className="py-3 pr-4 text-slate-400 font-mono text-xs">{i + 1}</td>
                  <td className="py-3 pr-4 font-medium">{row.district}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-500">{formatPop(row.pop)}</td>
                  <td className="py-3 pr-4 font-mono text-xs">{row.facilities}</td>
                  <td className="py-3">
                    <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${GAP_COLORS[row.gap] || GAP_COLORS.High}`}>
                      {row.gap}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
