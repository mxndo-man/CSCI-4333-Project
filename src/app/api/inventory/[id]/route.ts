import { handle, body, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { updateWatchCondition } from "@/server/modules/modification";
import { removeWatchFromInventory } from "@/server/modules/deletion";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const { userId } = await requireApiUser();
  await updateWatchCondition(userId, id((await params).id), (await body(req)).watchCondition);
  return { message: "Condition updated." };
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const { userId } = await requireApiUser();
  await removeWatchFromInventory(userId, id((await params).id));
});
