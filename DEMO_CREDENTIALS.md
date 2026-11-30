# Demo credentials (for the grader)

Every seeded account uses the same password: **`Chronos#2026`**

Passwords are stored as scrypt hashes in `users.userPassword` (see `db/seed.sql`); the plain password is only written here.

| Persona | Email | Role | What's seeded for testing |
|---|---|---|---|
| **Theodore** — collector | `theodore@chronos-demo.com` | user | 4 wishlist items, 1 item in cart (ready to check out), 1 owned watch |
| **Samuel** — flipper | `samuel@chronos-demo.com` | user | 5 watches, 3 active listings, 2 past orders (one bought, then relisted for more) |
| **Jasmine** — seller | `jasmine@chronos-demo.com` | user | 4 inherited watches — 3 unlisted and ready to list, 1 listed |
| **Admin** | `admin@chronos-demo.com` | admin | `/admin` page: import catalogue, delete brands / movements / complications / models / cancelled orders |
| Marcus Time Co. (extra seller) | `marcus@chronos-demo.com` | user | 3 active listings (Rolex), 1 sold, 1 removed |
| Elena (extra seller) | `elena@chronos-demo.com` | user | 2 active listings, 1 sold |

To put the database back to this exact state at any time: `npm run db:reset` (or run `db/schema.sql` then `db/seed.sql`).

> This is a preview. Checkout, payments, seller payouts and emails are **simulated** — nothing is charged and no email is sent.
