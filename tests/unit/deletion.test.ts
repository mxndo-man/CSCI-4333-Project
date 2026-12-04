import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError, sqlCalls } from "../helpers";

vi.mock("@/server/modules/db", () => dbMock());
// deletion.ts imports auth.ts, which imports Next.js request APIs
vi.mock("next/headers", () => ({ cookies: async () => ({}), headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const db = await import("@/server/modules/db");
const { hashPassword } = await import("@/server/modules/auth");
const del = await import("@/server/modules/deletion");
const one = vi.mocked(db.one);
const rows = vi.mocked(db.rows);
const exec = vi.mocked(db.exec);

const admin = { userId: 4, displayName: "Admin", email: "admin@x.com", role: "admin" as const };
const user = { ...admin, userId: 2, role: "user" as const };
const hash = await hashPassword("Chronos#2026");

beforeEach(() => {
  one.mockResolvedValue(null);
  rows.mockResolvedValue([]);
});

describe("deleteAccount", () => {
  it("requires the correct password and changes nothing otherwise", async () => {
    one.mockResolvedValueOnce({ userPassword: hash });
    await expectApiError(del.deleteAccount(2, "wrong"), 400);
    expect(db.withTransaction).not.toHaveBeenCalled();
  });

  it("hard-deletes a user with no order history", async () => {
    one.mockResolvedValueOnce({ userPassword: hash }).mockResolvedValueOnce({ n: 0 });
    await expect(del.deleteAccount(2, "Chronos#2026")).resolves.toBe("deleted");
    expect(sqlCalls(exec).at(-1)).toContain("DELETE FROM users WHERE userId = ?");
  });

  it("scrubs personal data instead when the user has order history", async () => {
    one.mockResolvedValueOnce({ userPassword: hash }).mockResolvedValueOnce({ n: 2 });
    await expect(del.deleteAccount(2, "Chronos#2026")).resolves.toBe("scrubbed");
    const writes = sqlCalls(exec);
    expect(writes.some((s) => s.includes("DELETE FROM users"))).toBe(false);
    const scrub = exec.mock.calls.find((c) => String(c[0]).includes("displayName = 'Deleted user'"))!;
    expect(String(scrub[0])).toMatch(/bankId = NULL.*street = NULL/s);
    expect(scrub[1]).toEqual(["deleted-2@deleted.invalid", expect.stringMatching(/^scrypt\$/), 2]);
  });
});

describe("removeListing", () => {
  it("refuses another seller's listing", async () => {
    one.mockResolvedValueOnce({ sellerId: 5, status: "active" });
    await expectApiError(del.removeListing(2, 5), 403);
  });

  it("keeps sold listings for order history", async () => {
    one.mockResolvedValueOnce({ sellerId: 2, status: "sold" });
    await expectApiError(del.removeListing(2, 10), 409);
    expect(exec).not.toHaveBeenCalled();
  });

  it("deletes an unsold listing and its cart and wishlist rows", async () => {
    one.mockResolvedValueOnce({ sellerId: 2, status: "active" }); // orderItem check gets null
    await del.removeListing(2, 1);
    expect(sqlCalls(exec)).toEqual([
      "DELETE FROM wishlistItem WHERE listingId = ?",
      "DELETE FROM cartItem WHERE listingId = ?",
      "DELETE FROM listing WHERE listingId = ?",
    ]);
  });
});

describe("removeWatchFromInventory", () => {
  it("refuses a watch that is currently listed", async () => {
    one.mockResolvedValueOnce({ inventoryId: 8, userId: 3 });
    rows.mockResolvedValueOnce([{ listingId: 4 }]);
    await expectApiError(del.removeWatchFromInventory(3, 8), 409);
  });

  it("refuses a watch with sale history", async () => {
    one.mockResolvedValueOnce({ inventoryId: 8, userId: 3 }).mockResolvedValueOnce({ 1: 1 });
    await expectApiError(del.removeWatchFromInventory(3, 8), 409, /sale history/);
  });

  it("deletes an unlisted watch", async () => {
    one.mockResolvedValueOnce({ inventoryId: 8, userId: 3 });
    await del.removeWatchFromInventory(3, 8);
    expect(sqlCalls(exec).at(-1)).toBe("DELETE FROM watchInventory WHERE inventoryId = ?");
  });
});

describe("admin-only deletes", () => {
  it.each([
    ["deleteBrand", () => del.deleteBrand(user, 1)],
    ["deleteMovement", () => del.deleteMovement(user, 1)],
    ["deleteComplication", () => del.deleteComplication(user, 1)],
    ["deleteWatchType", () => del.deleteWatchType(user, 1)],
    ["deleteOrder", () => del.deleteOrder(user, 1)],
    ["deleteOrderItem", () => del.deleteOrderItem(user, 1, 1)],
    ["unlinkComplicationFromWatch", () => del.unlinkComplicationFromWatch(user, 1, 1)],
  ])("%s returns 403 for a normal user", async (_name, call) => {
    await expectApiError(call(), 403);
    expect(exec).not.toHaveBeenCalled();
  });

  it("returns 404 when the brand does not exist", async () => {
    exec.mockResolvedValueOnce({ affectedRows: 0 } as never);
    await expectApiError(del.deleteBrand(admin, 999), 404);
  });

  it("refuses to delete a model that users own", async () => {
    one.mockResolvedValueOnce({ 1: 1 });
    await expectApiError(del.deleteWatchType(admin, 1), 409);
  });

  it("only deletes cancelled orders", async () => {
    one.mockResolvedValueOnce({ status: "placed" });
    await expectApiError(del.deleteOrder(admin, 1), 409);
    one.mockResolvedValueOnce({ status: "cancelled" });
    await del.deleteOrder(admin, 1);
    expect(sqlCalls(exec)).toEqual(["DELETE FROM orderItem WHERE orderId = ?", "DELETE FROM orders WHERE orderId = ?"]);
  });
});
