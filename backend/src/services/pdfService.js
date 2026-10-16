import { jsPDF } from "jspdf";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORAGE_DIR = path.resolve(__dirname, "../../storage/agreements");

// Ensure storage directory exists
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

/**
 * Generates an official OpenLend Loan Agreement PDF, stores it to disk,
 * and computes its immutable SHA-256 binary hash for blockchain anchoring.
 *
 * @param {object} params
 * @returns {Promise<{ pdfPath: string, pdfHash: string, pdfBuffer: Buffer }>}
 */
export async function generateAndHashPdf(params) {
  const { loan } = params;

  // Normalize borrower and lender
  const borrower = params.borrower || loan.borrower || {};
  const lender = params.lender || params.negotiation?.lender || loan.lender || {};

  const agreedInterestRate =
    params.agreedInterestRate ??
    params.negotiation?.proposedInterestRate ??
    loan.interestRate ??
    0;

  const agreedTenureDays =
    params.agreedTenureDays ??
    params.negotiation?.proposedTenureDays ??
    loan.tenureDays ??
    0;

  const onChainLoanId =
    params.onChainLoanId ?? loan.onChainLoanId ?? "Pending Anchor";

  const purpose = loan.purpose || "Peer-to-Peer Microloan";
  const formattedDate = new Date().toUTCString();

  // Create clean, professional PDF agreement
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Header banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 32, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("OpenLend", 20, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.text("P2P Microloan Digital Agreement & Blockchain Anchor", 20, 26);

  // Document Title
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("OFFICIAL LOAN AGREEMENT", 20, 44);

  // Meta info box
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setFillColor(248, 250, 252); // slate-50
  doc.roundedRect(20, 50, 170, 36, 2, 2, "FD");

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("OFF-CHAIN LOAN ID:", 25, 58);
  doc.text("ON-CHAIN ANCHOR ID:", 25, 66);
  doc.text("TIMESTAMP (UTC):", 25, 74);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(String(loan.id), 70, 58);
  doc.text(String(onChainLoanId), 70, 66);
  doc.text(formattedDate, 70, 74);

  // Section 1: Parties
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("1. PARTIES TO THIS AGREEMENT", 20, 98);

  doc.setLineWidth(0.3);
  doc.setDrawColor(203, 213, 225);
  doc.line(20, 101, 190, 101);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(51, 65, 85);

  doc.setFont("helvetica", "bold");
  doc.text("Borrower:", 25, 110);
  doc.setFont("helvetica", "normal");
  doc.text(`${borrower.name || "N/A"} (${borrower.email || "N/A"})`, 55, 110);
  if (borrower.walletAddress) {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Wallet: ${borrower.walletAddress}`, 55, 115);
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
  }

  doc.setFont("helvetica", "bold");
  doc.text("Lender:", 25, 124);
  doc.setFont("helvetica", "normal");
  doc.text(`${lender.name || "N/A"} (${lender.email || "N/A"})`, 55, 124);
  if (lender.walletAddress) {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Wallet: ${lender.walletAddress}`, 55, 129);
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
  }

  // Section 2: Loan Terms
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("2. AGREED LOAN TERMS", 20, 142);
  doc.line(20, 145, 190, 145);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(51, 65, 85);

  const interestAmount = (loan.amount * agreedInterestRate * agreedTenureDays) / (365 * 100);
  const totalRepayable = loan.amount + interestAmount;

  const terms = [
    ["Principal Loan Amount:", `INR ${Number(loan.amount).toLocaleString("en-IN")}`],
    ["Annual Interest Rate (APR):", `${agreedInterestRate}%`],
    ["Tenure Duration:", `${agreedTenureDays} Days`],
    ["Loan Purpose:", purpose],
    ["Estimated Interest:", `INR ${interestAmount.toFixed(2)}`],
    ["Total Repayment Amount:", `INR ${totalRepayable.toFixed(2)}`],
  ];

  let y = 153;
  terms.forEach(([label, value]) => {
    doc.setFont("helvetica", "normal");
    doc.text(label, 25, y);
    doc.setFont("helvetica", "bold");
    doc.text(value, 90, y);
    y += 8;
  });

  // Section 3: Web3 Cryptographic Anchor Notice
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("3. BLOCKCHAIN AUDITABILITY & NOTARY NOTICE", 20, 210);
  doc.line(20, 213, 190, 213);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text(
    "This document is cryptographically hashed using SHA-256. The resulting 32-byte digest is anchored\n" +
      "permanently onto the EVM smart contract ledger. Any modification, alteration, or tampering with this\n" +
      "PDF file will alter its binary checksum, resulting in immediate cryptographic verification failure on the\n" +
      "OpenLend verification portal.",
    20,
    220
  );

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(20, 270, 190, 270);
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("Generated by OpenLend Notary Protocol • https://openlend.local", 20, 276);

  // Convert to Node Buffer from raw arraybuffer
  const arrayBuffer = doc.output("arraybuffer");
  const pdfBuffer = Buffer.from(arrayBuffer);

  // Binary SHA-256 hash (matches browser SubtleCrypto & CryptoJS on arrayBuffer)
  const pdfHash = crypto.createHash("sha256").update(pdfBuffer).digest("hex");

  // Save to storage/agreements
  const filename = `agreement_${loan.id}.pdf`;
  const pdfPath = path.join(STORAGE_DIR, filename);
  fs.writeFileSync(pdfPath, pdfBuffer);

  return {
    pdfPath: filename,
    pdfHash,
    pdfBuffer,
  };
}

