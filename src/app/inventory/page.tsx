import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import Empty from "@/components/Empty";
import JsonForm from "@/components/JsonForm";
import WatchFace from "@/components/WatchFace";
import { requireUser } from "@/server/modules/auth";
import { getInventory } from "@/server/modules/retrieval";
import { CONDITIONS } from "@/server/modules/validation";
import { money } from "@/lib/format";

export const metadata = { title: "My watches" };

export default async function Inventory() {
  const user = await requireUser("/inventory");
  const items = await getInventory(user.userId);
  return (
    <div className="container-x py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Inventory</p><h1 className="h1">My watches</h1></div>
        <Link href="/inventory/add" className="btn-accent">+ Register a watch</Link>
      </div>
      <div className="mt-8 space-y-4">
        {items.length === 0 && <Empty title="You haven't registered any watches yet." href="/inventory/add" cta="Register your first watch" />}
        {items.map((w) => (
          <article key={w.inventoryId} className="card flex flex-col gap-4 md:flex-row md:items-center">
            <WatchFace brand={w.brandName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{w.brandName}</p>
              <h2 className="font-serif text-lg"><Link className="link" href={`/catalogue/${w.watchId}`}>{w.model}</Link></h2>
              <p className="text-xs text-ink/60">Serial {w.serialNum}{w.yearOfProd ? ` · made ${w.yearOfProd}` : ""} · {w.watchCondition}</p>
            </div>
            {w.activeListingId ? (
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="badge bg-lime/60">Listed at {money(w.activePrice)}</span>
                <Link href="/my-listings" className="btn-ghost">Manage listing</Link>
              </div>
            ) : (
              <div className="flex flex-wrap items-start gap-3">
                <JsonForm url={`/api/inventory/${w.inventoryId}`} method="PATCH" submitLabel="Update" submitClass="btn-ghost" className="flex items-start gap-2">
                  <select name="watchCondition" defaultValue={w.watchCondition} className="input w-36" aria-label={`Condition of ${w.model}`}>
                    {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </JsonForm>
                <Link href={`/listings/create?inventoryId=${w.inventoryId}`} className="btn-primary">Sell</Link>
                <ActionButton url={`/api/inventory/${w.inventoryId}`} method="DELETE" label="Remove" className="btn-danger"
                  confirm={`Remove ${w.brandName} ${w.model} (${w.serialNum}) from your inventory?`} />
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
