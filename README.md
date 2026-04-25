# MedMap — The Reasoning Layer for Indian Healthcare

> *"Find the care. Trust the data. Save the time."*

Built at the **World Bank Youth Summit Hackathon 2025** · Challenge 03: Serving A Nation · Powered by Databricks

---

## What is MedMap?

MedMap is an **Agentic Healthcare Intelligence System** that transforms 10,000 unstructured Indian hospital records into a verified, trust-scored, queryable medical map.

It doesn't just search — it **reasons**. It catches contradictions in facility claims, verifies them against real-world web evidence via Tavily, and tells you the truth about what a hospital can actually do.

### The Problem

In India, 70% of the population lives in rural areas where healthcare discovery is broken. Facilities claim capabilities they don't have. Families travel hours to find the wrong care. No system verifies the truth.

A family in rural Bihar travels 4 hours to a hospital claiming "Advanced Surgery." They arrive to find two general physicians and a basic kit. No anesthesiologist. The record wasn't lying — nobody had ever checked it.

**MedMap fixes that.**

---

## Features

| Feature | Description |
|---------|-------------|
| **Agentic Reasoning** | LangChain + Claude multi-step agent over 10,000 records |
| **Natural Language Queries** | "Find nearest ICU in Bihar with 24/7 emergency" |
| **Trust Scorer** | Rule-based contradiction detection (10 rules, 0–100 score) |
| **Tavily Verification** | Web search triggered for low-trust records (<50 score) |
| **Interactive Map** | Leaflet map of India, color-coded by trust tier |
| **Medical Desert Detection** | Districts with no ICU, dialysis, or surgery within 100km |
| **Policymaker Dashboard** | Aggregate gap analysis, specialty coverage, exportable CSV |
| **MLflow 3 Tracing** | Every agent step logged — full transparency |
| **Validator Agent** | Second agent cross-checks primary recommendations |

---

## Tech Stack

### Frontend
- **React + Vite** — Main framework
- **Tailwind CSS** — Styling (dark mode, glass cards)
- **Leaflet.js** — Interactive India map
- **Recharts** — Trust score gauges, bar charts, pie charts
- **Framer Motion** — Animations and transitions

### Backend
- **FastAPI** — Python API gateway
- **LangChain + Claude** — Agentic reasoning pipeline
- **Pydantic v2** — Structured data validation
- **PostgreSQL + PostGIS** — Structured hospital data + geospatial queries
- **Redis** — Response caching

### AI / LLM
- **Claude claude-3-5-sonnet-20241022** — Extraction, reasoning, trust scoring
- **Tavily API** — Real-time web verification
- **OpenAI text-embedding-3-small** — Record embeddings

### Databricks
- **Mosaic AI Vector Search** — Semantic retrieval over all 10k records
- **MLflow 3** — Agent observability and tracing
- **Unity Catalog** — Data governance
- **Databricks Serverless** — Processing compute

---

## Architecture

```
┌────────────────────────────────────────────────────────┐
│                  React Frontend                        │
│  Map Dashboard · Query Interface · Hospital Cards      │
│  Trust Score Badges · Agent Thinking Panel             │
└──────────────────────┬─────────────────────────────────┘
                       │
┌──────────────────────▼─────────────────────────────────┐
│                 FastAPI Backend                        │
│  /api/search  /api/hospitals  /api/dashboard           │
└────┬──────────────┬─────────────────┬──────────────────┘
     │              │                 │
┌────▼──────┐ ┌─────▼──────┐  ┌──────▼────────────────┐
│ Extraction│ │  Agentic   │  │   Trust Scoring        │
│ Pipeline  │ │  Reasoner  │  │   Engine               │
│           │ │            │  │                        │
│ Claude    │ │ LangChain  │  │ 10 contradiction rules │
│ Sonnet    │ │ + Claude   │  │ + Tavily verification  │
└────┬──────┘ └─────┬──────┘  └──────────────────────┬─┘
     │              │                                 │
┌────▼──────────────▼─────────────────────────────────▼─┐
│                    Data Layer                          │
│  Mosaic AI Vector Search    PostgreSQL / PostGIS       │
│  MLflow 3 Tracing           Redis Cache                │
└────────────────────────────────────────────────────────┘
```

---

## Trust Scoring System

### Contradiction Rules

| Claim | Missing Evidence | Score Impact |
|-------|-----------------|-------------|
| Advanced Surgery | No Anesthesiologist listed | −30 pts |
| ICU Available | No ventilators/monitors | −25 pts |
| 24/7 Emergency | No night staff mentioned | −20 pts |
| Neonatal Care | No NICU equipment | −25 pts |
| Oncology Dept | No oncologist in staff | −30 pts |
| NABH Accredited | No accreditation date | −15 pts |
| Cardiac Surgery | No cath lab listed | −25 pts |
| Dialysis | No nephrologist listed | −20 pts |

