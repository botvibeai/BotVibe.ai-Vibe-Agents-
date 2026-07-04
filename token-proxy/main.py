from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import re
import math
from typing import Optional

app = FastAPI(title="TokenTax0-Normalization-Proxy")

# Language expansion coefficients mapping token density differentials
SCRIPT_EXPANSION_FACTORS = {
    "en": 1.00,  # English standard
    "hi": 3.80,  # Devanagari expansion normalizer
    "ar": 3.40,  # Arabic script normalizer
    "ru": 2.20,  # Cyrillic script normalizer
    "ja": 2.50   # East Asian character normalizer
}

class NormalizationRequest(BaseModel):
    input_text: str
    declared_language_code: Optional[str] = None
    raw_provider_tokens: int

class NormalizationResponse(BaseModel):
    raw_token_count: int
    normalized_token_count: int
    evaluated_language: str
    normalization_factor: float
    computed_billing_cost_usd: float

def evaluate_script_profile(text: str, fallback_code: Optional[str]) -> str:
    # Evaluate Unicode blocks to determine the dominant character set
    if re.search(r'[\u0900-\u097F]', text):
        return "hi"
    elif re.search(r'[\u0600-\u06FF]', text):
        return "ar"
    elif re.search(r'[\u0400-\u04FF]', text):
        return "ru"
    elif re.search(r'[\u3040-\u30FF\u4E00-\u9FFF]', text):
        return "ja"
    return fallback_code if fallback_code and fallback_code in SCRIPT_EXPANSION_FACTORS else "en"

@app.post("/normalize-tokens", response_model=NormalizationResponse)
async def normalize_tokens(payload: NormalizationRequest):
    detected_lang = evaluate_script_profile(payload.input_text, payload.declared_language_code)
    factor = SCRIPT_EXPANSION_FACTORS.get(detected_lang, 1.00)

    # Calculate the normalized token count
    normalized_tokens = int(math.ceil(payload.raw_provider_tokens / factor))

    # Calculate costs based on the flat rate ($2.99 per Million Normalized Tokens)
    billing_multiplier = 2.99 / 1_000_000
    total_cost = normalized_tokens * billing_multiplier

    return NormalizationResponse(
        raw_token_count=payload.raw_provider_tokens,
        normalized_token_count=normalized_tokens,
        evaluated_language=detected_lang,
        normalization_factor=factor,
        computed_billing_cost_usd=round(total_cost, 8)
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
