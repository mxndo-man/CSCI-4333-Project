import { handle, body } from "@/server/http";
import { requireApiUser, rateLimit } from "@/server/modules/auth";
import { getOrders } from "@/server/modules/retrieval";
import { placeOrder } from "@/server/modules/marketplace";

export const GET = handle(async () => ({ orders: await getOrders((await requireApiUser()).userId) }));

export const POST = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  rateLimit(`order:${userId}`, 10, 60_000);
  return placeOrder(userId, await body(req));
});
