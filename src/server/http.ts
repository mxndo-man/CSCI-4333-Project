import "server-only";
import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};

/** Wraps a route handler: maps ApiError / MySQL errors to JSON responses, hides internals. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A) => {
    try {
      const result = await fn(...args);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (err: any) {
      if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
      if (err?.code === "ER_DUP_ENTRY") return NextResponse.json({ error: "That record already exists." }, { status: 409 });
      if (err?.code === "ER_LOCK_DEADLOCK" || err?.code === "ER_LOCK_WAIT_TIMEOUT")
        return NextResponse.json({ error: "Someone else was updating the same item. Please try again." }, { status: 409 });
      if (err?.code === "ER_ROW_IS_REFERENCED_2")
        return NextResponse.json({ error: "Still in use by other records, so it can't be deleted." }, { status: 409 });
      console.error(err);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

/** Reads a JSON body; returns {} for empty or invalid bodies. */
export async function body(req: Request): Promise<Record<string, any>> {
  try {
    const data = await req.json();
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown, max = 255): string => String(v ?? "").trim().slice(0, max);

export function id(v: unknown, label = "id"): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) fail(400, `Invalid ${label}.`);
  return n;
}

export function price(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n >= 1e8) fail(400, "Price must be a positive amount below 100,000,000.");
  return Math.round(n * 100) / 100;
}
