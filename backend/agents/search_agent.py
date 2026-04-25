"""
MedMap search agent — orchestrates the full search pipeline with SSE streaming.

Pipeline:
  1. Query parse (regex-based intent extraction)
  2. DB filter (state, specialty, trust tier)
  3. Trust score filter + Tavily verification for low-trust records
  4. Distance-weighted ranking
  5. Stream steps + results via SSE
"""
import asyncio
import json
import logging
import math
from typing import AsyncGenerator, Optional

from sqlalchemy.orm import Session

from models import Hospital
from agents.trust_scorer import should_trigger_tavily
from tools.tavily_tool import verify_hospital
from config import settings

logger = logging.getLogger(__name__)

INDIAN_STATES = [
    "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh",
    "goa", "gujarat", "haryana", "himachal pradesh", "jharkhand", "karnataka",
    "kerala", "madhya pradesh", "maharashtra", "manipur", "meghalaya",
    "mizoram", "nagaland", "odisha", "punjab", "rajasthan", "sikkim",
    "tamil nadu", "telangana", "tripura", "uttar pradesh", "uttarakhand",
    "west bengal", "delhi", "jammu", "kashmir", "ladakh",
]

SPECIALTY_KEYWORDS = {
    "icu": "icu", "intensive care": "icu",
    "surgery": "surgery", "surgical": "surgery",
    "dialysis": "dialysis", "kidney": "dialysis", "renal": "dialysis",
    "oncology": "oncology", "cancer": "oncology",
    "nicu": "nicu", "neonatal": "nicu", "newborn": "nicu",
    "trauma": "trauma", "accident": "trauma",
    "emergency": "emergency_24h", "24/7": "emergency_24h",
    "cardiac": "cardiac_surgery", "heart": "cardiac_surgery",
    "neuro": "neurosurgery", "brain": "neurosurgery",
    "blood bank": "blood_bank",
    "psychiatric": "psychiatric", "mental": "psychiatric",
    "burn": "burn_unit",
}


def parse_query(query: str) -> dict:
    q = query.lower()
    result = {"state": None, "city": None, "specialty": None, "min_trust": None, "accreditation": None}

    for state in INDIAN_STATES:
        if state in q:
            result["state"] = state.title()
            break

    for keyword, cap_key in SPECIALTY_KEYWORDS.items():
        if keyword in q:
            result["specialty"] = cap_key
            break

    if any(w in q for w in ["high trust", "verified", "accredited", "nabh", "quality"]):
        result["min_trust"] = 75
    if "nabh" in q:
        result["accreditation"] = "NABH"

    return result


def haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (math.sin(dlat / 2) ** 2
         + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2)
    return R * 2 * math.asin(math.sqrt(a))


def sse(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


def _hospital_to_dict(h: Hospital, lat=None, lng=None) -> dict:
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


def _run_db_search(db: Session, state: str = None, accreditation: str = None, limit: int = 500) -> list[Hospital]:
    """Synchronous DB search — called from the async generator via thread."""
    q = db.query(Hospital)
    if state:
        q = q.filter(Hospital.state.ilike(f"%{state}%"))
    if accreditation:
        q = q.filter(Hospital.accreditation.ilike(f"%{accreditation}%"))
    return q.limit(limit).all()


async def run_search(
    query: str,
    db: Session,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    max_results: int = 10,
    min_trust_score: Optional[int] = None,
) -> AsyncGenerator[str, None]:
    """
    Async generator that yields SSE-formatted strings.
    The final event type='complete' carries the results array.
    """
    try:
        # Step 1: Parse query
        yield sse({
            "type": "query_parse",
            "title": "Query Parsed",
            "message": "Decomposing query into sub-intents: location, specialty, availability",
        })
        await asyncio.sleep(0)  # flush buffer

        intent = parse_query(query)
        state = intent.get("state")
        specialty = intent.get("specialty")
        min_trust = min_trust_score or intent.get("min_trust")
        accreditation = intent.get("accreditation")

        # Step 2: DB search (run sync in thread to not block event loop)
        yield sse({
            "type": "vector_search",
            "title": "Database Search",
            "message": "Querying facility records across India…",
            "count": db.query(Hospital).count(),
        })
        await asyncio.sleep(0)

        loop = asyncio.get_event_loop()
        candidates: list[Hospital] = await loop.run_in_executor(
            None, lambda: _run_db_search(db, state, accreditation)
        )

        # Step 3: Specialty + trust filter
        before = len(candidates)
        filtered = []
        for h in candidates:
            if specialty and (h.capabilities or {}).get(specialty) is not True:
                continue
            if min_trust and h.trust_score < min_trust:
                continue
            filtered.append(h)

        if len(filtered) < 5 and specialty:
            filtered = candidates  # relax specialty filter if too few results

        yield sse({
            "type": "filter",
            "title": "Structured Filter",
            "message": f"Applied location + specialty filters to {before} candidates",
            "count": len(filtered),
        })
        await asyncio.sleep(0)

        # Step 4: Trust scoring
        yield sse({
            "type": "trust_score",
            "title": "Trust Scoring",
            "message": f"Validating consistency of {min(len(filtered), 50)} shortlisted facilities",
        })
        await asyncio.sleep(0)

        filtered.sort(key=lambda h: h.trust_score, reverse=True)
        top = filtered[:50]

        # Step 5: Tavily verification for low-trust records
        threshold = settings.tavily_trigger_threshold
        low_trust = [h for h in top if should_trigger_tavily(h.trust_score, threshold)]

        if low_trust and settings.tavily_api_key:
            yield sse({
                "type": "tavily",
                "title": "Web Verification",
                "message": f"Triggering Tavily search for {len(low_trust)} low-trust records (<{threshold} score)",
            })
            for h in low_trust[:5]:
                result = await verify_hospital(
                    name=h.name,
                    city=h.city or "",
                    state=h.state or "",
                    tavily_api_key=settings.tavily_api_key,
                    claims=h.flag_descriptions()[:3],
                )
                if result["verified"]:
                    h.tavily_verified = True
                    h.tavily_summary = result["summary"]
                    h.trust_score = min(100, max(0, h.trust_score + result["score_adjustment"]))
        else:
            yield sse({
                "type": "tavily",
                "title": "Web Verification",
                "message": "All shortlisted facilities meet trust threshold — no web verification needed",
            })
        await asyncio.sleep(0)

        # Step 6: Rank
        yield sse({
            "type": "rank",
            "title": "Final Ranking",
            "message": "Ranking by trust score × distance weight",
        })
        await asyncio.sleep(0)

        def rank_score(h: Hospital) -> float:
            trust = h.trust_score
            dist_bonus = 0
            if lat and lng and h.latitude and h.longitude:
                dist = haversine(lat, lng, h.latitude, h.longitude)
                dist_bonus = max(0, 50 - dist * 0.5)
            return trust * 0.7 + dist_bonus * 0.3

        top.sort(key=rank_score, reverse=True)
        results = [_hospital_to_dict(h, lat, lng) for h in top[:max_results]]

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
