import Link from "next/link";
import { redirect } from "next/navigation";
import JsonForm from "@/components/JsonForm";
import Field from "@/components/Field";
import { getSessionUser } from "@/server/modules/auth";

export const metadata = { title: "Log in" };

// Only same-site relative paths, so ?next= can't be used as an open redirect.
const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/inventory");

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getSessionUser()) redirect(next);
  return (
    <div className="container-x max-w-md py-14">
      <h1 className="h1">Welcome back</h1>
      <p className="mt-2 text-sm text-ink/70">New to Chronos? <Link className="link" href="/register">Create an account</Link></p>
      <div className="card mt-6">
        <JsonForm url="/api/auth/login" submitLabel="Log in" redirectTo={next}>
          <Field label="Email" name="email" type="email" required autoComplete="email" />
          <Field label="Password" name="password" type="password" required autoComplete="current-password" />
        </JsonForm>
        <Link href="/reset-password" className="link mt-4 inline-block text-sm">Forgot your password?</Link>
      </div>
    </div>
  );
}
