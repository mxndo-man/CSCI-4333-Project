import Link from "next/link";
import { notFound } from "next/navigation";
import ListingCard from "@/components/ListingCard";
import Specs from "@/components/Specs";
import WatchFace from "@/components/WatchFace";
import { getWatchTypeDetails } from "@/server/modules/retrieval";
import { getActiveListings } from "@/server/modules/marketplace";
import { getSessionUser } from "@/server/modules/auth";

export default async function WatchDetails({ params }: { params: Promise<{ id: string }> }) {
  const watchId = Number((await params).id);
  const w = Number.isInteger(watchId) ? await getWatchTypeDetails(watchId) : null;
  if (!w) notFound();
  const [listings, user] = await Promise.all([getActiveListings({ watchId: String(watchId), sort: "price_asc" }), getSessionUser()]);

  return (
    <div className="container-x py-10">
      <Link href="/catalogue" className="link text-sm">← Back to catalogue</Link>
      <div className="mt-6 grid gap-10 md:grid-cols-[auto_1fr]">
        <WatchFace brand={w.brandName} size="lg" />
        <div>
          <p className="eyebrow">{w.brandName}{w.foundedYear ? ` · est. ${w.foundedYear}` : ""}</p>
          <h1 className="h1">{w.model}</h1>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="card"><h2 className="h2 mb-2 text-xl">Specifications</h2><Specs w={w} /></section>
            <section className="card">
              <h2 className="h2 mb-3 text-xl">Complications</h2>
              {w.complications.length ? (
                <ul className="flex flex-wrap gap-2">
                  {w.complications.map((c: any) => <li key={c.complicationId} className="badge bg-paper px-3 py-1 text-sm">{c.complicationName}</li>)}
                </ul>
              ) : <p className="text-sm text-ink/60">Time only — no complications.</p>}
              {user && <Link href={`/inventory/add?watchId=${w.watchId}`} className="btn-ghost mt-6">I own this model — add to my watches</Link>}
            </section>
          </div>
        </div>
      </div>
      <h2 className="h2 mt-12 mb-4">For sale now</h2>
      {listings.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{listings.map((l) => <ListingCard key={l.listingId} l={l} />)}</div>
        : <p className="text-sm text-ink/60">No active listings for this model.</p>}
    </div>
  );
}
