# OpenLend — System Context & Project Documentation

---

## 1. Project Overview

**OpenLend** is a hybrid Web2 / Web3 / AI Peer-to-Peer (P2P) microloan platform designed specifically for college students and micro-borrowers. It combines modern consumer fintech accessibility, **AI-driven behavioral credit scoring**, and cryptographic blockchain-grade auditability.

### The Problem
- **Traditional Lending & Bureaucracy:** Micro-borrowers (such as college students needing money for tuition, project components, books, or devices) typically have no credit bureau history or collateral, locking them out of institutional credit. Informal peer loans, on the other hand, lack risk visibility, enforceable agreements, and transparent repayment records.
- **Pure Web3 / DeFi Lending Friction:** Decentralized lending protocols (e.g., Aave, Compound) require over-collateralization with cryptocurrency, active crypto wallets (like MetaMask), token swaps, gas fee management, and exposure to token volatility. This makes them impractical for everyday non-crypto users.

### The OpenLend Solution
OpenLend solves this through a **Hybrid Web2 / Web3 / AI Architecture**:
1. **Web2 Consumer Experience (Fintech Simplicity):**
   - Users transact in fiat currency (₹ INR) with an in-app digital wallet (default balance ₹10,000) backed by an atomic `WalletTransaction` ledger.
   - No crypto wallet or gas payment is required from borrowers or lenders.
   - Loan creation, browsing, counter-offers, declines, cancellations, and repayments happen seamlessly through standard web interfaces.
2. **AI Behavioral Virtual Credit Scoring (300–900 Scale):**
   - Because students lack traditional CIBIL/FICO histories, OpenLend computes an **in-app Virtual Credit Score (300–900)** driven by **24 behavioral signals** across repayment punctuality, borrowing leverage, negotiation conduct, wallet cashflow discipline, account trust, and loan purpose.
   - A calibrated **LightGBM + Isotonic Calibration** microservice (`ai-service/`) predicts Probability of Default ($p$), converts it into a 300–900 credit score, and emits **TreeSHAP** point attributions explaining exactly *why* a borrower's score is high or low.
   - Borrowers can inspect their score trajectory and preview prospective requests with a **What-If Simulator**, while lenders see borrower risk tiers and key behavioral drivers before funding.
3. **Web3 Trustless Notary (Blockchain Anchor):**
   - The moment a loan agreement is accepted, the backend server dynamically compiles an official, structured Loan Agreement PDF.
   - The backend computes a 32-byte cryptographic SHA-256 hash of the exact binary PDF file.
   - A dedicated relayer wallet automatically stamps this hash permanently onto an EVM-compatible blockchain via a smart contract (`OpenLend.sol`).
   - **Zero-barrier Verification:** Anyone holding a copy of the PDF can drag-and-drop it into the web verification portal. The browser hashes the file locally and queries the smart contract via a public RPC node to verify authenticity without needing a crypto wallet, login, or gas fees.

---

## 2. Project Objectives

- **Financial Inclusion & Accessibility:** Enable micro-lending among peers without requiring traditional credit history, banking bureaucracy, or crypto asset ownership.
- **Behavioral Risk Transparency:** Build an explainable AI virtual credit score from real in-app actions (repayment timeliness, cashflow habits, negotiation responsiveness, cancellations) with fair cold-start priors for new borrowers.
- **Negotiation Flexibility:** Allow lenders and borrowers to negotiate terms (interest rates and tenure durations), decline offers, or cancel open requests transparently before finalizing contracts.
- **Tamper-Proof Digital Agreements:** Generate human-readable PDF legal contracts stamped with cryptographic fingerprints.
- **Trustless Blockchain Notarization:** Eliminate dispute ambiguities by utilizing the immutable EVM ledger as a single source of truth for contract existence and integrity.
- **Frictionless Document Verification:** Empower any third party, college administrator, borrower, or lender to verify whether an agreement is authentic or forged with a single drag-and-drop action.
- **Atomic Financial Integrity:** Guarantee ledger consistency for in-app wallet balances and transaction logs using database-level atomic transactions during disbursements, repayments, and wallet top-ups.

---

## 3. Technologies Used

