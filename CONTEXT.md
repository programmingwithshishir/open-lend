# OpenLend — System Context & Project Documentation

---

## 1. Project Overview

**OpenLend** is a hybrid Web2/Web3 Peer-to-Peer (P2P) microloan platform designed specifically for college students and micro-borrowers. It bridges modern consumer fintech accessibility with cryptographic blockchain-grade auditability.

### The Problem
- **Traditional Lending & Bureaucracy:** Micro-borrowers (such as college students needing money for tuition, project components, books, or devices) typically have no credit scores or collateral, locking them out of institutional credit. Informal peer loans, on the other hand, lack enforceable agreements and transparent repayment records.
- **Pure Web3 / DeFi Lending Friction:** Decentralized lending protocols (e.g., Aave, Compound) require over-collateralization with cryptocurrency, active crypto wallets (like MetaMask), token swaps, gas fee management, and exposure to token volatility. This makes them impractical for everyday non-crypto users.

### The OpenLend Solution
OpenLend solves this through a **Hybrid Architecture**:
1. **Web2 Consumer Experience (Fintech Simplicity):**
   - Users transact in fiat currency (₹ INR) with an in-app digital wallet (default balance ₹10,000).
   - No crypto wallet or gas payment is required from borrowers or lenders.
   - Loan creation, browsing, counter-offers, and repayments happen seamlessly through standard web interfaces.
2. **Web3 Trustless Notary (Blockchain Anchor):**
   - The moment a loan agreement is accepted, the backend server dynamically compiles an official, structured Loan Agreement PDF.
   - The backend computes a 32-byte cryptographic SHA-256 hash of the exact binary PDF file.
   - A dedicated relayer wallet automatically stamps this hash permanently onto an EVM-compatible blockchain via a smart contract (`OpenLend.sol`).
   - **Zero-barrier Verification:** Anyone holding a copy of the PDF can drag-and-drop it into the web verification portal. The browser hashes the file locally and queries the smart contract via a public RPC node to verify authenticity without needing a crypto wallet, login, or gas fees.

---

## 2. Project Objectives

- **Financial Inclusion & Accessibility:** Enable micro-lending among peers without requiring credit history, banking bureaucracy, or crypto asset ownership.
- **Negotiation Flexibility:** Allow lenders and borrowers to negotiate terms (interest rates and tenure durations) transparently before finalizing contracts.
- **Tamper-Proof Digital Agreements:** Generate human-readable PDF legal contracts stamped with cryptographic fingerprints.
- **Trustless Blockchain Notarization:** Eliminate dispute ambiguities by utilizing the immutable EVM ledger as a single source of truth for contract existence and integrity.
- **Frictionless Document Verification:** Empower any third party, college administrator, borrower, or lender to verify whether an agreement is authentic or forged with a single drag-and-drop action.
- **Atomic Financial Integrity:** Guarantee ledger consistency for in-app wallet balances using database-level atomic transactions during disbursements and repayments.

---

## 3. Technologies Used

### Frontend
| Technology | Version / Tool | Purpose |
| :--- | :--- | :--- |
| **React** | 18.3.1 | Core UI framework for component-driven interfaces |
| **Vite** | 5.3.4 | Fast modern bundler and frontend development server |
| **Tailwind CSS** | 3.4.6 | Utility-first responsive design with dark slate theme |
| **React Router** | 6.24.1 | Client-side routing (`/marketplace`, `/negotiate/:id`, `/dashboard`, `/verify`) |
| **Viem** | 2.57.7 | Lightweight, modern TypeScript/JavaScript EVM client library for public RPC read calls |
| **Web Crypto API** | Native `SubtleCrypto` | In-browser binary SHA-256 file digestion for drag-and-drop verification |
| **Lucide React** | 0.407.0 | Icon suite for clean fintech and blockchain UI |

### Backend
| Technology | Version / Tool | Purpose |
| :--- | :--- | :--- |
| **Node.js** | v18+ | JavaScript runtime engine |
| **Express.js** | 4.19.2 | RESTful API server routing, controllers, and middlewares |
| **Prisma ORM** | 5.14.0 | Schema modeling, SQL query abstraction, migrations, and database seeding |
| **MySQL** | 8.0+ | Relational database engine for users, loans, and negotiations |
| **jsPDF** | 2.5.1 | Server-side programmatic vector PDF agreement compilation |
| **Node.js `crypto`** | Native | Server-side binary SHA-256 hashing matching client Web Crypto |
| **Viem & Viem Accounts** | 2.17.0 | Node-side EVM client used by the backend relayer to broadcast smart contract write transactions and auto-deploy contracts |

