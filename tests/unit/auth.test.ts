import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError, expectApiErrorSync, sqlCalls } from "../helpers";

// --- Next.js request APIs, replaced with an in-memory cookie jar ---
const jar = new Map<string, string>();
const cookieStore = {
  get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
  set: vi.fn((name: string, value: string, _options?: Record<string, unknown>) => void jar.set(name, value)),
  delete: vi.fn((name: string) => void jar.delete(name)),
};
let ip = "203.0.113.1";

vi.mock("next/headers", () => ({
  cookies: async () => cookieStore,
  headers: async () => new Headers({ "x-forwarded-for": ip }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT:${url}`); },
}));
vi.mock("@/server/modules/db", () => dbMock());

const db = await import("@/server/modules/db");
const auth = await import("@/server/modules/auth");
const one = vi.mocked(db.one);
const exec = vi.mocked(db.exec);

const PASSWORD = "Chronos#2026";
let storedHash: string;
const userRow = () => ({ userId: 1, displayName: "Theodore", email: "theodore@chronos-demo.com", role: "user", userPassword: storedHash });
const COOKIE = "chronos_session";

beforeEach(async () => {
  jar.clear();
  ip = `203.0.113.${Math.floor(Math.random() * 250)}`; // separate rate-limit bucket per test
  storedHash ??= await auth.hashPassword(PASSWORD);
  one.mockImplementation(async () => userRow());
});

afterEach(() => {
  vi.useRealTimers();
});

describe("hashPassword / verifyPassword", () => {
  it("produces a salted scrypt hash that verifies", async () => {
    const a = await auth.hashPassword("secret-pass");
    const b = await auth.hashPassword("secret-pass");
    expect(a).toMatch(/^scrypt\$[^$]+\$[^$]+$/);
    expect(a).not.toBe(b); // random salt
    expect(a).not.toContain("secret-pass");
    await expect(auth.verifyPassword("secret-pass", a)).resolves.toBe(true);
  });

  it("rejects the wrong password", async () => {
    await expect(auth.verifyPassword("wrong", storedHash)).resolves.toBe(false);
  });

  it.each(["", "plaintext", "md5$abc$def", "scrypt$$"])("rejects malformed stored hash %p", async (stored) => {
    await expect(auth.verifyPassword(PASSWORD, stored)).resolves.toBe(false);
  });
});

describe("rateLimit", () => {
  it("allows up to the limit, then returns 429", () => {
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 3; i++) auth.rateLimit(key, 3, 60_000);
    expectApiErrorSync(() => auth.rateLimit(key, 3, 60_000), 429);
  });

  it("resets after the window", () => {
    vi.useFakeTimers();
    const key = `test:${Math.random()}`;
    auth.rateLimit(key, 1, 1000);
    vi.advanceTimersByTime(1001);
    expect(() => auth.rateLimit(key, 1, 1000)).not.toThrow();
  });
});

describe("login", () => {
  it("sets an HttpOnly, SameSite=Lax session cookie and returns the user without the password", async () => {
    const user = await auth.login("Theodore@chronos-demo.com ", PASSWORD);
    expect(user).toEqual({ userId: 1, displayName: "Theodore", email: "theodore@chronos-demo.com", role: "user" });
    expect(one).toHaveBeenCalledWith(expect.stringContaining("WHERE email = ?"), ["theodore@chronos-demo.com"]);
    const [name, , options] = cookieStore.set.mock.calls[0];
    expect(name).toBe(COOKIE);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });

  it("returns the same 401 for a wrong password and an unknown email", async () => {
    await expectApiError(auth.login("theodore@chronos-demo.com", "nope"), 401, /Incorrect email or password/);
    one.mockResolvedValueOnce(null);
    await expectApiError(auth.login("nobody@example.com", PASSWORD), 401, /Incorrect email or password/);
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("locks out an IP after 10 failed attempts", async () => {
    for (let i = 0; i < 10; i++) await expectApiError(auth.login("theodore@chronos-demo.com", "nope"), 401);
    await expectApiError(auth.login("theodore@chronos-demo.com", PASSWORD), 429);
  });

  it("does not count successful logins toward the limit", async () => {
    for (let i = 0; i < 12; i++) await auth.login("theodore@chronos-demo.com", PASSWORD);
  });
});

describe("validateSession", () => {
  const loginAndGetToken = async () => {
    await auth.login("theodore@chronos-demo.com", PASSWORD);
    return jar.get(COOKIE)!;
  };

  it("accepts a token it issued", async () => {
    const token = await loginAndGetToken();
    await expect(auth.validateSession(token)).resolves.toEqual({
      userId: 1, displayName: "Theodore", email: "theodore@chronos-demo.com", role: "user",
    });
  });

  it("never returns the password hash", async () => {
    const user = await auth.validateSession(await loginAndGetToken());
    expect(user).not.toHaveProperty("userPassword");
  });

  it("rejects a tampered signature", async () => {
    const token = await loginAndGetToken();
    const tampered = token.slice(0, -2) + (token.endsWith("A") ? "BB" : "AA");
    await expect(auth.validateSession(tampered)).resolves.toBeNull();
  });

  it("rejects a token whose user id was swapped", async () => {
    const [, exp, sig] = (await loginAndGetToken()).split(".");
    await expect(auth.validateSession(`4.${exp}.${sig}`)).resolves.toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await loginAndGetToken();
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 8 * 24 * 60 * 60 * 1000);
    await expect(auth.validateSession(token)).resolves.toBeNull();
  });

  it("rejects old tokens after the password changes", async () => {
    const token = await loginAndGetToken();
    storedHash = await auth.hashPassword("a-brand-new-password");
    await expect(auth.validateSession(token)).resolves.toBeNull();
    storedHash = await auth.hashPassword(PASSWORD);
  });

  it.each([undefined, "", "garbage", "1.2", "x.y.z"])("rejects malformed token %p", async (token) => {
    await expect(auth.validateSession(token)).resolves.toBeNull();
  });
});

describe("requireApiUser / requireUser", () => {
  it("returns 401 for guests on API routes", async () => {
    await expectApiError(auth.requireApiUser(), 401);
  });

  it("redirects guests to /login with a next parameter on pages", async () => {
    await expect(auth.requireUser("/orders/3")).rejects.toThrow("REDIRECT:/login?next=%2Forders%2F3");
  });
});

describe("createUser", () => {
  beforeEach(() => {
    one.mockReset();
    one.mockResolvedValue(null); // email not taken
    exec.mockResolvedValue({ insertId: 42, affectedRows: 1 } as never);
  });

  it("hashes the password, creates the user and their cart, and signs them in", async () => {
    one.mockResolvedValueOnce(null).mockResolvedValueOnce({ cartId: 9 }); // email check, then createCart lookup
    const user = await auth.createUser({ displayName: "Tess", email: "tess@example.com", password: "longpassword" });
    expect(user).toEqual({ userId: 42, displayName: "Tess", email: "tess@example.com", role: "user" });
    const [insertSql, insertParams] = exec.mock.calls[0];
    expect(insertSql).toContain("INSERT INTO users");
    expect(String(insertParams![1])).toMatch(/^scrypt\$/); // stored hashed, never plain
    expect(sqlCalls(exec)[1]).toContain("INSERT IGNORE INTO cart");
    expect(cookieStore.set).toHaveBeenCalled();
  });

  it.each([
    [{ displayName: "T", email: "t@example.com", password: "longpassword" }, "short display name"],
    [{ displayName: "Tess", email: "bad", password: "longpassword" }, "invalid email"],
    [{ displayName: "Tess", email: "t@example.com", password: "short" }, "short password"],
  ])("rejects %j (%s) without touching the database", async (input) => {
    await expectApiError(auth.createUser(input), 400);
    expect(exec).not.toHaveBeenCalled();
  });

  it("rejects a duplicate email with 409", async () => {
    one.mockResolvedValueOnce({ 1: 1 });
    await expectApiError(auth.createUser({ displayName: "Tess", email: "theodore@chronos-demo.com", password: "longpassword" }), 409);
  });
});

describe("password reset", () => {
  beforeEach(() => vi.spyOn(console, "log").mockImplementation(() => {}));

  it("issues a single-use link: it stops working once the password has changed", async () => {
    const link = await auth.requestPasswordReset("theodore@chronos-demo.com");
    const token = new URL(link!, "http://x").searchParams.get("token")!;

    await auth.resetPassword(token, "a-new-password");
    const newHash = String(exec.mock.calls[0][1]![0]);
    expect(newHash).toMatch(/^scrypt\$/);

    storedHash = newHash; // the database now holds the new hash
    await expectApiError(auth.resetPassword(token, "another-password"), 400);
    storedHash = await auth.hashPassword(PASSWORD);
  });

  it("returns null (and no link) for an unknown email", async () => {
    one.mockResolvedValueOnce(null);
    await expect(auth.requestPasswordReset("nobody@example.com")).resolves.toBeNull();
  });

  it("does not accept a session cookie as a reset token", async () => {
    await auth.login("theodore@chronos-demo.com", PASSWORD);
    await expectApiError(auth.resetPassword(jar.get(COOKIE), "a-new-password"), 400);
  });
});

describe("profile updates", () => {
  it("changePassword requires the current password", async () => {
    await expectApiError(auth.changePassword(1, "wrong", "a-new-password"), 400);
    expect(exec).not.toHaveBeenCalled();
  });

  it("updateBankId accepts 6–18 digits and rejects anything else", async () => {
    await auth.updateBankId(1, "1234 5678");
    expect(exec).toHaveBeenCalledWith(expect.stringContaining("bankId = ?"), ["12345678", 1]);
    await expectApiError(auth.updateBankId(1, "12AB34"), 400);
    await expectApiError(auth.updateBankId(1, "123"), 400);
  });

  it("updateBillingInfo rejects an invalid ZIP", async () => {
    await expectApiError(auth.updateBillingInfo(1, { zip: "!!" }), 400);
  });

  it("updateEmail refuses an address already used by someone else", async () => {
    one.mockResolvedValueOnce(userRow()).mockResolvedValueOnce({ 1: 1 });
    await expectApiError(auth.updateEmail(1, "samuel@chronos-demo.com", PASSWORD), 409);
  });
});
