import { handle, body } from "@/server/http";
import { createUser, rateLimit, clientIp } from "@/server/modules/auth";

export const POST = handle(async (req: Request) => {
  rateLimit(`register:${await clientIp()}`, 10, 60 * 60_000);
  return { user: await createUser(await body(req)) };
});
