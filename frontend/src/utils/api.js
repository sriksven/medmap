import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 120000,
})

// ── Mock data (used when VITE_USE_MOCK=true or API is unreachable) ────────────

const MOCK_STEPS = [
  { type: 'query_parse', title: 'Query Parsed', message: 'Decomposing query into sub-intents: location, specialty, availability' },
  { type: 'vector_search', title: 'Semantic Search', message: 'Searching facility index across 10,000 records...', count: 10000 },
  { type: 'filter', title: 'Structured Filter', message: 'Applying location + specialty filters to candidates', count: 347 },
  { type: 'trust_score', title: 'Trust Scoring', message: 'Running contradiction detection on 47 shortlisted facilities' },
  { type: 'tavily', title: 'Web Verification', message: 'Triggering Tavily search for 8 low-trust records (<40 score)' },
  { type: 'rank', title: 'Final Ranking', message: 'Ranking by trust score × distance weight' },
  { type: 'complete', title: 'Results Ready', message: 'Returned top 5 facilities - agent trace complete' },
]

const MOCK_RESULTS = [
  {
    id: 1,
    name: 'AIIMS Patna',
    city: 'Patna',
    state: 'Bihar',
    pin_code: '801507',
    trust_score: 92,
    distance_km: '12.4',
    accreditation: 'NABH',
    bed_count: 1000,
    tavily_verified: true,
    tavily_summary: 'Web search confirms AIIMS Patna is a premier central government institution with full surgical capabilities and 24/7 ICU. NABH accreditation verified via NHM portal.',
    capabilities: { icu: true, surgery: true, emergency_24h: true, dialysis: false, nicu: true, oncology: false, trauma: true, blood_bank: true },
    trust_flags: [],
    extraction_source: 'Record line 3: "AIIMS Patna - Central Govt. Institute, 1000 beds, ICU with 50 ventilators, 24/7 emergency, NABH accredited, full surgical suite with 4 anesthesiologists on roster"',
  },
  {
    id: 2,
    name: 'Rajendra Memorial Research Institute',
    city: 'Patna',
    state: 'Bihar',
    pin_code: '800007',
    trust_score: 71,
    distance_km: '15.1',
    accreditation: null,
    bed_count: 640,
    tavily_verified: false,
    tavily_summary: null,
    capabilities: { icu: true, surgery: true, emergency_24h: true, dialysis: false, nicu: false, oncology: false, trauma: false, blood_bank: true },
    trust_flags: ['Claims Advanced Surgery but no anesthesiologist listed in staff roster (-30 pts)'],
    extraction_source: 'Record line 47: "RMRI - 640 beds, state government hospital, surgery dept active, emergency 24/7, ICU 20 beds"',
  },
  {
    id: 3,
    name: 'Nalanda Medical College & Hospital',
    city: 'Patna',
    state: 'Bihar',
    pin_code: '800026',
    trust_score: 58,
    distance_km: '18.7',
    accreditation: null,
    bed_count: 790,
    tavily_verified: true,
    tavily_summary: 'Web search found partial evidence of surgical capability. No anesthesiologist listed in public records. Emergency dept confirmed operational per state health portal.',
    capabilities: { icu: true, surgery: null, emergency_24h: true, dialysis: false, nicu: false, oncology: false, trauma: false, blood_bank: false },
    trust_flags: ['Claims ICU but no ventilator count specified (-15 pts)', '24/7 Emergency claimed, night staff roster absent (-20 pts)'],
    extraction_source: 'Record line 128: "NMCH - teaching hospital, 790 beds, ICU, emergency services, surgery dept"',
  },
]

// ── Search ────────────────────────────────────────────────────────────────────

export async function searchHospitals(query, onStep) {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    return simulateSearch(query, onStep)
  }

  // Emit first step immediately for perceived responsiveness
  onStep({ type: 'query_parse', title: 'Query Parsed', message: `Searching for: "${query}"` })

  try {
    const response = await api.post('/search', { query, max_results: 10 })
    const data = response.data

    // Replay real agent steps from backend with small delays
    if (data.agent_steps?.length) {
      for (const step of data.agent_steps.slice(1)) {
        await new Promise((r) => setTimeout(r, 200))
        onStep(step)
      }
    }

    return { results: data.results || [], total: data.total || 0, query }
  } catch (err) {
    console.warn('API unavailable, falling back to mock:', err.message)
    return simulateSearch(query, onStep)
  }
}

