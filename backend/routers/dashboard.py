"""
Policymaker dashboard stats endpoints.
GET /api/dashboard/stats   — aggregate metrics
GET /api/dashboard/deserts — low-trust facility coordinates
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, case

from database import get_db
from models import Hospital

router = APIRouter()

KNOWN_POPULATIONS = {
    ("Sheohar", "Bihar"): 656916,
    ("Arwal", "Bihar"): 700843,
    ("Kaimur", "Bihar"): 1626900,
    ("Shrawasti", "Uttar Pradesh"): 1117361,
    ("Balrampur", "Uttar Pradesh"): 1681513,
    ("Sitamarhi", "Bihar"): 3419622,
    ("Khagaria", "Bihar"): 1657599,
    ("Supaul", "Bihar"): 2228397,
    ("Bahraich", "Uttar Pradesh"): 3487731,
    ("Pratapgarh", "Rajasthan"): 868231,
}


def _gap_severity(facilities: int, pop: int) -> str:
    ratio = facilities / (pop / 100000)
    if ratio < 0.3:
        return "Critical"
    if ratio < 0.7:
        return "Severe"
    return "High"


@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    # Trust distribution
    total = db.query(Hospital).count()
    high = db.query(Hospital).filter(Hospital.trust_tier == "high").count()
    medium = db.query(Hospital).filter(Hospital.trust_tier == "medium").count()
    low = db.query(Hospital).filter(Hospital.trust_tier == "low").count()

    # State-level breakdown
    state_rows = (
        db.query(
            Hospital.state,
            func.count(Hospital.id).label("total"),
            func.sum(case((Hospital.trust_tier == "high", 1), else_=0)).label("high"),
            func.sum(case((Hospital.trust_tier == "medium", 1), else_=0)).label("medium"),
            func.sum(case((Hospital.trust_tier == "low", 1), else_=0)).label("low"),
        )
        .filter(Hospital.state.isnot(None))
        .group_by(Hospital.state)
        .order_by(func.count(Hospital.id).desc())
        .limit(10)
        .all()
    )
    state_data = [
        {
            "state": r.state[:8] + "…" if r.state and len(r.state) > 10 else r.state,
            "total": r.total,
            "high": r.high or 0,
            "medium": r.medium or 0,
            "low": r.low or 0,
        }
        for r in state_rows
    ]

    # District-level facility counts (fewest facilities first)
    district_rows = (
        db.query(
            Hospital.district,
            Hospital.state,
            func.count(Hospital.id).label("facilities"),
            func.avg(Hospital.trust_score).label("avg_trust"),
        )
        .filter(Hospital.district.isnot(None))
        .group_by(Hospital.district, Hospital.state)
        .order_by(func.count(Hospital.id).asc())
        .limit(20)
        .all()
    )

    desert_districts = []
    for r in district_rows:
        key = (r.district, r.state)
        pop = KNOWN_POPULATIONS.get(key, 500000)
        desert_districts.append({
            "district": f"{r.district}, {r.state}",
            "pop": pop,
            "facilities": r.facilities,
            "avg_trust": round(r.avg_trust or 0),
            "gap": _gap_severity(r.facilities, pop),
        })

    # Specialty coverage stats
    all_caps = db.query(Hospital.capabilities).all()
    cap_keys = {
        "dialysis": "Dialysis",
        "oncology": "Oncology",
        "trauma": "Trauma",
        "nicu": "Neonatal ICU",
        "cardiac_surgery": "Cardiac Surgery",
        "neurosurgery": "Neurosurgery",
    }
    counts = {label: 0 for label in cap_keys.values()}
    for (caps,) in all_caps:
        if not caps:
            continue
        for k, label in cap_keys.items():
            if caps.get(k) is True:
                counts[label] += 1

    specialty_gaps = [
        {
            "specialty": label,
            "covered": round(cnt / total * 100) if total else 0,
            "uncovered": round((total - cnt) / total * 100) if total else 100,
        }
        for label, cnt in counts.items()
    ]

    critical_severe = [d for d in desert_districts if d["gap"] in ("Critical", "Severe")]
    pop_at_risk = sum(d["pop"] for d in critical_severe)

    return {
        "total_facilities": total,
        "trust_distribution": [
            {"name": "High Trust", "value": high, "color": "#22c55e"},
            {"name": "Medium Trust", "value": medium, "color": "#f59e0b"},
            {"name": "Low Trust", "value": low, "color": "#ef4444"},
        ],
        "state_data": state_data,
        "specialty_gaps": specialty_gaps,
        "desert_districts": desert_districts[:10],
        "summary": {
            "medical_deserts": len(critical_severe),
            "low_trust_records": low,
            "population_at_risk": pop_at_risk,
            "districts_no_icu": low,
        },
    }


@router.get("/deserts")
def get_desert_zones(db: Session = Depends(get_db)):
    """Low-trust facilities for the desert heatmap overlay."""
    hospitals = (
        db.query(Hospital)
        .filter(Hospital.latitude.isnot(None))
        .filter(Hospital.trust_tier == "low")
        .limit(500)
        .all()
    )
    return {
        "deserts": [
            {
                "lat": h.latitude,
                "lng": h.longitude,
                "district": h.district,
                "state": h.state,
                "trust_score": h.trust_score,
            }
            for h in hospitals
        ]
    }
