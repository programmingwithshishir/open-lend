import { Router } from "express";
import * as loanController from "../controllers/loanController.js";

const router = Router();

// POST /api/loans            — Create a new loan request
router.post("/", loanController.createLoan);

// GET  /api/loans            — List all loan requests (filterable by ?status=)
router.get("/", loanController.listLoans);

// GET  /api/loans/:id        — Get a single loan by ID
router.get("/:id", loanController.getLoanById);

// POST /api/loans/:id/negotiate — Submit a counter-proposal
router.post("/:id/negotiate", loanController.negotiate);

// POST /api/loans/:id/finalize  — Accept an offer & finalize the loan
router.post("/:id/finalize", loanController.finalizeLoan);

// POST /api/loans/:id/repay     — Repay a finalized loan with interest
router.post("/:id/repay", loanController.repayLoan);

// POST /api/loans/:id/cancel    — Cancel an open/negotiating loan request
router.post("/:id/cancel", loanController.cancelLoan);

// POST /api/loans/:id/negotiations/:negId/reject — Reject a counter-proposal
router.post("/:id/negotiations/:negId/reject", loanController.rejectNegotiation);

// GET  /api/loans/:id/agreement — Download the official loan agreement PDF
router.get("/:id/agreement", loanController.downloadAgreementPdf);

export default router;
