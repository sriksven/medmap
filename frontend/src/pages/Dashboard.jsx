import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, TrendingDown, AlertTriangle, Download, Map, Users } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, RadarChart, PolarGrid, PolarAngleAxis, Radar,
} from 'recharts'

const TRUST_DISTRIBUTION = [
  { name: 'High Trust', value: 6240, color: '#22c55e' },
  { name: 'Medium Trust', value: 2860, color: '#f59e0b' },
  { name: 'Low Trust', value: 900, color: '#ef4444' },
]

const DESERT_DISTRICTS = [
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

const SPECIALTY_GAPS = [
  { specialty: 'Dialysis', covered: 34, uncovered: 66 },
  { specialty: 'Oncology', covered: 21, uncovered: 79 },
  { specialty: 'Trauma', covered: 48, uncovered: 52 },
  { specialty: 'Neonatal ICU', covered: 42, uncovered: 58 },
  { specialty: 'Cardiac Surgery', covered: 19, uncovered: 81 },
  { specialty: 'Neurosurgery', covered: 15, uncovered: 85 },
]

const STATE_DATA = [
  { state: 'Bihar', total: 1240, high: 480, medium: 560, low: 200 },
  { state: 'UP', total: 2180, high: 980, medium: 940, low: 260 },
  { state: 'Rajasthan', total: 980, high: 520, medium: 340, low: 120 },
  { state: 'MP', total: 860, high: 430, medium: 320, low: 110 },
  { state: 'Maharashtra', total: 1420, high: 980, medium: 340, low: 100 },
  { state: 'Gujarat', total: 760, high: 560, medium: 160, low: 40 },
]

const GAP_COLORS = {
  Critical: 'text-red-400 bg-red-500/10 border-red-500/20',
  Severe: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
  High: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
}

const StatCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="glass-card p-5">
    <div className="flex items-center gap-3 mb-3">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="w-4.5 h-4.5" />
      </div>
      <span className="text-sm text-slate-400">{label}</span>
    </div>
    <div className="text-3xl font-bold font-mono text-white">{value}</div>
    {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
  </div>
)

export default function Dashboard() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-medmap-400" />
            Policymaker Intelligence Dashboard
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Aggregate healthcare gap analysis across India · 10,000 facilities
          </p>
        </div>
        <button className="btn-ghost flex items-center gap-2 text-sm">
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </motion.div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Map} label="Medical Deserts" value="847" sub="Districts with critical gaps" color="bg-red-500/20 text-red-400" />
        <StatCard icon={AlertTriangle} label="Low Trust Records" value="900" sub="Flagged for verification" color="bg-amber-500/20 text-amber-400" />
        <StatCard icon={Users} label="Population at Risk" value="142M+" sub="In underserved districts" color="bg-violet-500/20 text-violet-400" />
        <StatCard icon={TrendingDown} label="Districts: No ICU" value="312" sub="Within 100km radius" color="bg-red-500/20 text-red-400" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trust Distribution Pie */}
        <div className="glass-card p-5">
          <h3 className="font-semibold text-white mb-4 text-sm">Trust Score Distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={TRUST_DISTRIBUTION}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={3}
                dataKey="value"
              >
                {TRUST_DISTRIBUTION.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                labelStyle={{ color: '#94a3b8' }}
                itemStyle={{ color: '#e2e8f0' }}
              />
              <Legend
                formatter={(val) => <span className="text-slate-400 text-xs">{val}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Specialty Coverage */}
        <div className="glass-card p-5 lg:col-span-2">
          <h3 className="font-semibold text-white mb-4 text-sm">Specialty Coverage Gap (% Districts Covered)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={SPECIALTY_GAPS} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} domain={[0, 100]} />
              <YAxis type="category" dataKey="specialty" tick={{ fill: '#94a3b8', fontSize: 11 }} width={90} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
                itemStyle={{ color: '#e2e8f0' }}
              />
              <Bar dataKey="covered" stackId="a" fill="#22c55e" name="Covered %" radius={[0, 0, 0, 0]} />
              <Bar dataKey="uncovered" stackId="a" fill="#ef444440" name="Gap %" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* State Breakdown */}
      <div className="glass-card p-5">
        <h3 className="font-semibold text-white mb-4 text-sm">Facility Trust Score by State</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={STATE_DATA} margin={{ top: 0, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="state" tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
            <Tooltip
              contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8 }}
              itemStyle={{ color: '#e2e8f0' }}
            />
            <Legend formatter={(val) => <span className="text-slate-400 text-xs capitalize">{val}</span>} />
            <Bar dataKey="high" name="High Trust" fill="#22c55e" stackId="a" />
            <Bar dataKey="medium" name="Medium Trust" fill="#f59e0b" stackId="a" />
            <Bar dataKey="low" name="Low Trust" fill="#ef4444" stackId="a" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Most Underserved Districts */}
      <div className="glass-card p-5">
        <h3 className="font-semibold text-white mb-4 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          Top 10 Most Underserved Districts
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 text-xs uppercase tracking-wider border-b border-slate-800">
                <th className="pb-3 pr-4">#</th>
                <th className="pb-3 pr-4">District</th>
                <th className="pb-3 pr-4">Population</th>
                <th className="pb-3 pr-4">Facilities</th>
                <th className="pb-3">Gap Severity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {DESERT_DISTRICTS.map((row, i) => (
                <tr key={row.district} className="text-slate-300 hover:bg-slate-800/30 transition-colors">
                  <td className="py-3 pr-4 text-slate-500 font-mono text-xs">{i + 1}</td>
                  <td className="py-3 pr-4 font-medium">{row.district}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-400">{row.pop.toLocaleString()}</td>
                  <td className="py-3 pr-4 font-mono text-xs">{row.facilities}</td>
                  <td className="py-3">
                    <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${GAP_COLORS[row.gap]}`}>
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
