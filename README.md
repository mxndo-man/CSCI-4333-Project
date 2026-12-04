# CSCI-4333-Project
Data Base group project

# Chronos.com — online watch marketplace (Project Part C)

A working preview of the Chronos marketplace: browse a watch catalogue, buy and sell pre-owned watches, keep a wishlist and cart, and check out. **Payments, payouts and emails are simulated — no real money changes hands.**

- **UI:** Next.js 16 (App Router) + TypeScript + Tailwind CSS, in `src/app/`
- **Data processing:** server-only modules in `src/server/modules/` and API routes in `src/app/api/`
- **Datastore:** MySQL-compatible database `WATCH_MARKETPLACE` (13 tables, `db/schema.sql` + `db/seed.sql`)
- **Hosting:** Vercel (free Hobby plan) + **TiDB Cloud Starter** (free MySQL-compatible database)

The older static prototype in `web/` and the original table files in `dbProject/` are kept as they were.

---

## Why TiDB Cloud and not AWS RDS

AWS RDS costs money once the free trial ends, and Aiven's free MySQL plan can no longer be created (from Nov 6, 2026). **TiDB Cloud Starter** is free (5 GiB storage per database, no credit card), speaks the MySQL protocol, and works with the same `mysql2` driver and SQL. The app was tested against both MySQL 8.4 and TiDB 8.5. Any MySQL 8 server also works: just change the env vars.

---

## Project structure

```
db/
  schema.sql            13 tables (catalog · users & inventory · marketplace & transactions)
  seed.sql              brands, movements, complications, 14 models, demo users, listings, orders
scripts/
  db-reset.mjs          npm run db:reset — runs schema.sql + seed.sql
  smoke.mjs             npm run smoke — end-to-end API test of every rubric task
  hash-password.mjs     npm run db:hash -- "pw" — make a password hash by hand
src/server/
  http.ts               error → JSON mapping, input helpers
  modules/
    db.ts               DatabaseConnection set (pool, transactions)
    auth.ts             Authentication set (scrypt hashing, signed HttpOnly session cookie, rate limit)
    validation.ts       Validation set
    retrieval.ts        DataRetrieval set (never selects userPassword / bankId)
    modification.ts     DataModification set
    deletion.ts         DataDeletion set
    marketplace.ts      Marketplace set (filters, atomic placeOrder / cancelOrder, simulated payment)
    catalogApi.ts       CatalogueAPI set (server-only import)
src/app/
  api/**                Route handlers — the only way the browser talks to the server
  page.tsx …            12+ pages: Browsing, Account, Inventory & Selling, Shopping, Admin
src/components/         Small shared UI pieces (JsonForm, ActionButton, …)
```

### Pages

| Page set | Pages |
|---|---|
| Browsing (public) | `/` · `/marketplace` · `/listings/[id]` · `/catalogue` · `/catalogue/[id]` |
| Account | `/register` · `/login` · `/reset-password` · `/settings` 🔒 |
| Inventory & selling 🔒 | `/inventory` · `/inventory/add` · `/listings/create` · `/my-listings` |
| Shopping 🔒 | `/wishlist` · `/cart` · `/checkout` · `/orders` · `/orders/[id]` |
| Admin 🔒 | `/admin` (admin role only) |

🔒 = guests are redirected to `/login`.

---

## 1. Create the free database (TiDB Cloud Starter)

1. Sign up at <https://tidbcloud.com> and create a **Starter** cluster (free).
2. Click **Connect** → choose **General / MySQL CLI** and note the **host**, **port** (4000), **user** (looks like `xxxx.root`) and generate a **password**.
3. Load the tables and demo data — either:
   - **Easiest:** fill in `.env.local` (next step) and run `npm run db:reset`, **or**
   - open the cluster's **SQL Editor** in the TiDB console, paste `db/schema.sql`, run it, then paste and run `db/seed.sql`.

TiDB Cloud requires TLS. Its certificate is signed by a public CA, so set `DB_SSL=true` (no CA file needed).

## 2. Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```
DB_HOST=gateway01.<region>.prod.aws.tidbcloud.com
DB_PORT=4000
DB_USER=xxxxxxxx.root
DB_PASSWORD=<your TiDB password>
DB_NAME=WATCH_MARKETPLACE
DB_SSL=true
SESSION_SECRET=<a random string of 32+ characters>
```

Make a session secret with `openssl rand -base64 48`. Then:

```bash
npm run db:reset
```

```bash
npm run dev
```

Open <http://localhost:3000>. `http://localhost:3000/api/health` should say `{"db":"ok"}`.

Using a local MySQL 8 instead? Leave `DB_SSL` empty and point `DB_HOST` at it.

