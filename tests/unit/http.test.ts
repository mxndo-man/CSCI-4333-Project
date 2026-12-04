import { describe, expect, it, vi } from "vitest";
import { ApiError, body, fail, handle, id, price, str } from "@/server/http";
import { expectApiErrorSync } from "../helpers";

describe("fail", () => {
  it("throws an ApiError with the given status and message", () => {
    expect(() => fail(418, "teapot")).toThrow(ApiError);
    expectApiErrorSync(() => fail(418, "teapot"), 418);
  });
});

describe("str", () => {
  it("trims, stringifies and truncates", () => {
    expect(str("  hi  ")).toBe("hi");
    expect(str(null)).toBe("");
    expect(str(undefined)).toBe("");
    expect(str(42)).toBe("42");
    expect(str("abcdef", 3)).toBe("abc");
  });
});

describe("id", () => {
  it.each([[1, 1], ["7", 7], [123456, 123456]])("accepts %p", (input, expected) => {
    expect(id(input)).toBe(expected);
  });

  it.each([0, -1, 1.5, "abc", "", null, undefined, "1; DROP TABLE users"])("rejects %p with 400", (input) => {
    expectApiErrorSync(() => id(input), 400);
  });
});

describe("price", () => {
  it("rounds to cents", () => {
    expect(price("19.999")).toBe(20);
    expect(price(10.005)).toBeCloseTo(10.01, 2);
    expect(price("1099.5")).toBe(1099.5);
  });

  it.each([0, -5, "free", NaN, Infinity, 1e8, ""])("rejects %p with 400", (input) => {
    expectApiErrorSync(() => price(input), 400);
  });
});

describe("body", () => {
  const req = (text: string) => new Request("http://x", { method: "POST", body: text });

  it("parses a JSON object", async () => {
    expect(await body(req('{"a":1}'))).toEqual({ a: 1 });
  });

  it.each(["", "not json", "null", "42"])("returns {} for %p", async (text) => {
    expect(await body(req(text))).toEqual({});
  });
});

describe("handle", () => {
  it("returns the handler's result as JSON with 200", async () => {
    const res = await handle(async () => ({ hello: "world" }))();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ hello: "world" });
  });

  it("returns {ok:true} when the handler returns nothing", async () => {
    const res = await handle(async () => undefined)();
    expect(await res.json()).toEqual({ ok: true });
  });

  it("maps ApiError to its status and message", async () => {
    const res = await handle(async () => fail(403, "Not yours."))();
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Not yours." });
  });

  it.each([
    ["ER_DUP_ENTRY", 409],
    ["ER_ROW_IS_REFERENCED_2", 409],
    ["ER_LOCK_DEADLOCK", 409],
    ["ER_LOCK_WAIT_TIMEOUT", 409],
  ])("maps MySQL %s to %i", async (code, status) => {
    const res = await handle(async () => { throw Object.assign(new Error("db"), { code }); })();
    expect(res.status).toBe(status);
  });

  it("hides internal error details behind a generic 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle(async () => { throw new Error("password=hunter2 at db.ts:12"); })();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("hunter2");
  });
});
