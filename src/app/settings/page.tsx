import JsonForm from "@/components/JsonForm";
import Field from "@/components/Field";
import DeleteAccount from "@/components/DeleteAccount";
import { requireUser } from "@/server/modules/auth";
import { getUser } from "@/server/modules/retrieval";

export const metadata = { title: "Account settings" };

export default async function Settings() {
  const session = await requireUser("/settings");
  const u = (await getUser(session.userId))!;
  const section = "card";
  return (
    <div className="container-x max-w-3xl space-y-6 py-10">
      <div><p className="eyebrow">Account</p><h1 className="h1">Settings</h1></div>

      <section className={section}>
        <h2 className="h2 mb-4 text-xl">Display name</h2>
        <JsonForm url="/api/account" method="PATCH" extra={{ action: "displayName" }} submitLabel="Save name" className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1"><Field label="Shown to buyers and sellers" name="displayName" defaultValue={u.displayName} required minLength={2} maxLength={25} /></div>
        </JsonForm>
      </section>

      <section className={section}>
        <h2 className="h2 mb-4 text-xl">Email</h2>
        <JsonForm url="/api/account" method="PATCH" extra={{ action: "email" }} submitLabel="Update email">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" name="email" type="email" defaultValue={u.email} required />
            <Field label="Current password" name="password" type="password" required autoComplete="current-password" />
          </div>
        </JsonForm>
      </section>

      <section className={section}>
        <h2 className="h2 mb-4 text-xl">Shipping &amp; billing address</h2>
        <JsonForm url="/api/account" method="PATCH" extra={{ action: "address" }} submitLabel="Save address">
          <Field label="Street" name="street" defaultValue={u.street ?? ""} maxLength={255} autoComplete="street-address" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City" name="city" defaultValue={u.city ?? ""} maxLength={100} autoComplete="address-level2" />
            <Field label="State / province" name="province" defaultValue={u.province ?? ""} maxLength={100} autoComplete="address-level1" />
            <Field label="ZIP / postal code" name="zip" defaultValue={u.zip ?? ""} maxLength={10} pattern="[A-Za-z0-9 \-]{3,10}" autoComplete="postal-code" />
            <Field label="Country" name="country" defaultValue={u.country ?? ""} maxLength={100} autoComplete="country-name" />
          </div>
        </JsonForm>
      </section>

      <section className={section}>
        <h2 className="h2 mb-1 text-xl">Payout account</h2>
        <p className="mb-4 text-sm text-ink/70">
          {u.hasBankId ? "A bank ID is on file. For your security it is never shown again." : "No bank ID on file yet."} Payouts are simulated in this preview.
        </p>
        <JsonForm url="/api/account" method="PATCH" extra={{ action: "bankId" }} submitLabel="Save bank ID" resetOnSuccess className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1"><Field label="Bank ID (6–18 digits)" name="bankId" inputMode="numeric" pattern="\d{6,18}" required autoComplete="off" /></div>
        </JsonForm>
      </section>

      <section className={section}>
        <h2 className="h2 mb-4 text-xl">Password</h2>
        <JsonForm url="/api/account" method="PATCH" extra={{ action: "password" }} submitLabel="Change password" resetOnSuccess>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" name="currentPassword" type="password" required autoComplete="current-password" />
            <Field label="New password" name="newPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
          </div>
        </JsonForm>
      </section>

      <section className="card border-rust/30">
        <h2 className="h2 mb-2 text-xl text-rust">Danger zone</h2>
        <DeleteAccount />
      </section>
    </div>
  );
}
