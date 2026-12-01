# Design System: U-Market (优市) — Personal C2C USDT Marketplace

## 1. Visual Theme & Atmosphere
An editorial-commerce and Swiss-precision financial interface built for peer-to-peer buying and selling in USDT. The atmosphere is calm, grounded, and unmistakably real — closer to a curated secondary marketplace paired with a quiet-luxury crypto settlement desk than a SaaS landing template.

- **Density:** Daily App Balanced (`5.5/10`) on storefront browsing; Cockpit Refined (`7/10`) on the USDT cashier, wallet ledger, and admin desk.
- **Variance:** Offset Asymmetric (`6/10`) — left-aligned asymmetric editorial mastheads, hairline structural dividers, and gallery-clean product tiles.
- **Motion:** Fluid CSS (`5/10`) — crisp hardware-accelerated `transform` and `opacity` transitions with tactile active press feedback, never bouncy or gimmicky.

---

## 2. Color Palette & Roles
One strict neutral scale (Zinc/Warm Paper) paired with **at most one calibrated accent color** (saturation < 80%). No purple/blue AI neons, no pure `#000000`, no rainbow pastel pill badges.

- **Warm Paper Canvas** (`#FAF9F7`) — Primary page canvas background across PC and mobile.
- **Pure Gallery Surface** (`#FFFFFF`) — Elevated panels, modals, header bar, and structured ledger tables.
- **Studio Tinted Well** (`#F4F4F5`) — Subtle recessed surfaces for product photo backdrops, search inputs, and inactive segmented controls.
- **Charcoal Ink** (`#18181B`) — Primary headings, product titles, tabular USDT prices, and high-contrast controls.
- **Graphite Secondary** (`#52525B`) — Body prose, seller descriptions, secondary labels.
- **Muted Slate-Zinc** (`#71717A`) — Metadata, timestamps, condition tags, subtle captions.
- **Whisper Hairline** (`#E4E4E7`) — 1px structural borders, table row dividers, and section rules.
- **Strong Structural Rule** (`#D4D4D8`) — Focused borders, subtle dividers on input fields.
- **Signal Burnt Orange Accent** (`#EA580C`, hover `#C2410C`, deep text `#9A3412`, whisper tint `#FFF7ED`) — Single calibrated brand accent for the `U` brand emblem, active underline tabs, key conversion CTAs (`List Item`, `Buy Now with USDT`, `Confirm Receipt`), and instant-delivery indicators.
- **Semantic Status Dots Only** — Status states use a tiny `6px` dot paired with crisp neutral text (`#18181B` / `#52525B`) instead of loud saturated pill fills:
  - Settled / Paid / Active: `#059669`
  - Pending / In Escrow: `#D97706`
  - Alert / Dispute / Error: `#DC2626`

---

## 3. Typography Rules
- **Display & UI Sans:** `Plus Jakarta Sans` + `"PingFang SC"` / `"Hiragino Sans GB"` / `"Microsoft YaHei"` — Tight tracking (`-0.025em`) on headlines, controlled scale driven by weight (`600`–`700`) and contrast rather than oversized shouting text.
- **Financial & Technical Mono:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` — Mandatory for **every** USDT price, micro-offset payment amount, countdown timer, order number, wallet address, TxHash, and ledger/admin KPI figure.
- **Body Prose:** `14px`–`15px` (`0.875rem`–`0.9375rem`), relaxed line-height (`1.65`), maximum `65ch` measure for readable product descriptions.
- **Banned:** `Inter`, generic classic serifs (`Times New Roman`, `Georgia`), and `LABEL // YEAR` cyber-slop formatting.

---

## 4. Component Stylings
- **Buttons:** Flat, zero outer glow, crisp `8px` (`rounded-lg`) corners for standard controls and `10px` (`rounded-xl`) for primary checkout buttons. Tactile `active:scale-[0.985]` push feedback. Primary action uses Charcoal Ink (`#18181B`) or Mineral Jade (`#0F766E`) exclusively — never multi-stop gradients.
- **Product Tiles (Storefront):** Gallery-style borderless presentation. Clean square photo well (`#F4F4F5`, `rounded-lg`) with smooth image scale (`1.03`) on hover. No thick card shadows, no heavy outer borders, no icon-prefixed colorful stickers stamped on photos. Typography sits cleanly beneath the photo: muted single-line meta (delivery/condition · seller), crisp title, bold tabular Charcoal Ink price (`129.00 USDT`).
- **Containers & Ledgers (Checkout, Cashier, Wallet, Admin):** Flat Pure Gallery Surface (`#FFFFFF`) bounded by `1px` Whisper Hairline (`#E4E4E7`) with subtle `12px` (`rounded-xl`) corners. High-density KPI summaries use a single horizontal metric rail separated by `1px` hairline dividers (`divide-x`) rather than floating colored-border boxes.
- **Badges & Tags:** Replace colorful rounded-full pills with quiet hairline tags (`1px` `#E4E4E7`, `#52525B` text, `rounded-md`) or a `6px` semantic dot + plain label. No decorative icons beside every label.
- **Inputs & Forms:** Crisp `1px` `#D4D4D8` border on white fill, label stacked cleanly above input, focus border transitions to Charcoal Ink (`#18181B`) with subtle ring, inline validation directly below.
- **Loaders:** Dimension-matched neutral `#F4F4F5` shimmer skeletons, zero generic spinning circles.

---

## 5. Layout Principles
- **Product First Above the Fold:** On the storefront homepage, real products appear immediately in the first viewport on both PC (`1440px`) and mobile (`390px`). Replace full-width dark marketing hero banners with a compact, asymmetric left-aligned editorial header strip paired with a quiet factual escrow spec panel.
- **Unified Filtering Rail:** Consolidate category tabs (clean text with bottom underline indicator), product type filter, and sort control into one cohesive hairline-bordered navigation strip rather than stacking mismatched pill bars.
- **Strict Containment & Alignment:** Centered max-width container (`1280px` / `max-w-7xl`), consistent `16px`–`24px` gutters, strict vertical edge alignment across header, filters, and grid.
- **Mobile-First Ergonomics (`< 1024px`):** Zero horizontal overflow, `min-h-[100dvh]`, minimum `44px` tap targets, clean 2-column storefront grid, understated light mobile bottom bar (`#FFFFFF/95` + `1px` `#E4E4E7` top rule, no floating glowing neon FAB), and sticky purchase bar on product detail.

---

## 6. Motion & Interaction
- **Transitions:** `cubic-bezier(0.22, 1, 0.36, 1)` (`180ms`–`240ms`) exclusively animating `transform`, `opacity`, and subtle border/color states.
- **Perpetual Micro-Signals:** Subtle breathing status pulse dot (`animate-pulse`) solely on live active states (pending USDT payment countdown / live escrow active indicator) — never decorative animations.
- **Staggered Entrance:** Subtle opacity/translate reveal on storefront tiles without delaying interactivity.

---

## 7. Anti-Patterns (Strictly Banned)
- **NO** dark gradient marketing hero boxes or decorative blur glow orbs (`blur-3xl`).
- **NO** multi-stop gradients on buttons, avatars, icons, or wallet KPI cards.
- **NO** colorful icon-prefixed pill badges stamped onto product photography.
- **NO** generic 3-equal-column feature strips or invented marketing statistics.
- **NO** emojis anywhere in UI copy or labels.
- **NO** `Inter` font, pure `#000000`, neon box shadows, or `LABEL // 2026` cyber clichés.
- **NO** AI filler copy ("Elevate", "Seamless", "Next-Gen", "Scroll to explore").
