"""
Rule-based trust scoring engine with LLM-assisted contradiction detection.
Scores each hospital record 0-100 based on internal consistency.
"""
from typing import List, Tuple
import logging

from schemas.hospital import HospitalExtracted, TrustFlag, TrustTier

logger = logging.getLogger(__name__)

STARTING_SCORE = 100

CONTRADICTION_RULES: List[Tuple[str, str, int]] = [
    # (rule_id, description, score_penalty)
    ("surgery_no_anesthesiologist",
     "Claims Advanced Surgery but no Anesthesiologist listed in staff",
     30),
    ("icu_no_ventilators",
     "Claims ICU Available but no ventilators or monitors listed",
     25),
    ("emergency_no_night_staff",
     "Claims 24/7 Emergency but no night staff mentioned",
     20),
    ("nicu_no_equipment",
     "Claims Neonatal Care but no NICU equipment listed",
     25),
    ("oncology_no_oncologist",
     "Claims Oncology Dept but no oncologist in staff list",
     30),
    ("nabh_no_date",
     "Claims NABH Accreditation but no accreditation date provided",
     15),
    ("cardiac_no_cath_lab",
     "Claims Cardiac Surgery but no cath lab or cardiac ICU mentioned",
     25),
    ("dialysis_no_nephrologist",
     "Claims Dialysis but no nephrologist listed",
     20),
    ("surgery_no_ot",
     "Claims Surgery but no operation theatre mentioned",
     20),
    ("high_bed_count_no_icu",
     "Claims 200+ beds but no ICU mentioned",
     15),
]


def compute_trust_score(hospital: HospitalExtracted) -> Tuple[int, List[TrustFlag]]:
    """
    Apply all contradiction rules and return (final_score, triggered_flags).
    """
    score = STARTING_SCORE
    triggered_flags: List[TrustFlag] = []
    caps = hospital.capabilities
    staff = [s.lower() for s in hospital.staff_specialties]
    equipment = [e.lower() for e in hospital.equipment_list]

    def has_staff(*keywords):
        return any(any(kw in s for kw in keywords) for s in staff)

    def has_equipment(*keywords):
        return any(any(kw in e for kw in keywords) for e in equipment)

    checks = [
        (
            "surgery_no_anesthesiologist",
            caps.surgery is True and not has_staff("anesthesiolog", "anaesthesiolog"),
        ),
        (
            "icu_no_ventilators",
            caps.icu is True and not has_equipment("ventilator") and (hospital.ventilator_count or 0) == 0,
        ),
        (
            "emergency_no_night_staff",
            caps.emergency_24h is True and not has_staff("night", "24/7", "resident"),
        ),
        (
            "nicu_no_equipment",
            caps.nicu is True and not has_equipment("incubator", "nicu", "neonatal"),
        ),
        (
            "oncology_no_oncologist",
            caps.oncology is True and not has_staff("oncolog"),
        ),
        (
            "nabh_no_date",
            bool(hospital.accreditation) and hospital.accreditation_date is None,
        ),
        (
            "cardiac_no_cath_lab",
            caps.cardiac_surgery is True and not has_equipment("cath lab", "catheterization", "cardiac icu"),
        ),
        (
            "dialysis_no_nephrologist",
            caps.dialysis is True and not has_staff("nephrolog"),
        ),
        (
            "surgery_no_ot",
            caps.surgery is True and not has_equipment("operation theatre", "ot ", "operating room"),
        ),
        (
            "high_bed_count_no_icu",
            (hospital.bed_count or 0) >= 200 and caps.icu is False,
        ),
    ]

    rule_map = {r[0]: r for r in CONTRADICTION_RULES}

    for rule_id, triggered in checks:
        if triggered and rule_id in rule_map:
            _, description, penalty = rule_map[rule_id]
            score -= penalty
            triggered_flags.append(TrustFlag(
                rule=rule_id,
                description=description,
                score_impact=-penalty,
            ))

    # Reward for completeness
    if hospital.accreditation and hospital.accreditation_date:
        score = min(score + 5, 100)
    if hospital.extraction_confidence and hospital.extraction_confidence >= 0.9:
        score = min(score + 3, 100)

    final_score = max(0, min(score, 100))

    logger.debug(f"Trust scored '{hospital.name}': {final_score} ({len(triggered_flags)} flags)")
    return final_score, triggered_flags


def get_trust_tier(score: int) -> TrustTier:
    if score >= 75:
        return TrustTier.HIGH
    if score >= 40:
        return TrustTier.MEDIUM
    return TrustTier.LOW


def should_trigger_tavily(score: int, threshold: int = 50) -> bool:
    return score < threshold
