"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-x py-16">
      <div className="card text-center">
        <p className="font-serif text-xl">Something went wrong loading this page.</p>
        <p className="mt-2 text-sm text-ink/60">If this keeps happening, check that the database is reachable (/api/health).</p>
        <button className="btn-primary mt-4" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}
