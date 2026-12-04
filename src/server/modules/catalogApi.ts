import "server-only";
import { fail } from "../http";
import { exec, one, withTransaction, type Conn } from "./db";
import { checkAdmin } from "./validation";
import type { SessionUser } from "./auth";

// CatalogueAPI set. Server-only: the API key never reaches the browser.

type Brand = { brandName: string; country?: string; foundedYear?: number };
type Movement = { moveType: string; moveSubType?: string | null };
type WatchTypeIn = {
  brandName: string; model: string; moveType: string; moveSubType?: string | null; classification?: string;
  bandWidth?: number; caseSize?: number; caseMaterial?: string; bandMaterial?: string; dialColour?: string;
  complications?: string[];
};
export type CatalogData = { brands: Brand[]; movements: Movement[]; complications: string[]; watchTypes: WatchTypeIn[] };

// Used when CATALOG_API_BASE_URL isn't configured, so the import can still be demonstrated.
const SAMPLE_CATALOG: CatalogData = {
  brands: [
    { brandName: "Grand Seiko", country: "Japan", foundedYear: 1960 },
    { brandName: "Longines", country: "Switzerland", foundedYear: 1832 },
  ],
  movements: [{ moveType: "Spring Drive", moveSubType: null }],
  complications: ["Power Reserve", "Moonphase"],
  watchTypes: [
    { brandName: "Grand Seiko", model: "SBGA211 Snowflake", moveType: "Spring Drive", classification: "Dress", bandWidth: 21,
      caseSize: 41, caseMaterial: "Titanium", bandMaterial: "Titanium", dialColour: "White", complications: ["Date", "Power Reserve"] },
    { brandName: "Longines", model: "Master Collection Moonphase", moveType: "Automatic", moveSubType: "Standard", classification: "Dress",
      bandWidth: 21, caseSize: 40, caseMaterial: "Stainless Steel", bandMaterial: "Leather", dialColour: "Silver",
      complications: ["Date", "Moonphase", "Chronograph"] },
  ],
};

export async function requestCatalogData(): Promise<CatalogData> {
  const base = process.env.CATALOG_API_BASE_URL;
  if (!base) return SAMPLE_CATALOG;
  const res = await fetch(`${base.replace(/\/$/, "")}/catalog`, {
    headers: { Authorization: `Bearer ${process.env.CATALOG_API_KEY ?? ""}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) fail(502, `Catalogue API returned ${res.status}.`);
  const data = await res.json();
  if (!Array.isArray(data?.watchTypes)) fail(502, "Catalogue API returned an unexpected format.");
  return { brands: data.brands ?? [], movements: data.movements ?? [], complications: data.complications ?? [], watchTypes: data.watchTypes };
}

export async function importBrands(conn: Conn, brands: Brand[]): Promise<number> {
  for (const b of brands)
    await exec(
      `INSERT INTO brand (brandName, country, foundedYear) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE country = VALUES(country), foundedYear = VALUES(foundedYear)`,
      [b.brandName, b.country ?? null, b.foundedYear ?? null], conn,
    );
  return brands.length;
}

async function movementId(conn: Conn, m: Movement): Promise<number> {
  // NULL subtypes don't collide in a UNIQUE index, so match with <=> (NULL-safe equals)
  const found = await one("SELECT movementId FROM movement WHERE moveType = ? AND moveSubType <=> ?", [m.moveType, m.moveSubType ?? null], conn);
  if (found) return found.movementId;
  return (await exec("INSERT INTO movement (moveType, moveSubType) VALUES (?, ?)", [m.moveType, m.moveSubType ?? null], conn)).insertId;
}

export async function importMovements(conn: Conn, movements: Movement[]): Promise<number> {
  for (const m of movements) await movementId(conn, m);
  return movements.length;
}

export async function importComplications(conn: Conn, names: string[]): Promise<number> {
  for (const name of names) await exec("INSERT IGNORE INTO complication (complicationName) VALUES (?)", [name], conn);
  return names.length;
}

export async function importWatchTypes(conn: Conn, watchTypes: WatchTypeIn[]): Promise<number> {
  for (const w of watchTypes) {
    const brand = await one("SELECT brandId FROM brand WHERE brandName = ?", [w.brandName], conn);
    if (!brand) fail(400, `Unknown brand "${w.brandName}" in catalogue data.`);
    const mId = await movementId(conn, { moveType: w.moveType, moveSubType: w.moveSubType });
    await exec(
      `INSERT INTO watchType (brandId, model, movementId, classification, bandWidth, caseSize, caseMaterial, bandMaterial, dialColour)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE movementId = VALUES(movementId), classification = VALUES(classification),
         bandWidth = VALUES(bandWidth), caseSize = VALUES(caseSize), caseMaterial = VALUES(caseMaterial),
         bandMaterial = VALUES(bandMaterial), dialColour = VALUES(dialColour)`,
      [brand!.brandId, w.model, mId, w.classification ?? null, w.bandWidth ?? null, w.caseSize ?? null,
        w.caseMaterial ?? null, w.bandMaterial ?? null, w.dialColour ?? null], conn,
    );
    const { watchId } = (await one("SELECT watchId FROM watchType WHERE brandId = ? AND model = ?", [brand!.brandId, w.model], conn))!;
    for (const name of w.complications ?? []) {
      await exec("INSERT IGNORE INTO complication (complicationName) VALUES (?)", [name], conn);
      await exec(
        "INSERT IGNORE INTO watchTypeComplication (watchId, complicationId) SELECT ?, complicationId FROM complication WHERE complicationName = ?",
        [watchId, name], conn,
      );
    }
  }
  return watchTypes.length;
}

/** Admin: pulls the catalogue and upserts it in one transaction (all or nothing). */
export async function importWatchCatalog(admin: SessionUser) {
  checkAdmin(admin);
  const data = await requestCatalogData();
  return withTransaction(async (conn) => ({
    brands: await importBrands(conn, data.brands),
    movements: await importMovements(conn, data.movements),
    complications: await importComplications(conn, data.complications),
    watchTypes: await importWatchTypes(conn, data.watchTypes),
    source: process.env.CATALOG_API_BASE_URL ? "api" : "bundled sample",
  }));
}