### Smart Contracts & Development Toolchain
| Technology | Tool / Framework | Purpose |
| :--- | :--- | :--- |
| **Solidity** | ^0.8.20 | Smart contract language implementing the notary registry |
| **Foundry** | `forge`, `anvil`, `cast` | Ethereum development suite for contract compilation, testing, and deployment |
| **Anvil** | Local EVM node | Local development blockchain (Chain ID: `31337`) with instant mining |
| **forge-std** | Test library | Unit testing framework (12 comprehensive unit tests covering all functions and edge cases) |

---

## 4. System Architecture

OpenLend follows a **Hybrid Decoupled Web2 / Web3 Architecture**:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Frontend (React + Vite)                         │
│  - Loan Marketplace & Negotiation Portal                               │
│  - In-App Wallet & Profile Dashboard                                  │
│  - Client-Side Drag-and-Drop PDF Verification                          │
└──────────────┬───────────────────────────────────────────┬─────────────┘
               │ HTTP REST Requests                        │ Direct Public RPC Call
               ▼                                           ▼ (verifyDocument)
┌───────────────────────────────────────────┐   ┌────────────────────────┐
│        Backend (Express.js API)           │   │                        │
│  - REST Endpoints (/api/loans, /api/users)│   │  Smart Contract        │
│  - Dynamic PDF Compilation (jsPDF)        │   │  OpenLend.sol          │
│  - SHA-256 Binary Hashing                 │   │  Deployed on EVM/Anvil │
│  - Relayer Wallet (signs storeAgreement)  │───┼─▶                      │
│  - Local Agreement Storage Sync           │   │  - storeAgreement()    │
└─────────────────────┬─────────────────────┘   │  - verifyDocument()    │
                      │ Prisma ORM              │  - getAgreementHash()  │
                      ▼                         └────────────────────────┘
┌───────────────────────────────────────────┐
│              MySQL Database               │
│  - Users & Wallet Balances (INR)          │
│  - Loan Requests & Statuses               │
│  - Negotiation Offers & Counter-Offers    │
└───────────────────────────────────────────┘
```

### End-to-End Operational Lifecycle

```
[Borrower] Creates Loan Request (Amount, Interest %, Tenure)
     │
     ▼
[Marketplace] Displays Open Requests to Lenders
     │
     ▼
[Lender] Submits Counter-Offer (Proposed Interest %, Proposed Tenure)
     │
     ▼
[Borrower] Accepts Counter-Offer on Negotiation Portal
     │
     ├── 1. Backend generates PDF Loan Agreement (jsPDF)
     ├── 2. Backend calculates SHA-256 hash of PDF binary
     ├── 3. Relayer executes storeAgreement(loanId, pdfHash) on-chain
     ├── 4. Prisma $transaction transfers principal (Lender -> Borrower)
     └── 5. Loan status transitions to FINALIZED
     │
     ▼
[Anyone] Downloads PDF and verifies on /verify portal
     │
     └── Browser calculates SHA-256 and calls verifyDocument() on smart contract
