import { handle, id, fail } from "@/server/http";
import { getWatchTypeDetails } from "@/server/modules/retrieval";

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const watch = await getWatchTypeDetails(id((await params).id));
  if (!watch) fail(404, "Watch model not found.");
  return { watch };
});
