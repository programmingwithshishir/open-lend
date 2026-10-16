import prisma from "./prisma.js";
import { generateAndHashPdf, cleanupOutdatedAgreements } from "../services/pdfService.js";
import { anchorAgreementOnChain } from "../services/blockchainService.js";

/**
 * Completely resets and reseeds the database with initial dummy data.
 * Lender: Shishir
 * Borrowers: Sumit and Nithin
 */
export async function resetAndSeedDatabase() {
  console.log("\n[DB] Resetting database tables...");

  // Safely truncate all tables
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE Negotiation;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE LoanRequest;");
  await prisma.$executeRawUnsafe("TRUNCATE TABLE User;");
  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1;");

  console.log("[DB] Seeding users: Shishir (Lender), Sumit (Borrower), Nithin (Borrower)...");

  // 1. Create Shishir as Lender
  const shishir = await prisma.user.create({
    data: {
      name: "Shishir",
      email: "shishir@openlend.com",
      password: "password123",
      role: "LENDER",
      balance: 46000.0, // Initial ₹50,000 minus ₹4,000 for Loan #4 disbursed to Nithin
      walletAddress: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
    },
  });

  // 2. Create Sumit as Borrower
  const sumit = await prisma.user.create({
    data: {
      name: "Sumit",
      email: "sumit@openlend.com",
      password: "password123",
      role: "BORROWER",
      balance: 10000.0,
      walletAddress: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
    },
  });

  // 3. Create Nithin as Borrower
  const nithin = await prisma.user.create({
    data: {
      name: "Nithin",
      email: "nithin@openlend.com",
      password: "password123",
      role: "BORROWER",
      balance: 14000.0, // Initial ₹10,000 plus ₹4,000 from finalized Loan #4
      walletAddress: "0x90f79bf6eb2c4f870365e785982e1f101e93b906",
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
    },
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

  console.log(`[DB] Database reset & seeded successfully.`);
  console.log(`     - Lender:   Shishir (${shishir.email}) [Balance: ₹${shishir.balance}]`);
  console.log(`     - Borrower: Sumit   (${sumit.email})   [Balance: ₹${sumit.balance}]`);
  console.log(`     - Borrower: Nithin  (${nithin.email})  [Balance: ₹${nithin.balance}]`);
  console.log(`     - Finalized Demo Loan #${demoOnChainId}: PDF hash = ${pdfHash}\n`);

  return { shishir, sumit, nithin };
}
