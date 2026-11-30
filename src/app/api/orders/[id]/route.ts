import { handle, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { getOrderDetails } from "@/server/modules/retrieval";

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => ({
  order: await getOrderDetails(id((await params).id), await requireApiUser()),
}));
