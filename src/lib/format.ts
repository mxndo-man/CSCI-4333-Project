const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const money = (n: unknown) => usd.format(Number(n ?? 0));
export const date = (d: unknown) =>
  d ? new Date(d as string).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "—";
export const movementLabel = (w: { moveType?: string; moveSubType?: string | null }) =>
  [w.moveType, w.moveSubType && w.moveSubType !== "Standard" ? w.moveSubType : null].filter(Boolean).join(" · ");
