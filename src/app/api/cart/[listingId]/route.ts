import { handle, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { removeFromCart } from "@/server/modules/deletion";

export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ listingId: string }> }) => {
  const { userId } = await requireApiUser();
  await removeFromCart(userId, id((await params).listingId, "listing"));
});
