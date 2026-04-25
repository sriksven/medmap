import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 120000,
})

// Mock streaming steps for demo — replace with real SSE from backend
const MOCK_STEPS = [
  { type: 'query_parse', title: 'Query Parsed', message: 'Decomposing query into sub-intents: location, specialty, availability' },
  { type: 'vector_search', title: 'Semantic Search', message: 'Searching Mosaic AI Vector Index across 10,000 records…', count: 10000 },
  { type: 'filter', title: 'Structured Filter', message: 'Applying location + specialty filters to candidates', count: 347 },
  { type: 'trust_score', title: 'Trust Scoring', message: 'Running contradiction detection on 47 shortlisted facilities' },
  { type: 'tavily', title: 'Web Verification', message: 'Triggering Tavily search for 8 low-trust records (<40 score)' },
  { type: 'rank', title: 'Final Ranking', message: 'Ranking by trust score × distance weight' },
  { type: 'complete', title: 'Results Ready', message: 'Returned top 5 facilities — agent trace logged to MLflow' },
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
    extraction_source: 'Record line 3: "AIIMS Patna — Central Govt. Institute, 1000 beds, ICU with 50 ventilators, 24/7 emergency, NABH accredited, full surgical suite with 4 anesthesiologists on roster"',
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
    extraction_source: 'Record line 47: "RMRI — 640 beds, state government hospital, surgery dept active, emergency 24/7, ICU 20 beds"',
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
    extraction_source: 'Record line 128: "NMCH — teaching hospital, 790 beds, ICU, emergency services, surgery dept"',
  },
]

export async function searchHospitals(query, onStep) {
  // In production: POST /api/search with streaming SSE
  // For demo: simulate streaming steps then return mock results
  if (import.meta.env.VITE_USE_MOCK === 'true' || !import.meta.env.VITE_API_URL) {
    return simulateSearch(query, onStep)
  }

  try {
    const response = await api.post('/search', { query })
    return response.data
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

export async function getHospitals(filters = {}) {
  const response = await api.get('/hospitals', { params: filters })
  return response.data
}

export async function getHospital(id) {
  const response = await api.get(`/hospitals/${id}`)
  return response.data
}

export async function getDashboardStats() {
  const response = await api.get('/dashboard/stats')
  return response.data
}
