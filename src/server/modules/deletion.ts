import "server-only";
import { fail } from "../http";
import { exec, one, rows, withTransaction, type Conn } from "./db";
import { hashPassword, verifyPassword, type SessionUser } from "./auth";
import { checkAdmin, validateNoActiveListing, verifyOwnership } from "./validation";
import { randomBytes } from "node:crypto";

// DataDeletion set.

/**
 * Deletes the account. If the user has order history (as buyer or seller) the row must stay
 * for the foreign keys, so personal data is scrubbed instead and the login is disabled.
 */
export async function deleteAccount(userId: number, password: unknown): Promise<"deleted" | "scrubbed"> {
  const user = await one("SELECT userPassword FROM users WHERE userId = ?", [userId]);
  if (!user || !(await verifyPassword(String(password ?? ""), user.userPassword))) fail(400, "Password is incorrect.");

  return withTransaction(async (conn) => {
    const history = await one(
      `SELECT (SELECT COUNT(*) FROM orders WHERE userId = ?) +
              (SELECT COUNT(*) FROM listing l JOIN orderItem oi ON oi.listingId = l.listingId WHERE l.sellerId = ?) AS n`,
      [userId, userId], conn,
    );
    // common to both paths: their own cart/wishlist go, and their listings leave other users' carts and wishlists
    await exec("DELETE FROM wishlistItem WHERE userId = ?", [userId], conn);
    await exec("DELETE ci FROM cartItem ci JOIN cart c ON c.cartId = ci.cartId WHERE c.userId = ?", [userId], conn);
    await exec("DELETE ci FROM cartItem ci JOIN listing l ON l.listingId = ci.listingId WHERE l.sellerId = ? AND l.status <> 'sold'", [userId], conn);
    await exec("DELETE w FROM wishlistItem w JOIN listing l ON l.listingId = w.listingId WHERE l.sellerId = ? AND l.status <> 'sold'", [userId], conn);

    if (Number(history!.n) > 0) {
      await exec("UPDATE listing SET status = 'removed' WHERE sellerId = ? AND status = 'active'", [userId], conn);
      await exec(
        `UPDATE users SET displayName = 'Deleted user', email = ?, userPassword = ?, bankId = NULL,
                street = NULL, city = NULL, province = NULL, zip = NULL, country = NULL WHERE userId = ?`,
        [`deleted-${userId}@deleted.invalid`, await hashPassword(randomBytes(32).toString("hex")), userId], conn,
      );
      return "scrubbed";
    }
    await exec("DELETE FROM listing WHERE sellerId = ?", [userId], conn);
    await exec("DELETE FROM watchInventory WHERE userId = ?", [userId], conn);
    await deleteCart(conn, userId);
    await exec("DELETE FROM users WHERE userId = ?", [userId], conn);
    return "deleted";
  });
}

export async function deleteWatchType(admin: SessionUser, watchId: number): Promise<void> {
  checkAdmin(admin);
  if (await one("SELECT 1 FROM watchInventory WHERE watchId = ? LIMIT 1", [watchId]))
    fail(409, "Users own watches of this model, so it can't be deleted.");
  await withTransaction(async (conn) => {
    await exec("DELETE FROM watchTypeComplication WHERE watchId = ?", [watchId], conn);
    await exec("DELETE FROM watchType WHERE watchId = ?", [watchId], conn);
  });
}

/** Deletes an unlisted watch. Watches with any sale history are kept for the order records. */
export async function removeWatchFromInventory(userId: number, inventoryId: number): Promise<void> {
  await verifyOwnership(userId, inventoryId);
  await validateNoActiveListing(inventoryId);
  if (await one("SELECT 1 FROM listing l JOIN orderItem oi ON oi.listingId = l.listingId WHERE l.inventoryId = ? LIMIT 1", [inventoryId]))
    fail(409, "This watch has sale history and is kept for order records.");
  await withTransaction(async (conn) => {
    await exec("DELETE w FROM wishlistItem w JOIN listing l ON l.listingId = w.listingId WHERE l.inventoryId = ?", [inventoryId], conn);
    await exec("DELETE ci FROM cartItem ci JOIN listing l ON l.listingId = ci.listingId WHERE l.inventoryId = ?", [inventoryId], conn);
    await exec("DELETE FROM listing WHERE inventoryId = ?", [inventoryId], conn);
    await exec("DELETE FROM watchInventory WHERE inventoryId = ?", [inventoryId], conn);
  });
}

