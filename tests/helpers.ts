import { expect, vi } from "vitest";
import { ApiError } from "@/server/http";

/** Asserts that a promise rejects with an ApiError carrying this HTTP status. */
export async function expectApiError(promise: Promise<unknown>, status: number, message?: RegExp) {
  const err = await promise.then(() => null, (e: unknown) => e);
  expect(err, "expected the call to throw").toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(status);
  if (message) expect((err as ApiError).message).toMatch(message);
}

/** Same as expectApiError, for synchronous functions. */
export function expectApiErrorSync(fn: () => unknown, status: number) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(status);
    return;
  }
  throw new Error("expected the call to throw");
}

/**
 * Mock for src/server/modules/db. Use inside vi.mock("@/server/modules/db", () => dbMock()).
 * withTransaction runs the callback with a fake connection, like the real one does.
 */
export function dbMock() {
  const conn = { fake: "transaction-connection" };
  return {
    one: vi.fn(),
    rows: vi.fn(),
    exec: vi.fn(async () => ({ insertId: 1, affectedRows: 1 })),
    withTransaction: vi.fn(async (fn: (c: unknown) => unknown) => fn(conn)),
    connectToDB: vi.fn(() => ({ fake: "pool" })),
  };
}

/** All SQL strings passed to a mocked db function, in call order. */
export const sqlCalls = (fn: { mock: { calls: unknown[][] } }) => fn.mock.calls.map((c) => String(c[0]).replace(/\s+/g, " "));
