"""
SQLAlchemy ORM models and database session management.
Uses SQLite for local dev; swap DATABASE_URL for PostgreSQL in production.
"""
import json
import logging
from pathlib import Path
from typing import Optional

from sqlalchemy import (
    Boolean, Column, Float, Integer, String, Text, create_engine, or_, func
)
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from config import settings

logger = logging.getLogger(__name__)

# Allow SQLite override for local dev when no PostgreSQL is configured
_db_url = settings.database_url
if _db_url.startswith("postgresql") and "localhost" in _db_url:
    _sqlite_path = Path(__file__).parent.parent / "data" / "medmap.db"
    _sqlite_path.parent.mkdir(parents=True, exist_ok=True)
    _db_url = f"sqlite:///{_sqlite_path}"
    logger.info(f"Using SQLite at {_sqlite_path}")

connect_args = {"check_same_thread": False} if _db_url.startswith("sqlite") else {}
engine = create_engine(_db_url, connect_args=connect_args, echo=False)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    pass


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)

    # Contact
    official_phone = Column(String)
    email = Column(String)
    official_website = Column(String)

    # Address
    address_line1 = Column(String)
    address_city = Column(String, index=True)
    address_state = Column(String, index=True)
    address_zip = Column(String)

    # Facility metadata
    facility_type = Column(String, index=True)   # clinic, hospital, dentist…
    operator_type = Column(String)               # private, government…
    year_established = Column(Integer)
    description = Column(Text)
    number_doctors = Column(Integer)
    capacity = Column(Integer)                   # bed capacity

    # Specialties / procedures / equipment stored as JSON strings
    specialties_json = Column(Text, default="[]")
    procedures_json = Column(Text, default="[]")
    equipment_json = Column(Text, default="[]")
    capability_json = Column(Text, default="[]")   # raw capability statements

    # Derived boolean capabilities (for trust scoring)
    cap_icu = Column(Boolean)
    cap_surgery = Column(Boolean)
    cap_emergency_24h = Column(Boolean)
    cap_dialysis = Column(Boolean)
    cap_nicu = Column(Boolean)
    cap_oncology = Column(Boolean)
    cap_trauma = Column(Boolean)
    cap_blood_bank = Column(Boolean)
    cap_cardiac_surgery = Column(Boolean)
    cap_neurosurgery = Column(Boolean)
    cap_burn_unit = Column(Boolean)
    cap_psychiatric = Column(Boolean)

    # Trust scoring
    trust_score = Column(Integer, default=50)
    trust_tier = Column(String, default="medium")
    trust_flags_json = Column(Text, default="[]")

    # Geolocation
    latitude = Column(Float)
    longitude = Column(Float)

    # Social / verification signals
    social_media_count = Column(Integer)
    has_affiliated_staff = Column(Boolean)
    has_logo = Column(Boolean)
    follower_count = Column(Integer)

    def specialties(self) -> list:
        try:
            return json.loads(self.specialties_json or "[]")
        except Exception:
            return []

    def procedures(self) -> list:
        try:
            return json.loads(self.procedures_json or "[]")
        except Exception:
            return []

    def equipment(self) -> list:
        try:
            return json.loads(self.equipment_json or "[]")
        except Exception:
            return []

    def capabilities_raw(self) -> list:
        try:
            return json.loads(self.capability_json or "[]")
        except Exception:
            return []

    def trust_flags(self) -> list[str]:
        try:
            return json.loads(self.trust_flags_json or "[]")
        except Exception:
            return []

    def to_response_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "city": self.address_city,
            "state": self.address_state,
            "district": None,
            "pin_code": self.address_zip,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "bed_count": self.capacity,
            "icu_beds": None,
            "ventilator_count": None,
            "staff_specialties": self.specialties(),
            "equipment_list": self.equipment(),
            "accreditation": None,
            "accreditation_date": None,
            "capabilities": {
                "icu": self.cap_icu,
                "surgery": self.cap_surgery,
                "emergency_24h": self.cap_emergency_24h,
                "dialysis": self.cap_dialysis,
                "nicu": self.cap_nicu,
                "oncology": self.cap_oncology,
                "trauma": self.cap_trauma,
                "blood_bank": self.cap_blood_bank,
                "cardiac_surgery": self.cap_cardiac_surgery,
                "neurosurgery": self.cap_neurosurgery,
                "burn_unit": self.cap_burn_unit,
                "psychiatric": self.cap_psychiatric,
            },
            "trust_score": self.trust_score,
            "trust_tier": self.trust_tier,
            "trust_flags": self.trust_flags(),
            "tavily_verified": False,
            "tavily_summary": None,
            "distance_km": None,
            "raw_text": self.description,
            "extraction_source": f"VF Dataset — {self.name}, {self.address_city}",
            "extraction_confidence": None,
            # Extra fields
            "facility_type": self.facility_type,
            "phone": self.official_phone,
            "website": self.official_website,
            "number_doctors": self.number_doctors,
            "specialties": self.specialties(),
            "procedures": self.procedures(),
            "description": self.description,
        }


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables created.")