/**
 * Returns the absolute path to a saved agreement PDF
 * @param {string} filenameOrId
 * @returns {string|null}
 */
export function getAgreementPath(filenameOrId) {
  if (!filenameOrId) return null;
  const filename = filenameOrId.endsWith(".pdf")
    ? filenameOrId
    : `agreement_${filenameOrId}.pdf`;
  const fullPath = path.join(STORAGE_DIR, filename);
  return fs.existsSync(fullPath) ? fullPath : null;
}

/**
 * Synchronizes the agreements storage directory with active loans in the database.
 * Deletes any outdated, orphaned, or unreferenced agreement PDFs.
 * Always preserves '.gitkeep'.
 *
 * @returns {Promise<{ removed: string[], retained: string[] }>}
 */
export async function cleanupOutdatedAgreements() {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    return { removed: [], retained: [] };
  }

  try {
    const { default: prisma } = await import("../db/prisma.js");

    // Fetch all active loans from the database
    const allLoans = await prisma.loanRequest.findMany({
      select: {
        id: true,
        pdfPath: true,
      },
    });

    // Build set of all recognized agreement filenames
    const validFilenames = new Set();
    for (const loan of allLoans) {
      if (loan.pdfPath) {
        validFilenames.add(path.basename(loan.pdfPath));
      }
      validFilenames.add(`agreement_${loan.id}.pdf`);
    }

    const filesInDir = fs.readdirSync(STORAGE_DIR);
    const removed = [];
    const retained = [];

    for (const file of filesInDir) {
      // Preserve .gitkeep
      if (file === ".gitkeep") {
        continue;
      }

      // If the file does not belong to any active loan in the database, delete it
      if (!validFilenames.has(file)) {
        const filePath = path.join(STORAGE_DIR, file);
        try {
          fs.unlinkSync(filePath);
          removed.push(file);
        } catch (unlinkErr) {
          console.error(`[Storage] Failed to remove outdated agreement file ${file}:`, unlinkErr.message);
        }
      } else {
        retained.push(file);
      }
    }

    if (removed.length > 0) {
      console.log(`[Storage] Cleaned up ${removed.length} outdated agreement file(s):`);
      removed.forEach((f) => console.log(`  - Deleted: ${f}`));
    }
    console.log(`[Storage] Storage sync complete: ${retained.length} valid agreement(s) retained.`);

    return { removed, retained };
  } catch (err) {
    console.error("[Storage] Error during agreements cleanup:", err.message);
    return { removed: [], retained: [] };
  }
}

