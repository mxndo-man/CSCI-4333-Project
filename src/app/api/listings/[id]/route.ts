import { handle, body, id, fail } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { getListingDetails } from "@/server/modules/retrieval";
import { unlistWatch, updateAskingPrice } from "@/server/modules/modification";
import { removeListing } from "@/server/modules/deletion";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const listing = await getListingDetails(id((await params).id));
  if (!listing) fail(404, "Listing not found.");
  return { listing };
});

// {askingPrice} updates the price; {action: "unlist"} marks it removed.
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const { userId } = await requireApiUser();
  const listingId = id((await params).id);
  const data = await body(req);
  if (data.action === "unlist") await unlistWatch(userId, listingId);
  else await updateAskingPrice(userId, listingId, data.askingPrice);
  return { message: "Saved." };
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const { userId } = await requireApiUser();
  await removeListing(userId, id((await params).id));
});
