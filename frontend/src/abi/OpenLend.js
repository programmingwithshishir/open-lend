/**
 * Minimal ABI for the simplified OpenLend contract.
 *
 * The contract only stores and verifies document hashes.
 * No ETH transfers, no wallet connection needed on the frontend.
 * Verification calls are read-only (no gas, no signing).
 */
export const OPEN_LEND_ABI = [
  // storeAgreement (called by backend relayer only)
  {
    type: "function",
    name: "storeAgreement",
    stateMutability: "nonpayable",
    inputs: [
      { name: "loanId",  type: "uint256" },
      { name: "pdfHash", type: "bytes32" },
    ],
    outputs: [],
  },
  // verifyDocument (read-only, anyone can call)
  {
    type: "function",
    name: "verifyDocument",
    stateMutability: "view",
    inputs: [
      { name: "loanId",    type: "uint256" },
      { name: "checkHash", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  // getAgreementHash (read-only)
  {
    type: "function",
    name: "getAgreementHash",
    stateMutability: "view",
    inputs: [{ name: "loanId", type: "uint256" }],
    outputs: [{ name: "", type: "bytes32" }],
  },
  // agreementCounter (read-only)
  {
    type: "function",
    name: "agreementCounter",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  // owner (read-only)
  {
    type: "function",
    name: "owner",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  // event
  {
    type: "event",
    name: "AgreementStored",
    inputs: [
      { name: "loanId",    type: "uint256", indexed: true },
      { name: "pdfHash",   type: "bytes32", indexed: false },
      { name: "timestamp", type: "uint256", indexed: false },
    ],
  },
];

/** Deployed OpenLend contract address */
export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
