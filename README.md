# ReconFlow — Payment Gateway Reconciliation Engine

A production-grade MERN + TypeScript FinTech workspace that stream-parses payment gateway settlement CSVs (Razorpay / Stripe) against internal order ledgers to surface missing payouts, MDR fee overcharges, amount mismatches, duplicate settlements, and orphan transactions.

**Live Demo:** `https://<your-vercel-url>.vercel.app`  
*(Click **Continue as Guest** → **Run 10k Sample Batch** to benchmark the streaming engine instantly—no signup required.)*

---

## Engineering Highlights

- **Memory-Safe Streaming Ingestion:** Uses Node.js streams (`fast-csv` + `multer` disk storage) with backpressure control (`stream.pause()` / `stream.resume()`) and chunked MongoDB `bulkWrite` batches (2,500 rows/chunk) instead of loading entire CSVs into RAM.
- **Integer Paise Arithmetic:** All monetary values are parsed and stored as integer paise (`₹1,499.50` → `149950`) to eliminate IEEE 754 floating-point rounding drift.
- **Indexed Matching & Aggregation:** Compound MongoDB indexes (`{ jobId: 1, orderId: 1 }` and `{ jobId: 1, type: 1, resolutionStatus: 1 }`) power sub-second variance aggregation and server-side table filtering.
- **Audit & Resolution Workflow:** Analysts can filter discrepancies by type/status/Order ID, attach ticket IDs or bank references in a slide-over audit drawer, and stream-export unresolved rows as CSV.
- **Hardened Session Auth:** JWT stored in `HttpOnly`, `Secure`, `SameSite=None` cookies with Zod request validation and a 1-click Guest Demo account.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React + TypeScript + Vite)"]
        UI[Dashboard & Audit Drawer]
        Charts[Recharts Leakage Breakdown]
        BG[Three.js Wireframe Canvas]
    end

    subgraph Server["Backend API (Node.js + Express + TypeScript)"]
        Auth[JWT HttpOnly Auth & Zod Validation]
        Upload[Multer Disk Storage]
        Stream[fast-csv Stream Engine]
        Matcher[Reconciliation & Discrepancy Classifier]
        Export[CSV Stream Exporter]
    end

    subgraph DB["MongoDB Atlas"]
        Collections[(Users, Jobs, InternalOrders,\nGatewaySettlements, Discrepancies)]
    end

    UI -->|Credentials: include| Auth
    UI -->|Multipart CSV / 10k Sample| Upload
    Upload --> Stream
    Stream -->|bulkWrite 2.5k chunks| Collections
    Stream --> Matcher
    Matcher -->|insertMany Discrepancies| Collections
    UI -->|Aggregated Summary & Paginated Table| Collections
    UI -->|Download Unresolved| Export
