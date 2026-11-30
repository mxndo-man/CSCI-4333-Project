import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import Empty from "@/components/Empty";
import StatusBadge from "@/components/StatusBadge";
import WatchFace from "@/components/WatchFace";
import { requireUser } from "@/server/modules/auth";
import { getWishlist } from "@/server/modules/retrieval";
import { date, money } from "@/lib/format";

export const metadata = { title: "Wishlist" };

export default async function Wishlist() {
  const user = await requireUser("/wishlist");
  const items = await getWishlist(user.userId);
  return (
    <div className="container-x py-10">
      <p className="eyebrow">Saved for later</p>
      <h1 className="h1">Wishlist</h1>
      <div className="mt-8 space-y-4">
        {items.length === 0 && <Empty title="Your wishlist is empty." href="/marketplace" cta="Find something you like" />}
        {items.map((l) => (
          <article key={l.listingId} className="card flex flex-col gap-4 sm:flex-row sm:items-center">
            <WatchFace brand={l.brandName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{l.brandName}</p>
              <h2 className="font-serif text-lg"><Link className="link" href={`/listings/${l.listingId}`}>{l.model}</Link></h2>
              <p className="text-sm">{money(l.askingPrice)} · {l.watchCondition} · saved {date(l.addedAt)} {l.status !== "active" && <StatusBadge status={l.status} />}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {l.status === "active" && (
                <ActionButton url="/api/cart" body={{ listingId: l.listingId, fromWishlist: true }} label="Move to cart" className="btn-primary" />
              )}
              <ActionButton url={`/api/wishlist/${l.listingId}`} method="DELETE" label="Remove" className="btn-danger" />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
