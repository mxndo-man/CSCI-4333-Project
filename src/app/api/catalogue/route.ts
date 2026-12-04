import { handle } from "@/server/http";
import { searchWatchTypes } from "@/server/modules/marketplace";

export const GET = handle(async (req: Request) => {
  const p = new URL(req.url).searchParams;
  return { watchTypes: await searchWatchTypes(p.get("q") ?? "", p.get("complicationId") ?? undefined) };
});
