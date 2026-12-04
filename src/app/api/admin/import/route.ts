import { handle } from "@/server/http";
import { requireApiUser } from "@/server/modules/auth";
import { importWatchCatalog } from "@/server/modules/catalogApi";

export const POST = handle(async () => ({ imported: await importWatchCatalog(await requireApiUser()) }));
