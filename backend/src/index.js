import "dotenv/config";
import express from "express";
import cors from "cors";

import loanRoutes from "./routes/loans.js";
import userRoutes from "./routes/users.js";
import { isChainReachable, ensureContractDeployed } from "./services/blockchainService.js";
import { cleanupOutdatedAgreements } from "./services/pdfService.js";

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
  const reachable = await isChainReachable();
  res.json({
    status: "ok",
    blockchain: {
      reachable,
      contractAddress: process.env.CONTRACT_ADDRESS || null,
      rpcUrl: process.env.RPC_URL || "http://127.0.0.1:8545",
      chain: "Anvil (Local EVM Chain 31337)",
    },
  });
});

// ── Start ──────────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`OpenLend backend listening on http://localhost:${PORT}`);

  try {
    // Clean up any outdated or orphaned agreements from storage
    console.log("[Startup] Checking storage for outdated agreements...");
    await cleanupOutdatedAgreements();

    // Verify blockchain availability & auto-deploy if needed
    const contractAddr = await ensureContractDeployed();
    if (contractAddr) {
      console.log(`[Startup] Smart contract active on-chain at ${contractAddr}`);
    }
  } catch (err) {
    console.error("[Startup] Housekeeping error:", err.message);
  }
});

