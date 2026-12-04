import prisma from "../db/prisma.js";
import { generateAndHashPdf, getAgreementPath } from "../services/pdfService.js";
import { anchorAgreementOnChain } from "../services/blockchainService.js";
import {
  autoDetectOverdueLoans,
  recalculateCreditScore,
} from "../services/creditScoringService.js";
import fs from "fs";

const BORROWER_SELECT = {
  id: true,
  name: true,
  email: true,
  walletAddress: true,
  creditScore: {
    select: {
      score: true,
      riskTier: true,
      confidence: true,
      defaultProbability: true,
      topFactors: true,
      modelVersion: true,
      calculatedAt: true,
    },
  },
};

// ── POST /api/loans ────────────────────────────────────────────────────────
export async function createLoan(req, res) {
  try {
    const { borrowerId, amount, interestRate, tenureDays, purpose } = req.body;

    if (!borrowerId || !amount || interestRate == null || !tenureDays) {
      return res.status(400).json({
        error: "borrowerId, amount, interestRate, and tenureDays are required",
      });
    }

    const numAmount = parseFloat(amount);
    const numInterest = parseFloat(interestRate);
    const numTenure = parseInt(tenureDays);

    if (numAmount <= 0) {
      return res.status(400).json({ error: "Loan amount must be greater than zero" });
    }
    if (numInterest < 0 || numInterest > 100) {
      return res.status(400).json({ error: "Interest rate must be between 0% and 100%" });
    }
    if (numTenure < 1 || numTenure > 365) {
      return res.status(400).json({ error: "Tenure must be between 1 and 365 days" });
    }

    const borrower = await prisma.user.findUnique({ where: { id: borrowerId } });
    if (!borrower) {
      return res.status(404).json({ error: "Borrower not found" });
    }

    // Role check: Only BORROWER (or ADMIN) can create loan requests
    if (borrower.role !== "BORROWER" && borrower.role !== "ADMIN") {
      return res.status(403).json({
        error: `Access Denied: Only users with the BORROWER role can create loan requests. Your current role is ${borrower.role}.`,
      });
    }

    const [loan] = await prisma.$transaction([
      prisma.loanRequest.create({
        data: {
          borrowerId,
          amount: numAmount,
          interestRate: numInterest,
          tenureDays: numTenure,
          purpose: purpose?.trim() || null,
          status: "OPEN",
        },
        include: {
          borrower: {
            select: BORROWER_SELECT,
          },
        },
      }),
      prisma.userBehaviorEvent.create({
        data: {
          userId: borrowerId,
          eventType: "LOAN_CREATED",
          metadata: { amount: numAmount, interestRate: numInterest, tenureDays: numTenure },
        },
      }),
    ]);

    // Update borrower credit score to reflect new leverage/request velocity
    await recalculateCreditScore(borrowerId, "LOAN_CREATED").catch((e) =>
      console.warn("[createLoan] Credit score recalc skipped:", e.message)
    );

    res.status(201).json(loan);
  } catch (err) {
    console.error("[createLoan error]:", err);
    res.status(500).json({ error: "Failed to create loan request" });
  }
}

