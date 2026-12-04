import { handle, body, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { deleteOrderItem } from "@/server/modules/deletion";

export const DELETE = handle(async (req: Request) => {
  const data = await body(req);
  await deleteOrderItem(await requireApiUser(), id(data.orderId), id(data.listingId));
});
