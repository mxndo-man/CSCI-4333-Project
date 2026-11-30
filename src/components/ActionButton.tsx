"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  url: string;
  method?: "POST" | "PATCH" | "DELETE";
  body?: Record<string, unknown>;
  label: string;
  className?: string;
  confirm?: string;
  redirectTo?: string;
  doneLabel?: string;
};

/** A button that calls one API route, then refreshes (or redirects). Shows API errors inline. */
export default function ActionButton({ url, method = "POST", body, label, className = "btn-ghost", confirm, redirectTo, doneLabel }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function run() {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    setError("");
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.status === 401) return router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
    if (!res?.ok) return setError(data?.error ?? "Request failed.");
    setDone(true);
    if (redirectTo) router.push(redirectTo);
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" className={className} onClick={run} disabled={busy}>
        {busy ? "Working…" : done && doneLabel ? doneLabel : label}
      </button>
      {error && <span role="alert" className="max-w-xs text-xs text-rust">{error}</span>}
    </span>
  );
}
