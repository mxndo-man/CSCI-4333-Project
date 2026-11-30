import { handle, body, id } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { unlinkComplicationFromWatch } from "@/server/modules/deletion";

export const DELETE = handle(async (req: Request) => {
  const data = await body(req);
  await unlinkComplicationFromWatch(await requireApiUser(), id(data.watchId), id(data.complicationId));
});
