import Link from "next/link";
import { notFound } from "next/navigation";
import ActionButton from "@/components/ActionButton";
import StatusBadge from "@/components/StatusBadge";
import { requireUser } from "@/server/modules/auth";
import { listAdminCatalog } from "@/server/modules/deletion";
import { getWatchTypes } from "@/server/modules/marketplace";
import { movementLabel } from "@/lib/format";

export const metadata = { title: "Admin" };

export default async function Admin() {
  const user = await requireUser("/admin");
  if (user.role !== "admin") notFound(); // APIs re-check with checkAdmin
  const [{ brands, movements, complications, orders }, models] = await Promise.all([listAdminCatalog(), getWatchTypes()]);
  const del = (entity: string, id: number, name: string) => (
    <ActionButton url={`/api/admin/${entity}/${id}`} method="DELETE" label="Delete" className="btn-danger min-h-7 px-3 text-xs" confirm={`Delete ${name}?`} />
  );
  const box = "card overflow-x-auto";
  const row = "flex items-center justify-between gap-3 py-2";

  return (
    <div className="container-x space-y-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Admin</p><h1 className="h1">Catalogue &amp; orders</h1></div>
        <ActionButton url="/api/admin/import" label="Import catalogue (API)" className="btn-accent" doneLabel="Imported ✓" />
      </div>
      <p className="text-sm text-ink/60">Brands and movements still used by a model can&apos;t be deleted; delete the model first.</p>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className={box}><h2 className="h2 mb-2 text-xl">Brands</h2><ul className="divide-y divide-line text-sm">
          {brands.map((b) => <li key={b.brandId} className={row}><span>{b.brandName} <span className="text-ink/50">({b.models})</span></span>{del("brand", b.brandId, b.brandName)}</li>)}
        </ul></section>
        <section className={box}><h2 className="h2 mb-2 text-xl">Movements</h2><ul className="divide-y divide-line text-sm">
          {movements.map((m) => <li key={m.movementId} className={row}><span>{movementLabel(m)} <span className="text-ink/50">({m.models})</span></span>{del("movement", m.movementId, movementLabel(m))}</li>)}
        </ul></section>
        <section className={box}><h2 className="h2 mb-2 text-xl">Complications</h2><ul className="divide-y divide-line text-sm">
          {complications.map((c) => <li key={c.complicationId} className={row}><span>{c.complicationName} <span className="text-ink/50">({c.models})</span></span>{del("complication", c.complicationId, c.complicationName)}</li>)}
        </ul></section>
      </div>
      <section className={box}><h2 className="h2 mb-2 text-xl">Watch models</h2><ul className="divide-y divide-line text-sm">
        {models.map((w) => <li key={w.watchId} className={row}><Link className="link" href={`/catalogue/${w.watchId}`}>{w.brandName} {w.model}</Link>{del("watchType", w.watchId, `${w.brandName} ${w.model}`)}</li>)}
      </ul></section>
      <section className={box}><h2 className="h2 mb-2 text-xl">Recent orders</h2><ul className="divide-y divide-line text-sm">
        {orders.map((o) => (
          <li key={o.orderId} className={row}>
            <span><Link className="link font-mono" href={`/orders/${o.orderId}`}>{String(o.confirmNum)}</Link> · {o.displayName} <StatusBadge status={o.status} /></span>
            {o.status === "cancelled" && del("order", o.orderId, `cancelled order ${o.confirmNum}`)}
          </li>
        ))}
      </ul></section>
    </div>
  );
}
