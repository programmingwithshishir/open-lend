"""
OpenLend Behavioral Credit Scoring Microservice (Starlette + LightGBM + TreeSHAP).

Endpoints:
  GET  /health      - Service health and loaded model version
  GET  /model-info  - Feature schema and validation metrics
  POST /score       - Score a single borrower feature vector with TreeSHAP explanations
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Dict

import joblib
import pandas as pd
import uvicorn
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route

from features import (
    FEATURE_NAMES,
    MODEL_VERSION,
    apply_cold_start_blend,
    determine_confidence,
    extract_top_shap_factors,
    prob_to_score,
    sanitize_features,
    score_to_risk_tier,
)
from generate_and_train import MODEL_PATH, train_and_save


def load_or_train_model() -> Dict[str, Any]:
    if not MODEL_PATH.exists():
        print("[AI Service] Model artifact not found. Training initial model...")
        train_and_save()
    return joblib.load(MODEL_PATH)


ARTIFACT = load_or_train_model()


def score_borrower_payload(raw_features: Dict[str, Any]) -> Dict[str, Any]:
    clean = sanitize_features(raw_features)
    X_df = pd.DataFrame([[clean[name] for name in FEATURE_NAMES]], columns=FEATURE_NAMES)

    calibrated_model = ARTIFACT["calibratedModel"]
    explainer_model = ARTIFACT["explainerModel"]

    raw_pd = float(calibrated_model.predict_proba(X_df)[0, 1])
    blended_pd = apply_cold_start_blend(raw_pd, clean["completed_loans_count"])

    score = prob_to_score(blended_pd)
    risk_tier = score_to_risk_tier(score)
    confidence = determine_confidence(clean["completed_loans_count"], clean["account_age_days"])

    # Exact TreeSHAP feature contributions directly from LightGBM
    shap_matrix = explainer_model.booster_.predict(X_df, pred_contrib=True)
    top_factors = extract_top_shap_factors(shap_matrix[0].tolist(), clean, top_k=6)

    # Ensure cold-start context is visible when history is empty
    if clean["completed_loans_count"] <= 0:
        has_cold_start_note = any(f["feature"] == "completed_loans_count" for f in top_factors)
        if not has_cold_start_note:
            top_factors.append(
                {
                    "feature": "completed_loans_count",
                    "label": "Limited Loan History (Cold Start Prior)",
                    "value": "0 completed loans",
                    "impactPoints": 0,
                    "direction": "NEUTRAL",
                }
            )

    return {
        "score": score,
        "defaultProbability": round(blended_pd, 4),
        "rawDefaultProbability": round(raw_pd, 4),
        "riskTier": risk_tier,
        "confidence": confidence,
        "topFactors": top_factors,
        "featuresUsed": clean,
        "modelVersion": ARTIFACT.get("modelVersion", MODEL_VERSION),
    }


async def health(_request: Request) -> JSONResponse:
    return JSONResponse(
        {
            "status": "ok",
            "modelLoaded": True,
            "modelVersion": ARTIFACT.get("modelVersion", MODEL_VERSION),
            "featureCount": len(FEATURE_NAMES),
        }
    )


async def model_info(_request: Request) -> JSONResponse:
    return JSONResponse(
        {
            "modelVersion": ARTIFACT.get("modelVersion", MODEL_VERSION),
            "features": FEATURE_NAMES,
            "metrics": ARTIFACT.get("metrics", {}),
        }
    )


async def score_endpoint(request: Request) -> JSONResponse:
    try:
        body = await request.json()
    except json.JSONDecodeError:
        return JSONResponse({"error": "Invalid JSON body"}, status_code=400)

    raw_features = body.get("features", body) if isinstance(body, dict) else {}
    if not isinstance(raw_features, dict):
        return JSONResponse({"error": "Expected JSON object of borrower features"}, status_code=400)

    result = score_borrower_payload(raw_features)
    return JSONResponse(result)


app = Starlette(
    debug=False,
    routes=[
        Route("/health", health, methods=["GET"]),
        Route("/model-info", model_info, methods=["GET"]),
        Route("/score", score_endpoint, methods=["POST"]),
    ],
)

if __name__ == "__main__":
    port = int(os.environ.get("AI_SERVICE_PORT", "8000"))
    uvicorn.run(app, host="127.0.0.1", port=port)
