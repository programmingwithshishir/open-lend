import prisma from "../db/prisma.js";
import { resetAndSeedDatabase } from "../db/resetAndSeed.js";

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
        createdAt: true,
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
            borrower: { select: { id: true, name: true, email: true } },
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
      },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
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
      },
    });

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

    const newBalance =
      action === "withdraw" ? user.balance - numAmount : user.balance + numAmount;

    if (newBalance < 0) {
      return res.status(400).json({ error: "Insufficient balance" });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { balance: newBalance },
    });

    res.json({ message: "Balance updated successfully", balance: updated.balance });
  } catch (err) {
    console.error("[updateBalance error]:", err);
    res.status(500).json({ error: "Failed to update balance" });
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
