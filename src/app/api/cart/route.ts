import { handle, body, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { getCartItems } from "@/server/modules/retrieval";
import { addToCart } from "@/server/modules/modification";
import { clearCart, removeFromWishlist } from "@/server/modules/deletion";

export const GET = handle(async () => ({ items: await getCartItems((await requireApiUser()).userId) }));

export const POST = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  const data = await body(req);
  const listingId = id(data.listingId, "listing");
  await addToCart(userId, listingId);
  if (data.fromWishlist) await removeFromWishlist(userId, listingId); // "Move to cart"
  return { message: "Added to cart." };
});

export const DELETE = handle(async () => {
  await clearCart((await requireApiUser()).userId);
});
