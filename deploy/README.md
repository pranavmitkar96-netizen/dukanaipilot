# DukaanPilot free-tier deployment guide

## Stack

- Backend: Node.js (Express) + SQLite via the built-in `node:sqlite`
  module (Node >= 22.5). No npm packages except `express`.
- Frontend: static, mobile-first SPA in `public/` (no build step).
- PDF invoices: jsPDF loaded from CDN in `public/index.html`.

## Option A: Render free web service (recommended, runs this app as-is)

This app is a long-running Node server (Express + SQLite), not a static site,
so static-only hosts (Cloudflare Pages) and serverless functions with
ephemeral storage (Vercel) are not a good fit without rewriting the backend.
Render's free Web Service runs the server unchanged.

### One-click Blueprint deploy

1. Open <https://render.com/deploy?repo=https://github.com/pranavmitkar96-netizen/dukanaipilot>
   (log in with GitHub if asked — no card needed).
2. Pick a service name and click **Apply**. Render reads `render.yaml`
   (runtime `node`, plan `free`, `NODE_VERSION=24.22.1`,
   `npm install` / `npm start`, health check `/api/health`).
3. Wait for the first build (~1–2 minutes). The public URL is
   `https://<service-name>.onrender.com`.

### Manual deploy (same result)

1. Render Dashboard → **New → Web Service** → connect the GitHub repo.
2. Runtime **Node**, Build Command `npm install`, Start Command `npm start`,
   Instance Type **Free**.
3. Add env var `NODE_VERSION=24.22.1` (or rely on `.node-version`).
4. Deploy and open `https://<service-name>.onrender.com/api/health`; it
   should return `{"ok":true,"service":"DukaanPilot"}`.

### Free-tier caveats (important)

- The free service **spins down after 15 minutes without traffic**; the next
  visit wakes it in about a minute (Render shows a loading page meanwhile).
- Free instances have **no persistent disk**: the SQLite file
  (`data/dukanaipilot.db`) is wiped on every redeploy, restart or spin-down.
  Accounts/shops/jobs created through the public URL are therefore demo data.
  For real persistence, attach a paid Render Disk and set
  `DUKAAN_DB=/data/dukanaipilot.db`, or move the DB to a hosted Postgres.
- 750 free instance hours per workspace per month; always read the host terms.

## Option A2: self-host anywhere

1. `npm install && npm start`
2. The app listens on `PORT` (default 3000). Set `PORT` on the host.
3. The SQLite DB file is created at `data/dukanaipilot.db` next to the
   project root. For a persistent DB, mount a volume or set
   `DUKAAN_DB=/data/db.sqlite`.
4. Requires Node.js >= 22.13 (Node 24+ recommended) because the app uses the
   built-in `node:sqlite` module.

Free hosts that run Node apps: Render (free tier), Fly.io (free allowances),
Railway (trial), or any VPS. Note: free tiers are not permanent; always
read the host terms.

## Option B: static frontend + Supabase Postgres

The frontend is static, so it can be deployed on Cloudflare Pages or
Vercel Free. The API currently uses SQLite; to use Supabase Postgres:

1. Create a Supabase project (free tier).
2. Run `deploy/supabase/schema.sql` in the Supabase SQL editor to create
   the tables (`users`, `sessions`, `shops`, `jobs`, `invoices`, `payments`,
   `meta`).
3. Point the Node API at the Postgres DB (not yet implemented in this
   version) or run the API on a free Node host while using Supabase only
   for backups.

## Free-tier limits to be aware of

- Cloudflare Pages free: static hosting, no always-on Node functions.
- Supabase free: ~500 MB database, ~1 GB bandwidth; database is not
  guaranteed to persist indefinitely.
- Never promise permanent free hosting or unlimited service.

## Demo mode

All subscription and UPI QR payments are manual-verification DEMO MODE
until real payment rails are configured. Nothing is auto-approved from a
transaction reference number or screenshot.
