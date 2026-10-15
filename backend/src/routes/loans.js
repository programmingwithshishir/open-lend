import { Router } from "express";
import * as loanController from "../controllers/loanController.js";

const router = Router();

// POST /api/loans            — Create a new loan request
router.post("/", loanController.createLoan);

// GET  /api/loans            — List all OPEN loan requests
router.get("/", loanController.listLoans);

// POST /api/loans/:id/negotiate — Submit a counter-proposal
router.post("/:id/negotiate", loanController.negotiate);

// POST /api/loans/:id/finalize  — Generate PDF hash + mark LOCKED_ON_CHAIN
router.post("/:id/finalize", loanController.finalizeLoan);

export default router;
