import { useEffect, useRef, useState } from 'react'

// Mock hospital data for demo — replace with API call
const MOCK_HOSPITALS = [
  { id: 1, name: 'AIIMS Patna', lat: 25.612, lng: 85.158, trust_score: 92, city: 'Patna', state: 'Bihar', capabilities: ['ICU', 'Surgery', 'Emergency'] },
  { id: 2, name: 'Rajendra Memorial Hospital', lat: 25.595, lng: 85.134, trust_score: 71, city: 'Patna', state: 'Bihar', capabilities: ['ICU', 'Emergency'] },
  { id: 3, name: 'City Hospital Muzaffarpur', lat: 26.120, lng: 85.391, trust_score: 35, city: 'Muzaffarpur', state: 'Bihar', capabilities: ['Emergency'] },
  { id: 4, name: 'KGMU Lucknow', lat: 26.850, lng: 80.946, trust_score: 95, city: 'Lucknow', state: 'UP', capabilities: ['ICU', 'Surgery', 'Oncology', 'Emergency'] },
  { id: 5, name: 'District Hospital Bahraich', lat: 27.574, lng: 81.598, trust_score: 28, city: 'Bahraich', state: 'UP', capabilities: [] },
  { id: 6, name: 'SMS Hospital Jaipur', lat: 26.902, lng: 75.797, trust_score: 88, city: 'Jaipur', state: 'Rajasthan', capabilities: ['ICU', 'Surgery', 'Emergency'] },
  { id: 7, name: 'District Hospital Sheohar', lat: 26.519, lng: 85.294, trust_score: 18, city: 'Sheohar', state: 'Bihar', capabilities: [] },
  { id: 8, name: 'Apollo Hospitals Mumbai', lat: 19.076, lng: 72.877, trust_score: 97, city: 'Mumbai', state: 'Maharashtra', capabilities: ['ICU', 'Surgery', 'Oncology', 'Dialysis', 'Emergency'] },
  { id: 9, name: 'Government Medical College Nagpur', lat: 21.146, lng: 79.088, trust_score: 65, city: 'Nagpur', state: 'Maharashtra', capabilities: ['ICU', 'Surgery'] },
  { id: 10, name: 'Safdarjung Hospital Delhi', lat: 28.569, lng: 77.207, trust_score: 89, city: 'Delhi', state: 'Delhi', capabilities: ['ICU', 'Surgery', 'Trauma', 'Emergency'] },
]

const getTrustColor = (score) => {
  if (score >= 75) return '#22c55e'
  if (score >= 40) return '#f59e0b'
  return '#ef4444'
}

export default function MapDashboard({ trustFilter, specialtyFilter, showDeserts, onSelectHospital }) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const markersRef = useRef([])
  const [mapReady, setMapReady] = useState(false)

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

  useEffect(() => {
    if (!mapReady || !mapInstance.current) return

    import('leaflet').then((L) => {
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []

      const filtered = MOCK_HOSPITALS.filter((h) => {
        if (trustFilter === 'High Trust' && h.trust_score < 75) return false
        if (trustFilter === 'Medium Trust' && (h.trust_score < 40 || h.trust_score >= 75)) return false
        if (trustFilter === 'Low Trust' && h.trust_score >= 40) return false
        if (specialtyFilter !== 'All Specialties' && !h.capabilities.includes(specialtyFilter)) return false
        return true
      })

      filtered.forEach((hospital) => {
        const color = getTrustColor(hospital.trust_score)
        const icon = L.divIcon({
          className: '',
          html: `<div style="
            width: 14px; height: 14px; border-radius: 50%;
            background: ${color}; border: 2px solid rgba(255,255,255,0.6);
            box-shadow: 0 0 8px ${color}80, 0 2px 4px rgba(0,0,0,0.5);
            cursor: pointer;
          "></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        })

        const marker = L.marker([hospital.lat, hospital.lng], { icon })
          .addTo(mapInstance.current)
          .on('click', () => onSelectHospital(hospital))
          .bindTooltip(hospital.name, { direction: 'top', offset: [0, -8] })

        markersRef.current.push(marker)
      })
    })
  }, [mapReady, trustFilter, specialtyFilter, onSelectHospital])

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="w-full h-full" />
      {!mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950">
          <div className="text-center">
            <div className="w-10 h-10 border-2 border-medmap-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-slate-400 text-sm">Loading map…</p>
          </div>
        </div>
      )}
    </div>
  )
}
