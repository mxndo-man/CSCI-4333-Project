import { handle, body } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { getInventory } from "@/server/modules/retrieval";
import { addWatchInventory } from "@/server/modules/modification";

export const GET = handle(async () => ({ inventory: await getInventory((await requireApiUser()).userId) }));

export const POST = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  return { inventoryId: await addWatchInventory(userId, await body(req)) };
});
