"""
Validator Agent — cross-checks primary agent recommendations against
medical standards and flags if the primary agent missed contradictions.
"""
import logging
from typing import List

from anthropic import AsyncAnthropic

from schemas.hospital import HospitalResponse, TrustFlag
from config import settings

logger = logging.getLogger(__name__)

VALIDATION_PROMPT = """You are a medical standards validator for Indian healthcare facilities.

Review the following hospital recommendation and identify any issues the primary AI agent may have missed.
Check against Indian medical standards (NMC guidelines, NABH standards).

Hospital Data:
{hospital_json}

Check for:
1. Staff-to-bed ratios (1 doctor per 10 beds minimum for general ward)
2. ICU nurse-to-patient ratio (1 nurse per 2 ICU beds)
3. Equipment completeness for claimed specialties
4. Licensing and accreditation consistency
5. Geographic plausibility (rural area claiming tertiary care)

Return JSON:
{
  "validation_passed": true/false,
  "issues_found": ["list of issues"],
  "confidence_adjustment": -20 to +10,
  "validator_note": "brief explanation"
}"""


async def validate_recommendations(
    hospitals: List[HospitalResponse],
    client: AsyncAnthropic | None = None,
) -> List[HospitalResponse]:
    """
    Run validator agent over primary agent's top recommendations.
    Adjusts trust scores if validator catches additional issues.
    """
    if not settings.anthropic_api_key:
        logger.warning("No Anthropic API key — skipping validator agent")
        return hospitals

    if client is None:
        client = AsyncAnthropic(api_key=settings.anthropic_api_key)

    validated = []
    for hospital in hospitals:
        try:
            hospital_json = hospital.model_dump_json(indent=2)
            prompt = VALIDATION_PROMPT.format(hospital_json=hospital_json[:2000])

            message = await client.messages.create(
                model="claude-3-5-haiku-20241022",
                max_tokens=512,
                messages=[{"role": "user", "content": prompt}],
            )

            import json
            result = json.loads(message.content[0].text)

            if not result.get("validation_passed", True):
                adjustment = result.get("confidence_adjustment", 0)
                hospital.trust_score = max(0, hospital.trust_score + adjustment)
                for issue in result.get("issues_found", []):
                    hospital.trust_flags.append(f"[Validator] {issue}")
                logger.info(f"Validator flagged '{hospital.name}': {result.get('validator_note')}")

        except Exception as e:
            logger.error(f"Validation failed for '{hospital.name}': {e}")

        validated.append(hospital)

    return validated
