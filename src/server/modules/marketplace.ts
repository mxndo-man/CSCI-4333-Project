import "server-only";
import { randomUUID } from "node:crypto";
import { fail } from "../http";
import { exec, one, rows, withTransaction, type Row } from "./db";
import { cached } from "./cache";
import { LISTING_SELECT } from "./retrieval";
import {
  createOrder, transferInventoryOwnership, updateOrderStatus, validateShipping,
} from "./modification";
import { CONDITIONS, generateConfirmNum, validateCart, validateEmail, validateNotOwnListing } from "./validation";

// Marketplace set. Payments, payouts and e-mails are SIMULATED: this is a preview, nothing is charged.

export type ListingFilters = {
  brandId?: string; movementId?: string; watchId?: string; condition?: string; minPrice?: string; maxPrice?: string;
  minCase?: string; maxCase?: string; q?: string; sort?: string;
};

const SORTS: Record<string, string> = {
  newest: "l.listedAt DESC, l.listingId DESC",
  price_asc: "l.askingPrice ASC",
  price_desc: "l.askingPrice DESC",
  case_asc: "wt.caseSize ASC",
  year_desc: "wi.yearOfProd DESC",
};

const num = (v?: string) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export async function getActiveListings(f: ListingFilters = {}, limit = 60): Promise<Row[]> {
  const where = ["l.status = 'active'"];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => { where.push(sql); params.push(value); };

  if (num(f.brandId)) add("b.brandId = ?", num(f.brandId));
  if (num(f.movementId)) add("m.movementId = ?", num(f.movementId));
  if (num(f.watchId)) add("wt.watchId = ?", num(f.watchId));
  if (f.condition && (CONDITIONS as readonly string[]).includes(f.condition)) add("wi.watchCondition = ?", f.condition);
  if (num(f.minPrice) != null) add("l.askingPrice >= ?", num(f.minPrice));
  if (num(f.maxPrice) != null) add("l.askingPrice <= ?", num(f.maxPrice));
  if (num(f.minCase) != null) add("wt.caseSize >= ?", num(f.minCase));
  if (num(f.maxCase) != null) add("wt.caseSize <= ?", num(f.maxCase));
  if (f.q?.trim()) {
    where.push("(b.brandName LIKE ? OR wt.model LIKE ?)");
    params.push(`%${f.q.trim()}%`, `%${f.q.trim()}%`);
  }
  const order = SORTS[f.sort ?? ""] ?? SORTS.newest; // whitelist: never interpolate user input
  params.push(limit);
  return rows(`${LISTING_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ?`, params);
}

const CATALOG_SELECT = `
  SELECT wt.watchId, wt.model, wt.classification, wt.caseSize, wt.caseMaterial, wt.dialColour,
         b.brandName, m.moveType, m.moveSubType,
         COALESCE(cs.complications, '') AS complications,
         COALESCE(ls.activeListings, 0) AS activeListings,
         ls.fromPrice
  FROM watchType wt
  JOIN brand b    ON b.brandId = wt.brandId
  JOIN movement m ON m.movementId = wt.movementId
  LEFT JOIN (SELECT wtc.watchId,
           GROUP_CONCAT(c.complicationName ORDER BY c.complicationName SEPARATOR ', ') AS complications
    FROM watchTypeComplication wtc
    JOIN complication c ON c.complicationId = wtc.complicationId
    GROUP BY wtc.watchId
  ) cs ON cs.watchId = wt.watchId
  LEFT JOIN (SELECT wi.watchId,
           COUNT(*) AS activeListings,
           MIN(l.askingPrice) AS fromPrice
    FROM listing l
    JOIN watchInventory wi ON wi.inventoryId = l.inventoryId
    WHERE l.status = 'active'
    GROUP BY wi.watchId
  ) ls ON ls.watchId = wt.watchId`;

export const getWatchTypes = () => cached("watchTypes", 60_000, () =>
  rows(`${CATALOG_SELECT} ORDER BY b.brandName, wt.model`));

/** Searches brand, model, classification, materials, dial colour and complication names. */
export async function searchWatchTypes(q = "", complicationId?: string): Promise<Row[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (q.trim()) {
    const like = `%${q.trim()}%`;
    where.push(`(b.brandName LIKE ? OR wt.model LIKE ? OR wt.classification LIKE ? OR wt.caseMaterial LIKE ?
      OR wt.dialColour LIKE ? OR m.moveType LIKE ? OR EXISTS (SELECT 1 FROM watchTypeComplication x
      JOIN complication c ON c.complicationId = x.complicationId WHERE x.watchId = wt.watchId AND c.complicationName LIKE ?))`);
    params.push(like, like, like, like, like, like, like);
  }
  if (num(complicationId)) {
    where.push("EXISTS (SELECT 1 FROM watchTypeComplication x WHERE x.watchId = wt.watchId AND x.complicationId = ?)");
    params.push(num(complicationId));
  }
  return rows(`${CATALOG_SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY b.brandName, wt.model`, params);
}

// ---------- simulated money & mail ----------

export async function processPayment(userId: number, amount: number): Promise<{ paymentId: string }> {
  if (!(amount > 0)) fail(400, "Nothing to pay for.");
  const paymentId = `sim_pay_${randomUUID()}`;
  console.log(`[simulated payment] user ${userId} charged $${amount.toFixed(2)} (${paymentId})`);
  return { paymentId };
}

export async function payoutSeller(sellerId: number, amount: number, listingId: number): Promise<{ payoutId: string }> {
  const payoutId = `sim_payout_${randomUUID()}`;
  console.log(`[simulated payout] seller ${sellerId} paid $${amount.toFixed(2)} for listing ${listingId} (${payoutId})`);
  return { payoutId };
}

