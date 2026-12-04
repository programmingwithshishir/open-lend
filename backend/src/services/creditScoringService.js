import prisma from "../db/prisma.js";

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

const POSITIVE_PURPOSE_KEYWORDS = [
  "tuition",
  "exam",
  "fee",
  "fees",
  "book",
  "books",
  "textbook",
  "laptop",
  "hardware",
  "lab",
  "project",
  "robotics",
  "iot",
  "ml",
  "machine learning",
  "course",
  "research",
  "semester",
  "college",
  "software",
  "workshop",
];

const MODERATE_PURPOSE_KEYWORDS = [
  "hostel",
  "mess",
  "rent",
  "medical",
  "health",
  "repair",
  "travel",
  "internship",
  "deposit",
  "equipment",
];

const VAGUE_PURPOSE_KEYWORDS = ["urgent", "cash", "personal", "misc", "need money", "emergency", "help"];

export function computePurposeRiskScore(purpose) {
  if (!purpose || !purpose.trim()) return 0.55;
  const text = purpose.toLowerCase().trim();

  if (POSITIVE_PURPOSE_KEYWORDS.some((kw) => text.includes(kw))) {
    return text.length >= 20 ? 0.14 : 0.2;
  }
  if (MODERATE_PURPOSE_KEYWORDS.some((kw) => text.includes(kw))) {
    return 0.28;
  }
  if (VAGUE_PURPOSE_KEYWORDS.some((kw) => text.includes(kw)) || text.length < 12) {
    return 0.52;
  }
  return 0.32;
}

function probToScore(pdProb) {
  const p = Math.min(Math.max(Number(pdProb) || 0.14, 0.002), 0.995);
  const pdo = 55.0;
  const factor = pdo / Math.log(2.0);
  const baseOdds = 0.12 / 0.88;
  const offset = 650.0 + factor * Math.log(baseOdds);
  const raw = offset - factor * Math.log(p / (1.0 - p));
  return Math.max(300, Math.min(900, Math.round(raw)));
}

function scoreToRiskTier(score) {
  if (score >= 750) return "EXCELLENT";
  if (score >= 670) return "GOOD";
  if (score >= 580) return "FAIR";
  if (score >= 480) return "RISKY";
  return "HIGH_RISK";
}

function determineConfidence(completedLoans, accountAgeDays) {
  if (completedLoans >= 3) return "HIGH";
  if (completedLoans >= 1 || accountAgeDays >= 14) return "MEDIUM";
  return "LOW";
}

/**
 * Fallback deterministic scorer used ONLY if the Python LightGBM microservice is offline.
 */
