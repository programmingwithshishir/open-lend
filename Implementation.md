# OpenLend — Microloan Peer-to-Peer Platform

## 1. Executive Summary & Core Concept

**OpenLend** is a decentralized peer-to-peer (P2P) microloan application created for a college project setup. It allows users (Borrowers) to request microloans by posting desired principal amounts, repayment tenure, and interest rates, while other users (Lenders) can review, negotiate, and fund these requests.

### Fundamental Operational Flow:
1. **Off-Chain Negotiation:** Borrowers post loan requests. Lenders make counter-offers regarding interest rates and tenure. The negotiation, message log, and agreement phase occur off-chain via a standard REST API and MySQL database.
2. **Document Finalization & Cryptographic Anchor:** Upon mutual acceptance of terms, the system generates a standard Loan Agreement PDF. The system computes a cryptographic SHA-256 hash of this PDF.
3. **On-Chain Execution & Escrow:** The loan parameters, along with the PDF hash (`pdfHash`), are sent to an EVM Smart Contract deployed on a local Anvil/Foundry node. The lender deposits the principal in test ETH/Tokens into the smart contract escrow, which immediately disbursed to the borrower.
4. **Verification & Auditability:** Anyone holding the generated PDF can upload it to the platform's verification page. The client calculates the PDF's SHA-256 hash locally and verifies it against the `pdfHash` recorded on the immutable smart contract ledger.

---

## 2. Tech Stack

### Frontend
- **Framework:** Plain React (Vite-based setup)
- **Styling:** Tailwind CSS + Lucide Icons
- **Web3 Interface:** `wagmi`, `viem`, `ConnectKit` or `@rainbow-me/rainbowkit`
- **PDF Generation & Cryptography:** `@react-pdf/renderer` or `jspdf`, `crypto-js`

### Backend
- **Runtime & Framework:** Node.js + Express.js
- **Database:** MySQL
- **ORM & Migration Tool:** Prisma ORM (`prisma` with `mysql` provider)
- **API Standard:** RESTful (JSON payloads)

### Blockchain & Smart Contracts
- **Framework & Local Chain:** Foundry (`forge` for smart contract dev/tests, `anvil` for local EVM node)
- **Smart Contract Language:** Solidity `^0.8.20`
- **Libraries:** OpenZeppelin Contracts (`ReentrancyGuard.sol`, `Ownable.sol`)

---

## 3. Recommended Project Structure

Use a monorepo or standard dual-folder structure for clean separation between smart contracts, backend API, and React frontend.

```
open-lend/
├── contracts/               # Foundry Smart Contract Suite
│   ├── src/
│   │   └── OpenLend.sol
│   ├── test/
│   │   └── OpenLend.t.sol
│   ├── script/
│   │   └── DeployOpenLend.s.sol
│   └── foundry.toml
│
├── backend/                 # Node.js + Express + MySQL Server
│   ├── prisma/
│   │   ├── schema.prisma   # Database Schema Definition
│   │   └── migrations/     # Prisma SQL Migrations
│   ├── src/
│   │   ├── controllers/    # API Request Handlers
│   │   ├── routes/         # Express Routes
│   │   ├── services/       # PDF Generation & Crypto Hashing
│   │   └── index.js        # Server Entrypoint
│   ├── .env
│   └── package.json
│
└── frontend/                # React (Vite) + Tailwind CSS UI
    ├── src/
    │   ├── components/     # UI Components & Wallet Connect
    │   ├── pages/          # Marketplace, Dashboard, Negotiation, Verify
    │   ├── hooks/          # Custom Web3 Hooks (Wagmi)
    │   ├── utils/          # Client-side Hashing & Helpers
    │   ├── App.jsx
    │   └── main.jsx
    ├── tailwind.config.js
    └── package.json
```

---

## 4. Database Schema (Prisma + MySQL)

Place the following configuration inside `backend/prisma/schema.prisma`:

```prisma
datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum LoanStatus {
  OPEN
  NEGOTIATING
  LOCKED_ON_CHAIN
  REPAID
  DEFAULTED
  CANCELLED
}

model User {
  id               String        @id @default(uuid())
  walletAddress    String        @unique // Lowercased Ethereum address
  name             String?
  createdAt        DateTime      @default(now())

  requestedLoans   LoanRequest[] @relation("BorrowerLoans")
  negotiations     Negotiation[] @relation("LenderNegotiations")
}

model LoanRequest {
  id             String        @id @default(uuid())
  borrowerId     String
  borrower       User          @relation("BorrowerLoans", fields: [borrowerId], references: [id])
  
  principalEth   Float         // Principal loan amount requested in ETH
  interestRate   Float         // Desired annual percentage rate (APR %)
  tenureDays     Int           // Duration of the loan in days
  status         LoanStatus    @default(OPEN)
  
  // On-chain linkage once finalized
  onChainLoanId  Int?          @unique
  pdfHash        String?       // SHA-256 hex string of final PDF agreement
  
  negotiations   Negotiation[]
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
}

model Negotiation {
  id                  String      @id @default(uuid())
  loanRequestId       String
  loanRequest         LoanRequest @relation(fields: [loanRequestId], references: [id])
  
  lenderId            String
  lender              User        @relation("LenderNegotiations", fields: [lenderId], references: [id])
  
  proposedInterestRate Float
  proposedTenureDays  Int
  isAcceptedByBorrower Boolean     @default(false)
  
  createdAt           DateTime    @default(now())
}
```

