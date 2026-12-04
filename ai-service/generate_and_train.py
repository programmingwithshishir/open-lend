"""
Synthetic behavioral dataset generator + model training & calibration pipeline for OpenLend.

Generates realistic multi-loan borrower histories across 6 student/micro-borrower archetypes,
computes strictly point-in-time behavioral features (zero data leakage), trains and compares
Logistic Regression vs. LightGBM, calibrates probabilities via GroupKFold / isotonic regression,
and saves the production artifact to `ai-service/artifacts/credit_model.joblib`.
"""

from __future__ import annotations

import json
import math
import os
from pathlib import Path
from typing import Dict, List

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, average_precision_score, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from features import FEATURE_NAMES, MODEL_VERSION, prob_to_score

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACT_DIR / "credit_model.joblib"
METRICS_PATH = ARTIFACT_DIR / "training_metrics.json"


def sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-max(min(x, 20.0), -20.0)))


def ks_statistic(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    pos = np.sort(y_prob[y_true == 1])
    neg = np.sort(y_prob[y_true == 0])
    if len(pos) == 0 or len(neg) == 0:
        return 0.0
    thresholds = np.linspace(0.0, 1.0, 200)
    cdf_pos = np.searchsorted(pos, thresholds, side="right") / len(pos)
    cdf_neg = np.searchsorted(neg, thresholds, side="right") / len(neg)
    return float(np.max(np.abs(cdf_neg - cdf_pos)))


def simulate_borrower_histories(n_users: int = 3500, seed: int = 42) -> pd.DataFrame:
    """
    Simulate realistic borrower journeys over time with 6 behavioral archetypes:
      0: Disciplined Student (30%)
      1: Steady Everyday Borrower (25%)
      2: Cash-Strapped but Honest (18%)
      3: Erratic / Disorganized (12%)
      4: Over-Leveraged / Desperate (10%)
      5: High-Risk / Strategic Defaulter (5%)
    """
    rng = np.random.default_rng(seed)
    archetype_probs = [0.30, 0.25, 0.18, 0.12, 0.10, 0.05]

    rows: List[Dict[str, float]] = []

    for user_idx in range(n_users):
        arch = int(rng.choice(6, p=archetype_probs))

        # Latent traits per archetype
        if arch == 0:  # Disciplined
            base_reliability = rng.uniform(0.88, 0.98)
            base_balance = rng.uniform(8000, 28000)
            deposit_rate = rng.uniform(1.5, 4.0)
            cashout_tendency = rng.uniform(0.05, 0.25)
            cancel_tendency = rng.uniform(0.0, 0.08)
            response_hours_base = rng.uniform(1.0, 8.0)
            wallet_link_prob = 0.85
            purpose_risk_mean = 0.15
            n_loans = int(rng.integers(2, 9))
        elif arch == 1:  # Steady
            base_reliability = rng.uniform(0.75, 0.90)
            base_balance = rng.uniform(5000, 16000)
            deposit_rate = rng.uniform(0.8, 2.5)
            cashout_tendency = rng.uniform(0.15, 0.45)
            cancel_tendency = rng.uniform(0.03, 0.15)
            response_hours_base = rng.uniform(4.0, 18.0)
            wallet_link_prob = 0.65
            purpose_risk_mean = 0.24
            n_loans = int(rng.integers(1, 7))
        elif arch == 2:  # Cash-strapped but honest
            base_reliability = rng.uniform(0.68, 0.84)
            base_balance = rng.uniform(1200, 6000)
            deposit_rate = rng.uniform(0.5, 2.0)
            cashout_tendency = rng.uniform(0.35, 0.65)
            cancel_tendency = rng.uniform(0.05, 0.20)
            response_hours_base = rng.uniform(6.0, 24.0)
            wallet_link_prob = 0.55
            purpose_risk_mean = 0.28
            n_loans = int(rng.integers(1, 6))
        elif arch == 3:  # Erratic / disorganized
            base_reliability = rng.uniform(0.45, 0.68)
            base_balance = rng.uniform(1500, 9000)
            deposit_rate = rng.uniform(0.2, 1.5)
            cashout_tendency = rng.uniform(0.40, 0.75)
            cancel_tendency = rng.uniform(0.15, 0.40)
            response_hours_base = rng.uniform(18.0, 72.0)
            wallet_link_prob = 0.35
            purpose_risk_mean = 0.45
            n_loans = int(rng.integers(1, 5))
        elif arch == 4:  # Over-leveraged
            base_reliability = rng.uniform(0.35, 0.60)
            base_balance = rng.uniform(300, 3500)
            deposit_rate = rng.uniform(0.0, 0.9)
            cashout_tendency = rng.uniform(0.65, 0.95)
            cancel_tendency = rng.uniform(0.10, 0.30)
            response_hours_base = rng.uniform(10.0, 48.0)
            wallet_link_prob = 0.30
            purpose_risk_mean = 0.52
            n_loans = int(rng.integers(2, 6))
        else:  # High-risk / strategic defaulter
            base_reliability = rng.uniform(0.12, 0.38)
            base_balance = rng.uniform(200, 4000)
            deposit_rate = rng.uniform(0.0, 0.5)
            cashout_tendency = rng.uniform(0.80, 1.0)
            cancel_tendency = rng.uniform(0.15, 0.45)
            response_hours_base = rng.uniform(20.0, 96.0)
            wallet_link_prob = 0.15
            purpose_risk_mean = 0.68
            n_loans = int(rng.integers(1, 4))

        has_linked_wallet = 1.0 if rng.random() < wallet_link_prob else 0.0
        account_age = float(rng.integers(1, 25))

        # Running borrower state (strictly before each new loan decision)
        completed_loans = 0
        repaid_on_time = 0
        default_count = 0
        repay_deltas: List[float] = []
        streak = 0
        total_repaid_volume = 0.0
        max_repaid_amount = 0.0
        active_loans = 0
        active_debt = 0.0
        cancelled_count = 0
        total_requests = 0
        offers_received = 0
        offers_accepted = 0
        offers_rejected = 0
        response_hours_list: List[float] = []
        apr_flex_list: List[float] = []
        cashout_ratios: List[float] = []
        current_balance = base_balance

        for step in range(n_loans):
            # Advance time between requests
            account_age += float(rng.integers(5, 40))
            req_amount = float(np.round(rng.uniform(1000, 15000), -2))
            if arch in (4, 5) and step >= 1:
                req_amount *= rng.uniform(1.1, 1.6)
            purpose_risk = float(np.clip(rng.normal(purpose_risk_mean, 0.12), 0.05, 0.95))

            deposit_count_30d = float(rng.poisson(deposit_rate))
            inflow_30d = deposit_count_30d * rng.uniform(800, 3500)
            outflow_30d = rng.uniform(0.2, 1.1) * inflow_30d + (2500 if arch >= 4 else 0)
            net_cashflow_30d = inflow_30d - outflow_30d
            current_balance = max(100.0, current_balance + net_cashflow_30d * 0.25)

            requests_last_30d = float(
                min(6, rng.poisson(2.4 if arch == 4 else (1.5 if arch >= 3 else 0.7)))
            )
            login_count_30d = float(
                max(1, rng.poisson(14 if arch <= 1 else (7 if arch <= 3 else 3)))
            )

            # Snapshot point-in-time features BEFORE this loan outcome
            repaid_on_time_ratio = (
                repaid_on_time / completed_loans if completed_loans > 0 else 0.70
            )
            avg_repay_delta = float(np.mean(repay_deltas)) if repay_deltas else 0.0
            active_debt_to_bal = active_debt / max(current_balance, 100.0)
            req_to_bal = req_amount / max(current_balance, 100.0)
            req_to_max_repaid = req_amount / max(max_repaid_amount, 2000.0)
            cancel_rate = cancelled_count / max(1, total_requests)

            acc_rate = offers_accepted / max(1, offers_received) if offers_received > 0 else 0.5
            rej_rate = offers_rejected / max(1, offers_received) if offers_received > 0 else 0.0
            avg_resp_hrs = float(np.mean(response_hours_list)) if response_hours_list else 12.0
            avg_apr_flex = float(np.mean(apr_flex_list)) if apr_flex_list else 0.0
            avg_cashout = float(np.mean(cashout_ratios)) if cashout_ratios else cashout_tendency * 0.6

            # True latent default risk combining behavioral signals + noise
            logit_pd = (
                -1.85
                - 1.95 * (repaid_on_time_ratio - 0.70) * (1.0 if completed_loans > 0 else 0.2)
                + 1.35 * min(default_count, 3)
                + 0.06 * max(-5.0, min(20.0, avg_repay_delta))
                - 0.28 * min(streak, 6)
                + 0.65 * min(active_loans, 3)
                + 0.35 * min(active_debt_to_bal, 4.0)
                + 0.28 * min(req_to_bal, 4.0)
                + 0.22 * min(max(req_to_max_repaid - 1.0, 0.0), 3.0)
                + 0.25 * max(requests_last_30d - 1.0, 0.0)
                + 1.15 * cancel_rate
                + 0.90 * rej_rate
                + 0.012 * min(avg_resp_hrs, 72.0)
                + 1.10 * max(avg_cashout - 0.35, 0.0)
                - 0.22 * min(deposit_count_30d, 5)
                - 0.30 * has_linked_wallet
                - 0.012 * min(account_age, 90.0)
                - 0.04 * min(login_count_30d, 20)
                + 1.25 * (purpose_risk - 0.30)
                + float(rng.normal(0.0, 0.35))
            )
            true_pd = sigmoid(logit_pd)
            y_default = int(rng.random() < true_pd)

            rows.append(
                {
                    "user_id": user_idx,
                    "completed_loans_count": float(completed_loans),
                    "repaid_on_time_ratio": float(repaid_on_time_ratio),
                    "default_count": float(default_count),
                    "avg_repayment_delta_days": float(avg_repay_delta),
                    "consecutive_on_time_streak": float(streak),
                    "total_repaid_volume": float(total_repaid_volume),
                    "active_loans_count": float(active_loans),
                    "active_debt_to_balance_ratio": float(active_debt_to_bal),
                    "requested_to_balance_ratio": float(req_to_bal),
                    "requested_to_max_repaid_ratio": float(req_to_max_repaid),
                    "requests_last_30d": float(requests_last_30d),
                    "cancellation_rate": float(cancel_rate),
                    "offer_acceptance_rate": float(acc_rate),
                    "offer_rejection_rate": float(rej_rate),
                    "avg_offer_response_hours": float(avg_resp_hrs),
                    "avg_apr_flexibility": float(avg_apr_flex),
                    "wallet_balance": float(current_balance),
                    "deposit_count_30d": float(deposit_count_30d),
                    "net_cashflow_30d": float(net_cashflow_30d),
                    "post_disbursement_withdrawal_ratio": float(avg_cashout),
                    "account_age_days": float(account_age),
                    "has_linked_wallet": float(has_linked_wallet),
                    "login_count_30d": float(login_count_30d),
                    "purpose_risk_score": float(purpose_risk),
                    "target_default": y_default,
                }
            )

            # Simulate post-decision lifecycle update for the next step
            total_requests += 1
            if rng.random() < cancel_tendency:
                cancelled_count += 1
                continue

            n_offers = int(rng.integers(1, 4))
            offers_received += n_offers
            offers_accepted += 1
            offers_rejected += int(rng.binomial(max(0, n_offers - 1), 0.35 if arch >= 3 else 0.15))
            response_hours_list.append(float(max(0.5, rng.normal(response_hours_base, response_hours_base * 0.3))))
            apr_flex_list.append(float(rng.normal(1.2 if arch <= 2 else 0.2, 1.0)))
            cashout_ratios.append(float(np.clip(rng.normal(cashout_tendency, 0.12), 0.0, 1.0)))

            # Sometimes a loan stays active while a second concurrent one is requested
            if step == 0 and n_loans > 2 and rng.random() < (0.35 if arch >= 4 else 0.08):
                active_loans += 1
                active_debt += req_amount
            else:
                completed_loans += 1
                if y_default == 1:
                    default_count += 1
                    streak = 0
                    repay_deltas.append(float(rng.uniform(12.0, 45.0)))
                else:
                    on_time = rng.random() < base_reliability
                    if on_time:
                        repaid_on_time += 1
                        streak += 1
                        repay_deltas.append(float(rng.uniform(-7.0, 0.0)))
                    else:
                        streak = 0
                        repay_deltas.append(float(rng.uniform(1.0, 6.0)))
                    total_repaid_volume += req_amount
                    max_repaid_amount = max(max_repaid_amount, req_amount)

    return pd.DataFrame(rows)


def train_and_save() -> Dict[str, object]:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    print("[AI Train] Simulating behavioral borrower dataset...")
    df = simulate_borrower_histories(n_users=3500, seed=42)
    X = df[FEATURE_NAMES]
    y = df["target_default"].values
    groups = df["user_id"].values

    print(f"[AI Train] Dataset shape: {X.shape}, Default rate: {y.mean():.2%}")

    # User-grouped split so the same borrower never leaks across train and test
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(splitter.split(X, y, groups))

    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y[train_idx], y[test_idx]

    # 1. Baseline: Logistic Regression
    lr_pipe = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
        ]
    )
    lr_pipe.fit(X_train, y_train)
    lr_probs = lr_pipe.predict_proba(X_test)[:, 1]

    # 2. Primary Model: LightGBM Classifier + Isotonic Calibration
    base_lgbm = lgb.LGBMClassifier(
        n_estimators=220,
        learning_rate=0.04,
        num_leaves=31,
        min_child_samples=40,
        subsample=0.85,
        colsample_bytree=0.85,
        reg_alpha=0.5,
        reg_lambda=1.0,
        random_state=42,
        verbose=-1,
    )
    base_lgbm.fit(X_train, y_train)

    calibrated_lgbm = CalibratedClassifierCV(
        estimator=lgb.LGBMClassifier(
            n_estimators=220,
            learning_rate=0.04,
            num_leaves=31,
            min_child_samples=40,
            subsample=0.85,
            colsample_bytree=0.85,
            reg_alpha=0.5,
            reg_lambda=1.0,
            random_state=42,
            verbose=-1,
        ),
        method="isotonic",
        cv=5,
    )
    calibrated_lgbm.fit(X_train, y_train)
    lgb_probs = calibrated_lgbm.predict_proba(X_test)[:, 1]

    metrics = {
        "modelVersion": MODEL_VERSION,
        "datasetRows": int(len(df)),
        "uniqueUsers": int(df["user_id"].nunique()),
        "defaultRate": round(float(y.mean()), 4),
        "logisticBaseline": {
            "rocAuc": round(float(roc_auc_score(y_test, lr_probs)), 4),
            "prAuc": round(float(average_precision_score(y_test, lr_probs)), 4),
            "brierScore": round(float(brier_score_loss(y_test, lr_probs)), 4),
            "ksStatistic": round(ks_statistic(y_test, lr_probs), 4),
        },
        "lightgbmCalibrated": {
            "rocAuc": round(float(roc_auc_score(y_test, lgb_probs)), 4),
            "prAuc": round(float(average_precision_score(y_test, lgb_probs)), 4),
            "brierScore": round(float(brier_score_loss(y_test, lgb_probs)), 4),
            "ksStatistic": round(ks_statistic(y_test, lgb_probs), 4),
        },
        "sampleScores": {
            "testMeanScore": round(float(np.mean([prob_to_score(p) for p in lgb_probs])), 1),
            "nonDefaultMeanScore": round(
                float(np.mean([prob_to_score(p) for p, yt in zip(lgb_probs, y_test) if yt == 0])), 1
            ),
            "defaultMeanScore": round(
                float(np.mean([prob_to_score(p) for p, yt in zip(lgb_probs, y_test) if yt == 1])), 1
            ),
        },
    }

    artifact = {
        "modelVersion": MODEL_VERSION,
        "featureNames": FEATURE_NAMES,
        "calibratedModel": calibrated_lgbm,
        "explainerModel": base_lgbm,  # Used for exact TreeSHAP via pred_contrib=True
        "metrics": metrics,
    }
    joblib.dump(artifact, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))

    print("[AI Train] Evaluation Metrics:")
    print(json.dumps(metrics, indent=2))
    print(f"[AI Train] Saved model artifact to {MODEL_PATH}")
    return metrics


if __name__ == "__main__":
    train_and_save()