### Trust Tiers

| Score | Badge | Meaning |
|-------|-------|---------|
| 75–100 | 🟢 High Trust | Claims consistent with evidence |
| 40–74 | 🟡 Medium Trust | Minor inconsistencies — verify |
| 0–39 | 🔴 Low Trust | Contradictions found, Tavily triggered |

---

## Setup

### Prerequisites
- Docker + Docker Compose
- Node.js 20+
- Python 3.11+

### Quick Start

```bash
# 1. Clone the repo
git clone https://github.com/yourteam/medmap.git
cd medmap

# 2. Copy environment variables
cp .env.example .env
# Fill in your API keys in .env

# 3. Start everything with Docker
docker-compose up -d

# 4. Frontend runs at http://localhost:5173
# 5. Backend API at http://localhost:8000
# 6. API docs at http://localhost:8000/docs
```

### Local Development (No Docker)

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

### Run the Data Pipeline

```bash
# Upload dataset to Databricks DBFS, then run notebooks in order:
# databricks/notebooks/01_ingest.py
# databricks/notebooks/02_extract.py
# databricks/notebooks/03_embed_index.py
# databricks/notebooks/04_trust_score.py
```

---

## Project Structure

```
medmap/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── MapDashboard.jsx       # Leaflet India map
│   │   │   ├── HospitalCard.jsx       # Trust score + capabilities
│   │   │   ├── TrustScoreBadge.jsx    # Visual trust tier badge
│   │   │   ├── AgentThinkingPanel.jsx # Real-time reasoning display
│   │   │   └── SearchBar.jsx          # Natural language query input
│   │   ├── pages/
│   │   │   ├── Home.jsx               # Search + results
│   │   │   ├── Map.jsx                # Full-screen map
│   │   │   └── Dashboard.jsx          # Policymaker aggregate view
│   │   └── utils/api.js               # Backend API client
│   └── package.json
│
├── backend/
│   ├── main.py                        # FastAPI entry point
│   ├── config.py                      # Settings (pydantic-settings)
│   ├── agents/
│   │   ├── extractor.py               # Claude extraction agent
│   │   ├── reasoner.py                # LangChain multi-step agent
│   │   ├── trust_scorer.py            # Rule-based scoring engine
│   │   └── validator.py               # Validator agent (stretch)
│   ├── pipelines/
│   │   ├── ingest.py                  # Load + clean Excel data
│   │   └── embed.py                   # Generate + index embeddings
│   ├── tools/
│   │   ├── tavily_search.py           # Web verification
│   │   ├── vector_search.py           # Mosaic AI retrieval
│   │   └── db_query.py                # PostgreSQL structured queries
│   ├── routers/
│   │   ├── search.py                  # /api/search (+ streaming SSE)
│   │   ├── hospitals.py               # /api/hospitals
│   │   └── dashboard.py               # /api/dashboard
│   └── schemas/hospital.py            # Pydantic models
│
├── databricks/
│   ├── notebooks/
│   │   ├── 01_ingest.py               # Load Excel → Unity Catalog
│   │   ├── 02_extract.py              # Claude extraction pipeline
│   │   ├── 03_embed_index.py          # Embeddings → Vector Search
│   │   └── 04_trust_score.py          # Contradiction rules + Tavily
│   └── mlflow_config.py               # Agent tracing setup
│
├── data/                              # Place dataset here (gitignored)
├── docker-compose.yml
└── .env.example
```

---

## Demo Script

**Total: ~4 minutes**

1. **The Problem** — *"A family in Bihar travels 4 hours to a hospital claiming Advanced Surgery. No anesthesiologist. No ICU. The record wasn't lying — nobody checked it."*

2. **The Query** — Type: *"Find nearest facility in rural Bihar that can perform emergency appendectomy with full-time anesthesiologist"*. Watch the Agent Thinking Panel stream live reasoning steps.

3. **The Trust Score** — *"This hospital claimed Advanced Surgery but listed no anesthesiologist. Trust scorer flagged it. Tavily found no web evidence. Trust score: Red. We saved that family's trip."*

4. **The Map** — *"Zoom out. Every dot is a facility. Dark regions are medical deserts — districts with no ICU within 100km. This is what a health ministry needs to see."*

---

## Evaluation Criteria Addressed

| Criterion | Weight | Approach |
|-----------|--------|----------|
| Discovery & Verification | 35% | Full extraction + trust scoring + Tavily on all 10k records |
| IDP Innovation | 30% | LLM + rule-based hybrid, contradiction detection, confidence scoring |
| Social Impact | 25% | Medical desert mapping, policymaker dashboard |
| UX & Transparency | 10% | Agent thinking panel, trust breakdowns, map interface |

---

## Team

Built at the World Bank Youth Summit Hackathon 2025
Challenge 03: Serving A Nation — Powered by Databricks
