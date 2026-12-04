import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError } from "../helpers";

vi.mock("@/server/modules/db", () => dbMock());

const db = await import("@/server/modules/db");
const r = await import("@/server/modules/retrieval");
const one = vi.mocked(db.one);
const rows = vi.mocked(db.rows);

beforeEach(() => {
  one.mockResolvedValue(null);
  rows.mockResolvedValue([]);
});

/** Columns the query actually outputs: the SELECT list, before FROM. */
const selectList = (sql: string) => sql.slice(0, sql.search(/\bFROM\b/)).replace(/\s+/g, " ");

describe("sensitive columns are never selected for output", () => {
  it("getUser omits userPassword and bankId (only a hasBankId flag)", async () => {
    await r.getUser(1);
    const cols = selectList(String(one.mock.calls[0][0]));
    expect(cols).not.toMatch(/userPassword|\*/);
    expect(cols.replace("(bankId IS NOT NULL) AS hasBankId", "")).not.toContain("bankId");
  });

  it("public listing queries do not expose passwords, bank ids or serial numbers", () => {
    const cols = selectList(r.LISTING_SELECT);
    expect(cols).not.toMatch(/userPassword|bankId|serialNum|\*/);
    expect(cols).toContain("u.displayName AS sellerName");
  });
});

describe("getOrderDetails", () => {
  const order = { orderId: 5, userId: 1, status: "placed" };

  it("returns the order with its items and total to the buyer", async () => {
    one.mockResolvedValueOnce(order);
    rows.mockResolvedValueOnce([{ listingId: 4, salePrice: 160 }, { listingId: 9, salePrice: 240 }]);
    await expect(r.getOrderDetails(5, { userId: 1, role: "user" })).resolves.toMatchObject({ orderId: 5, total: 400 });
  });

  it("lets an admin read any order", async () => {
    one.mockResolvedValueOnce(order);
    await expect(r.getOrderDetails(5, { userId: 4, role: "admin" })).resolves.toMatchObject({ orderId: 5 });
  });

  it("hides other users' orders behind a 404", async () => {
    one.mockResolvedValueOnce(order);
    await expectApiError(r.getOrderDetails(5, { userId: 2, role: "user" }), 404);
  });

  it("returns 404 for a missing order", async () => {
    await expectApiError(r.getOrderDetails(999, { userId: 1, role: "user" }), 404);
  });
});

describe("getWatchTypeDetails", () => {
  it("attaches the model's complications", async () => {
    one.mockResolvedValueOnce({ watchId: 4, model: "Speedmaster" });
    rows.mockResolvedValueOnce([{ complicationId: 3, complicationName: "Chronograph" }]);
    await expect(r.getWatchTypeDetails(4)).resolves.toMatchObject({ complications: [{ complicationName: "Chronograph" }] });
  });

  it("returns null for an unknown model", async () => {
    await expect(r.getWatchTypeDetails(999)).resolves.toBeNull();
  });
});
