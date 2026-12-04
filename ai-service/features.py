"""Shared feature definitions, scorecard scaling, and SHAP explanation helpers."""

from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple

MODEL_VERSION = "lgbm-behavioral-v1.0"

# Ordered list of all 24 behavioral features expected by the model
FEATURE_NAMES: List[str] = [
    # 1. Repayment & Punctuality
    "completed_loans_count",
    "repaid_on_time_ratio",
    "default_count",
    "avg_repayment_delta_days",
    "consecutive_on_time_streak",
    "total_repaid_volume",
    # 2. Borrowing & Leverage
    "active_loans_count",
    "active_debt_to_balance_ratio",
    "requested_to_balance_ratio",
    "requested_to_max_repaid_ratio",
    "requests_last_30d",
    "cancellation_rate",
    # 3. Negotiation & Marketplace Conduct
    "offer_acceptance_rate",
    "offer_rejection_rate",
    "avg_offer_response_hours",
    "avg_apr_flexibility",
    # 4. Wallet & Cashflow Discipline
    "wallet_balance",
    "deposit_count_30d",
    "net_cashflow_30d",
    "post_disbursement_withdrawal_ratio",
    # 5. Account Trust, Engagement & Purpose
    "account_age_days",
    "has_linked_wallet",
    "login_count_30d",
    "purpose_risk_score",
]

DEFAULT_FEATURE_VALUES: Dict[str, float] = {
    "completed_loans_count": 0.0,
    "repaid_on_time_ratio": 0.70,
    "default_count": 0.0,
    "avg_repayment_delta_days": 0.0,
    "consecutive_on_time_streak": 0.0,
    "total_repaid_volume": 0.0,
    "active_loans_count": 0.0,
    "active_debt_to_balance_ratio": 0.0,
    "requested_to_balance_ratio": 0.4,
    "requested_to_max_repaid_ratio": 1.0,
    "requests_last_30d": 0.0,
    "cancellation_rate": 0.0,
    "offer_acceptance_rate": 0.5,
    "offer_rejection_rate": 0.0,
    "avg_offer_response_hours": 12.0,
    "avg_apr_flexibility": 0.0,
    "wallet_balance": 10000.0,
    "deposit_count_30d": 0.0,
    "net_cashflow_30d": 0.0,
    "post_disbursement_withdrawal_ratio": 0.25,
    "account_age_days": 1.0,
    "has_linked_wallet": 0.0,
    "login_count_30d": 1.0,
    "purpose_risk_score": 0.35,
}

FEATURE_LABELS: Dict[str, str] = {
    "completed_loans_count": "Completed Loan History",
    "repaid_on_time_ratio": "On-Time Repayment Rate",
    "default_count": "Historical Defaults",
    "avg_repayment_delta_days": "Repayment Timeliness (Days Early/Late)",
    "consecutive_on_time_streak": "Consecutive On-Time Streak",
    "total_repaid_volume": "Total Volume Repaid",
    "active_loans_count": "Active Unpaid Loans",
    "active_debt_to_balance_ratio": "Active Debt vs. Wallet Balance",
    "requested_to_balance_ratio": "Requested Loan vs. Wallet Balance",
    "requested_to_max_repaid_ratio": "Loan Size vs. Past Max Repaid",
    "requests_last_30d": "Recent Borrowing Frequency (30d)",
    "cancellation_rate": "Loan Cancellation Rate",
    "offer_acceptance_rate": "Counter-Offer Acceptance Rate",
    "offer_rejection_rate": "Counter-Offer Decline/Expiry Rate",
    "avg_offer_response_hours": "Negotiation Response Speed",
    "avg_apr_flexibility": "Negotiation Rate Flexibility",
    "wallet_balance": "In-App Wallet Balance",
    "deposit_count_30d": "Deposit Regularity (30d)",
    "net_cashflow_30d": "30-Day Net Wallet Cashflow",
    "post_disbursement_withdrawal_ratio": "Post-Disbursement Cash-Out Velocity",
    "account_age_days": "Account Tenure",
    "has_linked_wallet": "Verified On-Chain Wallet Link",
    "login_count_30d": "Platform Activity (30d Logins)",
    "purpose_risk_score": "Loan Purpose Clarity & Category",
}

# Scorecard scaling constants (300 - 900 scale)
BASE_SCORE = 650.0
BASE_PD = 0.12
PDO = 55.0  # Points to double/halve odds of repayment
FACTOR = PDO / math.log(2.0)
BASE_ODDS = BASE_PD / (1.0 - BASE_PD)
OFFSET = BASE_SCORE + FACTOR * math.log(BASE_ODDS)