function scoreWithFallback(features) {
  const completed = features.completed_loans_count;
  let logit = -1.75;

  if (completed > 0) {
    logit -= 1.85 * (features.repaid_on_time_ratio - 0.7);
  }
  logit += 1.3 * Math.min(features.default_count, 3);
  logit += 0.055 * Math.max(-5, Math.min(20, features.avg_repayment_delta_days));
  logit -= 0.26 * Math.min(features.consecutive_on_time_streak, 6);
  logit += 0.6 * Math.min(features.active_loans_count, 3);
  logit += 0.32 * Math.min(features.active_debt_to_balance_ratio, 4);
  logit += 0.25 * Math.min(features.requested_to_balance_ratio, 4);
  logit += 0.22 * Math.max(features.requests_last_30d - 1, 0);
  logit += 1.1 * features.cancellation_rate;
  logit += 0.85 * features.offer_rejection_rate;
  logit += 1.0 * Math.max(features.post_disbursement_withdrawal_ratio - 0.35, 0);
  logit -= 0.2 * Math.min(features.deposit_count_30d, 5);
  logit -= 0.28 * features.has_linked_wallet;
  logit -= 0.01 * Math.min(features.account_age_days, 90);
  logit -= 0.035 * Math.min(features.login_count_30d, 20);
  logit += 1.15 * (features.purpose_risk_score - 0.3);

  const rawPd = 1.0 / (1.0 + Math.exp(-Math.max(-15, Math.min(15, logit))));
  const blendedPd =
    completed <= 0
      ? 0.65 * rawPd + 0.35 * 0.13
      : completed === 1
      ? 0.85 * rawPd + 0.15 * 0.13
      : rawPd;

  const score = probToScore(blendedPd);
  const factors = [];

  if (completed > 0) {
    factors.push({
      feature: "repaid_on_time_ratio",
      label: "On-Time Repayment Rate",
      value: `${Math.round(features.repaid_on_time_ratio * 100)}%`,
      impactPoints: Math.round((features.repaid_on_time_ratio - 0.7) * 90),
      direction: features.repaid_on_time_ratio >= 0.7 ? "POSITIVE" : "NEGATIVE",
    });
  } else {
    factors.push({
      feature: "completed_loans_count",
      label: "Limited Loan History (Cold Start Prior)",
      value: "0 completed loans",
      impactPoints: 0,
      direction: "NEUTRAL",
    });
  }

  if (features.default_count > 0) {
    factors.push({
      feature: "default_count",
      label: "Historical Defaults",
      value: `${features.default_count}`,
      impactPoints: -Math.round(features.default_count * 75),
      direction: "NEGATIVE",
    });
  }

  if (features.has_linked_wallet >= 0.5) {
    factors.push({
      feature: "has_linked_wallet",
      label: "Verified On-Chain Wallet Link",
      value: "Linked",
      impactPoints: 18,
      direction: "POSITIVE",
    });
  }

  if (features.deposit_count_30d > 0) {
    factors.push({
      feature: "deposit_count_30d",
      label: "Deposit Regularity (30d)",
      value: `${features.deposit_count_30d}`,
      impactPoints: Math.min(30, Math.round(features.deposit_count_30d * 10)),
      direction: "POSITIVE",
    });
  }

  if (features.active_debt_to_balance_ratio > 0.5) {
    factors.push({
      feature: "active_debt_to_balance_ratio",
      label: "Active Debt vs. Wallet Balance",
      value: `${features.active_debt_to_balance_ratio.toFixed(2)}x`,
      impactPoints: -Math.min(45, Math.round(features.active_debt_to_balance_ratio * 18)),
      direction: "NEGATIVE",
    });
  }

  factors.sort((a, b) => Math.abs(b.impactPoints) - Math.abs(a.impactPoints));

  return {
    score,
    defaultProbability: Number(blendedPd.toFixed(4)),
    rawDefaultProbability: Number(rawPd.toFixed(4)),
    riskTier: scoreToRiskTier(score),
    confidence: determineConfidence(completed, features.account_age_days),
    topFactors: factors.slice(0, 6),
    featuresUsed: features,
    modelVersion: "fallback-scorecard-v1.0",
    aiSource: "fallback",
  };
}

/**
 * Extracts all 24 behavioral features for a user from MySQL via Prisma.
 */