## 3. Deploy to Vercel (free)

1. Push this repository to GitHub and import it at <https://vercel.com/new> (framework: Next.js, no build settings to change).
2. In the Vercel project go to **Settings → Environment Variables** and add, for Production (and Preview if you use it):
   `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `SESSION_SECRET`
   (optional: `DB_SSL_CA`, `CATALOG_API_BASE_URL`, `CATALOG_API_KEY`).
3. **Deploy** (or Redeploy after adding variables), then open `https://<your-app>.vercel.app/api/health`.

### Security notes

- No secret is in the code. All of them are read on the server with `process.env`, and none use the `NEXT_PUBLIC_` prefix, so they never reach the browser. `.env`, `.env.local` and `.env*.local` are git-ignored.
- Every SQL statement uses `?` placeholders. Sort options come from a fixed whitelist.
- Sessions are an HMAC-signed token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). A password change signs out every other session.
- Every mutation re-checks the session, ownership (`verifyOwnership`, seller checks) and admin role (`checkAdmin`) on the server.
- `userPassword` and `bankId` are never returned by any page or API.
- Password reset: there is no mail server, so the reset link is written to the server log (Vercel → Logs). Only on `npm run dev` is it also shown on the page.

---

## 4. Grader walkthrough — 3 retrieval + 3 update tasks

Log in with the accounts in **[DEMO_CREDENTIALS.md](DEMO_CREDENTIALS.md)** (password `Chronos#2026` for all). To start from a clean state: `npm run db:reset`.

### Retrieval

| # | Task | How to test |
|---|---|---|
| R1 | Filter / sort active listings | `/marketplace` → Brand **Rolex**, Price min **10000**, Sort **Price: high to low** → Apply. Shows the GMT-Master II ($18,900) then the Submariner ($13,500). |
| R2 | Search catalogue + complications | `/catalogue` → search **gmt** (2 models), or choose complication **Chronograph**. Open **Speedmaster Professional Moonwatch** to see *Chronograph, Tachymeter*. |
| R3 | Inventory & order history | Log in as **Samuel** → `/inventory` (5 watches, 3 listed) → `/orders` (2 orders) → open one for items, sale price and shipping address. |

### Update

| Type | Task | How to test | Check in the DB |
|---|---|---|---|
| **INSERT** | Register a watch, then list it | As **Jasmine** → `/inventory/add` → model *Seiko Prospex SPB143*, condition *Good*, serial `TEST-0001` → `/listings/create` → pick it, price `899` | `SELECT * FROM watchInventory WHERE serialNum='TEST-0001';` and `SELECT * FROM listing ORDER BY listingId DESC LIMIT 1;` |
| **UPDATE** | Change an asking price / address | As **Samuel** → `/my-listings` → change *Prospex SPB143* to `999` → Update price. Or `/settings` → edit address → Save. | `SELECT askingPrice FROM listing WHERE listingId=1;` |
| **DELETE** | Remove wishlist item / unlisted watch / unsold listing | As **Theodore** → `/wishlist` → Remove. As **Jasmine** → `/inventory` → Remove on *Khaki Field Mechanical*. As **Samuel** → `/my-listings` → Delete. | `SELECT * FROM wishlistItem WHERE userId=1;` · `SELECT * FROM watchInventory WHERE userId=3;` |

### Also worth trying

- **Checkout (atomic transaction):** as Theodore, `/cart` → Checkout → Place order. You get a confirmation number. The listing becomes `sold`, `watchInventory.userId` moves to Theodore, and the listing leaves every cart.
- **Cancel order:** open the order → Cancel. The watch goes back to its seller and is relisted.
- **Admin:** as Admin, `/admin` → *Import catalogue (API)* adds Grand Seiko and Longines models. Deleting a brand that still has models is refused.

## 5. Tests

### Unit tests (no database needed)

```bash
npm test
```

**Vitest** tests in `tests/unit/` cover every server module: validation, auth (password hashing, signed sessions, rate limiting, password reset), checkout and cancel, listing and inventory rules, deletes and admin checks, and the catalogue import. The database is mocked, so they run in a few seconds.

- `npm run test:watch` re-runs the tests on every file save.
- `npm run test:coverage` shows coverage per file and fails if it drops below 85% of lines. It also writes an HTML report to `coverage/`.

GitHub Actions (`.github/workflows/ci.yml`) runs the type check and the unit tests on every push and pull request.

### Integration test (real database)

With the app running, `npm run smoke` runs every task above through the API, including two buyers racing for the same watch (exactly one wins). It changes data, so run `npm run db:reset` afterwards.
