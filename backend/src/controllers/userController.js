import prisma from "../db/prisma.js";
import { resetAndSeedDatabase } from "../db/resetAndSeed.js";
import {
  recalculateCreditScore,
  simulateProspectiveScore,
} from "../services/creditScoringService.js";

// ── GET /api/users ─────────────────────────────────────────────────────────
export async function listUsers(req, res) {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        balance: true,
        walletAddress: true,
        lastLoginAt: true,
        createdAt: true,
        creditScore: {
          select: {
            score: true,
            riskTier: true,
            confidence: true,
            defaultProbability: true,
            calculatedAt: true,
          },
        },
        _count: {
          select: {
            requestedLoans: true,
            fundedLoans: true,
            negotiations: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });
    res.json(users);
  } catch (err) {
    console.error("[listUsers error]:", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
}

// ── GET /api/users/:id ─────────────────────────────────────────────────────
export async function getUserById(req, res) {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        requestedLoans: {
          include: {
            lender: { select: { id: true, name: true, email: true } },
            negotiations: {
              include: { lender: { select: { id: true, name: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        fundedLoans: {
          include: {
            borrower: {
              select: {
                id: true,
                name: true,
                email: true,
                creditScore: { select: { score: true, riskTier: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        negotiations: {
          include: {
            loanRequest: {
              include: { borrower: { select: { id: true, name: true } } },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        walletTransactions: {
          orderBy: { createdAt: "desc" },
          take: 25,
        },
        creditScore: true,
        creditScoreHistory: {
          orderBy: { createdAt: "asc" },
          take: 20,
        },
      },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Lazily initialize a borrower's credit score if missing
    if (!user.creditScore && (user.role === "BORROWER" || user.role === "ADMIN")) {
      try {
        const computed = await recalculateCreditScore(user.id, "INITIAL");
        user.creditScore = computed;
        user.creditScoreHistory = await prisma.creditScoreHistory.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "asc" },
          take: 20,
        });
      } catch (scoreErr) {
        console.warn("[getUserById] Lazy score init failed:", scoreErr.message);
      }
    }

    res.json(user);
  } catch (err) {
    console.error("[getUserById error]:", err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
}

// ── POST /api/users/login ──────────────────────────────────────────────────
export async function login(req, res) {
  try {
    const { email, password, role } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      return res.status(404).json({ error: "No account found with this email" });
    }

    // Role-based login verification:
    // If the client requested login under a specific role, ensure the account matches that role
    if (role && role.trim()) {
      const requestedRole = role.toUpperCase().trim();
      const userRole = user.role.toUpperCase().trim();
      if (userRole !== requestedRole && userRole !== "ADMIN") {
        return res.status(403).json({
          error: `Role mismatch: Account for ${user.email} is registered as a ${user.role}, not a ${requestedRole}. Please switch your sign-in role.`,
        });
      }
    }

    // In demo environment, check password or accept demo pass
    if (password && user.password !== password) {
      return res.status(401).json({ error: "Invalid password" });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      prisma.userBehaviorEvent.create({
        data: {
          userId: user.id,
          eventType: "LOGIN",
          metadata: { role: user.role },
        },
      }),
    ]);

    res.json({
      message: "Login successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        balance: user.balance,
        walletAddress: user.walletAddress,
      },
    });
  } catch (err) {
    console.error("[login error]:", err);
    res.status(500).json({ error: "Failed to log in" });
  }
}

// ── POST /api/users/register ───────────────────────────────────────────────
export async function register(req, res) {
  try {
    const { name, email, password, role = "BORROWER", walletAddress } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required" });
    }

    const validRoles = ["BORROWER", "LENDER", "ADMIN"];
    const normalizedRole = (role || "BORROWER").toUpperCase().trim();
    if (!validRoles.includes(normalizedRole)) {
      return res.status(400).json({
        error: `Invalid role "${role}". Allowed roles are: BORROWER, LENDER`,
      });
    }

    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existing) {
      return res.status(409).json({ error: "Email already in use" });
    }

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: password || "password123",
        role: normalizedRole,
        balance: 10000.0,
        walletAddress: walletAddress ? walletAddress.toLowerCase().trim() : null,
        lastLoginAt: new Date(),
      },
    });

    await prisma.userBehaviorEvent.create({
      data: {
        userId: user.id,
        eventType: "LOGIN",
        metadata: { source: "register", role: normalizedRole },
      },
    });

    if (normalizedRole === "BORROWER" || normalizedRole === "ADMIN") {
      await recalculateCreditScore(user.id, "INITIAL").catch((e) =>
        console.warn("[register] Initial credit score failed:", e.message)
      );
    }

    res.status(201).json({
      message: "User registered successfully",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        balance: user.balance,
        walletAddress: user.walletAddress,
      },
    });
  } catch (err) {
    console.error("[register error]:", err);
    res.status(500).json({ error: "Failed to register user" });
  }
}

// ── POST /api/users/:id/balance ────────────────────────────────────────────
export async function updateBalance(req, res) {
  try {
    const { id } = req.params;
    const { amount, action = "deposit" } = req.body;

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const txType = action === "withdraw" ? "WITHDRAWAL" : "DEPOSIT";
    const newBalance =
      action === "withdraw" ? user.balance - numAmount : user.balance + numAmount;

    if (newBalance < 0) {
      return res.status(400).json({ error: "Insufficient balance" });
    }

    const [updated] = await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { balance: newBalance },
      }),
      prisma.walletTransaction.create({
        data: {
          userId: id,
          type: txType,
          amount: numAmount,
          balanceBefore: user.balance,
          balanceAfter: newBalance,
          note: txType === "DEPOSIT" ? "In-app wallet deposit" : "In-app wallet withdrawal",
        },
      }),
    ]);

    let creditScore = null;
    if (user.role === "BORROWER" || user.role === "ADMIN") {
      creditScore = await recalculateCreditScore(id, "WALLET_TX").catch(() => null);
    }

    res.json({
      message: "Balance updated successfully",
      balance: updated.balance,
      creditScore,
    });
  } catch (err) {
    console.error("[updateBalance error]:", err);
    res.status(500).json({ error: "Failed to update balance" });
  }
}

