"""
Data ingestion pipeline for VF_Hackathon_Dataset_India_Large.xlsx.

Usage:
  python -m pipelines.ingest --file /path/to/VF_Hackathon_Dataset_India_Large.xlsx
  python -m pipelines.ingest --file dataset.xlsx --batch-size 50 --concurrency 5

What it does:
  1. Reads each row of the Excel file as a raw text record
  2. Uses Claude (via agents/extractor.py) to extract structured fields
  3. Runs the IPHS trust scorer (agents/trust_scorer.py)
  4. Geocodes the record to lat/lng (tools/geocoder.py)
  5. Saves to the hospitals table

For 10,000 records with concurrency=5 and Claude Haiku, expect ~45-60 min.
Use --llm-extract=false to skip LLM and rely on column parsing only (much faster).
"""
import argparse
import asyncio
import logging
import sys
import os
from pathlib import Path

import pandas as pd
from sqlalchemy.ext.asyncio import AsyncSession

# Add parent to path when run as module
sys.path.insert(0, str(Path(__file__).parent.parent))

from database import AsyncSessionLocal, create_tables
from models import Hospital
from agents.extractor import extract_hospital_record, HospitalExtracted
from agents.trust_scorer import compute_trust_score, get_trust_tier
from tools.geocoder import batch_geocode_sync
from config import settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s — %(message)s")
logger = logging.getLogger("medmap.ingest")


def _excel_row_to_text(row: pd.Series, columns: list[str]) -> str:
    """Convert a DataFrame row into a prose-like text for LLM extraction."""
    parts = []
    for col in columns:
        val = row.get(col)
        if pd.notna(val) and str(val).strip():
            parts.append(f"{col}: {val}")
    return " | ".join(parts)


def _parse_row_directly(row: pd.Series, row_id: int) -> dict:
    """
    Fast non-LLM parsing for well-structured Excel rows.
    Maps common column names to our schema fields.
    """
    def get(*keys):
        for k in keys:
            v = row.get(k)
            if v is not None and pd.notna(v) and str(v).strip():
                return str(v).strip()
        return None

    def get_int(*keys):
        v = get(*keys)
        try:
            return int(float(v)) if v else None
        except (ValueError, TypeError):
            return None

    def get_bool(*keys):
        v = get(*keys)
        if v is None:
            return None
        return v.lower() in ("yes", "true", "1", "available", "y")

    capabilities = {
        "icu": get_bool("ICU", "icu", "ICU Available", "ICU_Available"),
        "surgery": get_bool("Surgery", "surgery", "Surgical", "Surgery Available"),
        "emergency_24h": get_bool("Emergency", "emergency", "24x7", "Emergency 24/7", "Emergency_24h"),
        "dialysis": get_bool("Dialysis", "dialysis", "Dialysis Available"),
        "nicu": get_bool("NICU", "nicu", "Neonatal ICU", "Neonatal Care"),
        "oncology": get_bool("Oncology", "oncology", "Cancer", "Oncology Dept"),
        "trauma": get_bool("Trauma", "trauma", "Trauma Care"),
        "blood_bank": get_bool("Blood Bank", "blood_bank", "Blood_Bank", "Blood"),
        "cardiac_surgery": get_bool("Cardiac", "cardiac_surgery", "Cardiac Surgery"),
        "neurosurgery": get_bool("Neurosurgery", "neurosurgery", "Neuro Surgery"),
        "burn_unit": get_bool("Burn Unit", "burn_unit", "Burns"),
        "psychiatric": get_bool("Psychiatric", "psychiatric", "Mental Health"),
    }
    # Remove None values
    capabilities = {k: v for k, v in capabilities.items() if v is not None}

    staff_raw = get("Staff", "staff", "Specialties", "Doctors", "Staff Specialties") or ""
    equipment_raw = get("Equipment", "equipment", "Equipment List") or ""

    return {
        "name": get("Hospital Name", "Name", "name", "Facility Name", "HospitalName") or f"Record {row_id}",
        "city": get("City", "city", "Town"),
        "district": get("District", "district"),
        "state": get("State", "state"),
        "pin_code": get("PIN", "PIN Code", "Pincode", "pin_code"),
        "bed_count": get_int("Beds", "Bed Count", "bed_count", "Total Beds", "No. of Beds"),
        "icu_beds": get_int("ICU Beds", "icu_beds", "ICU Bed Count"),
        "ventilator_count": get_int("Ventilators", "ventilator_count", "Ventilator Count"),
        "accreditation": get("Accreditation", "accreditation", "NABH", "Accredited"),
        "accreditation_date": get("Accreditation Date", "accreditation_date"),
        "facility_type": get("Type", "facility_type", "Facility Type", "Category"),
        "staff_specialties": [s.strip() for s in staff_raw.split(",") if s.strip()],
        "equipment_list": [e.strip() for e in equipment_raw.split(",") if e.strip()],
        "capabilities": capabilities,
        "extraction_confidence": 0.6,
    }


