import prisma from "./prisma.js";
import { generateAndHashPdf, cleanupOutdatedAgreements } from "../services/pdfService.js";
import { anchorAgreementOnChain } from "../services/blockchainService.js";
import { recalculateCreditScore } from "../services/creditScoringService.js";

/**
 * Completely resets and reseeds the database with initial dummy data
 * including realistic behavioral histories for AI credit scoring.
 * Lender: Shishir
 * Borrowers: Sumit and Nithin
 */
export async function resetAndSeedDatabase() {
  console.log("\n[DB] Resetting database tables...");

  // Safely truncate all tables
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE CreditScoreHistory;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE CreditScore;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE UserBehaviorEvent;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE WalletTransaction;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE Negotiation;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE LoanRequest;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE User;");
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1;");

  console.log("[DB] Seeding users: Shishir (Lender), Sumit (Borrower), Nithin (Borrower)...");

  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400000);

  // 1. Create Shishir as Lender
  const shishir = await prisma.user.create({
    data: {
      name: "Shishir",
      email: "shishir@openlend.com",
      password: "password123",
      role: "LENDER",
      balance: 46000.0, // Initial ₹50,000 minus ₹4,000 for Loan #4 disbursed to Nithin
      walletAddress: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
      lastLoginAt: now,
      createdAt: daysAgo(75),
    },
  });

  // 2. Create Sumit as Borrower (Newer borrower with 1 cancelled request & active negotiating)
  const sumit = await prisma.user.create({
    data: {
      name: "Sumit",
      email: "sumit@openlend.com",
      password: "password123",
      role: "BORROWER",
      balance: 10000.0,
      walletAddress: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
      lastLoginAt: daysAgo(1),
      createdAt: daysAgo(18),
    },
  });

  // 3. Create Nithin as Borrower (Established borrower with 2 prior on-time repaid loans)
  const nithin = await prisma.user.create({
    data: {
      name: "Nithin",
      email: "nithin@openlend.com",
      password: "password123",
      role: "BORROWER",
      balance: 14000.0, // Initial ₹10,000 plus ₹4,000 from finalized Loan #4
      walletAddress: "0x90f79bf6eb2c4f870365e785982e1f101e93b906",
      lastLoginAt: now,
      createdAt: daysAgo(62),
    },
  });

  console.log("[DB] Seeding loan requests and active negotiations...");

  // ── Loan 1: Sumit (OPEN) ──────────────────────────────────────────────────
  await prisma.loanRequest.create({
    data: {
      borrowerId: sumit.id,
      amount: 5000.0,
      interestRate: 12.0,
      tenureDays: 30,
      purpose: "College Semester Tuition & Exam Fees",
      status: "OPEN",
    },
  });

  // ── Loan 2: Sumit (NEGOTIATING with Shishir) ──────────────────────────────
  const loan2 = await prisma.loanRequest.create({
    data: {
      borrowerId: sumit.id,
      amount: 8000.0,
      interestRate: 10.0,
      tenureDays: 60,
      purpose: "Laptop Hardware Upgrade for Machine Learning Lab",
      status: "NEGOTIATING",
    },
  });

  // Counter-offer submitted by Shishir
  await prisma.negotiation.create({
    data: {
      loanRequestId: loan2.id,
      lenderId: shishir.id,
      proposedInterestRate: 11.5,
      proposedTenureDays: 45,
      isAcceptedByBorrower: false,
    },
  });

  // ── Loan 3: Nithin (OPEN) ─────────────────────────────────────────────────
  await prisma.loanRequest.create({
    data: {
      borrowerId: nithin.id,
      amount: 3500.0,
      interestRate: 8.0,
      tenureDays: 14,
      purpose: "Engineering Reference Textbooks & Lab Component Kits",
      status: "OPEN",
    },
  });

  // ── Loan 4: Nithin (FINALIZED, funded by Shishir) ──────────────────────────
  let demoOnChainId = 1;
  const contractAddress = process.env.CONTRACT_ADDRESS;
  if (contractAddress) {
    try {
      const { createPublicClient, http } = await import("viem");
      const { localhost } = await import("viem/chains");
      const { OPEN_LEND_ABI } = await import("../services/blockchainService.js");
      const publicClient = createPublicClient({
        chain: localhost,
        transport: http(process.env.RPC_URL || "http://127.0.0.1:8545", { timeout: 2000 }),
      });
      const counter = await publicClient.readContract({
        address: contractAddress,
        abi: OPEN_LEND_ABI,
        functionName: "agreementCounter",
      });
      demoOnChainId = Number(counter) + 1;
    } catch {
      demoOnChainId = 1;
    }
  }

  const loan4 = await prisma.loanRequest.create({
    data: {
      borrowerId: nithin.id,
      lenderId: shishir.id,
      amount: 4000.0,
      interestRate: 9.5,
      tenureDays: 21,
      purpose: "IoT & Robotics Hardware Project Prototype",
      status: "FINALIZED",
      onChainLoanId: demoOnChainId,
      finalizedAt: daysAgo(3),
      dueDate: new Date(now.getTime() + 18 * 86400000),
      createdAt: daysAgo(4),
    },
  });

  // Accepted negotiation record for Loan 4
  await prisma.negotiation.create({
    data: {
      loanRequestId: loan4.id,
      lenderId: shishir.id,
      proposedInterestRate: 9.5,
      proposedTenureDays: 21,
      isAcceptedByBorrower: true,
      status: "ACCEPTED",
      respondedAt: daysAgo(3),
      createdAt: new Date(daysAgo(3).getTime() - 3 * 3600000),
    },
  });

  // Historical repaid loans for Nithin (demonstrates positive repayment & cashflow discipline)
  const nithinHist1 = await prisma.loanRequest.create({
    data: {
      borrowerId: nithin.id,
      lenderId: shishir.id,
      amount: 2500.0,
      interestRate: 9.0,
      tenureDays: 14,
      purpose: "Embedded Systems Microcontroller & Sensor Kit",
      status: "REPAID",
      finalizedAt: daysAgo(50),
      dueDate: daysAgo(36),
      repaidAt: daysAgo(38), // Repaid 2 days early
      createdAt: daysAgo(51),
    },
  });

  const nithinHist2 = await prisma.loanRequest.create({
    data: {
      borrowerId: nithin.id,
      lenderId: shishir.id,
      amount: 3500.0,
      interestRate: 10.0,
      tenureDays: 21,
      purpose: "Cloud Compute Credits & Dataset Storage for Capstone",
      status: "REPAID",
      finalizedAt: daysAgo(30),
      dueDate: daysAgo(9),
      repaidAt: daysAgo(11), // Repaid 2 days early
      createdAt: daysAgo(31),
    },
  });

  await prisma.negotiation.createMany({
    data: [
      {
        loanRequestId: nithinHist1.id,
        lenderId: shishir.id,
        proposedInterestRate: 9.0,
        proposedTenureDays: 14,
        isAcceptedByBorrower: true,
        status: "ACCEPTED",
        respondedAt: daysAgo(50),
        createdAt: new Date(daysAgo(50).getTime() - 2 * 3600000),
      },
      {
        loanRequestId: nithinHist2.id,
        lenderId: shishir.id,
        proposedInterestRate: 10.0,
        proposedTenureDays: 21,
        isAcceptedByBorrower: true,
        status: "ACCEPTED",
        respondedAt: daysAgo(30),
        createdAt: new Date(daysAgo(30).getTime() - 4 * 3600000),
      },
    ],
  });

  // Historical cancelled request for Sumit to illustrate behavioral signal variety
  await prisma.loanRequest.create({
    data: {
      borrowerId: sumit.id,
      amount: 6000.0,
      interestRate: 11.0,
      tenureDays: 30,
      purpose: "Personal expenses",
      status: "CANCELLED",
      cancelledAt: daysAgo(8),
      createdAt: daysAgo(10),
    },
  });

  // Seed wallet ledger transactions & behavioral events
  await prisma.walletTransaction.createMany({
    data: [
      {
        userId: nithin.id,
        type: "DEPOSIT",
        amount: 2000,
        balanceBefore: 8000,
        balanceAfter: 10000,
        note: "Monthly allowance deposit",
        createdAt: daysAgo(20),
      },
      {
        userId: nithin.id,
        type: "DEPOSIT",
        amount: 1500,
        balanceBefore: 10000,
        balanceAfter: 11500,
        note: "Stipend top-up",
        createdAt: daysAgo(7),
      },
      {
        userId: nithin.id,
        loanRequestId: loan4.id,
        type: "DISBURSEMENT",
        amount: 4000,
        balanceBefore: 10000,
        balanceAfter: 14000,
        note: `Disbursed loan #${demoOnChainId} from Shishir`,
        createdAt: daysAgo(3),
      },
      {
        userId: sumit.id,
        type: "DEPOSIT",
        amount: 1000,
        balanceBefore: 9000,
        balanceAfter: 10000,
        note: "Wallet top-up",
        createdAt: daysAgo(12),
      },
    ],
  });

  await prisma.userBehaviorEvent.createMany({
    data: [
      { userId: nithin.id, eventType: "LOGIN", createdAt: daysAgo(22) },
      { userId: nithin.id, eventType: "LOGIN", createdAt: daysAgo(14) },
      { userId: nithin.id, eventType: "LOGIN", createdAt: daysAgo(7) },
      { userId: nithin.id, eventType: "LOGIN", createdAt: daysAgo(3) },
      { userId: nithin.id, eventType: "LOGIN", createdAt: now },
      { userId: nithin.id, eventType: "LOAN_REPAID", createdAt: daysAgo(38) },
      { userId: nithin.id, eventType: "LOAN_REPAID", createdAt: daysAgo(11) },
      { userId: sumit.id, eventType: "LOGIN", createdAt: daysAgo(10) },
      { userId: sumit.id, eventType: "LOGIN", createdAt: daysAgo(2) },
      { userId: sumit.id, eventType: "LOAN_CANCELLED", createdAt: daysAgo(8) },
    ],
  });

  // Generate real PDF agreement document and SHA-256 hash
  const { pdfHash, pdfPath } = await generateAndHashPdf({
    loan: loan4,
    borrower: nithin,
    lender: shishir,
    agreedInterestRate: 9.5,
    agreedTenureDays: 21,
    onChainLoanId: demoOnChainId,
  });

  // Update loan record with PDF info
  await prisma.loanRequest.update({
    where: { id: loan4.id },
    data: {
      pdfHash,
      pdfPath,
    },
  });

  // If Anvil is running and CONTRACT_ADDRESS is set, attempt on-chain anchor
  await anchorAgreementOnChain(demoOnChainId, pdfHash);

  // Synchronize storage directory and purge any outdated agreement PDFs from prior seeds
  await cleanupOutdatedAgreements();

  // Compute initial AI credit scores for borrowers
  const sumitScore = await recalculateCreditScore(sumit.id, "INITIAL").catch(() => null);
  const nithinScore = await recalculateCreditScore(nithin.id, "INITIAL").catch(() => null);

  console.log(`[DB] Database reset & seeded successfully.`);
  console.log(`     - Lender:   Shishir (${shishir.email}) [Balance: ₹${shishir.balance}]`);
  console.log(`     - Borrower: Sumit   (${sumit.email})   [Balance: ₹${sumit.balance}, Score: ${sumitScore?.score ?? "N/A"}]`);
  console.log(`     - Borrower: Nithin  (${nithin.email})  [Balance: ₹${nithin.balance}, Score: ${nithinScore?.score ?? "N/A"}]`);
  console.log(`     - Finalized Demo Loan #${demoOnChainId}: PDF hash = ${pdfHash}\n`);

  return { shishir, sumit, nithin };
}
