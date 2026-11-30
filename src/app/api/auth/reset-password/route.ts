import { handle, body } from "@/server/http";
import { requestPasswordReset, resetPassword } from "@/server/modules/auth";

// {email} -> issues a reset link (simulated email); {token, password} -> sets the new password.
export const POST = handle(async (req: Request) => {
  const data = await body(req);
  if (data.token) {
    await resetPassword(data.token, data.password);
    return { message: "Password updated. You can log in now." };
  }
  const link = await requestPasswordReset(data.email);
  // No mail server: the "email" goes to the server log. Only local dev shows it on the page,
  // because on a public deploy that would let anyone reset anyone's password.
  const previewLink = process.env.NODE_ENV === "production" ? null : link;
  return { message: "If that email is registered, a reset link has been sent.", previewLink };
});