---

## 5. Smart Contract Architecture (`OpenLend.sol`)

The Solidity contract acts as the trustless escrow system and immutable document anchor.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract OpenLend is ReentrancyGuard {
    enum LoanState { ACTIVE, REPAID, DEFAULTED }

    struct Loan {
        uint256 id;
        address payable borrower;
        address payable lender;
        uint256 amount;
        uint256 interestRate; // In basis points (e.g., 500 = 5%)
        uint256 tenureDays;
        uint256 startTime;
        bytes32 pdfHash;      // SHA-256 hash stored as bytes32
        LoanState state;
    }

    uint256 public loanCounter;
    mapping(uint256 => Loan) public loans;

    event LoanCreated(
        uint256 indexed loanId,
        address indexed borrower,
        address indexed lender,
        uint256 amount,
        bytes32 pdfHash
    );

    event LoanRepaid(uint256 indexed loanId, uint256 amountRepaid);

    /**
     * @notice Creates and immediately funds a microloan.
     * @param borrower Wallet address receiving the loan.
     * @param interestRate Interest rate in basis points.
     * @param tenureDays Duration of loan.
     * @param pdfHash SHA-256 cryptographic hash of the agreement PDF.
     */
    function createAndFundLoan(
        address payable borrower,
        uint256 interestRate,
        uint256 tenureDays,
        bytes32 pdfHash
    ) external payable nonReentrant {
        require(msg.value > 0, "Loan amount must be greater than zero");
        require(borrower != address(0), "Invalid borrower address");
        require(borrower != msg.sender, "Borrower and lender cannot be identical");

        loanCounter++;
        loans[loanCounter] = Loan({
            id: loanCounter,
            borrower: borrower,
            lender: payable(msg.sender),
            amount: msg.value,
            interestRate: interestRate,
            tenureDays: tenureDays,
            startTime: block.timestamp,
            pdfHash: pdfHash,
            state: LoanState.ACTIVE
        });

        // Transfer funds directly from escrow/lender to borrower
        (bool success, ) = borrower.call{value: msg.value}("");
        require(success, "Fund transfer to borrower failed");

        emit LoanCreated(loanCounter, borrower, msg.sender, msg.value, pdfHash);
    }

    /**
     * @notice Repays an active loan with interest.
     * @param loanId Identifier of the target loan.
     */
    function repayLoan(uint256 loanId) external payable nonReentrant {
        Loan storage loan = loans[loanId];
        require(loan.state == LoanState.ACTIVE, "Loan is not active");
        require(msg.sender == loan.borrower, "Only borrower can repay");

        uint256 totalRepayment = loan.amount + ((loan.amount * loan.interestRate) / 10000);
        require(msg.value >= totalRepayment, "Insufficient repayment amount");

        loan.state = LoanState.REPAID;

        (bool success, ) = loan.lender.call{value: msg.value}("");
        require(success, "Repayment to lender failed");

        emit LoanRepaid(loanId, msg.value);
    }

    /**
     * @notice Verifies if a given PDF hash matches the on-chain loan document anchor.
     */
    function verifyDocumentHash(uint256 loanId, bytes32 checkHash) external view returns (bool) {
        return loans[loanId].pdfHash == checkHash;
    }
}
```

---

## 6. Implementation Milestones for Code Assistants

When issuing instructions to code assistants, break down execution according to these sequential tasks:

### Task 1: Environment Setup & Contracts
- Scaffold the directory structure (`frontend`, `backend`, `contracts`).
- Initialize Foundry in `/contracts`, implement `OpenLend.sol` and unit tests in `test/OpenLend.t.sol`.
- Run local Anvil instance: `anvil --host 127.0.0.1 --port 8545`.

### Task 2: Backend Setup & MySQL Migrations
- Initialize Node.js Express server in `/backend`.
- Configure Prisma with MySQL connection string in `.env`.
- Run migrations: `npx prisma migrate dev --name init`.
- Create REST routes:
  - `POST /api/loans`: Create a new loan request.
  - `GET /api/loans`: List all active loan requests.
  - `POST /api/loans/:id/negotiate`: Submit counter-proposal.
  - `POST /api/loans/:id/finalize`: Generate PDF, hash it, and mark agreement.

### Task 3: React Frontend UI & Web3 Integration
- Initialize Vite + React project in `/frontend`, setup Tailwind CSS.
- Configure `wagmi` and `viem` to target local Anvil chain (`chainID: 31337`).
- Create main pages:
  - **Marketplace:** View and filter loan requests.
  - **Negotiation Portal:** Send and accept counter-offers.
  - **Dashboard:** Track active loans and perform repayment.
  - **Verify Page:** Drag-and-drop PDF dropzone that calculates `SHA-256` in-browser and queries smart contract `verifyDocumentHash`.