"use client";

import { useRef } from "react";
import JsonForm from "./JsonForm";
import Field from "./Field";

/** Delete-account button with a confirmation modal that re-asks for the password. */
export default function DeleteAccount() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn-danger" onClick={() => dialog.current?.showModal()}>Delete account…</button>
      <dialog ref={dialog} className="m-auto w-[min(28rem,92vw)] rounded-xl p-0 backdrop:bg-ink/60">
        <div className="space-y-4 p-6">
          <h2 className="h2">Delete your account?</h2>
          <p className="text-sm text-ink/70">
            This can&apos;t be undone. Your cart, wishlist, unsold listings and watches are removed. If you have order
            history, your personal details are erased but the order records stay for the other party.
          </p>
          <JsonForm url="/api/account" method="DELETE" submitLabel="Delete permanently" submitClass="btn-danger" redirectTo="/">
            <Field label="Confirm with your password" name="password" type="password" required autoComplete="current-password" />
          </JsonForm>
          <button type="button" className="btn-ghost w-full" onClick={() => dialog.current?.close()}>Cancel</button>
        </div>
      </dialog>
    </>
  );
}
