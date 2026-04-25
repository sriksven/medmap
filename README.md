# MedMap - Agentic Healthcare Intelligence for India

> AI-powered search and trust scoring for 10,000 Indian medical facility records.  
> Built for the Virtue Foundation × Databricks Hackathon.

## System Architecture

```
VF Dataset (10k XLSX)
        │
        ▼
┌─────────────────────────────────────────────────────────────────┐
│  Ingestion Pipeline                                             │
│  pipelines/ingest.py ──► Claude extraction (optional)          │
│                     ──► IPHS trust scoring (always)            │
│                     ──► PIN → lat/lng geocoding                │
│                     ──► PostgreSQL / SQLite                     │
└─────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────┐
│  FastAPI Backend  (backend/main.py)                            │
│                                                                 │
│  POST /api/search      Search agent (keyword + trust + Tavily) │
│  GET  /api/hospitals   Map data (filtered, geocoded)           │
│  GET  /api/dashboard/stats   Aggregate policy metrics          │
└─────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────┐
│  React Frontend  (frontend/)                                    │
│  /           Agentic search + AgentThinkingPanel               │
│  /map        Leaflet map with trust-colored markers            │
│  /dashboard  Policymaker charts + underserved districts        │
└─────────────────────────────────────────────────────────────────┘
```

## Quick Start

### 1. Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Configure (copy example and fill in keys)
cp .env.example .env

# Seed with synthetic data (no Excel file needed for dev)
python3 -m pipelines.seed_data --count 2000

# OR ingest the real VF dataset
python3 -m pipelines.ingest --file /path/to/VF_Hackathon_Dataset_India_Large.xlsx

# Start API server
uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### 3. Environment Variables

```bash
# backend/.env
ANTHROPIC_API_KEY=sk-ant-...   # for LLM extraction (optional)
TAVILY_API_KEY=tvly-...         # for web verification of low-trust records
DATABASE_URL=sqlite:///./medmap.db   # or postgresql://...
```

```bash
# frontend/.env
VITE_USE_MOCK=false             # use real backend (Vite proxy handles /api → :8000)
```

## Data Sources

| Source | What it provides | How integrated |
|--------|-----------------|----------------|
| **VF Dataset** | 10,000 Indian facility records (raw text) | `pipelines/ingest.py` → extracted + scored → DB |
| **IPHS Standards** | Minimum standards for PHC/CHC/District hospitals | `agents/trust_scorer.py` - 10 contradiction rules |
| **PIN Code geocoder** | State-based lat/lng assignment | `tools/geocoder.py` → Nominatim fallback |
| **Tavily** | Web verification for low-trust records (<50 score) | `tools/tavily_tool.py` → triggered during search |
| **OpenStreetMap** | Map tile rendering | Leaflet in `MapDashboard.jsx` |
| **NFHS-5 / Census** | District population for desert analysis | Hardcoded known populations in `routers/dashboard.py` |

## Ingesting the VF Excel Dataset

The `ingest.py` pipeline handles any column naming convention:

```bash
# Fast path: column-based parsing (no Claude, ~1 min for 10k rows)
python3 -m pipelines.ingest --file VF_Hackathon_Dataset_India_Large.xlsx

# High-accuracy path: Claude extraction + IPHS scoring (~45-60 min)
python3 -m pipelines.ingest --file VF_Hackathon_Dataset_India_Large.xlsx --llm-extract

# Test with first 100 rows
python3 -m pipelines.ingest --file dataset.xlsx --limit 100

# Clear and re-ingest
python3 -m pipelines.ingest --file dataset.xlsx --clear
```

Column name mapping (case-insensitive, tries multiple variants):
- Hospital name: `Hospital Name`, `Name`, `Facility Name`, `HospitalName`
- State: `State`, `state`
- Beds: `Beds`, `Bed Count`, `Total Beds`, `No. of Beds`
- ICU: `ICU`, `ICU Available`, `ICU_Available`
- And many more - see `pipelines/ingest.py:_parse_row_directly()`

