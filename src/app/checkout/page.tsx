import Empty from "@/components/Empty";
import Field from "@/components/Field";
import JsonForm from "@/components/JsonForm";
import { requireUser } from "@/server/modules/auth";
import { getCartItems, getUser } from "@/server/modules/retrieval";
import { money } from "@/lib/format";

export const metadata = { title: "Checkout" };

export default async function Checkout() {
  const session = await requireUser("/checkout");
  const [items, u] = await Promise.all([getCartItems(session.userId), getUser(session.userId)]);
  const total = items.reduce((s, i) => s + Number(i.askingPrice), 0);
  if (!items.length) return <div className="container-x py-10"><Empty title="Your cart is empty." href="/marketplace" cta="Browse the marketplace" /></div>;

  return (
    <div className="container-x py-10">
      <p className="eyebrow">Shopping</p>
      <h1 className="h1">Checkout</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <section className="card">
          <h2 className="h2 mb-4 text-xl">Shipping</h2>
          <JsonForm url="/api/orders" submitLabel={`Place order · ${money(total)}`} redirectTo="/orders/:orderId?placed=1">
            <Field label="Confirmation email" name="confirmEmail" type="email" defaultValue={u?.email} required />
            <Field label="Street" name="shipStreet" defaultValue={u?.street ?? ""} required maxLength={255} autoComplete="street-address" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City" name="shipCity" defaultValue={u?.city ?? ""} required maxLength={100} />
              <Field label="State / province" name="shipProvince" defaultValue={u?.province ?? ""} maxLength={100} />
              <Field label="ZIP / postal code" name="shipZip" defaultValue={u?.zip ?? ""} maxLength={10} />
              <Field label="Country" name="shipCountry" defaultValue={u?.country ?? ""} required maxLength={100} />
            </div>
            <p className="rounded-lg bg-paper p-3 text-xs text-ink/70">
              Preview: payment is simulated — no card is needed and nothing is charged. Placing the order transfers the watches to your inventory.
            </p>
          </JsonForm>
        </section>
        <aside className="card h-fit">
          <h2 className="h2 mb-3 text-xl">Order summary</h2>
          <ul className="divide-y divide-line text-sm">
            {items.map((l) => (
              <li key={l.listingId} className="flex justify-between gap-3 py-2"><span>{l.brandName} {l.model}</span><span>{money(l.askingPrice)}</span></li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-line pt-3 text-lg font-semibold"><span>Total</span><span>{money(total)}</span></div>
        </aside>
      </div>
    </div>
  );
}
