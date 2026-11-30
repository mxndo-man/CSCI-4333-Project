const STYLES: Record<string, string> = {
  active: "bg-lime/60 text-ink", placed: "bg-lime/60 text-ink",
  sold: "bg-ink text-white", removed: "bg-paper text-ink/70", cancelled: "bg-rust/15 text-rust",
};

export default function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${STYLES[status] ?? "bg-paper"}`}>{status}</span>;
}
