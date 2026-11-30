import { handle } from "@/server/http";
import { logout } from "@/server/modules/auth";

export const POST = handle(async () => {
  await logout();
});
