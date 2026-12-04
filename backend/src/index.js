import "dotenv/config";
import express from "express";
import cors from "cors";

import loanRoutes from "./routes/loans.js";
import userRoutes from "./routes/users.js";
import { isChainReachable, ensureContractDeployed } from "./services/blockchainService.js";
import { cleanupOutdatedAgreements } from "./services/pdfService.js";
import {
  autoDetectOverdueLoans,
  checkAiServiceHealth,
} from "./services/creditScoringService.js";

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Routes ─────────────────────────────────────────────────────────────────
app.use("/api/loans", loanRoutes);
app.use("/api/users", userRoutes);

// System & Health Status
app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.get("/api/system-status", async (_req, res) => {
  const [reachable, aiScoring] = await Promise.all([
    isChainReachable(),
    checkAiServiceHealth(),
  ]);
  res.json({
    status: "ok",
    blockchain: {
      reachable,
      contractAddress: process.env.CONTRACT_ADDRESS || null,
      rpcUrl: process.env.RPC_URL || "http://127.0.0.1:8545",
      chain: "Anvil (Local EVM Chain 31337)",
    },
    aiScoring,
  });
});

// ── Start ──────────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`OpenLend backend listening on http://localhost:${PORT}`);

  try {
    // Clean up any outdated or orphaned agreements from storage
    console.log("[Startup] Checking storage for outdated agreements...");
    await cleanupOutdatedAgreements();

    // Check for any overdue finalized loans
    const defaulted = await autoDetectOverdueLoans().catch(() => []);
    if (defaulted.length > 0) {
      console.log(`[Startup] Marked ${defaulted.length} overdue loan(s) as DEFAULTED`);
    }

    // Verify AI scoring service availability
    const aiHealth = await checkAiServiceHealth();
    console.log(
      aiHealth.reachable
        ? `[Startup] AI Credit Scoring service active (${aiHealth.modelVersion})`
        : `[Startup] AI Credit Scoring microservice offline (${aiHealth.url}) — fallback scorecard enabled`
    );

    // Verify blockchain availability & auto-deploy if needed
    const contractAddr = await ensureContractDeployed();
    if (contractAddr) {
      console.log(`[Startup] Smart contract active on-chain at ${contractAddr}`);
    }
  } catch (err) {
    console.error("[Startup] Housekeeping error:", err.message);
  }
});

