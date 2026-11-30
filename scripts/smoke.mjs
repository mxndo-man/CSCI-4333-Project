// End-to-end check of the API against a freshly seeded database.
// Usage: node scripts/smoke.mjs [baseUrl]   (default http://localhost:3000)
// It changes data — re-run db/schema.sql + db/seed.sql afterwards.
import assert from "node:assert/strict";

const BASE = process.argv[2] ?? "http://localhost:3000";
const PASSWORD = "Chronos#2026";

function client() {
  let cookie = "";
  return async function call(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const data = await res.json().catch(() => ({}));
    return { ...data, status: res.status };
  };
}

async function login(email) {
  const call = client();
  const r = await call("POST", "/api/auth/login", { email, password: PASSWORD });
  assert.equal(r.status, 200, `login ${email}: ${r.error}`);
  return call;
}

const step = (name) => console.log(`✓ ${name}`);

// ---------- retrieval ----------
const guest = client();
const all = await guest("GET", "/api/listings");
const filtered = await guest("GET", "/api/listings?brandId=1&sort=price_desc&minPrice=1000");
assert.ok(all.listings.length >= filtered.listings.length && filtered.listings.length > 0);
assert.ok(filtered.listings.every((l) => l.brandName === "Rolex" && l.askingPrice >= 1000));
assert.ok(filtered.listings[0].askingPrice >= filtered.listings.at(-1).askingPrice);
step("R1 marketplace filter + sort");

const search = await guest("GET", "/api/catalogue?q=gmt");
assert.ok(search.watchTypes.length >= 2);
const speedy = await guest("GET", "/api/catalogue/4");
assert.deepEqual(speedy.watch.complications.map((c) => c.complicationName), ["Chronograph", "Tachymeter"]);
step("R2 catalogue search + complications");

const samuel = await login("samuel@chronos-demo.com");
assert.ok((await samuel("GET", "/api/inventory")).inventory.length >= 5);
assert.ok((await samuel("GET", "/api/orders")).orders.length >= 2);
step("R3 inventory + order history");

// ---------- security ----------
assert.equal((await guest("GET", "/api/inventory")).status, 401);
const me = await samuel("GET", "/api/account");
assert.ok(!("userPassword" in me.user) && !("bankId" in me.user));
assert.equal((await samuel("PATCH", "/api/listings/5", { askingPrice: 1 })).status, 403); // Marcus's listing
assert.equal((await samuel("POST", "/api/cart", { listingId: 1 })).status, 400); // own listing
assert.equal((await samuel("DELETE", "/api/admin/brand/1")).status, 403);
assert.equal((await guest("GET", "/api/listings?sort=price_asc;DROP TABLE users")).status, 200);
assert.equal((await guest("POST", "/api/auth/register", { displayName: "Spam", email: "x@mailinator.com", password: "password123" })).status, 400);
step("auth, ownership, admin and input checks");

// ---------- update tasks ----------
const jasmine = await login("jasmine@chronos-demo.com");
const added = await jasmine("POST", "/api/inventory", { watchId: 6, yearOfProd: 2019, watchCondition: "Good", serialNum: `SMOKE-${Date.now()}` });
assert.ok(added.inventoryId, added.error);
const listing = await jasmine("POST", "/api/listings", { inventoryId: added.inventoryId, askingPrice: 999 });
assert.ok(listing.listingId, listing.error);
assert.equal((await jasmine("POST", "/api/listings", { inventoryId: added.inventoryId, askingPrice: 5 })).status, 409);
step("INSERT watchInventory + listing (no double listing)");

assert.equal((await jasmine("PATCH", `/api/listings/${listing.listingId}`, { askingPrice: 1099.5 })).status, 200);
assert.equal((await guest("GET", `/api/listings/${listing.listingId}`)).listing.askingPrice, 1099.5);
assert.equal((await jasmine("PATCH", "/api/account", { action: "address", street: "2 Main St", city: "McAllen", province: "TX", zip: "78501", country: "United States" })).status, 200);
step("UPDATE askingPrice + address");

assert.equal((await jasmine("DELETE", `/api/listings/${listing.listingId}`)).status, 200);
assert.equal((await jasmine("DELETE", `/api/inventory/${added.inventoryId}`)).status, 200);
const theodore = await login("theodore@chronos-demo.com");
assert.equal((await theodore("DELETE", "/api/wishlist/5")).status, 200);
assert.ok(!(await theodore("GET", "/api/wishlist")).wishlist.some((w) => w.listingId === 5));
step("DELETE listing, inventory, wishlist item");

// ---------- checkout, race, cancel ----------
const ship = { confirmEmail: "theodore@chronos-demo.com", shipStreet: "1 St", shipCity: "Edinburg", shipCountry: "US" };
await theodore("POST", "/api/cart", { listingId: 4 });
await samuel("POST", "/api/cart", { listingId: 4 });
const [a, b] = await Promise.all([theodore("POST", "/api/orders", ship), samuel("POST", "/api/orders", { ...ship, confirmEmail: "samuel@chronos-demo.com" })]);
const winner = a.status === 200 ? a : b;
assert.equal([a.status, b.status].filter((s) => s === 200).length, 1, "exactly one buyer wins listing #4");
assert.equal([a.status, b.status].filter((s) => s === 409).length, 1);
assert.equal((await guest("GET", "/api/listings/4")).listing.status, "sold");
step(`placeOrder is atomic under a race (confirmNum ${winner.confirmNum})`);

const buyer = winner === a ? theodore : samuel;
assert.equal((await buyer("POST", `/api/orders/${winner.orderId}/cancel`)).status, 200);
assert.equal((await buyer("GET", `/api/orders/${winner.orderId}`)).order.status, "cancelled");
assert.ok((await guest("GET", "/api/listings?q=Bambino")).listings.length === 1);
step("cancelOrder returns the watch and relists it");

const admin = await login("admin@chronos-demo.com");
assert.ok((await admin("POST", "/api/admin/import")).imported.watchTypes > 0);
assert.equal((await admin("DELETE", "/api/admin/brand/1")).status, 409); // still used by models
step("admin catalogue import + FK-protected delete");

console.log("\nAll checks passed. Reseed the database before grading.");
