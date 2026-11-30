import Link from "next/link";
import ActionButton from "@/components/ActionButton";
import Empty from "@/components/Empty";
import WatchFace from "@/components/WatchFace";
import { requireUser } from "@/server/modules/auth";
import { getCartItems } from "@/server/modules/retrieval";
import { money } from "@/lib/format";

export const metadata = { title: "Cart" };

export default async function Cart() {
  const user = await requireUser("/cart");
  const items = await getCartItems(user.userId);
  const total = items.reduce((s, i) => s + Number(i.askingPrice), 0);
  return (
    <div className="container-x py-10">
      <p className="eyebrow">Shopping</p>
      <h1 className="h1">Your cart</h1>
      {items.length === 0 ? <div className="mt-8"><Empty title="Your cart is empty." href="/marketplace" cta="Browse the marketplace" /></div> : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <ul className="space-y-4">
            {items.map((l) => (
              <li key={l.listingId} className="card flex items-center gap-4">
                <WatchFace brand={l.brandName} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link className="link font-serif text-lg" href={`/listings/${l.listingId}`}>{l.brandName} {l.model}</Link>
                  <p className="text-xs text-ink/60">{l.watchCondition} · sold by {l.sellerName}</p>
                </div>
                <span className="font-semibold">{money(l.askingPrice)}</span>
                <ActionButton url={`/api/cart/${l.listingId}`} method="DELETE" label="Remove" className="btn-ghost min-h-8 px-3 text-xs" />
              </li>
            ))}
          </ul>
          <aside className="card h-fit space-y-4">
            <div className="flex justify-between text-sm"><span>Items</span><span>{items.length}</span></div>
            <div className="flex justify-between text-sm"><span>Shipping</span><span>Free</span></div>
            <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold"><span>Total</span><span>{money(total)}</span></div>
            <Link href="/checkout" className="btn-primary w-full">Checkout</Link>
            <ActionButton url="/api/cart" method="DELETE" label="Clear cart" className="btn-ghost w-full" confirm="Remove everything from your cart?" />
          </aside>
        </div>
      )}
    </div>
  );
}