### Frontend
| Technology | Version / Tool | Purpose |
| :--- | :--- | :--- |
| **React** | 18.3.1 | Core UI framework for component-driven interfaces |
| **Vite** | 5.3.4 / 5.4.x | Fast modern bundler and frontend development server |
| **Tailwind CSS** | 3.4.6 | Utility-first responsive design with dark slate theme |
| **React Router** | 6.24.1 | Client-side routing (`/marketplace`, `/negotiate/:id`, `/dashboard`, `/verify`) |
| **Viem** | 2.57.7 | Lightweight, modern TypeScript/JavaScript EVM client library for public RPC read calls |
| **Web Crypto API** | Native `SubtleCrypto` | In-browser binary SHA-256 file digestion for drag-and-drop verification |
| **Lucide React** | 0.407.0 | Icon suite for clean fintech, AI, and blockchain UI |

### Backend
| Technology | Version / Tool | Purpose |
| :--- | :--- | :--- |
| **Node.js** | v18+ (tested v22) | JavaScript runtime engine |
| **Express.js** | 4.19.2 | RESTful API server routing, controllers, and middlewares |
| **Prisma ORM** | 5.22.0 | Schema modeling, SQL query abstraction, migrations, and database seeding |
| **MySQL** | 8.0 (`MySQL80`) | Relational database engine for users, loans, negotiations, ledger, events, and credit scores |
| **jsPDF** | 2.5.1 | Server-side programmatic vector PDF agreement compilation |
| **Node.js `crypto`** | Native | Server-side binary SHA-256 hashing matching client Web Crypto |
| **Viem & Viem Accounts** | 2.17.0 | Node-side EVM client used by the backend relayer to broadcast smart contract write transactions and auto-deploy contracts |

### AI Credit Scoring Microservice (`ai-service/`)
| Technology | Version / Tool | Purpose |
| :--- | :--- | :--- |
| **Python** | 3.10+ | Runtime for ML training, simulation, and HTTP scoring |
| **LightGBM** | 4.7.0 | Gradient Boosted Decision Tree classifier for Probability of Default + exact TreeSHAP (`pred_contrib=True`) |
| **scikit-learn** | 1.7.2 | `CalibratedClassifierCV` (Isotonic calibration), `GroupShuffleSplit`, Logistic Regression baseline, and evaluation metrics |
| **pandas / numpy / joblib** | Latest | Feature engineering, synthetic behavioral simulation, and model artifact serialization |
| **Starlette & Uvicorn** | 1.7.0 / 0.54.0 | Lightweight ASGI microservice serving `/health`, `/model-info`, and `/score` |

### Smart Contracts & Orchestration Toolchain
| Technology | Tool / Framework | Purpose |
| :--- | :--- | :--- |
| **Solidity** | ^0.8.20 | Smart contract language implementing the notary registry |
| **Foundry** | `forge`, `anvil`, `cast` | Ethereum development suite for contract compilation, testing, and deployment |
| **Anvil** | Local EVM node | Local development blockchain (Chain ID: `31337`) launched via Git Bash |
| **forge-std** | Test library | Unit testing framework (12 comprehensive unit tests covering all functions and edge cases) |
| **Unified Launcher** | `start-openlend.ps1` / `.bat` | One-command Windows orchestrator starting `MySQL80`, Git Bash `Anvil`, `ai-service`, `backend`, and `frontend`, and shutting all of them down cleanly on exit |

---

## 4. System Architecture

OpenLend follows a **Hybrid Decoupled Web2 / Web3 / AI Architecture**:

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                         Frontend (React + Vite :5173)                      │
│  - Loan Marketplace (with Borrower AI Score Badges & Score Sorting)        │
│  - Negotiation Portal (Counter-Offers, Decline, Cancel, AI Risk Panel)     │
│  - Dashboard (AI Credit Gauge, SHAP Drivers, What-If Simulator, Ledger)    │
│  - Client-Side Drag-and-Drop PDF Verification                              │
└──────────────┬───────────────────────────────────────────┬─────────────────┘
               │ HTTP REST Requests                        │ Direct Public RPC Call
               ▼                                           ▼ (verifyDocument)
