import "server-only";
import { randomInt } from "node:crypto";
import { fail } from "../http";
import { one, rows, type Conn, type Row } from "./db";

// Validation set.

export const CONDITIONS = ["New", "Like New", "Excellent", "Very Good", "Good", "Fair"] as const;

const BURNER_DOMAINS = new Set([
  "mailinator.com", "10minutemail.com", "guerrillamail.com", "tempmail.com", "temp-mail.org",
  "yopmail.com", "trashmail.com", "getnada.com", "sharklasers.com", "dispostable.com",
  "throwawaymail.com", "maildrop.cc", "fakeinbox.com", "mintemail.com", "discard.email",
]);

/** 12-digit confirmation number that is not already used. */
export async function generateConfirmNum(conn: Conn): Promise<number> {
  for (;;) {
    const n = randomInt(100_000, 1_000_000) * 1_000_000 + randomInt(0, 1_000_000);
    if (!(await one("SELECT 1 FROM orders WHERE confirmNum = ?", [n], conn))) return n;
  }
}

/** Throws 404/403 unless userId owns the inventory item. Returns the item. */
export async function verifyOwnership(userId: number, inventoryId: number, conn?: Conn): Promise<Row> {
  const item = await one("SELECT * FROM watchInventory WHERE inventoryId = ?", [inventoryId], conn);
  if (!item) fail(404, "Watch not found.");
  if (item!.userId !== userId) fail(403, "You don't own this watch.");
  return item!;
}

export function validateEmail(raw: unknown): string {
  const email = String(raw ?? "").trim().toLowerCase();
  if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) fail(400, "Enter a valid email address.");
  if (BURNER_DOMAINS.has(email.split("@")[1])) fail(400, "Disposable email addresses are not allowed.");
  return email;
}

export async function checkSerialNumber(raw: unknown, conn?: Conn): Promise<string> {
  const serial = String(raw ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,50}$/.test(serial)) fail(400, "Serial number must be 4–50 letters, digits or dashes.");
  if (await one("SELECT 1 FROM watchInventory WHERE serialNum = ?", [serial], conn))
    fail(409, "A watch with that serial number is already registered.");
  return serial;
}

/** Cart must be non-empty and every listing still active. */
export function validateCart(items: Row[]): void {
  if (items.length === 0) fail(400, "Your cart is empty.");
  const gone = items.filter((i) => i.status !== "active");
  if (gone.length) fail(409, `Listing #${gone.map((i) => i.listingId).join(", #")} is no longer available. Remove it from your cart.`);
}

export function validateNotOwnListing(userId: number, listing: Row): void {
  if (listing.sellerId === userId) fail(400, "You can't buy or save your own listing.");
}

export async function validateNoActiveListing(inventoryId: number, conn?: Conn): Promise<void> {
  const active = await rows("SELECT listingId FROM listing WHERE inventoryId = ? AND status = 'active'", [inventoryId], conn);
  if (active.length) fail(409, "This watch has an active listing. Unlist it first.");
}

export function checkAdmin(user: { role: string } | null): void {
  if (user?.role !== "admin") fail(403, "Admins only.");
}

export function validateCondition(raw: unknown): string {
  const c = String(raw ?? "");
  if (!(CONDITIONS as readonly string[]).includes(c)) fail(400, "Choose a valid condition.");
  return c;
}

export function validateYear(raw: unknown): number | null {
  if (raw === "" || raw == null) return null;
  const y = Number(raw);
  if (!Number.isInteger(y) || y < 1800 || y > new Date().getFullYear()) fail(400, "Enter a valid production year.");
  return y;
}
