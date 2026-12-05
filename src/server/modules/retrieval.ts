import "server-only";
import { fail } from "../http";
import { one, rows, type Conn, type Row } from "./db";
import { cached } from "./cache";

// DataRetrieval set. Nothing here ever selects userPassword or bankId for output.

/** Shared SELECT for a listing joined to its watch, model, brand, movement and seller. */
export const LISTING_SELECT = `
  SELECT l.listingId, l.inventoryId, l.sellerId, l.askingPrice, l.status, l.listedAt,
         u.displayName AS sellerName,
         wi.yearOfProd, wi.watchCondition,
         wt.watchId, wt.model, wt.classification, wt.caseSize, wt.bandWidth,
         wt.caseMaterial, wt.bandMaterial, wt.dialColour,
         b.brandId, b.brandName, b.country AS brandCountry,
         m.movementId, m.moveType, m.moveSubType
  FROM listing l
  JOIN watchInventory wi ON wi.inventoryId = l.inventoryId
  JOIN watchType wt      ON wt.watchId = wi.watchId
  JOIN brand b           ON b.brandId = wt.brandId
  JOIN movement m        ON m.movementId = wt.movementId
  JOIN users u           ON u.userId = l.sellerId`;

const WATCH_TYPE_SELECT = `
  SELECT wt.*, b.brandName, b.country AS brandCountry, b.foundedYear, m.moveType, m.moveSubType
  FROM watchType wt
  JOIN brand b    ON b.brandId = wt.brandId
  JOIN movement m ON m.movementId = wt.movementId`;

export async function getUser(userId: number): Promise<Row | null> {
  return one(
    `SELECT userId, displayName, email, role, street, city, province, zip, country,
            (bankId IS NOT NULL) AS hasBankId
     FROM users WHERE userId = ?`,
    [userId],
  );
}

export async function getWatchTypeDetails(watchId: number): Promise<Row | null> {
  const watch = await one(`${WATCH_TYPE_SELECT} WHERE wt.watchId = ?`, [watchId]);
  if (!watch) return null;
  watch.complications = await getWatchComplications(watchId);
  return watch;
}

export async function getWatchComplications(watchId: number): Promise<Row[]> {
  return rows(
    `SELECT c.complicationId, c.complicationName
     FROM watchTypeComplication wtc JOIN complication c ON c.complicationId = wtc.complicationId
     WHERE wtc.watchId = ? ORDER BY c.complicationName`,
    [watchId],
  );
}

/** The user's watches, with the id/price of any active listing. Serial numbers are owner-only. */
export async function getInventory(userId: number): Promise<Row[]> {
  return rows(
    `SELECT wi.inventoryId, wi.watchId, wi.yearOfProd, wi.watchCondition, wi.serialNum,
            wt.model, wt.classification, wt.caseSize, b.brandName, m.moveType,
            al.listingId AS activeListingId, al.askingPrice AS activePrice
     FROM watchInventory wi
     JOIN watchType wt ON wt.watchId = wi.watchId
     JOIN brand b      ON b.brandId = wt.brandId
     JOIN movement m   ON m.movementId = wt.movementId
     LEFT JOIN listing al ON al.inventoryId = wi.inventoryId AND al.status = 'active'
     WHERE wi.userId = ?
     ORDER BY b.brandName, wt.model`,
    [userId],
  );
}

export async function getListingDetails(listingId: number, conn?: Conn): Promise<Row | null> {
  // Joining complications here avoids a separate query after loading the listing.
  const rowsFound = await rows<Row>(
    `${LISTING_SELECT.replace("SELECT", "SELECT c.complicationId, c.complicationName,")}
     LEFT JOIN watchTypeComplication wtc ON wtc.watchId = wt.watchId
     LEFT JOIN complication c ON c.complicationId = wtc.complicationId
     WHERE l.listingId = ?
     ORDER BY c.complicationName`,
    [listingId],
    conn,
  );
  if (!rowsFound.length) return null;

  const listing = { ...rowsFound[0] };
  listing.complications = rowsFound
    .filter((row) => row.complicationId != null)
    .map((row) => ({ complicationId: row.complicationId, complicationName: row.complicationName }));
  delete listing.complicationId;
  delete listing.complicationName;
  return listing;
}

export const getBrands = () => cached("brands", 60_000, () =>
  rows("SELECT * FROM brand ORDER BY brandName"));
export const getMovements = () => cached("movements", 60_000, () =>
  rows("SELECT * FROM movement ORDER BY moveType, moveSubType"));
export const getComplications = () => cached("complications", 60_000, () =>
  rows("SELECT * FROM complication ORDER BY complicationName"));

export async function getWishlist(userId: number): Promise<Row[]> {
  return rows(`${LISTING_SELECT.replace("SELECT", "SELECT w.addedAt,")}
     JOIN wishlistItem w ON w.listingId = l.listingId
     WHERE w.userId = ? ORDER BY w.addedAt DESC`, [userId]);
}

export async function getCart(userId: number, conn?: Conn): Promise<Row | null> {
  return one("SELECT cartId, userId FROM cart WHERE userId = ?", [userId], conn);
}

export async function getCartItems(userId: number): Promise<Row[]> {
  return rows(`${LISTING_SELECT}
     JOIN cartItem ci ON ci.listingId = l.listingId
     JOIN cart c      ON c.cartId = ci.cartId
     WHERE c.userId = ? ORDER BY l.listingId`, [userId]);
}

export async function getOrders(userId: number): Promise<Row[]> {
  return rows(
    `SELECT o.orderId, o.confirmNum, o.status, o.createdAt,
            COUNT(oi.listingId) AS itemCount, COALESCE(SUM(oi.salePrice), 0) AS total
     FROM orders o LEFT JOIN orderItem oi ON oi.orderId = o.orderId
     WHERE o.userId = ?
     GROUP BY o.orderId ORDER BY o.createdAt DESC, o.orderId DESC`,
    [userId],
  );
}

/** Order header + items; only the buyer (or an admin) may read it. */
export async function getOrderDetails(orderId: number, user: { userId: number; role: string }): Promise<Row> {
  const order = await one(
    `SELECT orderId, userId, confirmNum, confirmEmail, status, shipStreet, shipCity, shipProvince,
            shipZip, shipCountry, createdAt
     FROM orders WHERE orderId = ?`,
    [orderId],
  );
  if (!order || (order.userId !== user.userId && user.role !== "admin")) fail(404, "Order not found.");
  order!.items = await getOrderItems(orderId);
  order!.total = order!.items.reduce((sum: number, i: Row) => sum + Number(i.salePrice), 0);
  return order!;
}

export async function getOrderItems(orderId: number): Promise<Row[]> {
  return rows(`${LISTING_SELECT.replace("SELECT", "SELECT oi.salePrice,")}
     JOIN orderItem oi ON oi.listingId = l.listingId
     WHERE oi.orderId = ? ORDER BY l.listingId`, [orderId]);
}

export async function getListingsBySeller(sellerId: number): Promise<Row[]> {
  return rows(`${LISTING_SELECT.replace("SELECT", "SELECT (SELECT COUNT(*) FROM orderItem oi WHERE oi.listingId = l.listingId) AS hasSale,")}
     WHERE l.sellerId = ?
     ORDER BY FIELD(l.status, 'active', 'sold', 'removed'), l.listedAt DESC`, [sellerId]);
}