┌───────────────────────────────────────────┐   ┌────────────────────────────┐
│       Backend (Express.js API :3001)      │   │  Smart Contract            │
│  - /api/loans, /api/users, /credit-score  │   │  OpenLend.sol              │
│  - 24-Feature Behavioral Extractor        │   │  Deployed on Anvil :8545   │
│  - Overdue/Default Auto-Detector          │───┼─▶ - storeAgreement()       │
│  - Dynamic PDF Compilation (jsPDF)        │   │  - verifyDocument()        │
│  - Relayer Wallet (signs storeAgreement)  │   │  - getAgreementHash()      │
└──────────┬───────────────────────┬────────┘   └────────────────────────────┘
           │ Prisma ORM            │ HTTP POST /score (with fallback scorecard)
           ▼                       ▼
┌───────────────────────────┐   ┌────────────────────────────────────────────┐
│     MySQL 8.0 (:3306)     │   │    AI Credit Scoring Service (:8000)       │
│  - Users & Wallet Ledger  │   │  - Starlette + Uvicorn ASGI Server         │
│  - Loans & Negotiations   │   │  - Calibrated LightGBM (Isotonic + Prior)  │
│  - UserBehaviorEvents     │   │  - Exact TreeSHAP Point Attributions       │
│  - CreditScore & History  │   │  - Scorecard Scaling (300–900 Range)       │
└───────────────────────────┘   └────────────────────────────────────────────┘
```

### End-to-End Operational Lifecycle

```text
[Borrower] Registers / Logs In (UserBehaviorEvent: LOGIN; initial AI score computed)
     │
     ▼
[Borrower] Creates Loan Request (Amount, APR %, Tenure, Purpose)
     ├── Logs LOAN_CREATED event & recalculates AI credit score
     ▼
[Marketplace] Displays Open Requests + Borrower AI Credit Score Badge
     │
     ▼
[Lender] Reviews Borrower AI Profile & Submits Counter-Offer (APR %, Tenure)
     │
     ▼
[Borrower] Accepts Counter-Offer (or Declines Offer / Cancels Request)
     ├── 1. Backend generates PDF Loan Agreement (jsPDF) + SHA-256 hash
     ├── 2. Relayer executes storeAgreement(loanId, pdfHash) on-chain
     ├── 3. Prisma $transaction transfers principal & writes WalletTransaction ledger
     ├── 4. Loan transitions to FINALIZED (with finalizedAt & dueDate)
     └── 5. AI Credit Score recalculates & appends CreditScoreHistory
     │
     ▼
[Settlement / Overdue Check]
     ├── Repaid on/before dueDate (+1d grace) -> REPAID -> Score improves
     └── Past dueDate + 24h grace -> autoDetectOverdueLoans() -> DEFAULTED -> Score drops
