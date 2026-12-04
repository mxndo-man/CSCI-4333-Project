import { handle, body, fail } from "@/server/http";
import {
  requireApiUser, changePassword, updateEmail, updateDisplayName, updateBillingInfo, updateBankId, logout,
} from "@/server/modules/auth";
import { getUser } from "@/server/modules/retrieval";
import { deleteAccount } from "@/server/modules/deletion";

export const GET = handle(async () => ({ user: await getUser((await requireApiUser()).userId) }));

export const PATCH = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  const data = await body(req);
  switch (data.action) {
    case "displayName": await updateDisplayName(userId, data.displayName); break;
    case "email": await updateEmail(userId, data.email, data.password); break;
    case "password": await changePassword(userId, data.currentPassword, data.newPassword); break;
    case "address": await updateBillingInfo(userId, data); break;
    case "bankId": await updateBankId(userId, data.bankId); break;
    default: fail(400, "Unknown action.");
  }
  return { message: "Saved." };
});

export const DELETE = handle(async (req: Request) => {
  const { userId } = await requireApiUser();
  const result = await deleteAccount(userId, (await body(req)).password);
  await logout();
  return { result };
});
