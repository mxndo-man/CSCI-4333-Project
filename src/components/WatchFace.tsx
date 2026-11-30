/** Decorative dial used instead of product photos. */
export default function WatchFace({ brand, size = "md" }: { brand: string; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "h-14 w-14 text-xl", md: "h-24 w-24 text-3xl", lg: "h-48 w-48 text-6xl" }[size];
  return (
    <div aria-hidden className={`relative grid shrink-0 place-items-center rounded-full border-4 border-ink bg-gradient-to-br from-paper to-white font-serif text-ink shadow-inner ${dims}`}>
      <span className="absolute inset-1.5 rounded-full border border-dashed border-ink/25" />
      {brand.slice(0, 1)}
    </div>
  );
}