// ── GET /api/loans ─────────────────────────────────────────────────────────
export async function listLoans(req, res) {
  try {
    await autoDetectOverdueLoans().catch((e) =>
      console.warn("[listLoans] Overdue check skipped:", e.message)
    );

    const { status } = req.query;

    let whereClause = { status: { in: ["OPEN", "NEGOTIATING"] } };

    if (status && status !== "ALL") {
      whereClause = { status: status.toUpperCase() };
    } else if (status === "ALL") {
      whereClause = {};
    }

    const loans = await prisma.loanRequest.findMany({
      where: whereClause,
      include: {
        borrower: {
          select: BORROWER_SELECT,
        },
        lender: {
          select: { id: true, name: true, email: true, walletAddress: true },
        },
        _count: {
          select: { negotiations: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(loans);
  } catch (err) {
    console.error("[listLoans error]:", err);
    res.status(500).json({ error: "Failed to fetch loan requests" });
  }
}

// ── GET /api/loans/:id ─────────────────────────────────────────────────────
export async function getLoanById(req, res) {
  try {
    const { id } = req.params;
    const loan = await prisma.loanRequest.findUnique({
      where: { id },
      include: {
        borrower: {
          select: { ...BORROWER_SELECT, balance: true },
        },
        lender: {
          select: { id: true, name: true, email: true, walletAddress: true, balance: true },
        },
        negotiations: {
          include: {
            lender: {
              select: { id: true, name: true, email: true, walletAddress: true, balance: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!loan) {
      return res.status(404).json({ error: "Loan not found" });
    }

    res.json(loan);
  } catch (err) {
    console.error("[getLoanById error]:", err);
    res.status(500).json({ error: "Failed to fetch loan" });
  }
}

// ── POST /api/loans/:id/negotiate ─────────────────────────────────────────
export async function negotiate(req, res) {
  try {
    const { id } = req.params;
    const { lenderId, proposedInterestRate, proposedTenureDays } = req.body;

    if (!lenderId || proposedInterestRate == null || proposedTenureDays == null) {
      return res.status(400).json({
        error: "lenderId, proposedInterestRate, and proposedTenureDays are required",
      });
    }

    const loan = await prisma.loanRequest.findUnique({ where: { id } });
    if (!loan) {
      return res.status(404).json({ error: "Loan request not found" });
    }

    if (loan.status === "FINALIZED" || loan.status === "REPAID" || loan.status === "CANCELLED") {
      return res.status(400).json({
        error: `Cannot negotiate on this loan because it is already ${loan.status.toLowerCase()}`,
      });
    }

    if (loan.borrowerId === lenderId) {
      return res.status(400).json({
        error: "You cannot submit a lender counter-offer on your own loan request",
      });
    }

    const lender = await prisma.user.findUnique({ where: { id: lenderId } });
    if (!lender) {
      return res.status(404).json({ error: "Lender account not found" });
    }

    // Role check: Only LENDER (or ADMIN) can propose counter-offers or fund loans
    if (lender.role !== "LENDER" && lender.role !== "ADMIN") {
      return res.status(403).json({
        error: `Access Denied: Only users with the LENDER role can propose counter-offers or fund loans. Your current role is ${lender.role}.`,
      });
    }

    if (lender.balance < loan.amount) {
      return res.status(400).json({
        error: `Your wallet balance (₹${lender.balance.toLocaleString(
          "en-IN"
        )}) is lower than the principal loan amount (₹${loan.amount.toLocaleString(
          "en-IN"
        )}). Please deposit funds first.`,
      });
    }

    // Update loan status to NEGOTIATING if still OPEN
    await prisma.loanRequest.updateMany({
      where: { id, status: "OPEN" },
      data: { status: "NEGOTIATING" },
    });

    const negotiation = await prisma.negotiation.create({
      data: {
        loanRequestId: id,
        lenderId,
        proposedInterestRate: parseFloat(proposedInterestRate),
        proposedTenureDays: parseInt(proposedTenureDays),
      },
      include: {
        lender: {
          select: { id: true, name: true, email: true, walletAddress: true },
        },
      },
    });

    res.status(201).json(negotiation);
  } catch (err) {
    console.error("[negotiate error]:", err);
    res.status(500).json({ error: "Failed to submit negotiation" });
  }
}

// ── POST /api/loans/:id/finalize ───────────────────────────────────────────
export async function finalizeLoan(req, res) {
  try {
    const { id } = req.params;
    const { negotiationId, borrowerId } = req.body;

    if (!negotiationId) {
      return res.status(400).json({ error: "negotiationId is required" });
    }

    if (!borrowerId) {
      return res.status(400).json({ error: "borrowerId is required to finalize loan" });
    }

    const loan = await prisma.loanRequest.findUniqueOrThrow({
      where: { id },
      include: { borrower: true },
    });

    if (loan.status === "FINALIZED" || loan.status === "REPAID") {
      return res.status(400).json({ error: "This loan has already been finalized" });
    }

    if (loan.borrowerId !== borrowerId) {
      return res.status(403).json({ error: "Only the borrower who created this loan can accept an offer" });
    }

    if (loan.borrower.role !== "BORROWER" && loan.borrower.role !== "ADMIN") {
      return res.status(403).json({ error: "Forbidden: Account is not a registered borrower" });
    }

    const negotiation = await prisma.negotiation.findUniqueOrThrow({
      where: { id: negotiationId },
      include: { lender: true },
    });

    if (negotiation.loanRequestId !== id) {
      return res.status(400).json({ error: "Negotiation does not belong to this loan" });
    }

    const lender = await prisma.user.findUnique({ where: { id: negotiation.lenderId } });
    if (!lender) {
      return res.status(404).json({ error: "Lender account not found" });
    }

    if (lender.balance < loan.amount) {
      return res.status(400).json({
        error: `Lender has insufficient balance (₹${lender.balance.toLocaleString(
          "en-IN"
        )}) to disburse the principal (₹${loan.amount.toLocaleString("en-IN")})`,
      });
    }

    // Determine next on-chain loan ID
    const maxLoan = await prisma.loanRequest.findFirst({
      where: { onChainLoanId: { not: null } },
      orderBy: { onChainLoanId: "desc" },
    });
    const nextOnChainId = (maxLoan?.onChainLoanId ?? 0) + 1;

    // Generate real PDF & compute binary SHA-256 hash
    const { pdfHash, pdfPath } = await generateAndHashPdf({
      loan,
      borrower: loan.borrower,
      lender,
      agreedInterestRate: negotiation.proposedInterestRate,
      agreedTenureDays: negotiation.proposedTenureDays,
      onChainLoanId: nextOnChainId,
    });

    // Anchor on EVM blockchain via relayer
    const chainResult = await anchorAgreementOnChain(nextOnChainId, pdfHash);
    const now = new Date();
    const dueDate = new Date(now.getTime() + negotiation.proposedTenureDays * 86400000);

    // Atomic database update: transfer funds, mark negotiation accepted, log wallet ledger, update loan
    const [, , , , , , , updatedLoan] = await prisma.$transaction([
      // 1. Mark chosen counter-offer accepted
      prisma.negotiation.update({
        where: { id: negotiationId },
        data: { isAcceptedByBorrower: true, status: "ACCEPTED", respondedAt: now },
      }),
      // 2. Mark other pending counter-offers as rejected
      prisma.negotiation.updateMany({
        where: { loanRequestId: id, id: { not: negotiationId }, status: "PENDING" },
        data: { status: "REJECTED", respondedAt: now },
      }),
      // 3. Disburse principal from lender to borrower
      prisma.user.update({
        where: { id: negotiation.lenderId },
        data: { balance: { decrement: loan.amount } },
      }),
      prisma.user.update({
        where: { id: loan.borrowerId },
        data: { balance: { increment: loan.amount } },
      }),
      // 4. Ledger entries for lender & borrower
      prisma.walletTransaction.create({
        data: {
          userId: negotiation.lenderId,
          loanRequestId: id,
          type: "DISBURSEMENT",
          amount: loan.amount,
          balanceBefore: lender.balance,
          balanceAfter: lender.balance - loan.amount,
          note: `Funded loan #${nextOnChainId} for ${loan.borrower.name}`,
        },
      }),
      prisma.walletTransaction.create({
        data: {
          userId: loan.borrowerId,
          loanRequestId: id,
          type: "DISBURSEMENT",
          amount: loan.amount,
          balanceBefore: loan.borrower.balance,
          balanceAfter: loan.borrower.balance + loan.amount,
          note: `Disbursed loan #${nextOnChainId} from ${lender.name}`,
        },
      }),
      // 5. Behavioral event
      prisma.userBehaviorEvent.create({
        data: {
          userId: loan.borrowerId,
          eventType: "OFFER_ACCEPTED",
          metadata: {
            loanRequestId: id,
            negotiationId,
            agreedInterestRate: negotiation.proposedInterestRate,
            agreedTenureDays: negotiation.proposedTenureDays,
          },
        },
      }),
      // 6. Mark loan as FINALIZED with timestamps and on-chain anchor details
      prisma.loanRequest.update({
        where: { id },
        data: {
          status: "FINALIZED",
          lenderId: negotiation.lenderId,
          interestRate: negotiation.proposedInterestRate,
          tenureDays: negotiation.proposedTenureDays,
          onChainLoanId: nextOnChainId,
          pdfHash,
          pdfPath,
          finalizedAt: now,
          dueDate,
        },
        include: {
          borrower: { select: { id: true, name: true, email: true, balance: true } },
          lender: { select: { id: true, name: true, email: true, balance: true } },
        },
      }),
    ]);

    const creditScore = await recalculateCreditScore(loan.borrowerId, "LOAN_FINALIZED").catch(
      (e) => {
        console.warn("[finalizeLoan] Credit score recalc skipped:", e.message);
        return null;
      }
    );

    res.json({
      ...updatedLoan,
      pdfHash,
      onChainLoanId: nextOnChainId,
      pdfDownloadUrl: `/api/loans/${id}/agreement`,
      blockchain: chainResult,
      borrowerCreditScore: creditScore,
    });
  } catch (err) {
    console.error("[finalizeLoan error]:", err);
    res.status(500).json({ error: "Failed to finalize loan: " + err.message });
  }
}

// ── POST /api/loans/:id/repay ─────────────────────────────────────────────
export async function repayLoan(req, res) {
  try {
    const { id } = req.params;
    const { borrowerId } = req.body;

    if (!borrowerId) {
      return res.status(400).json({ error: "borrowerId is required to repay loan" });
    }

    const loan = await prisma.loanRequest.findUniqueOrThrow({
      where: { id },
      include: { borrower: true, lender: true },
    });

    if (loan.status !== "FINALIZED") {
      return res.status(400).json({
        error: `Only finalized loans can be repaid (current status: ${loan.status})`,
      });
    }

    if (loan.borrowerId !== borrowerId) {
      return res.status(403).json({ error: "Only the borrower can repay this loan" });
    }

    if (loan.borrower.role !== "BORROWER" && loan.borrower.role !== "ADMIN") {
      return res.status(403).json({ error: "Forbidden: Account is not a registered borrower" });
    }

    if (!loan.lenderId || !loan.lender) {
      return res.status(400).json({ error: "No lender associated with this loan" });
    }

    // Calculate total repayment: Principal + Interest
    const interest =
      (loan.amount * loan.interestRate * loan.tenureDays) / (365 * 100);
    const totalRepayment = Math.round((loan.amount + interest) * 100) / 100;

    const borrower = await prisma.user.findUniqueOrThrow({
      where: { id: loan.borrowerId },
    });

    if (borrower.balance < totalRepayment) {
      return res.status(400).json({
        error: `Insufficient wallet balance to repay. Required: ₹${totalRepayment.toLocaleString(
          "en-IN"
        )}, Current Balance: ₹${borrower.balance.toLocaleString("en-IN")}`,
      });
    }

    const now = new Date();
    const dueRef =
      loan.dueDate ||
      (loan.finalizedAt
        ? new Date(loan.finalizedAt.getTime() + loan.tenureDays * 86400000)
        : new Date(loan.createdAt.getTime() + loan.tenureDays * 86400000));
    const daysDelta = Number(((now.getTime() - dueRef.getTime()) / 86400000).toFixed(2));

    // Atomic transaction: Transfer repayment (borrower → lender), log wallet ledger & event, and mark REPAID
    const [, , , , , updatedLoan] = await prisma.$transaction([
      prisma.user.update({
        where: { id: loan.borrowerId },
        data: { balance: { decrement: totalRepayment } },
      }),
      prisma.user.update({
        where: { id: loan.lenderId },
        data: { balance: { increment: totalRepayment } },
      }),
      prisma.walletTransaction.create({
        data: {
          userId: loan.borrowerId,
          loanRequestId: id,
          type: "REPAYMENT",
          amount: totalRepayment,
          balanceBefore: borrower.balance,
          balanceAfter: borrower.balance - totalRepayment,
          note: `Repaid loan #${loan.onChainLoanId || id.slice(0, 8)} (${daysDelta <= 0 ? "early/on-time" : "late"})`,
        },
      }),
      prisma.walletTransaction.create({
        data: {
          userId: loan.lenderId,
          loanRequestId: id,
          type: "REPAYMENT",
          amount: totalRepayment,
          balanceBefore: loan.lender.balance,
          balanceAfter: loan.lender.balance + totalRepayment,
          note: `Received repayment for loan #${loan.onChainLoanId || id.slice(0, 8)}`,
        },
      }),
      prisma.userBehaviorEvent.create({
        data: {
          userId: loan.borrowerId,
          eventType: "LOAN_REPAID",
          metadata: {
            loanRequestId: id,
            totalRepaid: totalRepayment,
            daysDeltaFromDue: daysDelta,
            onTime: daysDelta <= 1.0,
          },
        },
      }),
      prisma.loanRequest.update({
        where: { id },
        data: { status: "REPAID", repaidAt: now },
        include: {
          borrower: { select: { id: true, name: true, email: true, balance: true } },
          lender: { select: { id: true, name: true, email: true, balance: true } },
        },
      }),
    ]);

    const creditScore = await recalculateCreditScore(loan.borrowerId, "LOAN_REPAID").catch(
      (e) => {
        console.warn("[repayLoan] Credit score recalc skipped:", e.message);
        return null;
      }
    );

    res.json({
      message: "Loan repaid successfully!",
      totalRepaid: totalRepayment,
      interestAmount: Math.round(interest * 100) / 100,
      loan: updatedLoan,
      creditScore,
    });
  } catch (err) {
    console.error("[repayLoan error]:", err);
    res.status(500).json({ error: "Failed to process loan repayment: " + err.message });
  }
}

// ── POST /api/loans/:id/cancel ────────────────────────────────────────────
export async function cancelLoan(req, res) {
  try {
    const { id } = req.params;
    const { borrowerId } = req.body;

    if (!borrowerId) {
      return res.status(400).json({ error: "borrowerId is required to cancel loan" });
    }

    const loan = await prisma.loanRequest.findUnique({ where: { id } });
    if (!loan) {
      return res.status(404).json({ error: "Loan request not found" });
    }

    if (loan.borrowerId !== borrowerId) {
      return res.status(403).json({ error: "Only the borrower can cancel this request" });
    }

    if (loan.status !== "OPEN" && loan.status !== "NEGOTIATING") {
      return res.status(400).json({
        error: `Only OPEN or NEGOTIATING loans can be cancelled (current status: ${loan.status})`,
      });
    }

    const now = new Date();
    const [updatedLoan] = await prisma.$transaction([
      prisma.loanRequest.update({
        where: { id },
        data: { status: "CANCELLED", cancelledAt: now },
      }),
      prisma.negotiation.updateMany({
        where: { loanRequestId: id, status: "PENDING" },
        data: { status: "EXPIRED", respondedAt: now },
      }),
      prisma.userBehaviorEvent.create({
        data: {
          userId: borrowerId,
          eventType: "LOAN_CANCELLED",
          metadata: { loanRequestId: id, amount: loan.amount },
        },
      }),
    ]);

    const creditScore = await recalculateCreditScore(borrowerId, "LOAN_CANCELLED").catch(
      () => null
    );

    res.json({
      message: "Loan request cancelled",
      loan: updatedLoan,
      creditScore,
    });
  } catch (err) {
    console.error("[cancelLoan error]:", err);
    res.status(500).json({ error: "Failed to cancel loan request" });
  }
}

// ── POST /api/loans/:id/negotiations/:negId/reject ────────────────────────
export async function rejectNegotiation(req, res) {
  try {
    const { id, negId } = req.params;
    const { borrowerId } = req.body;

    if (!borrowerId) {
      return res.status(400).json({ error: "borrowerId is required" });
    }

    const loan = await prisma.loanRequest.findUnique({ where: { id } });
    if (!loan) return res.status(404).json({ error: "Loan not found" });
    if (loan.borrowerId !== borrowerId) {
      return res.status(403).json({ error: "Only the borrower can reject offers on this loan" });
    }

    const negotiation = await prisma.negotiation.findUnique({ where: { id: negId } });
    if (!negotiation || negotiation.loanRequestId !== id) {
      return res.status(404).json({ error: "Negotiation offer not found" });
    }
    if (negotiation.status !== "PENDING") {
      return res.status(400).json({ error: `Offer is already ${negotiation.status.toLowerCase()}` });
    }

    const now = new Date();
    const [updated] = await prisma.$transaction([
      prisma.negotiation.update({
        where: { id: negId },
        data: { status: "REJECTED", respondedAt: now },
      }),
      prisma.userBehaviorEvent.create({
        data: {
          userId: borrowerId,
          eventType: "OFFER_REJECTED",
          metadata: {
            loanRequestId: id,
            negotiationId: negId,
            proposedInterestRate: negotiation.proposedInterestRate,
            proposedTenureDays: negotiation.proposedTenureDays,
          },
        },
      }),
    ]);

    await recalculateCreditScore(borrowerId, "OFFER_REJECTED").catch(() => null);

    res.json({ message: "Counter-offer declined", negotiation: updated });
  } catch (err) {
    console.error("[rejectNegotiation error]:", err);
    res.status(500).json({ error: "Failed to reject counter-offer" });
  }
}

// ── GET /api/loans/:id/agreement ──────────────────────────────────────────
export async function downloadAgreementPdf(req, res) {
  try {
    const { id } = req.params;
    const loan = await prisma.loanRequest.findUnique({
      where: { id },
      include: { borrower: true, lender: true },
    });

    if (!loan) {
      return res.status(404).json({ error: "Loan not found" });
    }

    let filePath = getAgreementPath(loan.pdfPath || loan.id);

    // If PDF doesn't exist on disk yet (e.g. if newly created), generate it
    if (!filePath || !fs.existsSync(filePath)) {
      const generated = await generateAndHashPdf({
        loan,
        borrower: loan.borrower,
        lender: loan.lender,
        agreedInterestRate: loan.interestRate,
        agreedTenureDays: loan.tenureDays,
        onChainLoanId: loan.onChainLoanId || 1,
      });
      filePath = getAgreementPath(generated.pdfPath);
    }

    const downloadName = `OpenLend_Agreement_Loan_${loan.onChainLoanId || loan.id.slice(0, 8)}.pdf`;
    res.download(filePath, downloadName);
  } catch (err) {
    console.error("[downloadAgreementPdf error]:", err);
    res.status(500).json({ error: "Failed to download agreement PDF" });
  }
}
