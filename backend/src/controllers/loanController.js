import { PrismaClient } from "@prisma/client";
import { generateAndHashPdf } from "../services/pdfService.js";

const prisma = new PrismaClient();

// ── POST /api/loans ────────────────────────────────────────────────────────
export async function createLoan(req, res) {
  try {
    const { walletAddress, principalEth, interestRate, tenureDays } = req.body;

    // Upsert user by wallet address
    const user = await prisma.user.upsert({
      where: { walletAddress: walletAddress.toLowerCase() },
      update: {},
      create: { walletAddress: walletAddress.toLowerCase() },
    });

    const loan = await prisma.loanRequest.create({
      data: {
        borrowerId: user.id,
        principalEth: parseFloat(principalEth),
        interestRate: parseFloat(interestRate),
        tenureDays: parseInt(tenureDays),
      },
    });

    res.status(201).json(loan);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create loan request" });
  }
}

// ── GET /api/loans ─────────────────────────────────────────────────────────
export async function listLoans(req, res) {
  try {
    const loans = await prisma.loanRequest.findMany({
      where: { status: "OPEN" },
      include: { borrower: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(loans);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch loan requests" });
  }
}

// ── POST /api/loans/:id/negotiate ─────────────────────────────────────────
export async function negotiate(req, res) {
  try {
    const { id } = req.params;
    const { lenderWallet, proposedInterestRate, proposedTenureDays } = req.body;

    const lender = await prisma.user.upsert({
      where: { walletAddress: lenderWallet.toLowerCase() },
      update: {},
      create: { walletAddress: lenderWallet.toLowerCase() },
    });

    await prisma.loanRequest.update({
      where: { id },
      data: { status: "NEGOTIATING" },
    });

    const negotiation = await prisma.negotiation.create({
      data: {
        loanRequestId: id,
        lenderId: lender.id,
        proposedInterestRate: parseFloat(proposedInterestRate),
        proposedTenureDays: parseInt(proposedTenureDays),
      },
    });

    res.status(201).json(negotiation);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit negotiation" });
  }
}

// ── POST /api/loans/:id/finalize ───────────────────────────────────────────
export async function finalizeLoan(req, res) {
  try {
    const { id } = req.params;
    const { negotiationId, onChainLoanId } = req.body;

    const loan = await prisma.loanRequest.findUniqueOrThrow({ where: { id } });
    const negotiation = await prisma.negotiation.findUniqueOrThrow({
      where: { id: negotiationId },
      include: { lender: true },
    });

    // Mark counter-offer as accepted
    await prisma.negotiation.update({
      where: { id: negotiationId },
      data: { isAcceptedByBorrower: true },
    });

    // Generate PDF & SHA-256 hash
    const { pdfHash } = await generateAndHashPdf({ loan, negotiation });

    const updated = await prisma.loanRequest.update({
      where: { id },
      data: {
        status: "LOCKED_ON_CHAIN",
        onChainLoanId: parseInt(onChainLoanId),
        pdfHash,
      },
    });

    res.json({ ...updated, pdfHash });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to finalize loan" });
  }
}
