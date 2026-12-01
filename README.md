# 游鱼市场 · FreeFish — Open-Source C2C USDT Escrow Marketplace

> Peer-to-peer marketplace for **physical & digital goods** settled in **multi-chain USDT** (`TRC-20`, `BSC`, `Polygon`, `ERC-20`), featuring platform escrow accounting, instant digital key auto-dispensing, 1-on-1 buyer-seller chat, a 10-module master admin console (with live Logo upload & site branding), and full **English / 简体中文** bilingual UI.

**Live Demo:** [https://freefish.shop](https://freefish.shop)

---

## Features / 核心功能

- **Physical & Digital Goods (实物 + 虚拟商品)**
  - Physical goods with shipping address book, courier carrier, and tracking number management.
  - Digital/virtual goods supporting **Auto-Dispense Key Pool** (`AUTO_STOCK` — automatically dispenses unique license keys/cards on payment confirmation) and **Manual Delivery** (`MANUAL`).
- **Multi-Chain USDT Escrow Checkout (多链 USDT 托管收银台)**
  - Supports **TRON (`TRC-20`)**, **BNB Smart Chain (`BSC`)**, **Polygon**, and **Ethereum (`ERC-20`)**.
  - Exact 6-decimal `BigInt` micro-USDT arithmetic (zero floating-point drift) with unique micro-offset amount allocation to prevent payment collisions.
  - Built-in QR code cashier, one-click EVM Web3 wallet payment (`viem`), on-chain `TxHash` verification (TronGrid + EVM RPC logs), and toggleable local/demo mock payment mode.
- **1-on-1 Buyer & Seller Chat System (买卖双方实时私信系统)**
  - Dedicated `/messages` workspace (PC split-pane + Mobile full-screen chat view) with unread counters in the navigation bar.
  - One-click **"Chat Seller"** from product pages and **"Chat Seller / Buyer"** from order pages.
  - Supports text messages, image uploads, inline clickable **Product Cards** & **Order Cards**, quick-reply chips, and live read receipts (`Sent` / `Read`).
- **9-Module Master Admin Console (`/admin`, 平台担保总后台)**
  - **Overview KPIs**: GMV, active escrow pool, fee revenue, user/product/category metrics.
  - **Users Management**: Search, filter, account ban/unban (immediately blocks login & sessions), role toggle, and atomic USDT balance credit/debit written to the immutable audit ledger.
  - **Products & Categories Management**: Force pause/activate/remove listings, quick-edit price & stock, create/edit/delete categories.
  - **All Orders, Withdrawal Approvals, Dispute Arbitration & Audit Ledger**: Full platform order oversight, force cancel unpaid orders, multi-chain payout approvals with `TxHash` recording, refund arbitration, and site-wide `WalletLedger` audit trail.
  - **Live Platform Settings**: Update escrow fee rate, payment expiry window, 4-chain receiving addresses, and `ALLOW_MOCK_PAYMENT` toggle in real time via database (`PlatformConfig`) with zero restarts.
- **Responsive PC & Mobile UX + Bilingual i18n (中/英双语 + 桌面/移动双端)**
  - Editorial Burnt Orange (`#EA580C`) & Warm Paper (`#FAF9F7`) design system documented in [`DESIGN.md`](./DESIGN.md).
  - Full Simplified Chinese (`zh`) and English (`en`) switching persisted across SSR and client navigation.

---

## Tech Stack / 技术栈

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, Lucide Icons, `Plus Jakarta Sans` + `JetBrains Mono` |
| Database & ORM | Prisma 6 (`SQLite` out of the box; switchable to `PostgreSQL`) |
| Auth & Validation | `jose` (HttpOnly JWT cookies), `bcryptjs`, `zod` |
| Web3 & Payments | `viem`, `qrcode`, TronGrid & EVM ERC-20 `Transfer` log verification |
| Testing | Vitest (`tests/*.test.ts`) |

---

## Quick Start / 本地运行

### Prerequisites
- Node.js `>= 20` (tested on Node `24.x`)
- `pnpm` (`corepack enable && corepack prepare pnpm@9.12.0 --activate`)

### 1. Install & Configure Environment

```bash
git clone https://github.com/yanzaocheng/u-market.git
cd u-market
pnpm install
cp .env.example .env
```

Edit `.env` and set a strong `JWT_SECRET` (at least 32 random characters).

### 2. Initialize Database & Seed Demo Data

```bash
pnpm db:push
pnpm db:seed
```

### 3. Start Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Accounts (Seeded by `pnpm db:seed`)

| Role | Email | Password |
| --- | --- | --- |
| Platform Admin | `admin@umall.demo` | `Admin123!` |
| Seller / Buyer (`极客小艾`) | `alice@umall.demo` | `Demo123!` |
| Buyer / Seller (`设计阿波`) | `bob@umall.demo` | `Demo123!` |

---

## Testing & Build / 测试与构建

```bash
pnpm typecheck   # TypeScript static type check
pnpm test        # Vitest unit & escrow integration tests
pnpm build       # Production build
pnpm start       # Start production server
```

---

## Production Deployment / 生产部署指南

Reference configs are provided under `deploy/`:
- [`deploy/ecosystem.config.example.cjs`](./deploy/ecosystem.config.example.cjs) — `pm2` daemon bound to `127.0.0.1`
- [`deploy/Caddyfile.example`](./deploy/Caddyfile.example) — Caddy automatic HTTPS reverse proxy

### Production Checklist
1. Generate a high-entropy `JWT_SECRET` (`openssl rand -hex 32`) and set `COOKIE_SECURE="true"` behind HTTPS.
2. Store your SQLite database (`DATABASE_URL`) and uploaded files (`UPLOAD_DIR`) in a persistent directory outside the release folder (e.g., `/var/lib/u-market/`).
3. Sign in to `/admin` → **Settings (`支付配置`)**, replace the demo receiving addresses with your real `TRC-20` / `BSC` / `Polygon` / `ERC-20` addresses, and turn **OFF** `ALLOW_MOCK_PAYMENT` before accepting real funds.
4. Change the default admin password and clean or pause demo listings.

---

## Disclaimer & License / 免责声明与开源协议

This software is open-sourced under the [MIT License](./LICENSE) for educational, prototyping, and self-hosted commerce purposes. Operators deploying this marketplace in production are solely responsible for securing private keys/receiving wallets, verifying on-chain settlement infrastructure, and complying with local laws and regulations.