/** Permanently deletes an unsold listing (active or removed) owned by the user. */
export async function removeListing(userId: number, listingId: number): Promise<void> {
  const listing = await one("SELECT sellerId, status FROM listing WHERE listingId = ?", [listingId]);
  if (!listing) fail(404, "Listing not found.");
  if (listing!.sellerId !== userId) fail(403, "This isn't your listing.");
  if (listing!.status === "sold" || (await one("SELECT 1 FROM orderItem WHERE listingId = ?", [listingId])))
    fail(409, "Sold listings are kept for order history.");
  await withTransaction(async (conn) => {
    await exec("DELETE FROM wishlistItem WHERE listingId = ?", [listingId], conn);
    await exec("DELETE FROM cartItem WHERE listingId = ?", [listingId], conn);
    await exec("DELETE FROM listing WHERE listingId = ?", [listingId], conn);
  });
}

async function adminDelete(admin: SessionUser, sql: string, id: number, what: string) {
  checkAdmin(admin);
  const res = await exec(sql, [id]); // FK errors (still referenced) become a 409 in handle()
  if (res.affectedRows === 0) fail(404, `${what} not found.`);
}

export const deleteBrand = (admin: SessionUser, brandId: number) =>
  adminDelete(admin, "DELETE FROM brand WHERE brandId = ?", brandId, "Brand");

export const deleteMovement = (admin: SessionUser, movementId: number) =>
  adminDelete(admin, "DELETE FROM movement WHERE movementId = ?", movementId, "Movement");

export async function deleteComplication(admin: SessionUser, complicationId: number): Promise<void> {
  checkAdmin(admin);
  await withTransaction(async (conn) => {
    await exec("DELETE FROM watchTypeComplication WHERE complicationId = ?", [complicationId], conn);
    await exec("DELETE FROM complication WHERE complicationId = ?", [complicationId], conn);
  });
}

export async function unlinkComplicationFromWatch(admin: SessionUser, watchId: number, complicationId: number): Promise<void> {
  checkAdmin(admin);
  await exec("DELETE FROM watchTypeComplication WHERE watchId = ? AND complicationId = ?", [watchId, complicationId]);
}

export async function removeFromWishlist(userId: number, listingId: number): Promise<void> {
  await exec("DELETE FROM wishlistItem WHERE userId = ? AND listingId = ?", [userId, listingId]);
}

export async function deleteCart(conn: Conn, userId: number): Promise<void> {
  await exec("DELETE ci FROM cartItem ci JOIN cart c ON c.cartId = ci.cartId WHERE c.userId = ?", [userId], conn);
  await exec("DELETE FROM cart WHERE userId = ?", [userId], conn);
}

export async function removeFromCart(userId: number, listingId: number): Promise<void> {
  await exec("DELETE ci FROM cartItem ci JOIN cart c ON c.cartId = ci.cartId WHERE c.userId = ? AND ci.listingId = ?", [userId, listingId]);
}

export async function clearCart(userId: number, conn?: Conn): Promise<void> {
  await exec("DELETE ci FROM cartItem ci JOIN cart c ON c.cartId = ci.cartId WHERE c.userId = ?", [userId], conn);
}

/** Admin: delete a cancelled order. Placed orders must be cancelled first so ownership is restored. */
export async function deleteOrder(admin: SessionUser, orderId: number): Promise<void> {
  checkAdmin(admin);
  const order = await one("SELECT status FROM orders WHERE orderId = ?", [orderId]);
  if (!order) fail(404, "Order not found.");
  if (order!.status !== "cancelled") fail(409, "Cancel the order before deleting it.");
  await withTransaction(async (conn) => {
    await exec("DELETE FROM orderItem WHERE orderId = ?", [orderId], conn);
    await exec("DELETE FROM orders WHERE orderId = ?", [orderId], conn);
  });
}

export async function deleteOrderItem(admin: SessionUser, orderId: number, listingId: number): Promise<void> {
  checkAdmin(admin);
  const order = await one("SELECT status FROM orders WHERE orderId = ?", [orderId]);
  if (order?.status !== "cancelled") fail(409, "Only items of cancelled orders can be deleted.");
  await exec("DELETE FROM orderItem WHERE orderId = ? AND listingId = ?", [orderId, listingId]);
}

export async function listAdminCatalog() {
  return {
    brands: await rows("SELECT b.*, (SELECT COUNT(*) FROM watchType w WHERE w.brandId = b.brandId) AS models FROM brand b ORDER BY brandName"),
    movements: await rows("SELECT m.*, (SELECT COUNT(*) FROM watchType w WHERE w.movementId = m.movementId) AS models FROM movement m ORDER BY moveType"),
    complications: await rows("SELECT c.*, (SELECT COUNT(*) FROM watchTypeComplication x WHERE x.complicationId = c.complicationId) AS models FROM complication c ORDER BY complicationName"),
    orders: await rows("SELECT o.orderId, o.confirmNum, o.status, o.createdAt, u.displayName FROM orders o JOIN users u ON u.userId = o.userId ORDER BY o.orderId DESC LIMIT 50"),
  };
}
