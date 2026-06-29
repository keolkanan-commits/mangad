# Mangad ET — High-Performance Freight Logistics dispatch Console

Mangad ET is a modern, full-featured freight logistics and dispatch console tailored for commercial transport routes (such as the primary Ethiopia-Djibouti shipping corridors). It provides real-time shipment planning, geofenced driver positioning, instant secure credential management, and proof-of-delivery (POD) document auditing.

Developed with React, TypeScript, and Tailwind CSS, the application connects directly to a secure Firebase cloud infrastructure while maintaining a robust, zero-latency local simulation sandbox fallback for offline testing.

---

## 🚀 Key Features

* **📦 Multi-Role Dashboard System**:
  * **Logistics Broker Terminal**: Define and publish new cargo shipments, preview automated Haversine distance routes, and verify in-transit carrier paperwork.
  * **Carrier / Driver Portal**: Claim active cargo loads, update simulated or physical GPS positions, specify vehicle heavy-haulage capabilities, and upload POD receipts.
  * **Executive Admin Desk**: Inspect immutable system-wide audit logs, manage pending carrier registration KYC approvals, and download CSV-formatted transaction summaries.
  * **Cargo Customer Portal**: Track milestones of active shipments and access signed transit documentation.

* **🗺️ Real-Time Intelligent Mapping**:
  * Visualizes dispatch pickup and delivery nodes dynamically.
  * Measures distance calculations on-the-fly and overlays route progress directly inside an interactive panel.

* **🔐 Grade-A Security Auditing**:
  * Designed with robust Firebase security rules governing authenticated and authorized access based on roles (`admin`, `broker`, `driver`, `customer`).
  * Features a continuous, write-only, tamper-proof Audit Integrity Ledger to track every key action (cargo registration, driver dispatching, system-wide KYC updates).

* **🕹️ Integrated Preview Sandbox HUD**:
  * Includes an interactive sandbox overlay specifically for developers and stakeholders to switch roles with a single click, reset simulation records, or instantly auto-verify pending accounts.

---

## 🛠️ Technology Stack

* **Frontend**: React 18, Vite (Asset bundling & server), TypeScript
* **Styling**: Tailwind CSS, Lucide React (Icons), Motion (Animations)
* **Backend & Persistence**: Firebase Auth, Firebase Cloud Firestore, Firebase Cloud Storage
* **Build System**: ESBuild / TypeScript Compiler (fully linted and compiled)

---

## ⚙️ Local Development Setup

To run Mangad ET locally, ensure you have [Node.js (v18+)](https://nodejs.org/) installed.

### 1. Clone the Repository
```bash
git clone <your-github-repo-url>
cd mangad-et
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Configuration
Create a `.env` file at the root of the project using the structure provided in `.env.example`:
```bash
cp .env.example .env
```
Fill in your Firebase API credentials inside `.env`:
```env
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain_here
VITE_FIREBASE_PROJECT_ID=your_project_id_here
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket_here
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id_here
VITE_FIREBASE_APP_ID=your_app_id_here
```

### 4. Launch the Development Server
```bash
npm run dev
```
The server will boot up locally at `http://localhost:3000` (or the port defined in your runtime proxy config).

### 5. Production Build
To build a highly optimized static bundle ready for distribution or static hosting (e.g., GitHub Pages, Cloudflare Pages, Netlify):
```bash
npm run build
```
The output assets will be generated in the `/dist` directory.

---

## 📦 Deployment to GitHub Pages (Static Hosting)

Since Mangad ET is structured as a client-side Single Page Application (SPA), you can easily publish it to GitHub Pages:

1. Install the `gh-pages` package:
   ```bash
   npm install gh-pages --save-dev
   ```
2. If hosting under a subfolder path (e.g., `https://username.github.io/repository-name/`), update `vite.config.ts` to include the `base` configuration:
   ```typescript
   export default defineConfig({
     base: '/repository-name/',
     // ... rest of config
   });
   ```
3. Add deployment scripts to `package.json`:
   ```json
   "scripts": {
     "predeploy": "npm run build",
     "deploy": "gh-pages -dist"
   }
   ```
4. Run the deploy command:
   ```bash
   npm run deploy
   ```

---

## 🛡️ Firestore Security Rules

Production-ready rules are detailed in `/firestore.rules`. These enforce:
* Document-level verification status checking.
* Strict role-based read/write validation (preventing drivers from manipulating broker load metadata, and protecting confidential logs).
* Custom admin role claims rather than unsafe hardcoded email arrays.

---

Developed with prestige. ☕
© 2026 4K Software Solution. All rights reserved.
