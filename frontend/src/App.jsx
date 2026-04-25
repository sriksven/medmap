import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Map, Search, BarChart3, Activity, Heart } from 'lucide-react'
import Home from './pages/Home'
import MapPage from './pages/Map'
import Dashboard from './pages/Dashboard'

const navItems = [
  { to: '/', label: 'Search', icon: Search, exact: true },
  { to: '/map', label: 'Map', icon: Map },
  { to: '/dashboard', label: 'Policy View', icon: BarChart3 },
]

function Navbar() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <NavLink to="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-lg bg-medmap-600 flex items-center justify-center shadow-lg shadow-medmap-900/50">
            <Heart className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-xl text-white tracking-tight">
            Med<span className="text-medmap-400">Map</span>
          </span>
          <span className="text-xs text-slate-500 font-mono hidden sm:block ml-1">v0.1</span>
        </NavLink>

        <div className="flex items-center gap-1">
          {navItems.map(({ to, label, icon: Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-medmap-600/20 text-medmap-400 border border-medmap-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:block">{label}</span>
            </NavLink>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
            <Activity className="w-3 h-3 animate-pulse" />
            <span className="font-mono">10,000 records</span>
          </div>
        </div>
      </div>
    </nav>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950">
        <Navbar />
        <motion.main
          className="pt-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/dashboard" element={<Dashboard />} />
          </Routes>
        </motion.main>
      </div>
    </BrowserRouter>
  )
}
