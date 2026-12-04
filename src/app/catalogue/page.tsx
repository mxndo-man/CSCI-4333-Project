import Link from "next/link";
import Empty from "@/components/Empty";
import { searchWatchTypes } from "@/server/modules/marketplace";
import { getComplications } from "@/server/modules/retrieval";
import { money, movementLabel } from "@/lib/format";

export const metadata = { title: "Watch catalogue" };

export default async function Catalogue({ searchParams }: { searchParams: Promise<{ q?: string; complicationId?: string }> }) {
  const { q = "", complicationId = "" } = await searchParams;
  const [models, complications] = await Promise.all([searchWatchTypes(q, complicationId), getComplications()]);

  return (
    <div className="container-x py-10">
      <p className="eyebrow">Reference</p>
      <h1 className="h1">Watch catalogue</h1>
      <form method="get" className="mt-6 flex flex-col gap-3 sm:flex-row" role="search">
        <input className="input sm:flex-1" name="q" defaultValue={q} placeholder="Search brand, model, material, dial, complication…" aria-label="Search the catalogue" />
        <select className="input sm:w-56" name="complicationId" defaultValue={complicationId} aria-label="Complication">
          <option value="">Any complication</option>
          {complications.map((c) => <option key={c.complicationId} value={c.complicationId}>{c.complicationName}</option>)}
        </select>
        <button className="btn-primary">Search</button>
      </form>

      <p className="mt-6 mb-3 text-sm text-ink/60">{models.length} model{models.length === 1 ? "" : "s"}</p>
      {models.length ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-xs uppercase tracking-wide text-ink/70">
              <tr><th className="p-3">Model</th><th className="p-3">Movement</th><th className="p-3">Case</th><th className="hidden p-3 md:table-cell">Complications</th><th className="p-3">Market</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {models.map((w) => (
                <tr key={w.watchId} className="hover:bg-paper-white">
                  <td className="p-3"><Link href={`/catalogue/${w.watchId}`} className="link"><b>{w.brandName}</b> {w.model}</Link>
                    <div className="text-xs text-ink/60">{w.classification} · {w.dialColour} dial</div></td>
                  <td className="p-3">{movementLabel(w)}</td>
                  <td className="p-3 whitespace-nowrap">{Number(w.caseSize)} mm {w.caseMaterial}</td>
                  <td className="hidden p-3 md:table-cell">{w.complications ?? "—"}</td>
                  <td className="p-3 whitespace-nowrap">{w.activeListings > 0 ? `${w.activeListings} from ${money(w.fromPrice)}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty title="No models match your search." href="/catalogue" cta="Show all models" />}
    </div>
  );
}
