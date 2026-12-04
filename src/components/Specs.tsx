import { movementLabel } from "@/lib/format";

/** Spec sheet for a watchType row (or a listing row that includes watchType columns). */
export default function Specs({ w }: { w: Record<string, any> }) {
  const rows: [string, unknown][] = [
    ["Brand", `${w.brandName}${w.brandCountry ? ` (${w.brandCountry})` : ""}`],
    ["Model", w.model],
    ["Movement", movementLabel(w)],
    ["Classification", w.classification],
    ["Case size", w.caseSize && `${Number(w.caseSize)} mm`],
    ["Case material", w.caseMaterial],
    ["Band", [w.bandMaterial, w.bandWidth && `${w.bandWidth} mm`].filter(Boolean).join(", ")],
    ["Dial colour", w.dialColour],
  ];
  return (
    <dl className="divide-y divide-line text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5">
          <dt className="text-ink/60">{k}</dt><dd className="text-right font-medium">{(v as string) || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
