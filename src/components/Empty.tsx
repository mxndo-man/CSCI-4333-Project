import Link from "next/link";

export default function Empty({ title, href, cta }: { title: string; href?: string; cta?: string }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-12 text-center">
      <p className="font-serif text-xl">{title}</p>
      {href && <Link className="btn-accent" href={href}>{cta}</Link>}
    </div>
  );
}
