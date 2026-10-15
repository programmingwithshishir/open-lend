# OpenLend — P2P Microloan Platform

OpenLend is a peer-to-peer (P2P) microloan application designed as a hybrid Web2/Web3 platform:
- **Web2 User Experience (Fintech Style):** Users enjoy an intuitive in-app wallet experience (default starting balance of ₹10,000) with off-chain loan requests, counter-offers, and repayment tracking. **No MetaMask extension or crypto knowledge is required from regular users.**
- **Web3 Trustless Notary (Blockchain Anchor):** When a loan deal is accepted, the system generates a formal Loan Agreement PDF, computes its cryptographic SHA-256 hash, and stamps it permanently on an EVM blockchain via a smart contract. Anyone can upload a copy of the PDF to verify if it is authentic or has been tampered with.

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────┐
│                   Frontend (React + Vite)              │
│  - Loan Marketplace & Negotiation Portal               │
│  - In-App Wallet Dashboard (₹ Balance)                 │
│  - Drag-and-Drop PDF Verification (Direct RPC read)    │
└──────────────┬─────────────────────────┬───────────────┘
               │ REST API                │ Public RPC Read
               ▼                         ▼
┌──────────────────────────────┐  ┌──────────────────────┐
│  Backend (Express + Prisma)  │  │                      │
│  - MySQL Database            │  │  Smart Contract      │
│  - In-App Balance Tracking   │  │  (OpenLend.sol)      │
│  - PDF Generation & Hashing  │  │  Deployed on Anvil   │
│  - Relayer Wallet (signs tx) │──┼─▶ (Local EVM Node)   │
└──────────────────────────────┘  └──────────────────────┘
```

---

## Project Structure

```text
open_lend/
├── contracts/             # Foundry Smart Contract Suite
│   ├── src/
│   │   └── OpenLend.sol   # Core notary & document anchor contract
│   ├── test/
│   │   └── OpenLend.t.sol # Unit test suite (12 tests)
│   ├── script/
│   │   └── DeployOpenLend.s.sol # Deployment script
│   └── foundry.toml       # Foundry configuration
│
├── backend/               # Node.js + Express + MySQL Server
│   ├── prisma/
│   │   └── schema.prisma  # User, LoanRequest, and Negotiation models
│   ├── src/
│   │   ├── controllers/   # Request handlers (auth, loans, negotiations)
│   │   ├── routes/        # Express REST endpoints
│   │   ├── services/      # PDF generation & SHA-256 hashing
│   │   └── index.js       # Server entrypoint
│   └── .env.example       # Backend environment template
│
└── frontend/              # Plain React + Vite + Tailwind CSS
    ├── src/
    │   ├── abi/           # Contract ABI for PDF verification
    │   ├── components/    # Reusable UI elements (Navbar, etc.)
    │   ├── pages/         # Marketplace, Negotiation, Dashboard, Verify
    │   └── App.jsx
    └── vite.config.js
```

---

## Prerequisites

Before starting, ensure you have the following installed:
1. **Git & Git Bash** (Recommended for Windows terminal execution)
2. **Foundry** (`forge`, `anvil`, `cast`)
   - To install in Git Bash:
     ```bash
     curl -L https://foundry.paradigm.xyz | bash
     foundryup
     ```
   - Verify installation:
     ```bash
     forge --version
     anvil --version
     ```
3. **Node.js** (v18 or higher) & **npm**
4. **MySQL Server** (Running locally on port 3306)

---

## Blockchain Setup & Deployment Guide

All smart contract operations are run from the `contracts/` directory using Foundry.

### 1. One-Time Setup

If you have just cloned the repository, install the Foundry test library and compile the contracts:

```bash
cd contracts

# 1. Install dependencies (forge-std test library)
forge install foundry-rs/forge-std --no-git

# 2. Compile the smart contract
forge build

# 3. Run all unit tests
forge test -vv
```

All 12 tests should pass:
```text
Ran 1 test suite: 12 tests passed, 0 failed, 0 skipped
```

---

### 2. Running Local Blockchain (Anvil)

Anvil is a local Ethereum test node that simulates the blockchain on your machine.

Open a dedicated Git Bash window and run:
```bash
anvil
```
* Anvil will start listening on `http://127.0.0.1:8545` (Chain ID: `31337`).
* It outputs 10 pre-funded test accounts with 10,000 test ETH each.
* **Keep this terminal window open** while developing.

---

### 3. Deploying the Smart Contract

In a second Git Bash terminal, deploy the `OpenLend` contract to your running Anvil node using the default account #0 private key:

```bash
cd contracts

forge script script/DeployOpenLend.s.sol \
  --rpc-url anvil \
  --broadcast \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

#### Expected Output:
```text
== Logs ==
  OpenLend deployed at: 0x5FbDB2315678afecb367f032d93F642f64180aa3
  Owner (relayer): 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```

---

### 4. Link Deployed Contract to Backend & Frontend

Once deployed, copy the deployed contract address (typically `0x5FbDB2315678afecb367f032d93F642f64180aa3` on fresh Anvil instances):

1. **Backend (`backend/.env`):**
   ```env
   CONTRACT_ADDRESS="0x5FbDB2315678afecb367f032d93F642f64180aa3"
   RELAYER_PRIVATE_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
   RPC_URL="http://127.0.0.1:8545"
   ```
2. **Frontend (`frontend/src/abi/OpenLend.js`):**
   ```javascript
   export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
   ```

---

## How the Smart Contract Works (`OpenLend.sol`)

The contract functions purely as an immutable document anchor and notary:

| Function | Access | Description |
| :--- | :--- | :--- |
| `storeAgreement(uint256 loanId, bytes32 pdfHash)` | **Relayer Only (`onlyOwner`)** | Called automatically by the backend server when both parties accept loan terms. Permanently records the SHA-256 hash of the generated PDF agreement on-chain. |
| `verifyDocument(uint256 loanId, bytes32 checkHash)` | **Public (Free read-only)** | Compares an uploaded PDF's calculated hash against the on-chain stored hash. Returns `true` if authentic, `false` if tampered with. |
| `getAgreementHash(uint256 loanId)` | **Public (Free read-only)** | Returns the stored 32-byte hash for display or auditing purposes. |

---

## Daily Development Routine

When reopening your project to continue development:

1. **Start Anvil:**
   ```bash
   anvil
   ```
2. **Deploy contract to the fresh Anvil instance:**
   ```bash
   cd contracts
   forge script script/DeployOpenLend.s.sol --rpc-url anvil --broadcast --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
   ```
3. **Start Backend & Frontend** in their respective directories (`npm run dev`).
