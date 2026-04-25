"""
Policy dashboard endpoints — aggregate statistics for the policymaker view.
GET /api/dashboard/stats
GET /api/dashboard/state-breakdown
GET /api/dashboard/capability-gaps
"""
import json
from collections import Counter, defaultdict
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import Hospital, get_db

router = APIRouter()

CAPABILITY_COLS = [
    ("icu", "ICU"),
    ("surgery", "Surgery"),
    ("emergency_24h", "24/7 Emergency"),
    ("dialysis", "Dialysis"),
    ("nicu", "NICU"),
    ("oncology", "Oncology"),
    ("trauma", "Trauma"),
    ("blood_bank", "Blood Bank"),
    ("cardiac_surgery", "Cardiac Surgery"),
    ("neurosurgery", "Neurosurgery"),
]


@router.get("/stats")
async def stats(db: Session = Depends(get_db)):
    total = db.query(Hospital).count()

    high = db.query(Hospital).filter(Hospital.trust_tier == "high").count()
    medium = db.query(Hospital).filter(Hospital.trust_tier == "medium").count()
    low = db.query(Hospital).filter(Hospital.trust_tier == "low").count()

    avg_trust = db.query(func.avg(Hospital.trust_score)).scalar() or 0

    states = db.query(Hospital.address_state).distinct().filter(
        Hospital.address_state.isnot(None)
    ).count()

    facility_types = (
        db.query(Hospital.facility_type, func.count(Hospital.id))
        .filter(Hospital.facility_type.isnot(None))
        .group_by(Hospital.facility_type)
        .all()
    )

    type_breakdown = [{"type": t, "count": c} for t, c in facility_types]

    # Capability coverage
    cap_coverage = []
    for col_suffix, label in CAPABILITY_COLS:
        col = getattr(Hospital, f"cap_{col_suffix}")
        count = db.query(Hospital).filter(col == True).count()  # noqa: E712
        cap_coverage.append({
            "capability": label,
            "count": count,
            "pct": round(count / total * 100, 1) if total else 0,
        })

    return {
        "total_facilities": total,
        "trust_breakdown": {"high": high, "medium": medium, "low": low},
        "avg_trust_score": round(float(avg_trust), 1),
        "states_covered": states,
        "facility_types": type_breakdown,
        "capability_coverage": cap_coverage,
    }


@router.get("/state-breakdown")
async def state_breakdown(db: Session = Depends(get_db)):
    rows = (
        db.query(
            Hospital.address_state,
            func.count(Hospital.id).label("count"),
            func.avg(Hospital.trust_score).label("avg_trust"),
        )
        .filter(Hospital.address_state.isnot(None))
        .group_by(Hospital.address_state)
        .order_by(func.count(Hospital.id).desc())
        .all()
    )

    return [
        {
            "state": r.address_state,
            "count": r.count,
            "avg_trust": round(float(r.avg_trust or 0), 1),
        }
        for r in rows
    ]


@router.get("/capability-gaps")
async def capability_gaps(db: Session = Depends(get_db)):
    """
    For each state, show which critical capabilities are absent or rare.
    A gap is flagged when <20% of facilities in the state have that capability.
    """
    hospitals = db.query(Hospital).filter(Hospital.address_state.isnot(None)).all()

    by_state: dict[str, list[Hospital]] = defaultdict(list)
    for h in hospitals:
        by_state[h.address_state].append(h)

    gaps = []
    for state, hs in sorted(by_state.items()):
        n = len(hs)
        state_gaps = []
        for col_suffix, label in CAPABILITY_COLS:
            count = sum(1 for h in hs if getattr(h, f"cap_{col_suffix}") is True)
            pct = count / n * 100 if n else 0
            if pct < 20:
                state_gaps.append({"capability": label, "pct": round(pct, 1)})
        if state_gaps:
            gaps.append({
                "state": state,
                "facility_count": n,
                "gaps": state_gaps,
            })

    return gaps
