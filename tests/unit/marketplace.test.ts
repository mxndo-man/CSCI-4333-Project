import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError, sqlCalls } from "../helpers";

vi.mock("@/server/modules/db", () => dbMock());

const db = await import("@/server/modules/db");
const mk = await import("@/server/modules/marketplace");
const one = vi.mocked(db.one);
const rows = vi.mocked(db.rows);
const exec = vi.mocked(db.exec);

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "log").mockImplementation(() => {});
  rows.mockResolvedValue([]);
  one.mockResolvedValue(null);
});
const logged = (): string[] => log.mock.calls.map((c: unknown[]) => String(c[0]));

describe("getActiveListings", () => {
  const lastQuery = () => ({ sql: String(rows.mock.calls.at(-1)![0]), params: rows.mock.calls.at(-1)![1] as unknown[] });

  it("only returns active listings, newest first, by default", async () => {
    await mk.getActiveListings();
    const { sql, params } = lastQuery();
    expect(sql).toContain("l.status = 'active'");
    expect(sql).toContain("ORDER BY l.listedAt DESC");
    expect(params).toEqual([60]);
  });

  it("turns every filter into a ? placeholder, never into SQL text", async () => {
    await mk.getActiveListings({
      brandId: "1", movementId: "2", watchId: "3", condition: "Excellent",
      minPrice: "100", maxPrice: "5000", minCase: "38", maxCase: "42", q: "sub", sort: "price_desc",
    });
    const { sql, params } = lastQuery();
    expect(params).toEqual([1, 2, 3, "Excellent", 100, 5000, 38, 42, "%sub%", "%sub%", 60]);
    expect(sql.match(/\?/g)).toHaveLength(params.length);
    expect(sql).toContain("ORDER BY l.askingPrice DESC");
    expect(sql).not.toContain("sub");
  });

  it("falls back to the default sort for an unknown or malicious sort value", async () => {
    await mk.getActiveListings({ sort: "l.askingPrice; DROP TABLE users" });
    const { sql } = lastQuery();
    expect(sql).toContain("ORDER BY l.listedAt DESC");
    expect(sql).not.toContain("DROP");
  });

  it("ignores invalid filter values", async () => {
    await mk.getActiveListings({ brandId: "abc", condition: "Mint", minPrice: "cheap" });
    expect(lastQuery().params).toEqual([60]);
  });

  it("keeps a price filter of 0", async () => {
    await mk.getActiveListings({ minPrice: "0" });
    expect(lastQuery().params).toEqual([0, 60]);
  });
});

describe("searchWatchTypes", () => {
  it("searches with LIKE placeholders and filters by complication", async () => {
    await mk.searchWatchTypes("gmt", "4");
    const [sql, params] = rows.mock.calls.at(-1)! as [string, unknown[]];
    expect(params).toEqual([...Array(7).fill("%gmt%"), 4]);
    expect(sql).not.toContain("gmt");
  });

  it("returns everything with no search", async () => {
    await mk.searchWatchTypes();
    expect(rows.mock.calls.at(-1)![1]).toEqual([]);
  });
});

