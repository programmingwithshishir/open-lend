import express from "express";
import {
  listUsers,
  getUserById,
  login,
  register,
  updateBalance,
  triggerResetDatabase,
} from "../controllers/userController.js";

const router = express.Router();

router.get("/", listUsers);
router.post("/register", register);
router.post("/login", login);
router.post("/reset-database", triggerResetDatabase);
router.get("/:id", getUserById);
router.post("/:id/balance", updateBalance);

export default router;
