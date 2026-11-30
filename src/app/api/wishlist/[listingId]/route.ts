import { handle, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { removeFromWishlist } from "@/server/modules/deletion";

export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ listingId: string }> }) => {
  const { userId } = await requireApiUser();
  await removeFromWishlist(userId, id((await params).listingId, "listing"));
});
