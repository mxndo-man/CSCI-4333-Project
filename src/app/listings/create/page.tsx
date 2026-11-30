import Link from "next/link";
import JsonForm from "@/components/JsonForm";
import Field from "@/components/Field";
import Empty from "@/components/Empty";
import { requireUser } from "@/server/modules/auth";
import { getInventory } from "@/server/modules/retrieval";

export const metadata = { title: "Create listing" };

export default async function CreateListing({ searchParams }: { searchParams: Promise<{ inventoryId?: string }> }) {
  const user = await requireUser("/listings/create");
  const [{ inventoryId = "" }, inventory] = await Promise.all([searchParams, getInventory(user.userId)]);
  const unlisted = inventory.filter((w) => !w.activeListingId);
  return (
    <div className="container-x max-w-xl py-10">
      <p className="eyebrow">Selling</p>
      <h1 className="h1">Create a listing</h1>
      {unlisted.length === 0 ? (
        <div className="mt-6"><Empty title="All your watches are already listed (or you have none yet)." href="/inventory/add" cta="Register a watch" /></div>
      ) : (
        <div className="card mt-6">
          <JsonForm url="/api/listings" submitLabel="Publish listing" redirectTo="/listings/:listingId">
            <label className="block"><span className="label">Watch</span>
              <select name="inventoryId" className="input" required defaultValue={inventoryId}>
                <option value="" disabled>Choose one of your watches…</option>
                {unlisted.map((w) => (
                  <option key={w.inventoryId} value={w.inventoryId}>{w.brandName} {w.model} — {w.watchCondition} · #{w.serialNum}</option>
                ))}
              </select></label>
            <Field label="Asking price (USD)" name="askingPrice" type="number" min={1} max={99999999} step="0.01" required />
          </JsonForm>
          <p className="mt-4 text-xs text-ink/60">Don&apos;t see a watch? <Link className="link" href="/inventory/add">Register it first</Link>.</p>
        </div>
      )}
    </div>
  );
}
