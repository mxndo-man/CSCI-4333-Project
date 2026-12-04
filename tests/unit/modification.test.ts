import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError, expectApiErrorSync } from "../helpers";

vi.mock("@/server/modules/db", () => dbMock());

const db = await import("@/server/modules/db");
const mod = await import("@/server/modules/modification");
const one = vi.mocked(db.one);
const rows = vi.mocked(db.rows);
const exec = vi.mocked(db.exec);

beforeEach(() => {
  one.mockResolvedValue(null);
  rows.mockResolvedValue([]);
  exec.mockResolvedValue({ insertId: 50, affectedRows: 1 } as never);
});

describe("addListing", () => {
  const owned = () => one.mockResolvedValueOnce({ inventoryId: 8 }).mockResolvedValueOnce({ inventoryId: 8, userId: 3 });

  it("lists an owned, unlisted watch with a rounded price", async () => {
    owned();
    await expect(mod.addListing(3, 8, "899.999")).resolves.toBe(50);
    expect(one.mock.calls[0][0]).toContain("FOR UPDATE");
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO listing"), [8, 3, 900], expect.anything());
  });

  it("refuses to list someone else's watch", async () => {
    owned();
    await expectApiError(mod.addListing(2, 8, 100), 403);
    expect(exec).not.toHaveBeenCalled();
  });

  it("refuses to list a watch twice", async () => {
    owned();
    rows.mockResolvedValueOnce([{ listingId: 4 }]);
    await expectApiError(mod.addListing(3, 8, 100), 409);
    expect(exec).not.toHaveBeenCalled();
  });

  it.each([0, -10, "abc"])("rejects price %p before touching the database", async (p) => {
    await expectApiError(mod.addListing(3, 8, p), 400);
    expect(db.withTransaction).not.toHaveBeenCalled();
  });
});

describe("updateAskingPrice / unlistWatch", () => {
  it("updates the seller's active listing", async () => {
    one.mockResolvedValueOnce({ listingId: 1, sellerId: 2, status: "active" });
    await mod.updateAskingPrice(2, 1, "999");
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("UPDATE listing SET askingPrice = ?"), [999, 1]);
  });

  it("refuses another seller's listing", async () => {
    one.mockResolvedValueOnce({ listingId: 5, sellerId: 5, status: "active" });
    await expectApiError(mod.updateAskingPrice(2, 5, 1), 403);
    expect(exec).not.toHaveBeenCalled();
  });

  it("refuses a sold listing", async () => {
    one.mockResolvedValueOnce({ listingId: 10, sellerId: 2, status: "sold" });
    await expectApiError(mod.updateAskingPrice(2, 10, 1), 409);
  });

  it("returns 404 for a missing listing", async () => {
    await expectApiError(mod.updateAskingPrice(2, 999, 1), 404);
  });

  it("unlisting marks it removed and takes it out of every cart", async () => {
    one.mockResolvedValueOnce({ listingId: 1, sellerId: 2, status: "active" });
    await mod.unlistWatch(2, 1);
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("status = 'removed'"), [1], expect.anything());
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("DELETE FROM cartItem WHERE listingId = ?"), [1], expect.anything());
  });
});

describe("addToWishlist / addToCart", () => {
  it("rejects saving your own listing", async () => {
    one.mockResolvedValueOnce({ listingId: 1, sellerId: 2, status: "active" });
    await expectApiError(mod.addToWishlist(2, 1), 400);
  });

  it("rejects a listing that is no longer active", async () => {
    one.mockResolvedValueOnce({ listingId: 10, sellerId: 5, status: "sold" });
    await expectApiError(mod.addToCart(2, 10), 409);
  });

  it("adds to the cart, creating the cart if needed, without duplicates", async () => {
    one.mockResolvedValueOnce({ listingId: 5, sellerId: 5, status: "active" }).mockResolvedValueOnce({ cartId: 2 });
    await mod.addToCart(2, 5);
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("INSERT IGNORE INTO cart "), [2], expect.anything());
    expect(exec).toHaveBeenLastCalledWith(expect.stringContaining("INSERT IGNORE INTO cartItem"), [2, 5]);
  });
});

describe("addWatchInventory", () => {
  it("registers a watch with a normalised serial number", async () => {
    one.mockResolvedValueOnce({ 1: 1 }); // model exists; serial check gets null
    await expect(mod.addWatchInventory(3, { watchId: "6", yearOfProd: "2019", watchCondition: "Good", serialNum: "test-0001" })).resolves.toBe(50);
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO watchInventory"), [3, 6, 2019, "Good", "TEST-0001"]);
  });

  it("rejects an unknown model", async () => {
    await expectApiError(mod.addWatchInventory(3, { watchId: 999, watchCondition: "Good", serialNum: "TEST-0001" }), 400);
  });
});

describe("updateWatchCondition", () => {
  it("refuses while the watch is listed", async () => {
    one.mockResolvedValueOnce({ inventoryId: 1, userId: 2 });
    rows.mockResolvedValueOnce([{ listingId: 1 }]);
    await expectApiError(mod.updateWatchCondition(2, 1, "Good"), 409);
    expect(exec).not.toHaveBeenCalled();
  });
});

describe("validateShipping", () => {
  it("trims fields and turns optional blanks into null", () => {
    expect(mod.validateShipping({ shipStreet: " 1 St ", shipCity: "Edinburg", shipCountry: "US", shipProvince: "", shipZip: "" })).toEqual({
      shipStreet: "1 St", shipCity: "Edinburg", shipCountry: "US", shipProvince: null, shipZip: null,
    });
  });

  it("requires street, city and country", () => {
    expectApiErrorSync(() => mod.validateShipping({ shipStreet: "1 St", shipCity: "", shipCountry: "US" }), 400);
  });
});
