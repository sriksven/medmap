"""
Search endpoint — natural language query → ranked hospital list with agent steps.
POST /api/search  →  application/json
"""
import logging
import math
import re

from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db
from models import Hospital
from schemas.hospital import SearchRequest

logger = logging.getLogger(__name__)
router = APIRouter()

INDIAN_STATES = [
    "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh",
    "goa", "gujarat", "haryana", "himachal pradesh", "jharkhand", "karnataka",
    "kerala", "madhya pradesh", "maharashtra", "manipur", "meghalaya",
    "mizoram", "nagaland", "odisha", "punjab", "rajasthan", "sikkim",
    "tamil nadu", "telangana", "tripura", "uttar pradesh", "uttarakhand",
    "west bengal", "delhi", "jammu and kashmir", "ladakh",
]

CAPABILITY_KEYWORDS: dict[str, list[str]] = {
    "icu": ["icu", "intensive care", "critical care"],
    "surgery": ["surgery", "surgical", "operation", "laparoscop"],
    "emergency_24h": ["emergency", "24/7", "24x7", "casualty"],
    "dialysis": ["dialysis", "hemodialy"],
    "nicu": ["nicu", "neonatal"],
    "oncology": ["oncol", "cancer", "chemo"],
    "trauma": ["trauma", "accident"],
    "blood_bank": ["blood bank", "transfusion"],
    "cardiac_surgery": ["cardiac surg", "heart surg", "bypass", "cath lab"],
    "neurosurgery": ["neurosurg", "brain surg"],
    "burn_unit": ["burn"],
    "psychiatric": ["psychiatr", "mental health"],
}


def _distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def extract_filters(query: str) -> dict:
    q = query.lower()
    filters: dict = {}

    for state in INDIAN_STATES:
        if state in q:
            filters["state"] = state.title()
            break

    bed_match = re.search(r"(\d+)\s*(?:\+)?\s*bed", q)
    if bed_match:
        filters["min_beds"] = int(bed_match.group(1))

    caps = [cap for cap, kws in CAPABILITY_KEYWORDS.items() if any(kw in q for kw in kws)]
    if caps:
        filters["capabilities"] = caps

    return filters


def _h_to_dict(h: Hospital, lat, lng) -> dict:
    dist = None
    if lat and lng and h.latitude and h.longitude:
        dist = round(_distance_km(lat, lng, h.latitude, h.longitude), 1)
    return {
        "id": h.id,
        "name": h.name,
        "city": h.city,
        "district": h.district,
        "state": h.state,
        "pin_code": h.pin_code,
        "latitude": h.latitude,
        "longitude": h.longitude,
        "bed_count": h.bed_count,
        "icu_beds": h.icu_beds,
        "ventilator_count": h.ventilator_count,
        "accreditation": h.accreditation,
        "accreditation_date": h.accreditation_date,
        "facility_type": h.facility_type,
        "capabilities": h.capabilities or {},
        "staff_specialties": h.staff_specialties or [],
        "equipment_list": h.equipment_list or [],
        "trust_score": h.trust_score,
        "trust_tier": h.trust_tier,
        "trust_flags": h.flag_descriptions(),
        "tavily_verified": h.tavily_verified,
        "tavily_summary": h.tavily_summary,
        "raw_text": h.raw_text,
        "extraction_source": h.extraction_source,
        "extraction_confidence": h.extraction_confidence,
        "distance_km": dist,
    }


@router.post("")
def search(request: SearchRequest, db: Session = Depends(get_db)):
    query = request.query
    max_results = request.max_results
    lat = request.lat
    lng = request.lng
    radius_km = request.radius_km
    min_trust_score = request.min_trust_score
    filters = extract_filters(query)
    q_lower = query.lower()

    dbq = db.query(Hospital)

    if filters.get("state"):
        dbq = dbq.filter(Hospital.state.ilike(f"%{filters['state']}%"))

    if min_trust_score is not None:
        dbq = dbq.filter(Hospital.trust_score >= min_trust_score)

    # Keyword search across text fields
    words = [w for w in re.split(r"\W+", q_lower) if len(w) > 3]
    if words:
        conds = []
        for w in words[:6]:
            conds += [
                Hospital.name.ilike(f"%{w}%"),
                Hospital.city.ilike(f"%{w}%"),
                Hospital.state.ilike(f"%{w}%"),
                Hospital.raw_text.ilike(f"%{w}%"),
            ]
        dbq = dbq.filter(or_(*conds))

    total_candidates = dbq.count()
    candidates = dbq.order_by(Hospital.trust_score.desc()).limit(max_results * 5).all()

    # Capability post-filter
    required_caps = filters.get("capabilities", [])
    if required_caps:
        filtered = [
            h for h in candidates
            if all((h.capabilities or {}).get(cap) is True for cap in required_caps)
        ]
        if len(filtered) < 3:
            filtered = candidates  # relax if too narrow
    else:
        filtered = candidates

    results = []
    for h in filtered:
        d = _h_to_dict(h, lat, lng)
        if radius_km and d["distance_km"] is not None and d["distance_km"] > radius_km:
            continue
        relevance = h.trust_score - (d["distance_km"] or 0) * 0.15
        d["_r"] = relevance
        results.append(d)

    results.sort(key=lambda r: r.pop("_r", 0), reverse=True)
    results = results[:max_results]

    agent_steps = [
        {"type": "query_parse", "title": "Query Parsed",
         "message": f'Filters extracted: {list(filters.keys()) or ["keyword search"]}'},
        {"type": "vector_search", "title": "Database Search",
         "message": f"Scanned {total_candidates} matching records", "count": total_candidates},
    ]
    if required_caps:
        agent_steps.append({"type": "filter", "title": "Capability Filter",
                             "message": f"Required: {', '.join(required_caps)}"})
    if filters.get("state"):
        agent_steps.append({"type": "filter", "title": "Location Filter",
                             "message": f"Narrowed to {filters['state']}"})
    agent_steps.append({"type": "trust_score", "title": "Trust Scoring",
                        "message": f"Ranked {len(results)} results by trust score",
                        "count": len(results)})
    agent_steps.append({"type": "complete", "title": "Results Ready",
                        "message": f"Returned top {len(results)} facilities"})

    return {"query": query, "results": results, "total": len(results), "agent_steps": agent_steps}
