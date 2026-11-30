import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import Empty from "@/components/Empty";
import JsonForm from "@/components/JsonForm";
import StatusBadge from "@/components/StatusBadge";
import { requireUser } from "@/server/modules/auth";
import { getListingsBySeller } from "@/server/modules/retrieval";
import { date, money } from "@/lib/format";

export const metadata = { title: "My listings" };

export default async function MyListings() {
  const user = await requireUser("/my-listings");
  const listings = await getListingsBySeller(user.userId);
  return (
    <div className="container-x py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Selling</p><h1 className="h1">My listings</h1></div>
        <Link href="/listings/create" className="btn-accent">+ New listing</Link>
      </div>
      <div className="mt-8 space-y-4">
        {listings.length === 0 && <Empty title="You haven't listed anything yet." href="/listings/create" cta="Create a listing" />}
        {listings.map((l) => (
          <article key={l.listingId} className="card flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2"><StatusBadge status={l.status} /><span className="text-xs text-ink/60">#{l.listingId} · listed {date(l.listedAt)}</span></div>
              <h2 className="mt-1 font-serif text-lg"><Link className="link" href={`/listings/${l.listingId}`}>{l.brandName} {l.model}</Link></h2>
              <p className="text-sm">{money(l.askingPrice)} · {l.watchCondition}</p>
            </div>
            <div className="flex flex-wrap items-start gap-3">
              {l.status === "active" && (<>
                <JsonForm url={`/api/listings/${l.listingId}`} method="PATCH" submitLabel="Update price" submitClass="btn-ghost" className="flex items-start gap-2">
                  <input name="askingPrice" type="number" min="1" max="99999999" step="0.01" required defaultValue={l.askingPrice}
                    className="input w-32" aria-label={`New price for listing ${l.listingId}`} />
                </JsonForm>
                <ActionButton url={`/api/listings/${l.listingId}`} method="PATCH" body={{ action: "unlist" }} label="Unlist" />
              </>)}
              {l.status !== "sold" && !l.hasSale && (
                <ActionButton url={`/api/listings/${l.listingId}`} method="DELETE" label="Delete" className="btn-danger"
                  confirm={`Permanently delete listing #${l.listingId}? It will also be removed from shoppers' carts and wishlists.`} />
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
