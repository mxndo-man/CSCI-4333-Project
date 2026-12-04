import { handle, body, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { getActiveListings } from "@/server/modules/marketplace";
import { addListing } from "@/server/modules/modification";

export const GET = handle(async (req: Request) => ({
  listings: await getActiveListings(Object.fromEntries(new URL(req.url).searchParams)),
}));

export const POST = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  const data = await body(req);
  return { listingId: await addListing(userId, id(data.inventoryId, "watch"), data.askingPrice) };
});
