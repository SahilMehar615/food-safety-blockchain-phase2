# Food Safety Tracking and Fast Recall System Using Blockchain

A blockchain-based supply chain tracking and instant food recall prototype built for **Blockchain Term Project (Phase 2)**.

---

## Group Members

| Member | Name | Student ID | Section |
| :--- | :--- | :--- | :--- |
| Member 1 | Sahil Rasool | `s2024332011` | D1 |
| Member 2 | Farhan Farooq | `s2024332021` | D1 |
| Member 3 | Abdul Rafey | `s2024332009` | D1 |
| Member 4 | Muhammad Omar | `s2024332024` | D1 |

---

## Problem Statement

When food becomes contaminated (e.g., *E. coli* or *Salmonella*), tracing the source across farms, factories, transport trucks, and grocery stores traditionally takes **1 to 2 weeks** because records are kept in separate, disconnected systems.
- **Consumers** risk eating unsafe food before recalls are announced.
- **Farms & Stores** waste large amounts of safe food because they cannot isolate the exact affected batch.
- **Inspectors** spend days checking paper receipts and calling companies.

---

## Project Objectives

1. **Track Food Batches:** Record batch details (Batch ID, product name, farm location, harvest date, simulated cold-chain temperature, and handler) across a 4-step chain: **Farm &rarr; Factory &rarr; Delivery Truck &rarr; Store**.
2. **Fast Recalls:** Reduce recall time from days to milliseconds using an automated Ethereum smart contract (`FoodSafetyRecall.sol`). Recalling a parent batch automatically cascades to all derived child batches.
3. **Easy Safety Verification:** Give store cashiers and consumers an instant web lookup to check whether a product batch is **SAFE** or **RECALLED** along with its immutable farm-to-store history.

---

## Key Features

- **Immutable 4-Stage Tracking (`contracts/FoodSafetyRecall.sol`):** Enforces sequential movement (`Farm -> Factory -> Delivery Truck -> Store`) on-chain with role-based wallet permissions.
- **Instant Cascade Recall:** A single `triggerRecall(batchId, reason)` call by an authorized Food Inspector immediately marks the target batch and all linked derived batches as `RECALLED` and locks them against further movement.
- **Cold-Chain Sensor Simulation (`scripts/simulate.js`):** Simulates temperature telemetry (`°C`) and timestamps at every stage, highlighting temperature threshold breaches (`> 4.5 °C`).
- **Two-Portal Web App (`public/`):**
  - **Consumer & Cashier Verification:** Instant safety verdict (`SAFE TO CONSUME / SELL` vs. `RECALLED - DO NOT SELL OR CONSUME`) and visual 4-step history timeline.
  - **Supply Chain & Inspector Portal:** Register new farm batches, advance batches through supply chain stages, inspect Ethereum role wallets, and trigger instant recalls.

---

## Technologies Used

- **Smart Contract:** Solidity (`^0.8.20`) compiled with `solc`
- **Local Ethereum Blockchain:** `ganache` (in-process EVM, Chain ID `1337`)
- **Blockchain Client / SDK:** `ethers` (`v6`)
- **Backend Server & API:** Node.js & `express`
- **Frontend:** HTML5, CSS3, Vanilla JavaScript

---

## Required Dependencies & Installation Instructions

### Prerequisites
- **Node.js** (v18 or newer recommended) and **npm** (comes bundled with Node.js).
  Download from [https://nodejs.org/](https://nodejs.org/).

### Dependencies (`package.json`)
- `solc` (`^0.8.28`) — Solidity compiler
- `ethers` (`^6.13.4`) — Ethereum smart contract deployment & interaction
- `ganache` (`^7.9.2`) — Local Ethereum blockchain node
- `express` (`^4.21.1`) — Web server & REST API

### Easy Installation Steps

1. **Extract the ZIP** (or clone the GitHub repository) and open a terminal inside the project folder.
2. **Install all dependencies:**
   ```bash
   npm install
   ```

---

## Instructions to Run the Project

### Option A: Start the Web Application (Recommended)
1. Start the local blockchain, deploy the smart contract, seed demo batches, and launch the web server:
   ```bash
   npm start
   ```
   *(On Windows, you can also simply double-click `run.bat`.)*
2. Open your browser and go to:
   ```
   http://localhost:3000
   ```
3. **Try it out:**
   - On the **Consumer & Cashier Verification** tab, click any batch chip (such as `BATCH-ORG-101`) to verify its 4-stage journey.
   - Switch to the **Supply Chain & Inspector Portal** tab to register a new batch, move batches between stages, or click **Trigger Recall** on `BATCH-DAIRY-200` to see instant cascade recall across `BATCH-YOGURT-201A` and `BATCH-CHEESE-201B`.

### Option B: Run the Automated Smart Contract Tests
Verifies batch creation, sequential stage enforcement, parent-child cascade recall, recall movement lock, and role access control:
```bash
npm test
```

### Option C: Run the Terminal Supply Chain Simulation
Runs an automated Farm &rarr; Factory &rarr; Delivery Truck &rarr; Store simulation followed by an instant recall test:
```bash
npm run simulate
```

### Option D: Compile the Smart Contract Only
```bash
npm run compile
```

---

## Project Structure

```text
BC project/
├── contracts/
│   └── FoodSafetyRecall.sol       # Solidity smart contract (tracking & cascade recall)
├── scripts/
│   ├── compile.js                 # Compiles FoodSafetyRecall.sol using solc
│   ├── blockchain.js              # Starts local Ganache EVM, deploys & wraps contract calls
│   └── simulate.js                # CLI simulation of 4-step supply chain & recall
├── server/
│   └── index.js                   # Express REST API & static frontend server
├── public/
│   ├── index.html                 # Web UI (Consumer Verification + Inspector Portal)
│   ├── styles.css                 # Responsive styling
│   └── app.js                     # Frontend API integration & modals
├── tests/
│   └── contract.test.js           # Automated smart contract verification tests
├── screenshots/                   # Working prototype screenshots
├── package.json                   # Project metadata, scripts & dependencies
├── run.bat                        # One-click Windows launcher
└── README.md                      # Project documentation
```

---

## Screenshots of the Working Project

### 1. Consumer & Cashier Safety Verification (Safe Batch — 4-Step History)
![Consumer Verification Safe](screenshots/01-consumer-verification-safe.png)

### 2. Supply Chain & Inspector Portal (Wallets, Registration & Active Ledger)
![Supply Chain Portal](screenshots/02-supply-chain-portal.png)

### 3. Instant Smart Contract Cascade Recall in Action
![Instant Cascade Recall](screenshots/03-instant-cascade-recall-portal.png)

### 4. Cashier Verification After Recall (`RECALLED - DO NOT SELL OR CONSUME`)
![Consumer Verification Recalled](screenshots/04-consumer-verification-recalled.png)