async def ingest_file(
    file_path: str,
    batch_size: int = 100,
    concurrency: int = 5,
    use_llm: bool = False,
    limit: int = None,
    clear_existing: bool = False,
):
    """Main ingestion entry point."""
    logger.info(f"Loading Excel: {file_path}")
    df = pd.read_excel(file_path, engine="openpyxl")
    total = len(df)
    logger.info(f"Loaded {total} rows, columns: {list(df.columns)}")

    if limit:
        df = df.head(limit)
        logger.info(f"Limited to {len(df)} rows for this run")

    await create_tables()

    async with AsyncSessionLocal() as session:
        if clear_existing:
            from sqlalchemy import text
            await session.execute(text("DELETE FROM hospitals"))
            await session.commit()
            logger.info("Cleared existing records")

        # Batch geocoding (synchronous, fast)
        rows_as_dicts = [row._asdict() for _, row in df.iterrows()]
        # Convert to regular dicts
        raw_dicts = [dict(zip(df.columns, row)) for row in df.values]
        geo_coords = batch_geocode_sync([
            {"state": str(r.get("State", r.get("state", ""))), "city": str(r.get("City", r.get("city", "")))}
            for r in raw_dicts
        ])
        logger.info(f"Geocoded {sum(1 for lat, lng in geo_coords if lat)} / {len(df)} records")

        # Process in batches
        saved = 0
        errors = 0

        for batch_start in range(0, len(df), batch_size):
            batch_df = df.iloc[batch_start:batch_start + batch_size]
            hospitals_to_save = []

            for local_i, (_, row) in enumerate(batch_df.iterrows()):
                global_i = batch_start + local_i
                row_id = global_i + 1

                try:
                    raw_text = _excel_row_to_text(row, list(df.columns))

                    if use_llm and settings.anthropic_api_key:
                        extracted: HospitalExtracted = await extract_hospital_record(
                            raw_text=raw_text,
                            record_id=row_id,
                        )
                        data = extracted.model_dump()
                        caps = (data.get("capabilities") or {})
                        if hasattr(caps, "model_dump"):
                            caps = caps.model_dump()
                    else:
                        data = _parse_row_directly(row, row_id)
                        caps = data.get("capabilities", {})

                    # Trust scoring
                    from schemas.hospital import HospitalExtracted as HospitalSchema, Capabilities
                    schema_obj = HospitalSchema(
                        name=data.get("name") or f"Record {row_id}",
                        capabilities=Capabilities(**{k: v for k, v in caps.items() if v is not None}),
                        bed_count=data.get("bed_count"),
                        ventilator_count=data.get("ventilator_count"),
                        staff_specialties=data.get("staff_specialties") or [],
                        equipment_list=data.get("equipment_list") or [],
                        accreditation=data.get("accreditation"),
                        accreditation_date=data.get("accreditation_date"),
                        extraction_confidence=data.get("extraction_confidence"),
                    )
                    trust_score, trust_flags = compute_trust_score(schema_obj)
                    trust_tier = get_trust_tier(trust_score)

                    lat, lng = geo_coords[global_i] if global_i < len(geo_coords) else (None, None)

                    hospital = Hospital(
                        name=data.get("name") or f"Record {row_id}",
                        city=data.get("city"),
                        district=data.get("district"),
                        state=data.get("state"),
                        pin_code=data.get("pin_code"),
                        latitude=lat,
                        longitude=lng,
                        bed_count=data.get("bed_count"),
                        icu_beds=data.get("icu_beds"),
                        ventilator_count=data.get("ventilator_count"),
                        accreditation=data.get("accreditation"),
                        accreditation_date=data.get("accreditation_date"),
                        facility_type=data.get("facility_type"),
                        capabilities=caps,
                        staff_specialties=data.get("staff_specialties") or [],
                        equipment_list=data.get("equipment_list") or [],
                        trust_score=trust_score,
                        trust_tier=trust_tier.value,
                        trust_flags=[{"rule": f.rule, "description": f.description, "score_impact": f.score_impact} for f in trust_flags],
                        raw_text=raw_text[:2000],
                        extraction_source=f"Row {row_id}: {raw_text[:200]}…",
                        extraction_confidence=data.get("extraction_confidence"),
                    )
                    hospitals_to_save.append(hospital)

                except Exception as e:
                    logger.error(f"Row {row_id} failed: {e}")
                    errors += 1

            session.add_all(hospitals_to_save)
            await session.commit()
            saved += len(hospitals_to_save)
            logger.info(f"Progress: {saved}/{len(df)} saved ({errors} errors)")

        logger.info(f"Ingestion complete: {saved} records saved, {errors} errors")


def main():
    parser = argparse.ArgumentParser(description="MedMap data ingestion pipeline")
    parser.add_argument("--file", required=True, help="Path to Excel file")
    parser.add_argument("--batch-size", type=int, default=100)
    parser.add_argument("--concurrency", type=int, default=5)
    parser.add_argument("--llm-extract", action="store_true", help="Use Claude for extraction (slow, accurate)")
    parser.add_argument("--limit", type=int, default=None, help="Process only N rows (for testing)")
    parser.add_argument("--clear", action="store_true", help="Clear existing records before ingestion")
    args = parser.parse_args()

    asyncio.run(ingest_file(
        file_path=args.file,
        batch_size=args.batch_size,
        concurrency=args.concurrency,
        use_llm=args.llm_extract,
        limit=args.limit,
        clear_existing=args.clear,
    ))


if __name__ == "__main__":
    main()
