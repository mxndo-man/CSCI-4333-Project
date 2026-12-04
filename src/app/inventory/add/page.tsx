import JsonForm from "@/components/JsonForm";
import Field from "@/components/Field";
import { requireUser } from "@/server/modules/auth";
import { getWatchTypes } from "@/server/modules/marketplace";
import { CONDITIONS } from "@/server/modules/validation";

export const metadata = { title: "Register a watch" };

export default async function AddWatch({ searchParams }: { searchParams: Promise<{ watchId?: string }> }) {
  await requireUser("/inventory/add");
  const [{ watchId = "" }, models] = await Promise.all([searchParams, getWatchTypes()]);
  return (
    <div className="container-x max-w-xl py-10">
      <p className="eyebrow">Inventory</p>
      <h1 className="h1">Register a watch</h1>
      <p className="mt-2 text-sm text-ink/70">Add a physical watch you own. Serial numbers must be unique across Chronos.</p>
      <div className="card mt-6">
        <JsonForm url="/api/inventory" submitLabel="Add to my watches" redirectTo="/inventory">
          <label className="block"><span className="label">Model</span>
            <select name="watchId" className="input" required defaultValue={watchId}>
              <option value="" disabled>Choose a model…</option>
              {models.map((m) => <option key={m.watchId} value={m.watchId}>{m.brandName} — {m.model}</option>)}
            </select></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Year of production" name="yearOfProd" type="number" min={1800} max={new Date().getFullYear()} placeholder="e.g. 2019" />
            <label className="block"><span className="label">Condition</span>
              <select name="watchCondition" className="input" required defaultValue="">
                <option value="" disabled>Choose…</option>
                {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
              </select></label>
          </div>
          <Field label="Serial number" name="serialNum" required pattern="[A-Za-z0-9\-]{4,50}" maxLength={50} hint="4–50 letters, digits or dashes." />
        </JsonForm>
      </div>
    </div>
  );
}