```

---

## 5. Project Structure

```text
open_lend/
├── README.md                      # High-level project summary and quickstart guide
├── CONTEXT.md                     # Comprehensive project architecture and system context
│
├── contracts/                     # Foundry Smart Contract Suite
│   ├── foundry.toml               # Foundry compiler and RPC configuration
│   ├── README.md                  # Detailed smart contract notes and deploy instructions
│   ├── src/
│   │   └── OpenLend.sol           # Core notary smart contract
│   ├── test/
│   │   └── OpenLend.t.sol         # Comprehensive unit tests (12 tests)
│   └── script/
│       └── DeployOpenLend.s.sol   # Foundry deployment script for EVM/Anvil
│
├── backend/                       # Node.js + Express + Prisma API
│   ├── package.json               # Dependencies and scripts (node --watch src/index.js)
│   ├── .env                       # Environment configuration (PORT, DATABASE_URL, RPC_URL, etc.)
│   ├── .env.example               # Template environment configuration
│   ├── storage/
│   │   └── agreements/            # Local directory for generated PDF agreements
│   ├── prisma/
│   │   ├── schema.prisma          # Database schema (User, LoanRequest, Negotiation, LoanStatus)
│   │   ├── seed.js                # Database seeder execution script
│   │   └── migrations/            # SQL migration history
│   └── src/
│       ├── index.js               # Express application entrypoint, startup checks, housekeeping
│       ├── db/
│       │   ├── prisma.js          # Shared PrismaClient instance
│       │   └── resetAndSeed.js    # Resets tables and populates realistic demo college scenario
│       ├── controllers/
│       │   ├── loanController.js  # Loan CRUD, negotiations, finalization, repayments, PDF download
│       │   └── userController.js  # User authentication, balance adjustments, database reset
│       ├── routes/
│       │   ├── loans.js           # REST endpoints for /api/loans
│       │   └── users.js           # REST endpoints for /api/users
│       └── services/
│           ├── blockchainService.js # Viem relayer client, contract auto-deployment, anchoring
│           └── pdfService.js      # Dynamic PDF agreement generator, hashing, storage synchronization
│
└── frontend/                      # React + Vite + Tailwind CSS Frontend
    ├── package.json               # Frontend dependencies and build scripts
    ├── vite.config.js             # Vite configuration with API reverse proxy (/api -> localhost:3001)
    ├── tailwind.config.js         # Tailwind CSS styling and theme configuration
    ├── index.html                 # HTML template entrypoint
    └── src/
        ├── App.jsx                # Root router configuration and shared application layout
        ├── main.jsx               # React DOM bootstrap
        ├── index.css              # Global CSS styles and Tailwind directives
        ├── abi/
        │   └── OpenLend.js        # Exported contract ABI and target contract address
        ├── context/
        │   └── AuthContext.jsx    # Authentication state, active user persistence (localStorage)
        ├── services/
        │   └── api.js             # Client API wrappers for all backend REST endpoints
        ├── utils/
        │   └── format.js          # Helpers for currency formatting, dates, interest calculations
        ├── components/
        │   ├── Navbar.jsx         # App navigation, balance display, user identity switcher
        │   ├── LoanCard.jsx       # Loan summary card for marketplace listings
        │   ├── CreateLoanModal.jsx# Modal dialog for posting new loan requests
        │   ├── RepayModal.jsx     # Modal dialog for borrower loan repayments with interest breakdown
        │   ├── FileDropzone.jsx   # Drag-and-drop file uploader for agreement PDFs
        │   ├── AuthModal.jsx      # Login and account registration modal
        │   ├── DemoUserSwitcher.jsx# Fast persona switcher between demo Lender and Borrowers
        │   ├── StatsCard.jsx      # Metric stat visual cards (volume, APR, active loans)
        │   ├── StatusBadge.jsx    # Visual pill badge for loan statuses
        │   └── EmptyState.jsx     # Placeholder component for empty lists and search misses
        └── pages/
            ├── Marketplace.jsx    # Browse, search, filter, and create loan requests
            ├── Negotiation.jsx    # Real-time counter-offers, borrower term acceptance, PDF download
            ├── Dashboard.jsx      # In-app wallet balance, deposit/withdraw, user's loan portfolios
            └── Verify.jsx         # Drag-and-drop PDF notary verification via public RPC read
