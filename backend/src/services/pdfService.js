import { jsPDF } from "jspdf";
import CryptoJS from "crypto-js";

/**
 * Generates a simple loan agreement PDF in-memory and returns its SHA-256 hash.
 *
 * @param {{ loan: object, negotiation: object }} params
 * @returns {{ pdfBase64: string, pdfHash: string }}
 */
export async function generateAndHashPdf({ loan, negotiation }) {
  const doc = new jsPDF();

  doc.setFontSize(18);
  doc.text("OpenLend — Loan Agreement", 20, 20);

  doc.setFontSize(12);
  doc.text(`Loan ID (off-chain): ${loan.id}`, 20, 40);
  doc.text(`Borrower Wallet:     ${loan.borrower?.walletAddress ?? "N/A"}`, 20, 50);
  doc.text(`Lender Wallet:       ${negotiation.lender?.walletAddress ?? "N/A"}`, 20, 60);
  doc.text(`Principal (ETH):     ${loan.principalEth}`, 20, 70);
  doc.text(`Interest Rate (%):   ${negotiation.proposedInterestRate}`, 20, 80);
  doc.text(`Tenure (days):       ${negotiation.proposedTenureDays}`, 20, 90);
  doc.text(`Generated At:        ${new Date().toISOString()}`, 20, 100);

  // jsPDF outputs a base64-encoded PDF string
  const pdfBase64 = doc.output("datauristring");

  // SHA-256 hash of the raw base64 string (mirrors the browser-side approach)
  const pdfHash = CryptoJS.SHA256(pdfBase64).toString(CryptoJS.enc.Hex);

  return { pdfBase64, pdfHash };
}
