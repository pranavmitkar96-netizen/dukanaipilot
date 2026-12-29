# DukaanPilot

All-in-one digital shop management platform for small Indian businesses
(bicycle repair, mobile repair, bike/car garages, electronics, electricians,
plumbers, AC/refrigerator repair, furniture repair and other small businesses).

## Features

- **Accounts & shops**: register/login (scrypt-hashed passwords, bearer tokens).
  Each account can create one or more shops; every shop's jobs, invoices,
  payments and customers are isolated per `shop_id` (access checks on every
  shop-scoped endpoint).
- **Shop dashboard**: total jobs, today's income, pending jobs, completed jobs,
  customer count, monthly report, recent transactions, quick actions.
- **Repair jobs**: customer name/mobile, product/vehicle, brand/model,
  problem, repair requirements, parts cost, labour, total price, expected
  delivery date, status flow RECEIVED → INSPECTING → IN_PROGRESS → READY →
  DELIVERED (status is updatable).
- **Billing**: invoices with number (DP-0001 …), customer/shop details,
  parts, labour, discount, GST (configurable via shop settings, off by
  default), final amount. PDF generation (jsPDF, client-side), print and
  WhatsApp share are available in the invoice view.
- **Customer tracking**: each job gets a public tracking token
  (`/#/t/<token>`). The public tracking page shows status, estimated
  charges, delivery estimate and the final invoice only — never customer
  private data.
- **QR (UPI) payments for shop owners**: shop owners upload their own UPI QR
  image; at checkout the QR is displayed with the amount; customers submit
  a UPI transaction reference and a payment proof. Payments start as
  PENDING; they are only APPROVED/REJECTED by the shop owner using manual
  verification (a note is required to approve). No payment is ever
  auto-confirmed from a reference number or screenshot.
- **Subscription system (DEMO MODE)**: FREE plan and ONE-TIME SETUP plan
  (₹599, price configurable by the admin). Subscription payments are
  created by the admin as PENDING; approval is manual. On approval the
  shop's plan becomes `one_time` with a 30-day expiry.
- **Plan expiry & grace period**: paid plans have a plan expiry date plus
  a 3-day grace period. During grace the UI shows warnings; after the grace
  period the shop is downgraded to the Free Plan while all jobs,
  invoices and customers are preserved.
- **Advertisements**: Free Plan shows ad placements (configurable by the
  admin); Paid Plan is ad-free. Ads are not shown on invoices or payment
  forms.
- **Admin dashboard** (role `admin`, seeded: `admin@dukanaipilot.app` /
  `admin123`): shop/user counts, plan counts, pending/approved/rejected
  payments, revenue, plan price setting, advertisement placement
  management, manual verification of subscription payments.
- **Design**: mobile-first, light/dark theme, English/Hindi UI.

## Run locally

```bash
npm install
npm start        # server on http://localhost:3000
npm test         # end-to-end tests (server must be running)
```

- Demo admin login: `admin@dukanaipilot.app` / `admin123`
- DB: SQLite file at `data/dukanaipilot.db` (override with `DUKAAN_DB`)
- Deploy free on Render (no card): <https://render.com/deploy?repo=https://github.com/pranavmitkar96-netizen/dukanaipilot>

## Security notes

- Passwords are hashed with scrypt + per-user salt; tokens are random and
  expire after 7 days.
- All shop-scoped API calls check ownership (`canAccess`).
- Manual payment verification is required for approvals; notes are stored.
- All payment/subscriptions are DEMO MODE until real payment rails are
  configured. No UPI PIN, OTP or bank passwords are stored anywhere.

See `deploy/README.md` for free-tier deployment instructions.
