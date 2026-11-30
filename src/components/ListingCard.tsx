import Link from "next/link";
import WatchFace from "./WatchFace";
import { money, movementLabel } from "@/lib/format";

export default function ListingCard({ l }: { l: Record<string, any> }) {
  return (
    <Link href={`/listings/${l.listingId}`} className="card group flex flex-col gap-4 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-4">
        <WatchFace brand={l.brandName} size="sm" />
        <div className="min-w-0">
          <p className="eyebrow">{l.brandName}</p>
          <h3 className="truncate font-serif text-lg group-hover:underline">{l.model}</h3>
          <p className="text-xs text-ink/60">{movementLabel(l)} · {Number(l.caseSize)} mm</p>
        </div>
      </div>
      <div className="mt-auto flex items-end justify-between">
        <span className="text-xs text-ink/70">{l.watchCondition}{l.yearOfProd ? ` · ${l.yearOfProd}` : ""}</span>
        <span className="text-lg font-semibold">{money(l.askingPrice)}</span>
      </div>
    </Link>
  );
}
