import { handle, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { cancelOrder } from "@/server/modules/marketplace";

export const POST = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { userId } = await requireApiUser();
  return cancelOrder(userId, id((await params).id));
});
