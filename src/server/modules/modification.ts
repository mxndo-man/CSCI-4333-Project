import "server-only";
import { fail, price, str } from "../http";
import { connectToDB, exec, one, withTransaction, type Conn } from "./db";
import {
  checkSerialNumber, validateCondition, validateNoActiveListing, validateNotOwnListing,
  validateYear, verifyOwnership,
} from "./validation";

// DataModification set. Every mutation checks ownership server-side.

export async function addWatchInventory(userId: number, input: Record<string, unknown>): Promise<number> {
  const watchId = Number(input.watchId);
  if (!(await one("SELECT 1 FROM watchType WHERE watchId = ?", [watchId]))) fail(400, "Choose a watch model.");
  const serial = await checkSerialNumber(input.serialNum);
  const res = await exec(
    "INSERT INTO watchInventory (userId, watchId, yearOfProd, watchCondition, serialNum) VALUES (?, ?, ?, ?, ?)",
    [userId, watchId, validateYear(input.yearOfProd), validateCondition(input.watchCondition), serial],
  );
  return res.insertId;
}

export async function updateWatchCondition(userId: number, inventoryId: number, condition: unknown): Promise<void> {
  await verifyOwnership(userId, inventoryId);
  await validateNoActiveListing(inventoryId); // buyers saw the old condition on the listing
  await exec("UPDATE watchInventory SET watchCondition = ? WHERE inventoryId = ?", [validateCondition(condition), inventoryId]);
}

export async function transferInventoryOwnership(conn: Conn, inventoryId: number, newUserId: number): Promise<void> {
  await exec("UPDATE watchInventory SET userId = ? WHERE inventoryId = ?", [newUserId, inventoryId], conn);
}

export async function addListing(userId: number, inventoryId: number, askingPrice: unknown): Promise<number> {
  const amount = price(askingPrice);
  return withTransaction(async (conn) => {
    // lock the watch so two tabs can't list it twice
    await one("SELECT inventoryId FROM watchInventory WHERE inventoryId = ? FOR UPDATE", [inventoryId], conn);
    await verifyOwnership(userId, inventoryId, conn);
    await validateNoActiveListing(inventoryId, conn);
    const res = await exec(
      "INSERT INTO listing (inventoryId, sellerId, askingPrice, status) VALUES (?, ?, ?, 'active')",
      [inventoryId, userId, amount], conn,
    );
    return res.insertId;
  });
}

async function ownActiveListing(userId: number, listingId: number) {
  const listing = await one("SELECT * FROM listing WHERE listingId = ?", [listingId]);
  if (!listing) fail(404, "Listing not found.");
  if (listing!.sellerId !== userId) fail(403, "This isn't your listing.");
  if (listing!.status !== "active") fail(409, "Only active listings can be changed.");
  return listing!;
}

export async function updateAskingPrice(userId: number, listingId: number, askingPrice: unknown): Promise<void> {
  await ownActiveListing(userId, listingId);
  await exec("UPDATE listing SET askingPrice = ? WHERE listingId = ?", [price(askingPrice), listingId]);
}

/** Marks a listing removed (keeps history) and takes it out of every cart. */
export async function unlistWatch(userId: number, listingId: number): Promise<void> {
  await ownActiveListing(userId, listingId);
  await withTransaction(async (conn) => {
    await exec("UPDATE listing SET status = 'removed' WHERE listingId = ?", [listingId], conn);
    await exec("DELETE FROM cartItem WHERE listingId = ?", [listingId], conn);
  });
}

async function activeListingFor(userId: number, listingId: number) {
  const listing = await one("SELECT listingId, sellerId, status FROM listing WHERE listingId = ?", [listingId]);
  if (!listing) fail(404, "Listing not found.");
  if (listing!.status !== "active") fail(409, "This listing is no longer available.");
  validateNotOwnListing(userId, listing!);
}

export async function addToWishlist(userId: number, listingId: number): Promise<void> {
  await activeListingFor(userId, listingId);
  await exec("INSERT IGNORE INTO wishlistItem (userId, listingId) VALUES (?, ?)", [userId, listingId]);
}

export async function createCart(conn: Conn, userId: number): Promise<number> {
  await exec("INSERT IGNORE INTO cart (userId) VALUES (?)", [userId], conn);
  return (await one("SELECT cartId FROM cart WHERE userId = ?", [userId], conn))!.cartId;
}

export async function addToCart(userId: number, listingId: number): Promise<void> {
  await activeListingFor(userId, listingId);
  const cartId = await createCart(connectToDB(), userId); // creates one if missing (e.g. older accounts)
  await exec("INSERT IGNORE INTO cartItem (cartId, listingId) VALUES (?, ?)", [cartId, listingId]);
}

export type Shipping = { shipStreet: string; shipCity: string; shipProvince: string | null; shipZip: string | null; shipCountry: string };

export function validateShipping(input: Record<string, unknown>): Shipping {
  const ship = {
    shipStreet: str(input.shipStreet), shipCity: str(input.shipCity, 100), shipProvince: str(input.shipProvince, 100) || null,
    shipZip: str(input.shipZip, 10) || null, shipCountry: str(input.shipCountry, 100),
  };
  if (!ship.shipStreet || !ship.shipCity || !ship.shipCountry) fail(400, "Street, city and country are required for shipping.");
  return ship;
}

export async function createOrder(conn: Conn, userId: number, confirmNum: number, confirmEmail: string, ship: Shipping): Promise<number> {
  const res = await exec(
    `INSERT INTO orders (userId, confirmNum, confirmEmail, status, shipStreet, shipCity, shipProvince, shipZip, shipCountry)
     VALUES (?, ?, ?, 'placed', ?, ?, ?, ?, ?)`,
    [userId, confirmNum, confirmEmail, ship.shipStreet, ship.shipCity, ship.shipProvince, ship.shipZip, ship.shipCountry], conn,
  );
  return res.insertId;
}

export async function updateOrderStatus(conn: Conn, orderId: number, status: "placed" | "cancelled"): Promise<void> {
  await exec("UPDATE orders SET status = ? WHERE orderId = ?", [status, orderId], conn);
}

export async function createOrderItem(conn: Conn, orderId: number, listingId: number, salePrice: number): Promise<void> {
  await exec("INSERT INTO orderItem (orderId, listingId, salePrice) VALUES (?, ?, ?)", [orderId, listingId, salePrice], conn);
}