describe("placeOrder", () => {
  const ship = { confirmEmail: "theodore@chronos-demo.com", shipStreet: "1 St", shipCity: "Edinburg", shipCountry: "US" };
  const listing = (listingId: number, sellerId: number, askingPrice: number, status = "active") =>
    ({ listingId, inventoryId: listingId + 100, sellerId, askingPrice, status });

  /** cart lookup → cart item ids → locked listing rows */
  function cart(items: ReturnType<typeof listing>[]) {
    one.mockResolvedValueOnce({ cartId: 1 }); // SELECT cart ... FOR UPDATE; later one() calls (confirmNum check) get null
    rows.mockResolvedValueOnce(items.map((i) => ({ listingId: i.listingId }))).mockResolvedValueOnce(items);
    exec.mockResolvedValue({ insertId: 77, affectedRows: 1 } as never);
  }

  it("creates the order, marks listings sold, transfers ownership and clears carts", async () => {
    cart([listing(4, 3, 160), listing(9, 6, 240)]);
    const result = await mk.placeOrder(1, ship);

    expect(result).toMatchObject({ orderId: 77, total: 400 });
    expect(String(result.confirmNum)).toMatch(/^\d{12}$/);

    // listings are locked before anything is written
    expect(sqlCalls(rows)[1]).toMatch(/FROM listing WHERE listingId IN \(\?\) ORDER BY listingId FOR UPDATE/);
    expect(rows.mock.calls[1][1]).toEqual([[4, 9]]);

    const writes = sqlCalls(exec);
    expect(writes[0]).toContain("INSERT INTO orders");
    expect(exec).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO orderItem (orderId, listingId, salePrice) VALUES (?, ?, ?), (?, ?, ?)"),
      [77, 4, 160, 77, 9, 240],
      expect.anything(),
    );
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("status = 'sold'"), [[4, 9]], expect.anything());
    expect(exec).toHaveBeenCalledWith(
      expect.stringContaining("DELETE FROM cartItem WHERE listingId IN (?)"),
      [[4, 9]],
      expect.anything(),
    );
    expect(exec).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE watchInventory SET userId = ?"),
      [1, [104, 109]],
      expect.anything(),
    );
  });

  it("runs every write inside one transaction", async () => {
    cart([listing(4, 3, 160)]);
    await mk.placeOrder(1, ship);
    expect(db.withTransaction).toHaveBeenCalledTimes(1);
    for (const call of exec.mock.calls) expect(call[2]).toEqual({ fake: "transaction-connection" });
  });

  it("pays sellers and sends the receipt only after the order is committed", async () => {
    cart([listing(4, 3, 160)]);
    await mk.placeOrder(1, ship);
    expect(logged().some((l) => l.includes("[simulated payout] seller 3"))).toBe(true);
    expect(logged().some((l) => l.includes("[simulated email] to theodore@chronos-demo.com"))).toBe(true);
  });

  it("rejects an empty cart", async () => {
    cart([]);
    await expectApiError(mk.placeOrder(1, ship), 400, /empty/);
  });

  it("rejects a listing someone else just bought, and writes nothing", async () => {
    cart([listing(4, 3, 160, "sold")]);
    await expectApiError(mk.placeOrder(1, ship), 409);
    expect(exec).not.toHaveBeenCalled();
    expect(logged().some((l) => l.includes("[simulated payment]"))).toBe(false);
  });

  it("rejects buying your own listing", async () => {
    cart([listing(4, 1, 160)]);
    await expectApiError(mk.placeOrder(1, ship), 400, /own listing/);
    expect(exec).not.toHaveBeenCalled();
  });

  it.each([
    [{ ...ship, confirmEmail: "nope" }, "invalid email"],
    [{ ...ship, shipStreet: "" }, "missing street"],
    [{ ...ship, shipCountry: "  " }, "missing country"],
  ])("validates %j (%s) before opening a transaction", async (input) => {
    await expectApiError(mk.placeOrder(1, input), 400);
    expect(db.withTransaction).not.toHaveBeenCalled();
  });
});

describe("cancelOrder", () => {
  const order = { orderId: 5, userId: 1, status: "placed", confirmEmail: "t@example.com", confirmNum: 123456789012 };
  const item = { listingId: 4, inventoryId: 104, sellerId: 3, askingPrice: 160, ownerId: 1 };

  it("returns the watch to the seller and puts it back on sale", async () => {
    one.mockResolvedValueOnce(order); // order FOR UPDATE; relist check then gets null
    rows.mockResolvedValueOnce([item]);

    await expect(mk.cancelOrder(1, 5)).resolves.toEqual({ orderId: 5, status: "cancelled" });
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("UPDATE watchInventory SET userId = ?"), [3, 104], expect.anything());
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("status = 'removed'"), [4], expect.anything());
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO listing"), [104, 3, 160], expect.anything());
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("UPDATE orders SET status = ?"), ["cancelled", 5], expect.anything());
  });

  it("returns 404 for another user's order", async () => {
    one.mockResolvedValueOnce({ ...order, userId: 2 });
    await expectApiError(mk.cancelOrder(1, 5), 404);
  });

  it("returns 409 for an order that is already cancelled", async () => {
    one.mockResolvedValueOnce({ ...order, status: "cancelled" });
    await expectApiError(mk.cancelOrder(1, 5), 409);
  });

  it("refuses when the buyer has already sold the watch on", async () => {
    one.mockResolvedValueOnce(order);
    rows.mockResolvedValueOnce([{ ...item, ownerId: 7 }]);
    await expectApiError(mk.cancelOrder(1, 5), 409, /changed hands/);
    expect(exec).not.toHaveBeenCalled();
  });

  it("refuses when the buyer has relisted the watch", async () => {
    one.mockResolvedValueOnce(order).mockResolvedValueOnce({ 1: 1 });
    rows.mockResolvedValueOnce([item]);
    await expectApiError(mk.cancelOrder(1, 5), 409, /relisted/);
  });
});

describe("processPayment", () => {
  it("rejects a zero amount", async () => {
    await expectApiError(mk.processPayment(1, 0), 400);
  });

  it("returns a simulated payment id", async () => {
    await expect(mk.processPayment(1, 10)).resolves.toEqual({ paymentId: expect.stringMatching(/^sim_pay_/) });
  });
});