export async function sendConfirmationEmail(to: string, confirmNum: number, total: number, kind: "placed" | "cancelled" = "placed") {
  const receipt = `Chronos order ${confirmNum} ${kind}. Total $${total.toFixed(2)}. (Preview — no real payment.)`;
  console.log(`[simulated email] to ${to}: ${receipt}`);
  return { to, receipt };
}

// ---------- orders ----------

/**
 * Atomic checkout. Locks the buyer's cart listings (SELECT ... FOR UPDATE) so two buyers can't
 * buy the same watch, then creates the order, marks listings sold, moves ownership and clears carts.
 */
export async function placeOrder(userId: number, input: Record<string, unknown>) {
  const ship = validateShipping(input);
  const confirmEmail = validateEmail(input.confirmEmail);

  const result = await withTransaction(async (conn) => {
    const cart = await one("SELECT cartId FROM cart WHERE userId = ? FOR UPDATE", [userId], conn);
    if (!cart) fail(400, "Your cart is empty.");
    // Lock only the listing rows (in id order): also locking cartItem rows deadlocks two racing buyers.
    const ids = (await rows("SELECT listingId FROM cartItem WHERE cartId = ?", [cart!.cartId], conn)).map((r) => r.listingId);
    const items = ids.length
      ? await rows(
          `SELECT listingId, inventoryId, sellerId, askingPrice, status FROM listing
           WHERE listingId IN (?) ORDER BY listingId FOR UPDATE`,
          [ids], conn,
        )
      : [];
    validateCart(items);
    items.forEach((item) => validateNotOwnListing(userId, item));

    const total = items.reduce((sum, i) => sum + Number(i.askingPrice), 0);
    const payment = await processPayment(userId, total);
    const confirmNum = await generateConfirmNum(conn);
    const orderId = await createOrder(conn, userId, confirmNum, confirmEmail, ship);

    // Batch the transaction writes instead of issuing one listing/order-item query per cart item.
    const listingIds = items.map((item) => item.listingId);
    const inventoryIds = [...new Set(items.map((item) => item.inventoryId))];
    const orderItemParams = items.flatMap((item) => [orderId, item.listingId, Number(item.askingPrice)]);
    const orderItemPlaceholders = items.map(() => "(?, ?, ?)").join(", ");

    await exec(
      `INSERT INTO orderItem (orderId, listingId, salePrice) VALUES ${orderItemPlaceholders}`,
      orderItemParams,
      conn,
    );
    await exec("UPDATE listing SET status = 'sold' WHERE listingId IN (?)", [listingIds], conn);
    await exec("UPDATE watchInventory SET userId = ? WHERE inventoryId IN (?)", [userId, inventoryIds], conn);
    await exec("DELETE FROM cartItem WHERE listingId IN (?)", [listingIds], conn); // from every cart
    return { orderId, confirmNum, total, paymentId: payment.paymentId, items };
  });

  // after commit: side effects that must not run if the transaction rolled back
  for (const item of result.items) await payoutSeller(item.sellerId, Number(item.askingPrice), item.listingId);
  await sendConfirmationEmail(confirmEmail, result.confirmNum, result.total);
  return { orderId: result.orderId, confirmNum: result.confirmNum, total: result.total, paymentId: result.paymentId };
}

/**
 * Atomic cancel. Returns each watch to its seller and puts it back on sale.
 * orderItem.listingId is UNIQUE (a listing sells once), so the sold listing is closed as 'removed'
 * and an identical new 'active' listing is opened; the order keeps its history.
 */
export async function cancelOrder(userId: number, orderId: number) {
  const order = await withTransaction(async (conn) => {
    const order = await one("SELECT * FROM orders WHERE orderId = ? FOR UPDATE", [orderId], conn);
    if (!order || order.userId !== userId) fail(404, "Order not found.");
    if (order!.status !== "placed") fail(409, "This order is already cancelled.");
    const items = await rows(
      `SELECT l.listingId, l.inventoryId, l.sellerId, l.askingPrice, wi.userId AS ownerId
       FROM orderItem oi JOIN listing l ON l.listingId = oi.listingId
       JOIN watchInventory wi ON wi.inventoryId = l.inventoryId
       WHERE oi.orderId = ? FOR UPDATE`,
      [orderId], conn,
    );
    for (const item of items) {
      if (item.ownerId !== userId) fail(409, "A watch from this order has already changed hands, so it can't be cancelled.");
      if (await one("SELECT 1 FROM listing WHERE inventoryId = ? AND status = 'active'", [item.inventoryId], conn))
        fail(409, "You've relisted a watch from this order. Unlist it before cancelling.");
      await transferInventoryOwnership(conn, item.inventoryId, item.sellerId);
      await exec("UPDATE listing SET status = 'removed' WHERE listingId = ?", [item.listingId], conn);
      await exec("INSERT INTO listing (inventoryId, sellerId, askingPrice, status) VALUES (?, ?, ?, 'active')",
        [item.inventoryId, item.sellerId, item.askingPrice], conn);
    }
    await updateOrderStatus(conn, orderId, "cancelled");
    return { confirmEmail: order!.confirmEmail as string, confirmNum: order!.confirmNum as number, total: items.reduce((s, i) => s + Number(i.askingPrice), 0) };
  });
  console.log(`[simulated refund] order ${orderId} refunded $${order.total.toFixed(2)}`);
  await sendConfirmationEmail(order.confirmEmail, order.confirmNum, order.total, "cancelled");
  return { orderId, status: "cancelled" };
}
