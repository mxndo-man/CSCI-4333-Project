"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";

type Props = {
  url: string;
  method?: "POST" | "PATCH" | "DELETE";
  /** Fixed fields merged into the body, e.g. { action: "address" }. */
  extra?: Record<string, unknown>;
  submitLabel: string;
  submitClass?: string;
  /** Redirect after success. ":key" is replaced with that field of the JSON response, e.g. "/orders/:orderId". */
  redirectTo?: string;
  resetOnSuccess?: boolean;
  className?: string;
  children: ReactNode;
};

/** Native-validated form that sends its fields as JSON to an API route. */
export default function JsonForm({ url, method = "POST", extra, submitLabel, submitClass = "btn-primary", redirectTo, resetOnSuccess, className = "space-y-4", children }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), ...extra }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.status === 401 && !url.startsWith("/api/auth")) return router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
    if (!res?.ok) return setError(data?.error ?? "Request failed.");
    if (redirectTo) {
      router.push(redirectTo.replace(/:(\w+)/g, (_, k) => encodeURIComponent(String(data?.[k] ?? ""))));
      router.refresh();
      return;
    }
    setMessage(data?.message ?? "Saved.");
    setLink(data?.previewLink ?? "");
    if (resetOnSuccess) form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button className={submitClass} disabled={busy}>{busy ? "Working…" : submitLabel}</button>
        {error && <p role="alert" className="text-sm text-rust">{error}</p>}
        {message && <p role="status" className="text-sm text-moss">{message}</p>}
      </div>
      {link && (
        <p className="rounded-lg bg-lime/40 p-3 text-sm">
          Preview mode — no email is sent. Your reset link: <a className="link break-all" href={link}>{link}</a>
        </p>
      )}
    </form>
  );
}
