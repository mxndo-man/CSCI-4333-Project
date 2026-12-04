import { vi } from "vitest";

// "server-only" throws when imported outside a React Server Component build; tests run in plain Node.
vi.mock("server-only", () => ({}));

process.env.SESSION_SECRET ??= "test-secret-that-is-at-least-32-characters-long";
