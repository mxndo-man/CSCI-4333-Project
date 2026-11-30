import Link from "next/link";
import { redirect } from "next/navigation";
import JsonForm from "@/components/JsonForm";
import Field from "@/components/Field";
import { getSessionUser } from "@/server/modules/auth";

export const metadata = { title: "Create account" };

export default async function Register() {
  if (await getSessionUser()) redirect("/inventory");
  return (
    <div className="container-x max-w-md py-14">
      <h1 className="h1">Create an account</h1>
      <p className="mt-2 text-sm text-ink/70">Save watches, sell your own and check out. Already registered? <Link className="link" href="/login">Log in</Link></p>
      <div className="card mt-6">
        <JsonForm url="/api/auth/register" submitLabel="Create account" redirectTo="/inventory">
          <Field label="Display name" name="displayName" required minLength={2} maxLength={25} autoComplete="nickname" />
          <Field label="Email" name="email" type="email" required autoComplete="email" hint="Disposable email providers are not accepted." />
          <Field label="Password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" hint="At least 8 characters." />
        </JsonForm>
      </div>
    </div>
  );
}
