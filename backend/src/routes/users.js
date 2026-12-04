import express from "express";
import {
  listUsers,
  getUserById,
  login,
  register,
  updateBalance,
  triggerResetDatabase,
  getCreditScore,
  refreshCreditScore,
  simulateCreditScore,
} from "../controllers/userController.js";

const router = express.Router();

router.get("/", listUsers);
router.post("/register", register);
router.post("/login", login);
router.post("/reset-database", triggerResetDatabase);
router.get("/:id", getUserById);
router.post("/:id/balance", updateBalance);
router.get("/:id/credit-score", getCreditScore);
router.post("/:id/credit-score/recalculate", refreshCreditScore);
router.post("/:id/credit-score/simulate", simulateCreditScore);

export default router;
