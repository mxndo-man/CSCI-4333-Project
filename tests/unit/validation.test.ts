import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError, expectApiErrorSync } from "../helpers";

vi.mock("@/server/modules/db", () => dbMock());

const db = await import("@/server/modules/db");
const v = await import("@/server/modules/validation");
const one = vi.mocked(db.one);
const rows = vi.mocked(db.rows);

beforeEach(() => {
  one.mockResolvedValue(null);
  rows.mockResolvedValue([]);
});

describe("validateEmail", () => {
  it("lower-cases and trims a valid address", () => {
    expect(v.validateEmail("  Theodore@Chronos-Demo.COM ")).toBe("theodore@chronos-demo.com");
  });

  it.each(["", "plainaddress", "a@b", "a b@c.com", "@x.com", null, `${"a".repeat(250)}@x.com`])("rejects %p", (input) => {
    expectApiErrorSync(() => v.validateEmail(input), 400);
  });

  it.each(["x@mailinator.com", "x@YOPMAIL.com", "x@10minutemail.com"])("blocks disposable domain %p", (input) => {
    expectApiErrorSync(() => v.validateEmail(input), 400);
  });
});

describe("validateCondition", () => {
  it("accepts every listed condition", () => {
    for (const c of v.CONDITIONS) expect(v.validateCondition(c)).toBe(c);
  });

  it.each(["Mint", "good", "", null])("rejects %p", (input) => {
    expectApiErrorSync(() => v.validateCondition(input), 400);
  });
});

describe("validateYear", () => {
  it("returns null when blank", () => {
    expect(v.validateYear("")).toBeNull();
    expect(v.validateYear(undefined)).toBeNull();
  });

  it("accepts a past year", () => {
    expect(v.validateYear("1985")).toBe(1985);
  });

  it.each([1799, new Date().getFullYear() + 1, 2001.5, "nineteen"])("rejects %p", (input) => {
    expectApiErrorSync(() => v.validateYear(input), 400);
  });
});

describe("checkAdmin", () => {
  it("allows admins", () => {
    expect(() => v.checkAdmin({ role: "admin" })).not.toThrow();
  });

  it.each([{ role: "user" }, null])("rejects %p with 403", (user) => {
    expectApiErrorSync(() => v.checkAdmin(user), 403);
  });
});

describe("validateNotOwnListing", () => {
  it("rejects the seller's own listing", () => {
    expectApiErrorSync(() => v.validateNotOwnListing(2, { sellerId: 2 }), 400);
  });

  it("allows someone else's listing", () => {
    expect(() => v.validateNotOwnListing(1, { sellerId: 2 })).not.toThrow();
  });
});

describe("validateCart", () => {
  it("rejects an empty cart", () => {
    expectApiErrorSync(() => v.validateCart([]), 400);
  });

  it("rejects a cart containing a listing that is no longer active", () => {
    expectApiErrorSync(() => v.validateCart([{ listingId: 1, status: "active" }, { listingId: 4, status: "sold" }]), 409);
  });

  it("accepts a cart of active listings", () => {
    expect(() => v.validateCart([{ listingId: 1, status: "active" }])).not.toThrow();
  });
});

describe("checkSerialNumber", () => {
  it("normalises to upper case and checks uniqueness with a parameterized query", async () => {
    await expect(v.checkSerialNumber(" spb143-0001 ")).resolves.toBe("SPB143-0001");
    expect(one).toHaveBeenCalledWith(expect.stringContaining("serialNum = ?"), ["SPB143-0001"], undefined);
  });

  it.each(["abc", "has space", "bad!chars", "x".repeat(51)])("rejects badly formatted %p", async (input) => {
    await expectApiError(v.checkSerialNumber(input), 400);
    expect(one).not.toHaveBeenCalled();
  });

  it("rejects a serial that is already registered", async () => {
    one.mockResolvedValueOnce({ 1: 1 });
    await expectApiError(v.checkSerialNumber("SPB143-0001"), 409);
  });
});

describe("verifyOwnership", () => {
  it("returns the item for its owner", async () => {
    one.mockResolvedValueOnce({ inventoryId: 5, userId: 3 });
    await expect(v.verifyOwnership(3, 5)).resolves.toMatchObject({ inventoryId: 5 });
  });

  it("returns 403 for someone else's watch", async () => {
    one.mockResolvedValueOnce({ inventoryId: 5, userId: 3 });
    await expectApiError(v.verifyOwnership(2, 5), 403);
  });

  it("returns 404 for a missing watch", async () => {
    await expectApiError(v.verifyOwnership(2, 999), 404);
  });
});

describe("validateNoActiveListing", () => {
  it("passes when there is no active listing", async () => {
    await expect(v.validateNoActiveListing(5)).resolves.toBeUndefined();
  });

  it("rejects when the watch is already listed", async () => {
    rows.mockResolvedValueOnce([{ listingId: 9 }]);
    await expectApiError(v.validateNoActiveListing(5), 409);
  });
});

describe("generateConfirmNum", () => {
  it("returns a 12-digit number", async () => {
    const n = await v.generateConfirmNum({} as never);
    expect(Number.isSafeInteger(n)).toBe(true);
    expect(String(n)).toMatch(/^\d{12}$/);
  });

  it("retries until it finds an unused number", async () => {
    one.mockResolvedValueOnce({ 1: 1 }).mockResolvedValueOnce({ 1: 1 }).mockResolvedValueOnce(null);
    await v.generateConfirmNum({} as never);
    expect(one).toHaveBeenCalledTimes(3);
  });
});
