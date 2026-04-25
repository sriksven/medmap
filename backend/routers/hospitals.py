"""
CRUD endpoints for hospital records.
GET /api/hospitals          — list with optional filters
GET /api/hospitals/{id}     — single record
"""
import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import Hospital, get_db

router = APIRouter()


def _distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


@router.get("")
async def list_hospitals(
    state: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    facility_type: Optional[str] = Query(None),
    min_trust: Optional[int] = Query(None, ge=0, le=100),
    lat: Optional[float] = Query(None),
    lng: Optional[float] = Query(None),
    radius_km: Optional[float] = Query(None, gt=0),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    q = db.query(Hospital)

    if state:
        q = q.filter(Hospital.address_state.ilike(f"%{state}%"))
    if city:
        q = q.filter(Hospital.address_city.ilike(f"%{city}%"))
    if facility_type:
        q = q.filter(Hospital.facility_type == facility_type)
    if min_trust is not None:
        q = q.filter(Hospital.trust_score >= min_trust)

    hospitals = q.offset(offset).limit(limit).all()

    results = []
    for h in hospitals:
        d = h.to_response_dict()
        if lat and lng and h.latitude and h.longitude:
            d["distance_km"] = round(_distance_km(lat, lng, h.latitude, h.longitude), 1)
        if radius_km and d.get("distance_km") is not None and d["distance_km"] > radius_km:
            continue
        results.append(d)

    if lat and lng:
        results.sort(key=lambda r: r.get("distance_km") or 9999)

    return {"results": results, "total": len(results)}


@router.get("/{hospital_id}")
async def get_hospital(hospital_id: int, db: Session = Depends(get_db)):
    h = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not h:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return h.to_response_dict()
