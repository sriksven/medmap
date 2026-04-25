import { useEffect, useRef, useState } from 'react'
import { getHospitals } from '../utils/api'

const getTrustColor = (score) => {
  if (score >= 75) return '#22c55e'
  if (score >= 40) return '#f59e0b'
  return '#ef4444'
}

const SPECIALTY_TO_CAP = {
  ICU: 'icu',
  Surgery: 'surgery',
  Emergency: 'emergency_24h',
  Dialysis: 'dialysis',
  Oncology: 'oncology',
  NICU: 'nicu',
  Trauma: 'trauma',
}

export default function MapDashboard({ trustFilter, specialtyFilter, showDeserts, onSelectHospital }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const markersRef = useRef([])
  const desertLayerRef = useRef(null)
  const [mapReady, setMapReady] = useState(false)
  const [hospitals, setHospitals] = useState([])
  const [loading, setLoading] = useState(true)

  // Fetch hospital data from API
  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const filters = {}
        if (trustFilter === 'High Trust') filters.trust_tier = 'high'
        else if (trustFilter === 'Medium Trust') filters.trust_tier = 'medium'
        else if (trustFilter === 'Low Trust') filters.trust_tier = 'low'

        if (specialtyFilter && specialtyFilter !== 'All Specialties') {
          filters.specialty = specialtyFilter
        }

        const data = await getHospitals({ ...filters, limit: 1000 })
        setHospitals(data.hospitals || data)
      } catch (err) {
        console.error('Failed to load hospitals:', err)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [trustFilter, specialtyFilter])

  // Initialise Leaflet once
  useEffect(() => {
    if (typeof window === 'undefined' || mapInstance.current) return

    import('leaflet').then((L) => {
      const map = L.map(mapRef.current, {
        center: [22.5, 82.0],
        zoom: 5,
        zoomControl: true,
      })

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map)

      mapInstance.current = map
      setMapReady(true)
    })

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
    }
  }, [])

  // Re-render markers when data or filters change
  useEffect(() => {
    if (!mapReady || !mapInstance.current) return

    import('leaflet').then((L) => {
      // Clear existing markers
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []

      if (desertLayerRef.current) {
        desertLayerRef.current.forEach((c) => c.remove())
        desertLayerRef.current = null
      }

      // Filter hospitals in-memory
      const capKey = SPECIALTY_TO_CAP[specialtyFilter]
      const filtered = hospitals.filter((h) => {
        if (!h.lat && !h.latitude) return false

        if (trustFilter === 'High Trust' && h.trust_score < 75) return false
        if (trustFilter === 'Medium Trust' && (h.trust_score < 40 || h.trust_score >= 75)) return false
        if (trustFilter === 'Low Trust' && h.trust_score >= 40) return false

        if (capKey) {
          const caps = h.capabilities_map || h.capabilities || {}
          // capabilities_map is {key: bool}, capabilities (list) is string array
          if (typeof caps === 'object' && !Array.isArray(caps)) {
            if (!caps[capKey]) return false
          } else if (Array.isArray(caps)) {
            if (!caps.includes(specialtyFilter)) return false
          }
        }

        return true
      })

      filtered.forEach((hospital) => {
        const lat = hospital.lat ?? hospital.latitude
        const lng = hospital.lng ?? hospital.longitude
        if (!lat || !lng) return

        const color = getTrustColor(hospital.trust_score)
        const icon = L.divIcon({
          className: '',
          html: `<div style="
            width: 12px; height: 12px; border-radius: 50%;
            background: ${color}; border: 2px solid rgba(255,255,255,0.6);
            box-shadow: 0 0 8px ${color}80, 0 2px 4px rgba(0,0,0,0.5);
            cursor: pointer;
          "></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        })

        const capList = Array.isArray(hospital.capabilities)
          ? hospital.capabilities
          : Object.entries(hospital.capabilities_map || hospital.capabilities || {})
              .filter(([, v]) => v === true)
              .map(([k]) => k)

        const marker = L.marker([lat, lng], { icon })
          .addTo(mapInstance.current)
          .on('click', () => onSelectHospital({
            ...hospital,
            capabilities: capList,
          }))
          .bindTooltip(`${hospital.name} - ${hospital.trust_score}`, { direction: 'top', offset: [0, -8] })

        markersRef.current.push(marker)
      })

      // Desert overlay: heatmap circles for low-trust areas
      if (showDeserts) {
        const desertHospitals = hospitals.filter(h => h.trust_score < 40 && (h.lat || h.latitude) && (h.lng || h.longitude))
        const circles = desertHospitals.slice(0, 200).map((h) => {
          const lat = h.lat ?? h.latitude
          const lng = h.lng ?? h.longitude
          return L.circle([lat, lng], {
            radius: 25000,
            color: '#ef4444',
            fillColor: '#ef4444',
            fillOpacity: 0.08,
            weight: 0,
          }).addTo(mapInstance.current)
        })
        desertLayerRef.current = circles
      }
    })
  }, [mapReady, hospitals, trustFilter, specialtyFilter, showDeserts, onSelectHospital])

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="w-full h-full" />
      {(!mapReady || loading) && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="w-10 h-10 border-2 border-medmap-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-slate-500 text-sm">{loading ? 'Loading facility data...' : 'Loading map...'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
