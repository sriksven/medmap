from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from enum import Enum


class TrustTier(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class Capabilities(BaseModel):
    icu: Optional[bool] = None
    surgery: Optional[bool] = None
    emergency_24h: Optional[bool] = None
    dialysis: Optional[bool] = None
    nicu: Optional[bool] = None
    oncology: Optional[bool] = None
    trauma: Optional[bool] = None
    blood_bank: Optional[bool] = None
    cardiac_surgery: Optional[bool] = None
    neurosurgery: Optional[bool] = None
    burn_unit: Optional[bool] = None
    psychiatric: Optional[bool] = None


class HospitalBase(BaseModel):
    name: str
    city: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    pin_code: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class HospitalExtracted(HospitalBase):
    """Structured data extracted by LLM from raw record."""
    bed_count: Optional[int] = None
    icu_beds: Optional[int] = None
    ventilator_count: Optional[int] = None
    staff_specialties: List[str] = Field(default_factory=list)
    equipment_list: List[str] = Field(default_factory=list)
    accreditation: Optional[str] = None
    accreditation_date: Optional[str] = None
    capabilities: Capabilities = Field(default_factory=Capabilities)
    raw_text: Optional[str] = None
    extraction_source: Optional[str] = None
    extraction_confidence: Optional[float] = None


class TrustFlag(BaseModel):
    rule: str
    description: str
    score_impact: int


class HospitalTrustScore(BaseModel):
    hospital_id: int
    base_score: int
    final_score: int
    tier: TrustTier
    flags: List[TrustFlag] = Field(default_factory=list)
    tavily_verified: bool = False
    tavily_query: Optional[str] = None
    tavily_summary: Optional[str] = None
    tavily_score_adjustment: int = 0


class HospitalResponse(HospitalExtracted):
    """Full hospital record returned to frontend."""
    id: int
    trust_score: int
    trust_tier: TrustTier
    trust_flags: List[str] = Field(default_factory=list)
    tavily_verified: bool = False
    tavily_summary: Optional[str] = None
    distance_km: Optional[float] = None

    class Config:
        from_attributes = True


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=5, max_length=500)
    lat: Optional[float] = None
    lng: Optional[float] = None
    radius_km: Optional[float] = None
    max_results: int = Field(default=10, ge=1, le=50)
    min_trust_score: Optional[int] = Field(default=None, ge=0, le=100)


class AgentStep(BaseModel):
    type: str
    title: str
    message: Optional[str] = None
    count: Optional[int] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class SearchResponse(BaseModel):
    query: str
    results: List[HospitalResponse]
    total: int
    agent_steps: List[AgentStep] = Field(default_factory=list)
    mlflow_run_id: Optional[str] = None
