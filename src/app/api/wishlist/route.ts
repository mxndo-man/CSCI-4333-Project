import { handle, body, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { getWishlist } from "@/server/modules/retrieval";
import { addToWishlist } from "@/server/modules/modification";

export const GET = handle(async () => ({ wishlist: await getWishlist((await requireApiUser()).userId) }));

export const POST = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  await addToWishlist(userId, id((await body(req)).listingId, "listing"));
  return { message: "Saved to wishlist." };
});
