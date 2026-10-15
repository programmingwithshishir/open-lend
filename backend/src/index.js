import "dotenv/config";
import express from "express";
import cors from "cors";

import loanRoutes from "./routes/loans.js";

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Routes ─────────────────────────────────────────────────────────────────
app.use("/api/loans", loanRoutes);

// Health check
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// ── Start ──────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`OpenLend backend listening on http://localhost:${PORT}`);
});