```

---

## 6. Database Design

The database is built on **MySQL** and managed with **Prisma ORM**.

```mermaid
erDiagram
    USER ||--o{ LOAN_REQUEST : "requestedLoans (Borrower)"
    USER ||--o{ LOAN_REQUEST : "fundedLoans (Lender)"
    USER ||--o{ NEGOTIATION : "lenderNegotiations (Lender)"
    LOAN_REQUEST ||--o{ NEGOTIATION : "negotiations"

    USER {
        string id PK "UUID"
        string email UK "Unique email"
        string name "Full Name"
        string password "Hashed / Demo password"
        string role "USER | BORROWER | LENDER | ADMIN"
        float balance "In-app INR wallet balance (default: 10,000)"
        string walletAddress UK "Optional Ethereum address"
        datetime createdAt "Timestamp"
    }

    LOAN_REQUEST {
        string id PK "UUID"
        string borrowerId FK "User reference"
        float amount "Principal loan amount (INR)"
        float interestRate "Agreed / Requested APR (%)"
        int tenureDays "Duration in days"
        string purpose "Purpose description"
        enum status "OPEN, NEGOTIATING, FINALIZED, REPAID, DEFAULTED, CANCELLED"
        string lenderId FK "Assigned when finalized"
        int onChainLoanId UK "Numeric ID registered on smart contract"
        string pdfHash "SHA-256 hex digest of the agreement PDF"
        string pdfPath "Filename in storage/agreements/"
        datetime createdAt "Timestamp"
        datetime updatedAt "Timestamp"
    }

    NEGOTIATION {
        string id PK "UUID"
        string loanRequestId FK "LoanRequest reference"
        string lenderId FK "User (Lender) reference"
        float proposedInterestRate "Counter-offered APR (%)"
        int proposedTenureDays "Counter-offered duration in days"
        boolean isAcceptedByBorrower "True when accepted"
        datetime createdAt "Timestamp"
    }
```

### Database Schema Highlights
- **`LoanStatus` Enum:**
  - `OPEN`: Created by borrower, awaiting lender offers.
  - `NEGOTIATING`: Has at least one pending lender counter-offer.
  - `FINALIZED`: Agreement signed, PDF compiled, SHA-256 anchored on-chain, and funds disbursed.
  - `REPAID`: Borrower settled total repayment (principal + calculated interest) to lender.
  - `DEFAULTED` / `CANCELLED`: Unsettled or withdrawn loans.
- **Relational Integrity & Safety:**
  - Lenders cannot negotiate on their own loan requests (`loan.borrowerId !== lenderId`).
  - Lenders cannot make counter-offers without sufficient wallet balance to cover the principal.
  - Disbursal and repayment operations use `prisma.$transaction([...])` to ensure atomic updates across user wallets and loan statuses.

---

## 7. Models and Categories

### User Personas & Roles
1. **Borrower (e.g., Sumit, Nithin):**
   - Posts loan requests specifying required amount, requested APR %, duration, and educational/personal purpose.
   - Evaluates incoming lender counter-offers.
   - Accepts the best offer, which triggers agreement generation and funding.
   - Repays loans with accrued interest directly from their dashboard.
2. **Lender (e.g., Shishir):**
   - Explores the open marketplace.
   - Evaluates borrower loan requests and proposes counter-offers (adjusting APR % or duration).
   - Once accepted, principal is automatically debited from their in-app wallet balance.
   - Collects full repayment (principal + interest) upon loan maturity or borrower settlement.
3. **Backend Relayer (System Actor):**
   - Possesses a funded private key on the local EVM node.
   - Holds exclusive `onlyOwner` access to `OpenLend.storeAgreement()`.
   - Shields end users from having to sign transactions, own ETH, or install MetaMask.

### Financial Calculations
- **Accrued Simple Interest:**
  $$\text{Interest} = \frac{\text{Principal} \times \text{APR} \times \text{Tenure (Days)}}{365 \times 100}$$
- **Total Repayment Amount:**
  $$\text{Total Repayment} = \text{Principal} + \text{Interest}$$

---

## 8. Smart Contract Design (`OpenLend.sol`)

The smart contract acts strictly as an **immutable, decentralized document notary**. It does not hold or transfer fiat funds, ensuring that legal and regulatory compliance remain clear while achieving non-repudiation.

### State Variables
- `owner`: Relayer address with administrative rights to write agreements.
- `agreementCounter`: Total count of stamped loan agreements.
- `agreements`: Mapping from `uint256 loanId` to `Agreement` struct:
  ```solidity
  struct Agreement {
      uint256 loanId;       // Numeric loan ID
      bytes32 pdfHash;      // SHA-256 hash of the generated PDF agreement
      uint256 timestamp;    // Block timestamp of finalization
  }
  ```

### Smart Contract Functions
| Function | Access | Description |
| :--- | :--- | :--- |
| `storeAgreement(uint256 loanId, bytes32 pdfHash)` | `onlyOwner` | Permanently records the SHA-256 document hash on-chain. Emits `AgreementStored`. Reverts on zero hash or duplicate ID. |
| `verifyDocument(uint256 loanId, bytes32 checkHash)` | `external view` (Free) | Returns `true` if the submitted SHA-256 hash matches the on-chain record for `loanId`; `false` otherwise. |
| `getAgreementHash(uint256 loanId)` | `external view` (Free) | Returns the stored 32-byte digest for display or cross-referencing. |

### Smart Contract Testing
The test suite in `contracts/test/OpenLend.t.sol` executes 12 unit tests:
1. `test_StoreAgreement_Success`
2. `test_StoreAgreement_EmitsEvent`
3. `test_StoreAgreement_RevertIfNotOwner`
4. `test_StoreAgreement_RevertIfEmptyHash`
5. `test_StoreAgreement_RevertIfDuplicateLoan`
6. `test_StoreMultipleAgreements`
7. `test_VerifyDocument_MatchReturnsTrue`
8. `test_VerifyDocument_MismatchReturnsFalse`
9. `test_VerifyDocument_NonExistentLoanReturnsFalse`
10. `test_VerifyDocument_AnyoneCanCall`
11. `test_GetAgreementHash_ExistingLoan`
12. `test_GetAgreementHash_NonExistentLoan`

---

## 9. Key Application Features

### 1. Loan Marketplace & Discovery
- **Comprehensive Listing:** Browse active loan requests categorized by status (`OPEN`, `NEGOTIATING`, `FINALIZED`, `REPAID`, `ALL`).
- **Search & Sort:** Search requests by borrower name or purpose; sort by newest, highest/lowest principal amount, or lowest interest rate.
- **Market Metrics Banner:** Real-time metrics displaying total active borrowing volume, average APR %, open loan count, and finalized loan count.
- **Request Creation Modal:** Borrowers can create loan requests with validation (amount > 0, APR 0–100%, tenure 1–365 days).

### 2. Multi-Party Negotiation Portal
- **Interactive Counter-Offers:** Lenders can review loan details and propose alternative APRs and repayment timelines.
- **Real-Time Terms Comparison:** Side-by-side breakdown comparing requested terms vs. lender counter-offers (with estimated interest calculations).
- **Borrower Acceptance Flow:** Borrowers can review all competing offers and accept the best terms with a single click.

### 3. Automated PDF Contract Generation & Hashing
- **Vector PDF Layout (`jsPDF`):** Formats an official legal contract containing unique off-chain and on-chain loan IDs, UTC timestamps, borrower/lender profiles, wallet addresses, agreed financial terms, and notary notices.
- **Cryptographic Hashing:** Node's native `crypto` module calculates a binary SHA-256 hash from the raw PDF byte buffer.

### 4. Gasless EVM Relayed Anchoring
- **Zero-Friction Web3:** The backend server uses its relayer private key to execute `storeAgreement()` on Anvil/EVM.
- **Auto-Deployment Resiliency:** On startup, `blockchainService.js` inspects whether the smart contract is deployed on the local node. If Anvil has been restarted with empty state, it automatically deploys `OpenLend.sol` on the fly.

### 5. Client-Side Drag-and-Drop Document Verification
- **No Wallet / No Login Required:** Accessible to any student, lender, or external auditor.
- **Local Web Crypto Hashing:** The browser uses native `crypto.subtle.digest('SHA-256')` to compute the hash directly on the client machine.
- **Direct RPC Verification:** Viem calls `verifyDocument()` on the smart contract via local RPC. The portal gives immediate visual feedback:
  - Valid Document: Green verified status, matching hash breakdown, and on-chain block timestamp.
  - Tampered Document: Red mismatch warning highlighting difference between the calculated hash and on-chain stored hash.

### 6. Digital In-App Wallet & Atomic Settlement
- **Mock Balance Management:** Instant wallet balance adjustments (Deposit / Withdraw) with preset quick top-up buttons (₹1,000, ₹5,000, ₹10,000).
- **Atomic Disbursement:** On finalization, lender balance is debited and borrower balance is credited simultaneously.
- **Repayment Flow:** Borrowers can settle finalized loans in one click; principal + calculated interest are transferred back to the lender, and the loan is marked `REPAID`.

### 7. Demo Mode & Developer Experience
- **Demo User Switcher:** Seamlessly switch in the navbar between **Shishir (Lender)**, **Sumit (Borrower)**, and **Nithin (Borrower)** without manual logout/login cycles.
- **One-Click Database Reset:** Endpoint `/api/users/reset-database` purges and reseeds the database with realistic college loan requests across all lifecycle stages.
- **Storage Garbage Collection:** Server automatically cleans up orphaned or unreferenced PDF files on boot and reseed operations.

---

## 10. API Reference Summary

### Loan Endpoints (`/api/loans`)
- `GET /api/loans`: List loan requests (optional `?status=OPEN|NEGOTIATING|FINALIZED|REPAID|ALL`).
- `GET /api/loans/:id`: Retrieve single loan request with borrower, lender, and negotiation history.
- `POST /api/loans`: Create a new loan request.
- `POST /api/loans/:id/negotiate`: Submit a lender counter-offer.
- `POST /api/loans/:id/finalize`: Accept a counter-offer, compile PDF, stamp hash on blockchain, and disburse funds.
- `POST /api/loans/:id/repay`: Pay back a finalized loan (principal + interest) and mark as `REPAID`.
- `GET /api/loans/:id/agreement`: Download the official signed PDF agreement.

### User & Utility Endpoints (`/api/users` & System)
- `GET /api/users`: List all registered users and summary counts.
- `GET /api/users/:id`: Get user profile with requested, funded, and negotiation histories.
- `POST /api/users/login`: Authenticate existing user.
- `POST /api/users/register`: Register new user (initiates wallet with ₹10,000 default).
- `POST /api/users/:id/balance`: Deposit or withdraw in-app wallet balance.
- `POST /api/users/reset-database`: Truncate and re-seed database with realistic demo scenarios.
- `GET /api/system-status`: Check server and local EVM/Anvil blockchain connectivity.