export async function extractBorrowerFeatures(userId, options = {}) {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      requestedLoans: {
        include: { negotiations: true },
        orderBy: { createdAt: "asc" },
      },
      walletTransactions: {
        orderBy: { createdAt: "asc" },
      },
      behaviorEvents: {
        where: { createdAt: { gte: thirtyDaysAgo } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!user) {
    throw new Error(`User ${userId} not found for credit scoring`);
  }

  const loans = user.requestedLoans || [];
  const txs = user.walletTransactions || [];
  const events30d = user.behaviorEvents || [];

  // 1. Repayment & Punctuality
  const completedLoans = loans.filter((l) => l.status === "REPAID" || l.status === "DEFAULTED");
  const repaidLoans = loans.filter((l) => l.status === "REPAID");
  const defaultedLoans = loans.filter((l) => l.status === "DEFAULTED");

  let onTimeCount = 0;
  const deltaDaysList = [];
  let streak = 0;

  for (const loan of completedLoans) {
    if (loan.status === "DEFAULTED") {
      deltaDaysList.push(25.0);
      streak = 0;
      continue;
    }
    const due =
      loan.dueDate ||
      (loan.finalizedAt
        ? new Date(loan.finalizedAt.getTime() + loan.tenureDays * 86400000)
        : new Date(loan.createdAt.getTime() + loan.tenureDays * 86400000));
    const repaidAt = loan.repaidAt || loan.updatedAt || due;
    const deltaDays = (repaidAt.getTime() - due.getTime()) / 86400000;
    deltaDaysList.push(deltaDays);

    if (deltaDays <= 1.0) {
      onTimeCount += 1;
      streak += 1;
    } else {
      streak = 0;
    }
  }

  const totalRepaidVolume = repaidLoans.reduce((sum, l) => sum + (l.amount || 0), 0);
  const maxRepaidAmount = repaidLoans.reduce((mx, l) => Math.max(mx, l.amount || 0), 0);

  // 2. Borrowing & Leverage
  const activeLoans = loans.filter((l) => l.status === "FINALIZED");
  const activeDebt = activeLoans.reduce((sum, l) => sum + (l.amount || 0), 0);
  const openOrRecentLoans = loans.filter((l) => l.status === "OPEN" || l.status === "NEGOTIATING");

  const referenceRequestAmount =
    options.candidateAmount != null
      ? Number(options.candidateAmount)
      : openOrRecentLoans.length > 0
      ? openOrRecentLoans[openOrRecentLoans.length - 1].amount
      : loans.length > 0
      ? loans[loans.length - 1].amount
      : 4000;

  const cancelledCount = loans.filter((l) => l.status === "CANCELLED").length;
  const requestsLast30d = loans.filter((l) => l.createdAt >= thirtyDaysAgo).length;
  const safeBalance = Math.max(user.balance || 0, 100);

  // 3. Negotiation & Marketplace Conduct
  const allOffers = loans.flatMap((l) =>
    (l.negotiations || []).map((n) => ({ ...n, loanInitialRate: l.interestRate }))
  );
  const acceptedOffers = allOffers.filter((o) => o.isAcceptedByBorrower || o.status === "ACCEPTED");
  const rejectedOffers = allOffers.filter((o) => o.status === "REJECTED" || o.status === "EXPIRED");

  const responseHoursList = allOffers
    .filter((o) => o.respondedAt || o.isAcceptedByBorrower)
    .map((o) => {
      const end = o.respondedAt || o.createdAt;
      return Math.max(0.2, (end.getTime() - o.createdAt.getTime()) / 3600000);
    });

  const aprFlexList = acceptedOffers.map((o) => o.proposedInterestRate - o.loanInitialRate);

  // 4. Wallet & Cashflow Discipline
  const txs30d = txs.filter((t) => t.createdAt >= thirtyDaysAgo);
  const deposits30d = txs30d.filter((t) => t.type === "DEPOSIT");
  const totalInflow30d = txs30d
    .filter((t) => t.type === "DEPOSIT" || t.type === "DISBURSEMENT")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalOutflow30d = txs30d
    .filter((t) => t.type === "WITHDRAWAL" || t.type === "REPAYMENT")
    .reduce((sum, t) => sum + t.amount, 0);

  // Check how much of disbursed principal was withdrawn within 48h
  const disbursements = txs.filter((t) => t.type === "DISBURSEMENT");
  let postDisbursementWithdrawalRatio = 0.2;
  if (disbursements.length > 0) {
    let totalDisbursed = 0;
    let quickWithdrawn = 0;
    for (const d of disbursements) {
      totalDisbursed += d.amount;
      const windowEnd = new Date(d.createdAt.getTime() + 48 * 3600000);
      const withdrawnInWindow = txs
        .filter((t) => t.type === "WITHDRAWAL" && t.createdAt >= d.createdAt && t.createdAt <= windowEnd)
        .reduce((sum, t) => sum + t.amount, 0);
      quickWithdrawn += Math.min(d.amount, withdrawnInWindow);
    }
    postDisbursementWithdrawalRatio = totalDisbursed > 0 ? Math.min(1, quickWithdrawn / totalDisbursed) : 0.2;
  }

  // 5. Account Trust, Engagement & Purpose
  const accountAgeDays = Math.max(1, (now.getTime() - user.createdAt.getTime()) / 86400000);
  const loginCount30d = Math.max(
    1,
    events30d.filter((e) => e.eventType === "LOGIN").length + (user.lastLoginAt >= thirtyDaysAgo ? 1 : 0)
  );

  let avgPurposeRisk = 0.32;
  if (options.candidatePurpose != null) {
    avgPurposeRisk = computePurposeRiskScore(options.candidatePurpose);
  } else if (loans.length > 0) {
    avgPurposeRisk =
      loans.reduce((sum, l) => sum + computePurposeRiskScore(l.purpose), 0) / loans.length;
  }

  return {
    completed_loans_count: completedLoans.length,
    repaid_on_time_ratio: completedLoans.length > 0 ? onTimeCount / completedLoans.length : 0.7,
    default_count: defaultedLoans.length,
    avg_repayment_delta_days:
      deltaDaysList.length > 0
        ? deltaDaysList.reduce((a, b) => a + b, 0) / deltaDaysList.length
        : 0.0,
    consecutive_on_time_streak: streak,
    total_repaid_volume: totalRepaidVolume,

    active_loans_count: activeLoans.length,
    active_debt_to_balance_ratio: activeDebt / safeBalance,
    requested_to_balance_ratio: referenceRequestAmount / safeBalance,
    requested_to_max_repaid_ratio: referenceRequestAmount / Math.max(maxRepaidAmount, 2000),
    requests_last_30d: requestsLast30d,
    cancellation_rate: loans.length > 0 ? cancelledCount / loans.length : 0.0,

    offer_acceptance_rate: allOffers.length > 0 ? acceptedOffers.length / allOffers.length : 0.5,
    offer_rejection_rate: allOffers.length > 0 ? rejectedOffers.length / allOffers.length : 0.0,
    avg_offer_response_hours:
      responseHoursList.length > 0
        ? responseHoursList.reduce((a, b) => a + b, 0) / responseHoursList.length
        : 12.0,
    avg_apr_flexibility:
      aprFlexList.length > 0
        ? aprFlexList.reduce((a, b) => a + b, 0) / aprFlexList.length
        : 0.0,

    wallet_balance: user.balance || 0,
    deposit_count_30d: deposits30d.length,
    net_cashflow_30d: totalInflow30d - totalOutflow30d,
    post_disbursement_withdrawal_ratio: postDisbursementWithdrawalRatio,

    account_age_days: Number(accountAgeDays.toFixed(2)),
    has_linked_wallet: user.walletAddress ? 1.0 : 0.0,
    login_count_30d: loginCount30d,
    purpose_risk_score: Number(avgPurposeRisk.toFixed(3)),
  };
}

/**
 * Calls the Python LightGBM microservice, falling back gracefully if offline.
 */
export async function scoreFeatures(features) {
  try {
    const res = await fetch(`${AI_SERVICE_URL}/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ features }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      throw new Error(`AI service HTTP ${res.status}`);
    }
    const payload = await res.json();
    return {
      ...payload,
      aiSource: "lightgbm",
    };
  } catch (err) {
    console.warn(`[CreditScore] AI microservice unavailable (${err.message}); using fallback scorecard.`);
    return scoreWithFallback(features);
  }
}

/**
 * Recalculates and persists a borrower's credit score + appends history.
 */
export async function recalculateCreditScore(userId, triggerEvent = "MANUAL_REFRESH") {
  const features = await extractBorrowerFeatures(userId);
  const scored = await scoreFeatures(features);
  const now = new Date();

  const saved = await prisma.creditScore.upsert({
    where: { userId },
    create: {
      userId,
      score: scored.score,
      defaultProbability: scored.defaultProbability,
      riskTier: scored.riskTier,
      confidence: scored.confidence,
      topFactors: scored.topFactors,
      featureSnapshot: features,
      modelVersion: scored.modelVersion,
      calculatedAt: now,
    },
    update: {
      score: scored.score,
      defaultProbability: scored.defaultProbability,
      riskTier: scored.riskTier,
      confidence: scored.confidence,
      topFactors: scored.topFactors,
      featureSnapshot: features,
      modelVersion: scored.modelVersion,
      calculatedAt: now,
    },
  });

  await prisma.creditScoreHistory.create({
    data: {
      userId,
      score: scored.score,
      defaultProbability: scored.defaultProbability,
      riskTier: scored.riskTier,
      triggerEvent,
      modelVersion: scored.modelVersion,
    },
  });

  return {
    ...saved,
    aiSource: scored.aiSource,
  };
}

/**
 * Simulates a "What-If" score for a prospective loan request without persisting.
 */
export async function simulateProspectiveScore(userId, { amount, purpose }) {
  const features = await extractBorrowerFeatures(userId, {
    candidateAmount: amount,
    candidatePurpose: purpose,
  });
  return scoreFeatures(features);
}

/**
 * Checks if any FINALIZED loans are past dueDate + 24h grace period and marks them DEFAULTED.
 */
export async function autoDetectOverdueLoans() {
  const graceCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const overdueLoans = await prisma.loanRequest.findMany({
    where: {
      status: "FINALIZED",
      dueDate: { lt: graceCutoff },
    },
  });

  if (overdueLoans.length === 0) return [];

  const updatedIds = [];
  const affectedBorrowers = new Set();

  for (const loan of overdueLoans) {
    await prisma.$transaction([
      prisma.loanRequest.update({
        where: { id: loan.id },
        data: { status: "DEFAULTED", defaultedAt: new Date() },
      }),
      prisma.userBehaviorEvent.create({
        data: {
          userId: loan.borrowerId,
          eventType: "LOAN_DEFAULTED",
          metadata: { loanRequestId: loan.id, amount: loan.amount, dueDate: loan.dueDate },
        },
      }),
    ]);
    updatedIds.push(loan.id);
    affectedBorrowers.add(loan.borrowerId);
  }

  for (const borrowerId of affectedBorrowers) {
    await recalculateCreditScore(borrowerId, "LOAN_DEFAULTED").catch((e) =>
      console.error("[autoDetectOverdueLoans] Score recalc failed:", e.message)
    );
  }

  return updatedIds;
}

export async function checkAiServiceHealth() {
  try {
    const res = await fetch(`${AI_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return { reachable: false, url: AI_SERVICE_URL };
    const data = await res.json();
    return { reachable: true, url: AI_SERVICE_URL, ...data };
  } catch {
    return { reachable: false, url: AI_SERVICE_URL, fallbackActive: true };
  }
}
