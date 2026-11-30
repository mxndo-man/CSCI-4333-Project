import { handle, id, fail } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { deleteBrand, deleteComplication, deleteMovement, deleteOrder, deleteWatchType } from "@/server/modules/deletion";

const DELETERS = {
  brand: deleteBrand, movement: deleteMovement, complication: deleteComplication,
  watchType: deleteWatchType, order: deleteOrder,
} as const;

// Every deleter calls checkAdmin itself.
export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ entity: string; id: string }> }) => {
  const { entity, id: raw } = await params;
  const deleter = DELETERS[entity as keyof typeof DELETERS];
  if (!deleter) fail(404, "Unknown entity.");
  await deleter(await requireApiUser(), id(raw));
});
