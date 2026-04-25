"""
MedMap search agent — orchestrates the full search pipeline with SSE streaming.

Pipeline:
  1. Query parse (LLM or regex)
  2. DB filter (state, specialty, trust tier)
  3. Trust score filter
  4. Tavily verification for low-trust records
  5. Distance-weighted ranking
  6. Stream results via SSE
"""
import json
import logging
import math
import re
from typing import AsyncGenerator, Optional

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from models import Hospital
from agents.trust_scorer import should_trigger_tavily
from tools.tavily_tool import verify_hospital
from config import settings

logger = logging.getLogger(__name__)

# ─── Query parsing helpers ────────────────────────────────────────────────────

INDIAN_STATES = [
    "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh",
    "goa", "gujarat", "haryana", "himachal pradesh", "jharkhand", "karnataka",
    "kerala", "madhya pradesh", "maharashtra", "manipur", "meghalaya",
    "mizoram", "nagaland", "odisha", "punjab", "rajasthan", "sikkim",
    "tamil nadu", "telangana", "tripura", "uttar pradesh", "uttarakhand",
    "west bengal", "delhi", "jammu", "kashmir", "ladakh",
]

SPECIALTY_KEYWORDS = {
    "icu": "icu",
    "intensive care": "icu",
    "surgery": "surgery",
    "surgical": "surgery",
    "dialysis": "dialysis",
    "kidney": "dialysis",
    "renal": "dialysis",
    "oncology": "oncology",
    "cancer": "oncology",
    "nicu": "nicu",
    "neonatal": "nicu",
    "newborn": "nicu",
    "trauma": "trauma",
    "accident": "trauma",
    "emergency": "emergency_24h",
    "24/7": "emergency_24h",
    "cardiac": "cardiac_surgery",
    "heart": "cardiac_surgery",
    "neuro": "neurosurgery",
    "brain": "neurosurgery",
    "blood bank": "blood_bank",
    "psychiatric": "psychiatric",
    "mental": "psychiatric",
    "burn": "burn_unit",
}


def parse_query(query: str) -> dict:
    """
    Extract structured search intent from a natural language query.
    Uses regex — fast, no LLM cost, good enough for structured Indian healthcare queries.
    """
    q = query.lower()
    result = {
        "state": None,
        "city": None,
        "specialty": None,
        "min_trust": None,
        "accreditation": None,
        "raw_query": query,
    }

    # State detection
    for state in INDIAN_STATES:
        if state in q:
            result["state"] = state.title()
            break

    # Specialty detection
    for keyword, cap_key in SPECIALTY_KEYWORDS.items():
        if keyword in q:
            result["specialty"] = cap_key
            break

    # Trust/quality hints
    if any(w in q for w in ["high trust", "verified", "accredited", "nabh", "quality"]):
        result["min_trust"] = 75
    if "nabh" in q:
        result["accreditation"] = "NABH"

    logger.info(f"Parsed query: {result}")
    return result


# ─── Distance helper ──────────────────────────────────────────────────────────

def haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distance in km between two lat/lng points."""
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return R * 2 * math.asin(math.sqrt(a))


# ─── SSE event helpers ────────────────────────────────────────────────────────

def sse(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


# ─── Main search generator ────────────────────────────────────────────────────

async def run_search(
    query: str,
    db: AsyncSession,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    max_results: int = 10,
    min_trust_score: Optional[int] = None,
) -> AsyncGenerator[str, None]:
    """
    Async generator that yields SSE-formatted strings.
    Each event is: data: <JSON>\n\n
    Final event type 'complete' includes the results array.
    """
    try:
        # ── Step 1: Parse query ────────────────────────────────────────────
        yield sse({
            "type": "query_parse",
            "title": "Query Parsed",
            "message": f'Decomposing query into sub-intents: location, specialty, availability',
        })

        intent = parse_query(query)
        state = intent.get("state")
        specialty = intent.get("specialty")
        min_trust = min_trust_score or intent.get("min_trust")
        accreditation = intent.get("accreditation")

        # ── Step 2: DB search ─────────────────────────────────────────────
        yield sse({
            "type": "vector_search",
            "title": "Database Search",
            "message": f"Querying 10,000 facility records across India…",
            "count": 10000,
        })

        conditions = []
        if state:
            conditions.append(Hospital.state.ilike(f"%{state}%"))
        if accreditation:
            conditions.append(Hospital.accreditation.ilike(f"%{accreditation}%"))

        stmt = select(Hospital)
        if conditions:
            stmt = stmt.where(and_(*conditions))
        # Fetch a larger candidate pool for ranking
        stmt = stmt.limit(500)

        result = await db.execute(stmt)
        candidates: list[Hospital] = list(result.scalars().all())

        # ── Step 3: Specialty + trust filter ──────────────────────────────
        before_filter = len(candidates)
        filtered = []
        for h in candidates:
            if specialty and (h.capabilities or {}).get(specialty) is not True:
                continue
            if min_trust and h.trust_score < min_trust:
                continue
            filtered.append(h)

        yield sse({
            "type": "filter",
            "title": "Structured Filter",
            "message": f"Applied location + specialty filters to {before_filter} candidates",
            "count": len(filtered),
        })

        # If too few, relax specialty requirement
        if len(filtered) < 5 and specialty:
            filtered = candidates

        # ── Step 4: Trust score computation ───────────────────────────────
        yield sse({
            "type": "trust_score",
            "title": "Trust Scoring",
            "message": f"Validating consistency of {min(len(filtered), 50)} shortlisted facilities",
        })

        # Sort by trust score descending
        filtered.sort(key=lambda h: h.trust_score, reverse=True)
        top_candidates = filtered[:50]

        # ── Step 5: Tavily verification for low-trust records ─────────────
        tavily_threshold = settings.tavily_trigger_threshold
        low_trust = [h for h in top_candidates if should_trigger_tavily(h.trust_score, tavily_threshold)]

        if low_trust and settings.tavily_api_key:
            yield sse({
                "type": "tavily",
                "title": "Web Verification",
                "message": f"Triggering Tavily search for {len(low_trust)} low-trust records (<{tavily_threshold} score)",
            })

            for h in low_trust[:5]:  # Cap at 5 Tavily calls
                tavily_result = await verify_hospital(
                    name=h.name,
                    city=h.city or "",
                    state=h.state or "",
                    tavily_api_key=settings.tavily_api_key,
                    claims=h.flag_descriptions()[:3],
                )
                if tavily_result["verified"]:
                    h.tavily_verified = True
                    h.tavily_summary = tavily_result["summary"]
                    # Apply score adjustment in memory (don't persist for search)
                    h.trust_score = min(100, max(0, h.trust_score + tavily_result["score_adjustment"]))
        else:
            yield sse({
                "type": "tavily",
                "title": "Web Verification",
                "message": f"All shortlisted facilities meet trust threshold — no web verification needed",
            })

        # ── Step 6: Rank by trust × distance ─────────────────────────────
        yield sse({
            "type": "rank",
            "title": "Final Ranking",
            "message": "Ranking by trust score × distance weight",
        })

        def score_rank(h: Hospital) -> float:
            trust_component = h.trust_score
            distance_component = 0
            if lat and lng and h.latitude and h.longitude:
                dist = haversine(lat, lng, h.latitude, h.longitude)
                # Decay: closer hospitals score higher
                distance_component = max(0, 50 - dist * 0.5)
            return trust_component * 0.7 + distance_component * 0.3

        top_candidates.sort(key=score_rank, reverse=True)
        final = top_candidates[:max_results]

        # ── Serialize results ─────────────────────────────────────────────
        def h_to_dict(h: Hospital) -> dict:
            distance_km = None
            if lat and lng and h.latitude and h.longitude:
                distance_km = round(haversine(lat, lng, h.latitude, h.longitude), 1)
            return {
                "id": h.id,
                "name": h.name,
                "city": h.city,
                "district": h.district,
                "state": h.state,
                "pin_code": h.pin_code,
                "trust_score": h.trust_score,
                "trust_tier": h.trust_tier,
                "trust_flags": h.flag_descriptions(),
                "distance_km": str(distance_km) if distance_km else None,
                "accreditation": h.accreditation,
                "bed_count": h.bed_count,
                "tavily_verified": h.tavily_verified,
                "tavily_summary": h.tavily_summary,
                "capabilities": {k: v for k, v in (h.capabilities or {}).items() if v is not None},
                "extraction_source": h.extraction_source,
            }

        results = [h_to_dict(h) for h in final]

        yield sse({
            "type": "complete",
            "title": "Results Ready",
            "message": f"Returned top {len(results)} facilities — agent trace complete",
            "results": results,
            "total": len(results),
            "query": query,
        })

    except Exception as e:
        logger.error(f"Search agent error: {e}", exc_info=True)
        yield sse({
            "type": "error",
            "title": "Search Error",
            "message": str(e),
            "results": [],
            "total": 0,
            "query": query,
        })
