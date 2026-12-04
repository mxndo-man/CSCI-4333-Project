import ListingCard from "@/components/ListingCard";
import Empty from "@/components/Empty";
import { getActiveListings, type ListingFilters } from "@/server/modules/marketplace";
import { getBrands, getMovements } from "@/server/modules/retrieval";
import { CONDITIONS } from "@/server/modules/validation";
import { movementLabel } from "@/lib/format";

export const metadata = { title: "Marketplace" };

type SP = Promise<Record<string, string | undefined>>;

export default async function Marketplace({ searchParams }: { searchParams: SP }) {
  const f = (await searchParams) as ListingFilters;
  const [listings, brands, movements] = await Promise.all([getActiveListings(f), getBrands(), getMovements()]);

  return (
    <div className="container-x py-10">
      <p className="eyebrow">Active listings</p>
      <h1 className="h1">Marketplace</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Plain GET form: filters live in the URL, so results are shareable and work without JS. */}
        <form className="card h-fit space-y-4" method="get" aria-label="Filter listings">
          <label className="block"><span className="label">Search</span>
            <input className="input" name="q" defaultValue={f.q} placeholder="Brand or model" /></label>
          <label className="block"><span className="label">Brand</span>
            <select className="input" name="brandId" defaultValue={f.brandId ?? ""}>
              <option value="">All brands</option>
              {brands.map((b) => <option key={b.brandId} value={b.brandId}>{b.brandName}</option>)}
            </select></label>
          <label className="block"><span className="label">Movement</span>
            <select className="input" name="movementId" defaultValue={f.movementId ?? ""}>
              <option value="">All movements</option>
              {movements.map((m) => <option key={m.movementId} value={m.movementId}>{movementLabel(m)}</option>)}
            </select></label>
          <label className="block"><span className="label">Condition</span>
            <select className="input" name="condition" defaultValue={f.condition ?? ""}>
              <option value="">Any condition</option>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select></label>
          <fieldset><legend className="label">Price (USD)</legend>
            <div className="flex gap-2">
              <input className="input" name="minPrice" type="number" min="0" step="1" placeholder="Min" defaultValue={f.minPrice} aria-label="Minimum price" />
              <input className="input" name="maxPrice" type="number" min="0" step="1" placeholder="Max" defaultValue={f.maxPrice} aria-label="Maximum price" />
            </div></fieldset>
          <fieldset><legend className="label">Case size (mm)</legend>
            <div className="flex gap-2">
              <input className="input" name="minCase" type="number" min="20" max="60" step="0.5" placeholder="Min" defaultValue={f.minCase} aria-label="Minimum case size" />
              <input className="input" name="maxCase" type="number" min="20" max="60" step="0.5" placeholder="Max" defaultValue={f.maxCase} aria-label="Maximum case size" />
            </div></fieldset>
          <label className="block"><span className="label">Sort by</span>
            <select className="input" name="sort" defaultValue={f.sort ?? "newest"}>
              <option value="newest">Newest first</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="case_asc">Case size: small to large</option>
              <option value="year_desc">Production year: newest</option>
            </select></label>
          <div className="flex gap-2">
            <button className="btn-primary flex-1">Apply</button>
            <a href="/marketplace" className="btn-ghost">Reset</a>
          </div>
        </form>

        <section aria-live="polite">
          <p className="mb-4 text-sm text-ink/60">{listings.length} watch{listings.length === 1 ? "" : "es"} for sale</p>
          {listings.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{listings.map((l) => <ListingCard key={l.listingId} l={l} />)}</div>
          ) : <Empty title="No listings match those filters." href="/marketplace" cta="Clear filters" />}
        </section>
      </div>
    </div>
  );
}