```

---

## 5. Project Structure

```text
open_lend/
├── README.md                        # Comprehensive project documentation & system context
├── package.json                     # Root unified scripts (npm start, npm run start:seed, npm stop)
├── start-openlend.ps1               # Unified PowerShell orchestrator (MySQL80 + Anvil + AI + BE + FE)
├── start-openlend.bat               # Windows batch wrapper for start-openlend.ps1
│
├── ai-service/                      # Python Behavioral AI Credit Scoring Microservice
│   ├── requirements.txt             # numpy, pandas, scikit-learn, lightgbm, starlette, uvicorn, joblib
│   ├── features.py                  # 24 feature definitions, scorecard scaling, cold-start blend, SHAP mapper
│   ├── generate_and_train.py        # Synthetic borrower simulator (3,500 users) + LightGBM training/calibration
│   ├── app.py                       # Starlette ASGI server (/health, /model-info, /score)
│   └── artifacts/
│       ├── credit_model.joblib      # Serialized calibrated model + LightGBM explainer + metadata
│       └── training_metrics.json    # Validation metrics (ROC-AUC, PR-AUC, Brier, KS, mean scores)
│
├── contracts/                       # Foundry Smart Contract Suite
│   ├── foundry.toml                 # Foundry compiler and RPC configuration
│   ├── src/
│   │   └── OpenLend.sol             # Core notary smart contract
│   ├── test/
│   │   └── OpenLend.t.sol           # Unit tests (12 tests)
│   └── script/
│       └── DeployOpenLend.s.sol     # Foundry deployment script for EVM/Anvil
│
├── backend/                         # Node.js + Express + Prisma API
│   ├── package.json                 # Dependencies and scripts (node --watch src/index.js)
│   ├── .env                         # Environment configuration (PORT, DATABASE_URL, RPC_URL, etc.)
│   ├── .env.example                 # Template environment configuration (includes AI_SERVICE_URL)
│   ├── storage/
│   │   └── agreements/              # Local directory for generated PDF agreements
│   ├── prisma/
│   │   ├── schema.prisma            # MySQL schema (User, LoanRequest, Negotiation, WalletTransaction, etc.)
│   │   ├── seed.js                  # Database seeder execution script
│   │   └── migrations/              # SQL migration history (init + behavioral_credit_scoring)
│   └── src/
│       ├── index.js                 # Express entrypoint, startup checks, overdue detection, AI health check
│       ├── db/
│       │   ├── prisma.js            # Shared PrismaClient instance
│       │   └── resetAndSeed.js      # Resets tables and seeds realistic borrower histories & AI scores
│       ├── controllers/
│       │   ├── loanController.js    # Loan CRUD, negotiations, reject/cancel, finalize, repay, PDF download
│       │   └── userController.js    # Auth, wallet balance + ledger, credit score & what-if endpoints
│       ├── routes/
│       │   ├── loans.js             # REST endpoints for /api/loans
│       │   └── users.js             # REST endpoints for /api/users & /api/users/:id/credit-score*
│       └── services/
│           ├── blockchainService.js # Viem relayer client, contract auto-deployment, anchoring
│           ├── creditScoringService.js # 24-feature extractor, AI client, fallback scorer, overdue checker
│           └── pdfService.js        # Dynamic PDF agreement generator, hashing, storage synchronization
│
└── frontend/                        # React + Vite + Tailwind CSS Frontend
    ├── package.json                 # Frontend dependencies and build scripts
    ├── vite.config.js               # Vite configuration with API reverse proxy (/api -> localhost:3001)
    ├── tailwind.config.js           # Tailwind CSS styling and theme configuration
    ├── postcss.config.js            # PostCSS configuration for Tailwind CSS
    ├── index.html                   # HTML template entrypoint
    └── src/
        ├── App.jsx                  # Root router configuration and shared application layout
        ├── main.jsx                 # React DOM bootstrap
        ├── index.css                # Global CSS styles and Tailwind directives
        ├── abi/
        │   └── OpenLend.js          # Exported contract ABI and target contract address
        ├── context/
        │   └── AuthContext.jsx      # Authentication state, active user persistence (localStorage)
        ├── services/
        │   └── api.js               # Client API wrappers for loans, users, credit scores, and simulator
        ├── utils/
        │   └── format.js            # Helpers for currency formatting, dates, interest calculations
        ├── components/
        │   ├── Navbar.jsx           # App navigation, balance display, user identity switcher
        │   ├── BlockchainBadge.jsx  # Live Anvil connectivity & copyable contract address badge
        │   ├── LoanCard.jsx         # Loan summary card with borrower CreditScoreBadge
        │   ├── CreditScoreBadge.jsx # Color-coded 300–900 credit score & risk tier pill
        │   ├── CreditScoreCard.jsx  # Dashboard AI score gauge, SHAP drivers, history, What-If simulator
        │   ├── CreateLoanModal.jsx  # Modal dialog for posting new loan requests
        │   ├── RepayModal.jsx       # Modal dialog for borrower loan repayments with interest breakdown
        │   ├── FileDropzone.jsx     # Drag-and-drop file uploader for agreement PDFs
        │   ├── AuthModal.jsx        # Login and account registration modal
        │   ├── DemoUserSwitcher.jsx # Fast persona switcher between demo Lender and Borrowers
        │   ├── StatsCard.jsx        # Metric stat visual cards
        │   ├── StatusBadge.jsx      # Visual pill badge for loan statuses
        │   └── EmptyState.jsx       # Placeholder component for empty lists and search misses
        └── pages/
            ├── Marketplace.jsx      # Browse, search, filter, sort (including Highest Credit Score), create
            ├── Negotiation.jsx      # Counter-offers, borrower AI risk card, accept/decline/cancel, PDF
            ├── Dashboard.jsx        # AI Credit Score card, wallet & cashflow ledger, loan portfolios
            └── Verify.jsx           # Drag-and-drop PDF notary verification via public RPC read