## Trust Scoring (IPHS-based)

Every facility is scored 0-100 based on internal contradiction detection:

| Rule | Penalty |
|------|---------|
| Claims Surgery but no Anesthesiologist listed | -30 |
| Claims ICU but no ventilators specified | -25 |
| Claims Neonatal Care but no NICU equipment | -25 |
| Claims Oncology but no Oncologist listed | -30 |
| Claims Cardiac Surgery but no Cath Lab | -25 |
| Claims 24/7 Emergency but no night staff | -20 |
| Claims Dialysis but no Nephrologist | -20 |
| Claims Surgery but no Operation Theatre | -20 |
| Claims NABH Accreditation but no date | -15 |
| Claims 200+ beds but no ICU | -15 |

Bonus: +5 for verified accreditation + date, +3 for high extraction confidence.

**Tier mapping:** High (75+) | Medium (40-74) | Low (<40)

## Search Agent Pipeline

```
Query: "ICU facilities with dialysis in Bihar near AIIMS"
    │
    ├─ 1. parse_query()     → {state: "Bihar", specialty: "icu", accreditation: None}
    ├─ 2. DB filter         → 188 candidates matching Bihar
    ├─ 3. Capability filter → 47 with ICU=True
    ├─ 4. Trust sort        → ranked by score
    ├─ 5. Tavily verify     → triggered for records with score <50
    └─ 6. Distance rank     → trust × 0.7 + distance_bonus × 0.3
```

Each step is returned as `agent_steps[]` in the JSON response, which the frontend animates in the AgentThinkingPanel.

## API Reference

### `POST /api/search`
```json
{
  "query": "ICU hospitals in Bihar",
  "max_results": 10,
  "lat": 25.6, "lng": 85.1,
  "min_trust_score": 40
}
```
Returns `{results: [...], total: N, agent_steps: [...]}`.

### `GET /api/hospitals`
Query params: `state`, `district`, `trust_tier` (high/medium/low), `min_trust`, `specialty`, `lat`, `lng`, `limit`, `offset`

### `GET /api/dashboard/stats`
Returns trust distribution, state breakdown, specialty coverage gaps, underserved districts.

### `GET /api/dashboard/deserts`
Returns lat/lng points for low-trust facility heatmap overlay.

## Project Structure

```
medmap/
├── backend/
│   ├── agents/
│   │   ├── extractor.py      # Claude LLM extraction
│   │   ├── search_agent.py   # Main search pipeline
│   │   └── trust_scorer.py   # IPHS contradiction rules
│   ├── pipelines/
│   │   ├── ingest.py         # Excel ingestion (VF dataset)
│   │   └── seed_data.py      # Synthetic data generator
│   ├── routers/
│   │   ├── search.py         # POST /search
│   │   ├── hospitals.py      # GET /hospitals
│   │   └── dashboard.py      # GET /dashboard/stats
│   ├── schemas/
│   │   └── hospital.py       # Pydantic models
│   ├── tools/
│   │   ├── tavily_tool.py    # Web verification
│   │   └── geocoder.py       # PIN → lat/lng
│   ├── config.py
│   ├── database.py           # SQLAlchemy setup
│   ├── models.py             # Hospital ORM model
│   └── main.py               # FastAPI app
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── AgentThinkingPanel.jsx  # Animated reasoning steps
    │   │   ├── HospitalCard.jsx
    │   │   ├── MapDashboard.jsx        # Leaflet map (real API)
    │   │   └── TrustScoreBadge.jsx
    │   ├── pages/
    │   │   ├── Home.jsx      # Agentic search
    │   │   ├── Map.jsx       # Trust-colored hospital map
    │   │   └── Dashboard.jsx # Policymaker analytics
    │   └── utils/
    │       └── api.js        # Axios client + mock fallback
    └── package.json
```
