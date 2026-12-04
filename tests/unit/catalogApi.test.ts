import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dbMock, expectApiError } from "../helpers";

vi.mock("@/server/modules/db", () => dbMock());

const db = await import("@/server/modules/db");
const cat = await import("@/server/modules/catalogApi");
const one = vi.mocked(db.one);

const admin = { userId: 4, displayName: "Admin", email: "a@x.com", role: "admin" as const };

beforeEach(() => {
  delete process.env.CATALOG_API_BASE_URL;
  one.mockResolvedValue({ brandId: 1, movementId: 1, watchId: 1 });
});
afterEach(() => vi.unstubAllGlobals());

describe("requestCatalogData", () => {
  it("uses the bundled sample when no API is configured", async () => {
    const data = await cat.requestCatalogData();
    expect(data.watchTypes.length).toBeGreaterThan(0);
  });

  it("sends the API key server-side as a Bearer token", async () => {
    process.env.CATALOG_API_BASE_URL = "https://catalog.example.com/";
    process.env.CATALOG_API_KEY = "secret-key";
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ watchTypes: [] })));
    vi.stubGlobal("fetch", fetchMock);
    await cat.requestCatalogData();
    expect(fetchMock).toHaveBeenCalledWith("https://catalog.example.com/catalog", expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer secret-key" }),
    }));
  });

  it("returns 502 when the API fails or returns the wrong shape", async () => {
    process.env.CATALOG_API_BASE_URL = "https://catalog.example.com";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 503 })));
    await expectApiError(cat.requestCatalogData(), 502);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    await expectApiError(cat.requestCatalogData(), 502);
  });
});

describe("importWatchCatalog", () => {
  it("is admin-only", async () => {
    await expectApiError(cat.importWatchCatalog({ ...admin, role: "user" }), 403);
    expect(db.withTransaction).not.toHaveBeenCalled();
  });

  it("imports everything inside one transaction", async () => {
    const result = await cat.importWatchCatalog(admin);
    expect(result).toMatchObject({ source: "bundled sample", watchTypes: 2 });
    expect(db.withTransaction).toHaveBeenCalledTimes(1);
  });

  it("rejects a model whose brand is unknown", async () => {
    one.mockResolvedValue(null);
    await expectApiError(cat.importWatchTypes({} as never, [{ brandName: "Nope", model: "X", moveType: "Quartz" }]), 400);
  });
});