```

---

## 6. Database Design

The database is built on **MySQL 8.0** and managed with **Prisma ORM** (`backend/prisma/schema.prisma`).

```mermaid
erDiagram
    USER ||--o{ LOAN_REQUEST : "requestedLoans (Borrower)"
    USER ||--o{ LOAN_REQUEST : "fundedLoans (Lender)"
    USER ||--o{ NEGOTIATION : "lenderNegotiations (Lender)"
    USER ||--o{ WALLET_TRANSACTION : "walletTransactions"
    USER ||--o{ USER_BEHAVIOR_EVENT : "behaviorEvents"
    USER ||--o| CREDIT_SCORE : "creditScore"
    USER ||--o{ CREDIT_SCORE_HISTORY : "creditScoreHistory"
    LOAN_REQUEST ||--o{ NEGOTIATION : "negotiations"
    LOAN_REQUEST ||--o{ WALLET_TRANSACTION : "walletTransactions"

    USER {
        string id PK "UUID"
        string email UK "Unique email"
        string name "Full Name"
        string password "Hashed / Demo password"
        string role "BORROWER | LENDER | ADMIN"
        float balance "In-app INR wallet balance (default: 10,000)"
        string walletAddress UK "Optional Ethereum address"
        datetime lastLoginAt "Most recent login timestamp"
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
        datetime finalizedAt "Disbursement timestamp"
        datetime dueDate "Calculated finalizedAt + tenureDays"
        datetime repaidAt "Repayment settlement timestamp"
        datetime defaultedAt "Overdue default timestamp"
        datetime cancelledAt "Cancellation timestamp"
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
        enum status "PENDING, ACCEPTED, REJECTED, EXPIRED"
        datetime respondedAt "Timestamp of borrower accept/decline"
        datetime createdAt "Timestamp"
    }

    WALLET_TRANSACTION {
        string id PK "UUID"
        string userId FK "User reference"
        string loanRequestId FK "Optional LoanRequest reference"
        enum type "DEPOSIT, WITHDRAWAL, DISBURSEMENT, REPAYMENT"
        float amount "Transaction amount (INR)"
        float balanceBefore "Wallet balance before tx"
        float balanceAfter "Wallet balance after tx"
        string note "Human-readable ledger note"
        datetime createdAt "Timestamp"
    }

    USER_BEHAVIOR_EVENT {
        string id PK "UUID"
        string userId FK "User reference"
        string eventType "LOGIN | LOAN_CREATED | LOAN_CANCELLED | OFFER_ACCEPTED | OFFER_REJECTED | LOAN_REPAID | LOAN_DEFAULTED"
        json metadata "Contextual event details"
        datetime createdAt "Timestamp"
    }

    CREDIT_SCORE {
        string id PK "UUID"
        string userId UK "User reference (1:1)"
        int score "300 - 900 virtual credit score"
        float defaultProbability "Calibrated PD in [0, 1]"
        string riskTier "EXCELLENT | GOOD | FAIR | RISKY | HIGH_RISK"
        string confidence "LOW | MEDIUM | HIGH"
        json topFactors "TreeSHAP point impacts and values"
        json featureSnapshot "All 24 extracted behavioral features"
        string modelVersion "e.g. lgbm-behavioral-v1.0"
        datetime calculatedAt "Timestamp"
        datetime updatedAt "Timestamp"
    }

    CREDIT_SCORE_HISTORY {
        string id PK "UUID"
        string userId FK "User reference"
        int score "Historical score snapshot"
        float defaultProbability "Snapshot PD"
        string riskTier "Snapshot risk tier"
        string triggerEvent "INITIAL | LOAN_FINALIZED | LOAN_REPAID | LOAN_DEFAULTED | LOAN_CANCELLED | WALLET_TX | MANUAL_REFRESH"
        string modelVersion "Model version used"
        datetime createdAt "Timestamp"
    }
```

### Database Schema Highlights
- **`LoanStatus` Enum:**
  - `OPEN`: Created by borrower, awaiting lender offers.
  - `NEGOTIATING`: Has at least one pending lender counter-offer.
  - `FINALIZED`: Agreement signed, PDF compiled, SHA-256 anchored on-chain, funds disbursed, and `finalizedAt` / `dueDate` recorded.
  - `REPAID`: Borrower settled total repayment (principal + calculated interest) to lender; `repaidAt` recorded to measure early/on-time vs. late delta.
  - `DEFAULTED`: Automatically marked by `autoDetectOverdueLoans()` when a `FINALIZED` loan passes `dueDate + 24h` grace period.
  - `CANCELLED`: Withdrawn by borrower before finalization (`cancelledAt` recorded, pending negotiations marked `EXPIRED`).
- **Relational Integrity & Safety:**
  - Lenders cannot negotiate on their own loan requests (`loan.borrowerId !== lenderId`).
  - Lenders cannot make counter-offers without sufficient wallet balance to cover the principal.
  - Disbursal, repayment, and wallet deposit/withdrawal operations use `prisma.$transaction([...])` to atomically update balances, write `WalletTransaction` ledger entries, and log `UserBehaviorEvent` records.

---

## 7. AI Behavioral Credit Scoring Model (`ai-service/`)

OpenLend scores every borrower on a **300–900 virtual credit scale** by predicting **Probability of Default ($p$)** from 24 in-app behavioral signals.

### The 24 Behavioral Features (5 Behavioral Pillars)
| Pillar | Features Extracted (`creditScoringService.js` & `features.py`) |
| :--- | :--- |
| **1. Repayment & Punctuality** | `completed_loans_count`, `repaid_on_time_ratio`, `default_count`, `avg_repayment_delta_days` (early vs. late days), `consecutive_on_time_streak`, `total_repaid_volume` |
| **2. Borrowing & Leverage** | `active_loans_count`, `active_debt_to_balance_ratio`, `requested_to_balance_ratio`, `requested_to_max_repaid_ratio`, `requests_last_30d`, `cancellation_rate` |
| **3. Negotiation Conduct** | `offer_acceptance_rate`, `offer_rejection_rate`, `avg_offer_response_hours`, `avg_apr_flexibility` |
| **4. Wallet & Cashflow Discipline** | `wallet_balance`, `deposit_count_30d`, `net_cashflow_30d`, `post_disbursement_withdrawal_ratio` (withdrawals within 48h of loan disbursement) |
| **5. Account Trust & Purpose** | `account_age_days`, `has_linked_wallet`, `login_count_30d`, `purpose_risk_score` (keyword & clarity risk signal from loan purpose text) |

### Model Design, Calibration & Explainability
- **Primary Model:** `LightGBMClassifier` wrapped in `CalibratedClassifierCV(method="isotonic", cv=5)`, compared against a standardized `LogisticRegression` baseline.
- **Cold-Start Handling:** When `completed_loans_count == 0`, the calibrated model probability is blended with a neutral student prior (`0.65 * raw_pd + 0.35 * 0.13`, confidence tagged `LOW`); for 1 completed loan, blended `0.85 / 0.15` (`MEDIUM`); for 3+ completed loans, full model weight (`HIGH`).
- **Probability-to-Score Scaling:**
  $$\text{Score} = \text{clamp}\left(\text{round}\left(\text{Offset} - \text{Factor} \cdot \ln\left(\frac{p}{1 - p}\right)\right),\ 300,\ 900\right)$$
  with base score `650` at 12% default odds and `PDO = 55` points per halving of default odds.
- **Risk Tiers:**
  - `EXCELLENT` (750–900) · `GOOD` (670–749) · `FAIR` (580–669) · `RISKY` (480–579) · `HIGH_RISK` (300–479)
- **Explainable AI (TreeSHAP):** Uses LightGBM's native `booster_.predict(X, pred_contrib=True)` to convert log-odds contributions into human-readable score point impacts (e.g., `+52 pts · Repayment Timeliness`, `-34 pts · Active Debt vs. Wallet Balance`).
- **Graceful Fallback:** If the Python microservice (`:8000`) is unreachable, `creditScoringService.js` runs a deterministic log-odds fallback scorecard (`fallback-scorecard-v1.0`) so the backend and UI continue operating without errors.

### Synthetic Training Pipeline & Benchmark Metrics (`training_metrics.json`)
- Trained by `ai-service/generate_and_train.py` on **12,791** point-in-time behavioral records simulated across **3,500** borrowers spanning 6 behavioral archetypes (Disciplined Student, Steady Borrower, Cash-Strapped Honest, Erratic, Over-Leveraged, Strategic Defaulter) with user-grouped splitting (`GroupShuffleSplit` on `user_id`) to prevent leakage.
- **Observed Validation Metrics (`lgbm-behavioral-v1.0`):**
  - **Calibrated LightGBM:** ROC-AUC = `0.9418` · PR-AUC = `0.8516` · Brier Score = `0.0678` · KS Statistic = `0.7454`
  - **Logistic Baseline:** ROC-AUC = `0.9431` · PR-AUC = `0.8551` · Brier Score = `0.0924` · KS Statistic = `0.7416`
  - **Test Mean Scores:** Non-Default Mean = `760.8` · Default Mean = `428.7`

---

## 8. Personas, Roles & Financial Calculations

### User Personas & Roles
1. **Borrower (e.g., Sumit, Nithin):**
   - **Nithin** (`nithin@openlend.com`): Established borrower with 2 prior on-time repaid loans, consistent deposits, and an active on-chain finalized loan (seeded AI score ~`796` / `EXCELLENT`).
   - **Sumit** (`sumit@openlend.com`): Newer borrower with 1 previously cancelled loan, an open request, and an active negotiation (seeded AI score ~`616` / `FAIR`).
   - Posts loan requests, evaluates/accepts/declines lender counter-offers, cancels open requests, monitors their AI Credit Health & What-If impact on the Dashboard, and repays finalized loans.
2. **Lender (e.g., Shishir):**
   - **Shishir** (`shishir@openlend.com`): Explores the marketplace, sorts borrowers by AI Credit Score, inspects borrower AI risk profiles and SHAP signals on the Negotiation page, proposes counter-offers, funds deals, and collects principal + interest.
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

## 9. Smart Contract Design (`OpenLend.sol`)

The smart contract acts strictly as an **immutable, decentralized document notary**. It does not hold or transfer fiat funds, keeping legal/regulatory logic simple while guaranteeing document non-repudiation.

### State Variables & Struct
- `owner`: Relayer address with administrative rights to write agreements.
- `agreementCounter`: Total count of stamped loan agreements.
- `agreements`: Mapping from `uint256 loanId` to `Agreement` struct (`loanId`, `bytes32 pdfHash`, `uint256 timestamp`).

### Smart Contract Functions
| Function | Access | Description |
| :--- | :--- | :--- |
| `storeAgreement(uint256 loanId, bytes32 pdfHash)` | `onlyOwner` | Permanently records the SHA-256 document hash on-chain. Emits `AgreementStored`. Reverts on zero hash or duplicate ID. |
| `verifyDocument(uint256 loanId, bytes32 checkHash)` | `external view` (Free) | Returns `true` if the submitted SHA-256 hash matches the on-chain record for `loanId`; `false` otherwise. |
| `getAgreementHash(uint256 loanId)` | `external view` (Free) | Returns the stored 32-byte digest for display or cross-referencing. |

### Smart Contract Testing (`contracts/test/OpenLend.t.sol`)
Executes 12 unit tests covering `storeAgreement`, event emission, `onlyOwner` enforcement, empty hash & duplicate ID reverts, multi-agreement tracking, `verifyDocument` match/mismatch/non-existent/public access, and `getAgreementHash`.

---

## 10. Key Application Features

1. **AI Credit Health & What-If Simulator (`Dashboard.jsx` & `CreditScoreCard.jsx`):**
   - Borrowers view an animated 300–900 score gauge, risk tier, default probability %, data confidence, TreeSHAP positive/negative factor attributions, score history trajectory, and a **What-If Loan Simulator** to preview how a new loan amount or purpose affects their score before posting.
2. **Loan Marketplace & Score-Aware Discovery (`Marketplace.jsx` & `LoanCard.jsx`):**
   - Displays borrower `CreditScoreBadge` on every loan card, supports status tabs (`Active`, `Open`, `Negotiating`, `Finalized`, `My Requests`, `Within My Balance`, `All`), search, and sorting including **Highest Credit Score**.
3. **Multi-Party Negotiation Portal (`Negotiation.jsx`):**
   - Shows lenders a dedicated **Borrower AI Credit Profile** panel (score, default risk, confidence, top 3 behavioral signals), allows borrowers to **Accept** or **Decline** individual counter-offers or **Cancel** an open/negotiating loan, and records all actions as behavioral signals.
4. **Automated PDF Contract Generation & Gasless EVM Anchoring (`pdfService.js` & `blockchainService.js`):**
   - Compiles vector PDFs with `jsPDF`, hashes raw bytes with SHA-256, auto-deploys `OpenLend.sol` on Anvil boot if empty, and anchors agreement hashes via the backend relayer.
5. **Client-Side Drag-and-Drop Verification (`Verify.jsx`):**
   - Computes SHA-256 locally in the browser with `crypto.subtle.digest` and verifies directly against Anvil RPC via `viem` with zero login or wallet needed.
6. **Digital Wallet & Behavioral Cashflow Ledger (`Dashboard.jsx`):**
   - Atomic deposits, withdrawals, disbursements, and repayments tracked in `WalletTransaction` and displayed in a Recent Behavioral Cashflow Ledger.
7. **Unified One-Command Full-Stack Launcher (`start-openlend.ps1` / `package.json`):**
   - `npm start` (or `.\start-openlend.ps1` / `start-openlend.bat`) starts `MySQL80`, Git Bash `Anvil`, `ai-service`, applies `prisma migrate deploy`, starts `backend` and `frontend`, and shuts down all app processes **plus `MySQL80`** cleanly on `Ctrl+C` (or via `npm stop`).
   - `npm run start:seed` runs the same full startup while resetting and seeding the database with live LightGBM scores.

---

## 11. API Reference Summary

### Loan Endpoints (`/api/loans`)
- `GET /api/loans`: List loan requests (runs overdue default check first; optional `?status=OPEN|NEGOTIATING|FINALIZED|REPAID|ALL`; includes borrower `creditScore`).
- `GET /api/loans/:id`: Retrieve single loan request with borrower (including `creditScore`), lender, and negotiation history.
- `POST /api/loans`: Create a new loan request, log `LOAN_CREATED`, and recalculate borrower credit score.
- `POST /api/loans/:id/negotiate`: Submit a lender counter-offer.
- `POST /api/loans/:id/negotiations/:negId/reject`: Decline a pending counter-offer, log `OFFER_REJECTED`, and update score.
- `POST /api/loans/:id/cancel`: Cancel an `OPEN` or `NEGOTIATING` loan request, expire pending offers, log `LOAN_CANCELLED`, and update score.
- `POST /api/loans/:id/finalize`: Accept a counter-offer, compile PDF, stamp hash on blockchain, disburse funds + write `WalletTransaction` rows, and update score.
- `POST /api/loans/:id/repay`: Repay a finalized loan (principal + interest), log repayment timestamps/ledger, and update score.
- `GET /api/loans/:id/agreement`: Download the official signed PDF agreement.

### User, Credit Score & System Endpoints (`/api/users` & System)
- `GET /api/users`: List all registered users with summary counts and `creditScore`.
- `GET /api/users/:id`: Get user profile with requested/funded loans, negotiations, `walletTransactions`, `creditScore`, and `creditScoreHistory`.
- `POST /api/users/login`: Authenticate existing user, update `lastLoginAt`, and log `LOGIN`.
- `POST /api/users/register`: Register new user (₹10,000 default wallet) and initialize borrower credit score.
- `POST /api/users/:id/balance`: Deposit or withdraw in-app wallet balance, log `WalletTransaction`, and recalculate borrower score.
- `GET /api/users/:id/credit-score`: Fetch borrower's current AI credit score and history (computes lazily if missing).
- `POST /api/users/:id/credit-score/recalculate`: Trigger a fresh AI credit score calculation (`MANUAL_REFRESH`).
- `POST /api/users/:id/credit-score/simulate`: Preview What-If score impact for `{ amount, purpose }` without persisting.
- `POST /api/users/reset-database`: Truncate and re-seed database with realistic borrower histories and initial AI credit scores.
- `GET /health`: Express backend liveness check.
- `GET /api/system-status`: Check backend, local EVM/Anvil blockchain connectivity, and AI Credit Scoring microservice health.

### AI Credit Scoring Microservice (`http://127.0.0.1:8000`)
- `GET /health`: Service readiness, loaded model version, and feature count.
- `GET /model-info`: Ordered feature list and validation metrics from `training_metrics.json`.
- `POST /score`: Scores a 24-feature borrower payload and returns `{ score, defaultProbability, rawDefaultProbability, riskTier, confidence, topFactors, featuresUsed, modelVersion }`.
