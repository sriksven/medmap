"""
Seed the database from the VF_Hackathon_Dataset_India_Large JSON extract.
Run: python -m tools.seed_db
"""
import json
import logging
import sys
from pathlib import Path

# Allow running from backend/ directory
sys.path.insert(0, str(Path(__file__).parent.parent))

from database import Hospital, SessionLocal, init_db

# Import trust_scorer directly to avoid pulling in anthropic/langchain deps
import importlib.util, os
_ts_path = os.path.join(os.path.dirname(__file__), "..", "agents", "trust_scorer.py")
_spec = importlib.util.spec_from_file_location("trust_scorer", _ts_path)
_ts_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_ts_mod)
compute_trust_score = _ts_mod.compute_trust_score
get_trust_tier = _ts_mod.get_trust_tier

from schemas.hospital import HospitalExtracted, Capabilities

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed_db")

DATA_FILE = Path(__file__).parent.parent.parent / "data" / "seed_hospitals.json"

# ── Keyword-based capability inference ──────────────────────────────────────

def _any_match(texts: list[str], *keywords: str) -> bool:
    combined = " ".join(str(t).lower() for t in texts)
    return any(kw.lower() in combined for kw in keywords)


def infer_capabilities(record: dict) -> dict:
    specs = record.get("specialties") or []
    procs = record.get("procedure") or []
    caps_raw = record.get("capability") or []
    desc = str(record.get("description") or "")
    all_text = [*specs, *procs, *caps_raw, desc]

    return {
        "icu": _any_match(all_text, "icu", "intensive care", "critical care"),
        "surgery": _any_match(all_text, "surg", "operation theatre", "laparoscop", "laparo"),
        "emergency_24h": _any_match(all_text, "emergency", "24/7", "24x7", "casualty"),
        "dialysis": _any_match(all_text, "dialysis", "hemodialy", "nephrology"),
        "nicu": _any_match(all_text, "nicu", "neonatal", "newborn icu"),
        "oncology": _any_match(all_text, "oncol", "cancer", "chemotherapy", "radiation therapy"),
        "trauma": _any_match(all_text, "trauma", "accident", "injury"),
        "blood_bank": _any_match(all_text, "blood bank", "transfusion", "haematology"),
        "cardiac_surgery": _any_match(all_text, "cardiac surg", "heart surg", "bypass", "cath lab", "cardiothoracic"),
        "neurosurgery": _any_match(all_text, "neurosurg", "brain surg", "spine surg"),
        "burn_unit": _any_match(all_text, "burn", "plastic surg"),
        "psychiatric": _any_match(all_text, "psychiatr", "mental health", "psychology"),
    }


def record_to_extracted(record: dict, caps: dict) -> HospitalExtracted:
    """Build a HospitalExtracted object so we can run the trust scorer."""
    all_text = [
        *(record.get("specialties") or []),
        *(record.get("procedure") or []),
        *(record.get("capability") or []),
        str(record.get("description") or ""),
    ]
    return HospitalExtracted(
        name=record.get("name", "Unknown"),
        city=record.get("address_city"),
        state=record.get("address_stateOrRegion"),
        pin_code=str(record.get("address_zipOrPostcode") or ""),
        latitude=record.get("latitude"),
        longitude=record.get("longitude"),
        bed_count=record.get("capacity"),
        staff_specialties=[s for s in (record.get("specialties") or []) if isinstance(s, str)],
        equipment_list=[e for e in (record.get("equipment") or []) if isinstance(e, str)],
        capabilities=Capabilities(
            icu=caps.get("icu") or None,
            surgery=caps.get("surgery") or None,
            emergency_24h=caps.get("emergency_24h") or None,
            dialysis=caps.get("dialysis") or None,
            nicu=caps.get("nicu") or None,
            oncology=caps.get("oncology") or None,
            trauma=caps.get("trauma") or None,
            blood_bank=caps.get("blood_bank") or None,
            cardiac_surgery=caps.get("cardiac_surgery") or None,
            neurosurgery=caps.get("neurosurgery") or None,
            burn_unit=caps.get("burn_unit") or None,
            psychiatric=caps.get("psychiatric") or None,
        ),
        extraction_confidence=0.7,
    )


def seed():
    if not DATA_FILE.exists():
        logger.error(f"Data file not found: {DATA_FILE}")
        sys.exit(1)

    with open(DATA_FILE) as f:
        records = json.load(f)

    logger.info(f"Loaded {len(records)} records from {DATA_FILE}")

    init_db()
    db = SessionLocal()

    existing = db.query(Hospital).count()
    if existing > 0:
        logger.info(f"DB already has {existing} records — clearing before re-seed.")
        db.query(Hospital).delete()
        db.commit()

    inserted = 0
    for rec in records:
        name = rec.get("name")
        if not name or not isinstance(name, str):
            continue

        caps = infer_capabilities(rec)
        extracted = record_to_extracted(rec, caps)
        trust_score, flags = compute_trust_score(extracted)
        tier = get_trust_tier(trust_score)

        h = Hospital(
            name=name,
            official_phone=rec.get("officialPhone"),
            email=rec.get("email"),
            official_website=rec.get("officialWebsite"),
            address_line1=rec.get("address_line1"),
            address_city=rec.get("address_city"),
            address_state=rec.get("address_stateOrRegion"),
            address_zip=str(rec.get("address_zipOrPostcode") or ""),
            facility_type=rec.get("facilityTypeId"),
            operator_type=rec.get("operatorTypeId"),
            year_established=rec.get("yearEstablished") if isinstance(rec.get("yearEstablished"), int) else None,
            description=rec.get("description"),
            number_doctors=rec.get("numberDoctors") if isinstance(rec.get("numberDoctors"), int) else None,
            capacity=rec.get("capacity") if isinstance(rec.get("capacity"), int) else None,
            specialties_json=json.dumps(rec.get("specialties") or []),
            procedures_json=json.dumps(rec.get("procedure") or []),
            equipment_json=json.dumps(rec.get("equipment") or []),
            capability_json=json.dumps(rec.get("capability") or []),
            cap_icu=caps["icu"] or None,
            cap_surgery=caps["surgery"] or None,
            cap_emergency_24h=caps["emergency_24h"] or None,
            cap_dialysis=caps["dialysis"] or None,
            cap_nicu=caps["nicu"] or None,
            cap_oncology=caps["oncology"] or None,
            cap_trauma=caps["trauma"] or None,
            cap_blood_bank=caps["blood_bank"] or None,
            cap_cardiac_surgery=caps["cardiac_surgery"] or None,
            cap_neurosurgery=caps["neurosurgery"] or None,
            cap_burn_unit=caps["burn_unit"] or None,
            cap_psychiatric=caps["psychiatric"] or None,
            trust_score=trust_score,
            trust_tier=tier.value,
            trust_flags_json=json.dumps([f.description for f in flags]),
            latitude=rec.get("latitude"),
            longitude=rec.get("longitude"),
            social_media_count=rec.get("distinct_social_media_presence_count"),
            has_affiliated_staff=rec.get("affiliated_staff_presence"),
            has_logo=rec.get("custom_logo_presence"),
            follower_count=rec.get("engagement_metrics_n_followers") if isinstance(rec.get("engagement_metrics_n_followers"), int) else None,
        )
        db.add(h)
        inserted += 1

    db.commit()
    db.close()
    logger.info(f"Seeded {inserted} hospitals into database.")


if __name__ == "__main__":
    seed()