def sanitize_features(raw: Dict[str, Any]) -> Dict[str, float]:
    """Ensure all 24 features exist as finite floats."""
    clean: Dict[str, float] = {}
    for name in FEATURE_NAMES:
        val = raw.get(name, DEFAULT_FEATURE_VALUES[name])
        try:
            fval = float(val)
            if math.isnan(fval) or math.isinf(fval):
                fval = DEFAULT_FEATURE_VALUES[name]
        except (TypeError, ValueError):
            fval = DEFAULT_FEATURE_VALUES[name]
        clean[name] = fval
    return clean


def prob_to_score(pd_prob: float) -> int:
    """Convert calibrated Probability of Default in [0, 1] into a 300-900 credit score."""
    p = min(max(float(pd_prob), 0.002), 0.995)
    odds = p / (1.0 - p)
    raw_score = OFFSET - FACTOR * math.log(odds)
    return int(max(300, min(900, round(raw_score))))


def score_to_risk_tier(score: int) -> str:
    if score >= 750:
        return "EXCELLENT"
    if score >= 670:
        return "GOOD"
    if score >= 580:
        return "FAIR"
    if score >= 480:
        return "RISKY"
    return "HIGH_RISK"


def determine_confidence(completed_loans: float, account_age_days: float) -> str:
    if completed_loans >= 3:
        return "HIGH"
    if completed_loans >= 1 or account_age_days >= 14:
        return "MEDIUM"
    return "LOW"


def apply_cold_start_blend(pd_prob: float, completed_loans: float) -> float:
    """Blend model PD with a neutral student prior when loan history is scarce."""
    if completed_loans <= 0:
        return 0.65 * pd_prob + 0.35 * 0.13
    if completed_loans == 1:
        return 0.85 * pd_prob + 0.15 * 0.13
    return pd_prob


def format_feature_value(name: str, val: float) -> str:
    if name in ("repaid_on_time_ratio", "cancellation_rate", "offer_acceptance_rate", "offer_rejection_rate", "post_disbursement_withdrawal_ratio"):
        return f"{round(val * 100)}%"
    if name in ("wallet_balance", "total_repaid_volume", "net_cashflow_30d"):
        return f"₹{round(val):,}"
    if name in ("active_debt_to_balance_ratio", "requested_to_balance_ratio", "requested_to_max_repaid_ratio"):
        return f"{val:.2f}x"
    if name == "avg_repayment_delta_days":
        if val < -0.5:
            return f"{abs(val):.1f}d early"
        if val > 0.5:
            return f"{val:.1f}d late"
        return "on due date"
    if name == "avg_offer_response_hours":
        return f"{val:.1f}h"
    if name == "account_age_days":
        return f"{int(round(val))}d"
    if name == "has_linked_wallet":
        return "Linked" if val >= 0.5 else "Not linked"
    if name == "purpose_risk_score":
        if val <= 0.25:
            return "Academic / Productive"
        if val <= 0.45:
            return "Standard"
        return "Vague / Unspecified"
    return f"{int(round(val))}" if abs(val - round(val)) < 1e-6 else f"{val:.2f}"


def extract_top_shap_factors(
    shap_row: List[float],
    features: Dict[str, float],
    top_k: int = 6,
) -> List[Dict[str, Any]]:
    """
    Convert LightGBM TreeSHAP log-odds contributions (positive = higher default risk,
    negative = lower default risk) into credit score point impacts.
    """
    # Note: LightGBM pred_contrib returns [f0, f1, ..., f_{n-1}, bias]
    feature_contribs: List[Tuple[str, float]] = list(zip(FEATURE_NAMES, shap_row[: len(FEATURE_NAMES)]))
    # Score increases when default log-odds decrease -> impact_points = -FACTOR * shap_log_odds
    scored = []
    for fname, log_odds_contrib in feature_contribs:
        impact_pts = round(-FACTOR * float(log_odds_contrib))
        if impact_pts == 0:
            continue
        scored.append(
            {
                "feature": fname,
                "label": FEATURE_LABELS.get(fname, fname),
                "value": format_feature_value(fname, features[fname]),
                "impactPoints": impact_pts,
                "direction": "POSITIVE" if impact_pts > 0 else "NEGATIVE",
            }
        )

    scored.sort(key=lambda item: abs(item["impactPoints"]), reverse=True)
    return scored[:top_k]