// ── GET /api/users/:id/credit-score ────────────────────────────────────────
export async function getCreditScore(req, res) {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    let creditScore = await prisma.creditScore.findUnique({ where: { userId: id } });
    if (!creditScore) {
      creditScore = await recalculateCreditScore(id, "INITIAL");
    }

    const history = await prisma.creditScoreHistory.findMany({
      where: { userId: id },
      orderBy: { createdAt: "asc" },
      take: 30,
    });

    res.json({ creditScore, history });
  } catch (err) {
    console.error("[getCreditScore error]:", err);
    res.status(500).json({ error: "Failed to fetch credit score" });
  }
}

// ── POST /api/users/:id/credit-score/recalculate ───────────────────────────
export async function refreshCreditScore(req, res) {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const creditScore = await recalculateCreditScore(id, "MANUAL_REFRESH");
    const history = await prisma.creditScoreHistory.findMany({
      where: { userId: id },
      orderBy: { createdAt: "asc" },
      take: 30,
    });

    res.json({ creditScore, history });
  } catch (err) {
    console.error("[refreshCreditScore error]:", err);
    res.status(500).json({ error: "Failed to recalculate credit score" });
  }
}

// ── POST /api/users/:id/credit-score/simulate ──────────────────────────────
export async function simulateCreditScore(req, res) {
  try {
    const { id } = req.params;
    const { amount, purpose } = req.body;
    const result = await simulateProspectiveScore(id, { amount, purpose });
    res.json(result);
  } catch (err) {
    console.error("[simulateCreditScore error]:", err);
    res.status(500).json({ error: "Failed to simulate credit score" });
  }
}

// ── POST /api/users/reset-database ─────────────────────────────────────────
export async function triggerResetDatabase(_req, res) {
  try {
    const seeded = await resetAndSeedDatabase();
    res.json({
      message: "Database successfully reset and reseeded with initial dummy data",
      data: seeded,
    });
  } catch (err) {
    console.error("[triggerResetDatabase error]:", err);
    res.status(500).json({ error: "Failed to reset database", details: err.message });
  }
}