async function simulateSearch(query, onStep) {
  const delays = [400, 700, 600, 900, 1100, 500, 400]
  for (let i = 0; i < MOCK_STEPS.length; i++) {
    await new Promise((r) => setTimeout(r, delays[i]))
    onStep(MOCK_STEPS[i])
  }
  return { results: MOCK_RESULTS, total: 3, query }
}

// ── Hospitals (map data) ───────────────────────────────────────────────────────

export async function getHospitals(filters = {}) {
  try {
    const response = await api.get('/hospitals', { params: filters })
    // Backend returns { results: [...], total: N }
    const data = response.data
    return { hospitals: data.results || data.hospitals || [], total: data.total || 0 }
  } catch (err) {
    console.warn('Hospitals API unavailable, using mock data:', err.message)
    return { hospitals: MOCK_MAP_HOSPITALS, total: MOCK_MAP_HOSPITALS.length }
  }
}

export async function getHospital(id) {
  const response = await api.get(`/hospitals/${id}`)
  return response.data
}

// ── Dashboard stats ───────────────────────────────────────────────────────────

export async function getDashboardStats() {
  try {
    const response = await api.get('/dashboard/stats')
    return response.data
  } catch (err) {
    console.warn('Dashboard API unavailable, using mock stats:', err.message)
    return null
  }
}

// ── Mock map data (fallback when API is down) ─────────────────────────────────

const MOCK_MAP_HOSPITALS = [
  { id: 1, name: 'AIIMS Patna', lat: 25.612, lng: 85.158, trust_score: 92, trust_tier: 'high', city: 'Patna', state: 'Bihar', capabilities: ['ICU', 'Surgery', 'Emergency'] },
  { id: 2, name: 'Rajendra Memorial Hospital', lat: 25.595, lng: 85.134, trust_score: 71, trust_tier: 'medium', city: 'Patna', state: 'Bihar', capabilities: ['ICU', 'Emergency'] },
  { id: 3, name: 'City Hospital Muzaffarpur', lat: 26.120, lng: 85.391, trust_score: 35, trust_tier: 'low', city: 'Muzaffarpur', state: 'Bihar', capabilities: ['Emergency'] },
  { id: 4, name: 'KGMU Lucknow', lat: 26.850, lng: 80.946, trust_score: 95, trust_tier: 'high', city: 'Lucknow', state: 'UP', capabilities: ['ICU', 'Surgery', 'Oncology', 'Emergency'] },
  { id: 5, name: 'District Hospital Bahraich', lat: 27.574, lng: 81.598, trust_score: 28, trust_tier: 'low', city: 'Bahraich', state: 'UP', capabilities: [] },
  { id: 6, name: 'SMS Hospital Jaipur', lat: 26.902, lng: 75.797, trust_score: 88, trust_tier: 'high', city: 'Jaipur', state: 'Rajasthan', capabilities: ['ICU', 'Surgery', 'Emergency'] },
  { id: 7, name: 'District Hospital Sheohar', lat: 26.519, lng: 85.294, trust_score: 18, trust_tier: 'low', city: 'Sheohar', state: 'Bihar', capabilities: [] },
  { id: 8, name: 'Apollo Hospitals Mumbai', lat: 19.076, lng: 72.877, trust_score: 97, trust_tier: 'high', city: 'Mumbai', state: 'Maharashtra', capabilities: ['ICU', 'Surgery', 'Oncology', 'Dialysis', 'Emergency'] },
  { id: 9, name: 'Government Medical College Nagpur', lat: 21.146, lng: 79.088, trust_score: 65, trust_tier: 'medium', city: 'Nagpur', state: 'Maharashtra', capabilities: ['ICU', 'Surgery'] },
  { id: 10, name: 'Safdarjung Hospital Delhi', lat: 28.569, lng: 77.207, trust_score: 89, trust_tier: 'high', city: 'Delhi', state: 'Delhi', capabilities: ['ICU', 'Surgery', 'Trauma', 'Emergency'] },
]
