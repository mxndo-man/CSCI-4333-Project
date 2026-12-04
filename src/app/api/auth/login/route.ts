import { handle, body } from "@/server/http";
import { login } from "@/server/modules/auth";

export const POST = handle(async (req: Request) => {
  const { email, password } = await body(req);
  return { user: await login(email, password) };
});
