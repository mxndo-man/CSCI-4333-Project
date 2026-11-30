import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getSessionUser } from "@/server/modules/auth";
import ActionButton from "@/components/ActionButton";

export const metadata: Metadata = {
  title: { default: "Chronos — Pre-owned watch marketplace", template: "%s · Chronos" },
  description: "Buy, sell and catalogue fine watches. Course project preview — no real payments.",
};

const PUBLIC_LINKS = [["/marketplace", "Marketplace"], ["/catalogue", "Catalogue"]];
const USER_LINKS = [["/inventory", "My watches"], ["/my-listings", "Selling"], ["/wishlist", "Wishlist"], ["/cart", "Cart"], ["/orders", "Orders"]];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const links = [...PUBLIC_LINKS, ...(user ? USER_LINKS : []), ...(user?.role === "admin" ? [["/admin", "Admin"]] : [])];

  const nav = (
    <>
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="py-1 hover:text-lime">{label}</Link>
      ))}
      {user ? (
        <>
          <Link href="/settings" className="py-1 hover:text-lime">{user.displayName}</Link>
          <ActionButton url="/api/auth/logout" label="Log out" redirectTo="/" className="btn min-h-8 border border-white/30 px-4 text-white hover:bg-white hover:text-ink" />
        </>
      ) : (
        <>
          <Link href="/login" className="py-1 hover:text-lime">Log in</Link>
          <Link href="/register" className="btn-accent min-h-8 px-4">Sign up</Link>
        </>
      )}
    </>
  );

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <div className="bg-lime px-4 py-1.5 text-center text-xs font-medium text-ink">
          Preview build for CSCI 4333 — purchases, payments and emails are simulated. No real money changes hands.
        </div>
        <header className="sticky top-0 z-20 bg-ink text-white">
          <div className="container-x flex h-16 items-center justify-between gap-6">
            <Link href="/" className="font-serif text-2xl tracking-wide">Chronos<span className="text-lime">.</span></Link>
            <nav aria-label="Main" className="hidden items-center gap-5 text-sm lg:flex">{nav}</nav>
            <details className="relative lg:hidden">
              <summary className="cursor-pointer list-none rounded-full border border-white/30 px-4 py-1.5 text-sm">Menu</summary>
              <nav aria-label="Main mobile" className="absolute right-0 mt-2 flex w-56 flex-col gap-2 rounded-xl bg-ink p-4 text-sm shadow-xl">{nav}</nav>
            </details>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-line bg-paper">
          <div className="container-x flex flex-col gap-2 py-8 text-sm text-ink/70 sm:flex-row sm:justify-between">
            <span className="font-serif text-lg text-ink">Chronos<span className="text-moss">.</span></span>
            <span>CSCI 4333 · Database Design &amp; Implementation · Team Chronus</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
