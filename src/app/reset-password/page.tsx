import JsonForm from "@/components/JsonForm";
import Field from "@/components/Field";

export const metadata = { title: "Reset password" };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <div className="container-x max-w-md py-14">
      <h1 className="h1">Reset password</h1>
      <div className="card mt-6">
        {token ? (
          <JsonForm url="/api/auth/reset-password" extra={{ token }} submitLabel="Set new password" redirectTo="/login">
            <Field label="New password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
          </JsonForm>
        ) : (
          <JsonForm url="/api/auth/reset-password" submitLabel="Send reset link">
            <p className="text-sm text-ink/70">Enter your account email and we&apos;ll send a link that is valid for 30 minutes.</p>
            <Field label="Email" name="email" type="email" required autoComplete="email" />
          </JsonForm>
        )}
      </div>
    </div>
  );
}
