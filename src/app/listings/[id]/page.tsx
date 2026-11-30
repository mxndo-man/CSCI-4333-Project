import Link from "next/link";
import { notFound } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import Specs from "@/components/Specs";
import StatusBadge from "@/components/StatusBadge";
import WatchFace from "@/components/WatchFace";
import { getListingDetails } from "@/server/modules/retrieval";
import { getSessionUser } from "@/server/modules/auth";
import { date, money } from "@/lib/format";

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const listingId = Number((await params).id);
  const [l, user] = await Promise.all([Number.isInteger(listingId) ? getListingDetails(listingId) : null, getSessionUser()]);
  if (!l) notFound();
  const own = user?.userId === l.sellerId;

  return (
    <div className="container-x py-10">
      <Link href="/marketplace" className="link text-sm">← Back to marketplace</Link>
      <div className="mt-6 grid gap-10 md:grid-cols-[1fr_1.2fr]">
        <div className="card grid place-items-center py-16"><WatchFace brand={l.brandName} size="lg" /></div>
        <div>
          <p className="eyebrow">{l.brandName}</p>
          <h1 className="h1">{l.model}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-3xl font-semibold">{money(l.askingPrice)}</span>
            <StatusBadge status={l.status} />
          </div>
          <p className="mt-2 text-sm text-ink/70">
            {l.watchCondition} condition{l.yearOfProd ? ` · made ${l.yearOfProd}` : ""} · sold by <b>{l.sellerName}</b> · listed {date(l.listedAt)}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {l.status !== "active" ? <p className="text-sm text-ink/70">This listing is no longer available.</p>
              : own ? <Link href="/my-listings" className="btn-ghost">This is your listing — manage it</Link>
              : user ? (<>
                  <ActionButton url="/api/cart" body={{ listingId: l.listingId }} label="Add to cart" doneLabel="In your cart ✓" className="btn-primary" />
                  <ActionButton url="/api/wishlist" body={{ listingId: l.listingId }} label="Save to wishlist" doneLabel="Saved ✓" />
                </>)
              : <Link href={`/login?next=/listings/${l.listingId}`} className="btn-primary">Log in to buy or save</Link>}
          </div>

          <section className="card mt-8">
            <h2 className="h2 mb-2 text-xl">Specifications</h2>
            <Specs w={l} />
            <div className="pt-3 text-sm">
              <span className="text-ink/60">Complications: </span>
              {l.complications.length ? l.complications.map((c: any) => c.complicationName).join(", ") : "None (time only)"}
            </div>
            <Link href={`/catalogue/${l.watchId}`} className="link mt-3 inline-block text-sm">View this model in the catalogue →</Link>
          </section>
        </div>
      </div>
    </div>
  );
}
