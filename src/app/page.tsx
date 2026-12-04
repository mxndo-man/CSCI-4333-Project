import Link from "next/link";
import ListingCard from "@/components/ListingCard";
import WatchFace from "@/components/WatchFace";
import { getActiveListings, getWatchTypes } from "@/server/modules/marketplace";
import { getSessionUser } from "@/server/modules/auth";
import { money, movementLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [recent, models, user] = await Promise.all([getActiveListings({ sort: "newest" }, 6), getWatchTypes(), getSessionUser()]);
  const featured = [...models].sort((a, b) => b.activeListings - a.activeListings).slice(0, 4);

  return (
    <>
      <section className="bg-ink text-white">
        <div className="container-x grid items-center gap-10 py-20 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="eyebrow text-lime">Pre-owned · Authenticated by serial</p>
            <h1 className="mt-4 font-serif text-5xl leading-tight sm:text-6xl">Time, well kept.<br />Time, well <em className="text-lime">traded.</em></h1>
            <p className="mt-5 max-w-lg text-white/75">
              Chronos is a marketplace for collectors, flippers and anyone who has inherited a drawer of watches.
              Browse the reference catalogue, save pieces to your wishlist, and buy or sell in a few clicks.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/marketplace" className="btn-accent">Browse the marketplace</Link>
              {user ? <Link href="/inventory/add" className="btn border border-white/40 text-white hover:bg-white hover:text-ink">Sell a watch</Link>
                : <Link href="/register" className="btn border border-white/40 text-white hover:bg-white hover:text-ink">Create an account</Link>}
            </div>
          </div>
          <div className="hidden justify-center md:flex"><WatchFace brand="C" size="lg" /></div>
        </div>
      </section>

      <section className="container-x py-14">
        <div className="mb-6 flex items-end justify-between">
          <div><p className="eyebrow">Reference catalogue</p><h2 className="h2">Featured models</h2></div>
          <Link href="/catalogue" className="link text-sm">All models →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((w) => (
            <Link key={w.watchId} href={`/catalogue/${w.watchId}`} className="card flex flex-col gap-3 hover:shadow-md">
              <WatchFace brand={w.brandName} size="sm" />
              <div><p className="eyebrow">{w.brandName}</p><h3 className="font-serif text-lg">{w.model}</h3></div>
              <p className="text-xs text-ink/60">{movementLabel(w)} · {Number(w.caseSize)} mm · {w.classification}</p>
              <p className="mt-auto text-sm">{w.activeListings > 0 ? <>{w.activeListings} for sale from <b>{money(w.fromPrice)}</b></> : "None for sale right now"}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-x pb-6">
        <div className="mb-6 flex items-end justify-between">
          <div><p className="eyebrow">Just listed</p><h2 className="h2">Recent listings</h2></div>
          <Link href="/marketplace" className="link text-sm">See all →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recent.map((l) => <ListingCard key={l.listingId} l={l} />)}
        </div>
      </section>
    </>
  );
}
