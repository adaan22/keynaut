import type { ComparisonResult, MismatchKind } from "@superbase/shared";
import { KINDS } from "./shared";

/** One run's mismatches with their values. Values are shown here and never stored. */
export function Results({ name, result, threeWay }: { name: string; result: ComparisonResult; threeWay: boolean }) {
  const total = result.mismatches.length;
  return (
    <section aria-label="Results" className="mb-8 border-2 border-ink bg-white p-5">
      <h2 className="app-title text-2xl">{name}</h2>
      <p className="app-mono mt-1 text-xs text-mute">
        {result.mode === "changes" ? "Changes only: " : ""}
        {result.sourceRows.toLocaleString()} source rows · {result.targetRows.toLocaleString()} target rows ·
        compared {result.comparedFields.join(", ")}
      </p>
      <dl className="mt-4 flex flex-wrap gap-8">
        {(Object.keys(KINDS) as MismatchKind[]).map((kind) => (
          <div key={kind}>
            <dt className="text-sm text-body">{KINDS[kind]}</dt>
            <dd className="app-title text-4xl">{result.counts[kind].toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      {total === 0 ? (
        <p className="mt-4 font-semibold">Everything matches.</p>
      ) : (
        <div className="mt-5 max-h-[30rem] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b-2 border-ink">
              <tr>
                <th className="py-2 pr-4">Key</th>
                <th className="py-2 pr-4">Problem</th>
                {threeWay && <th className="py-2 pr-4">Broke at</th>}
                <th className="py-2">Before → after</th>
              </tr>
            </thead>
            <tbody>
              {result.mismatches.map((item) => (
                <tr key={JSON.stringify(item.key)} className="border-b align-top">
                  <td className="app-mono py-2 pr-4">{Object.values(item.key).join(", ")}</td>
                  <td className="py-2 pr-4">{KINDS[item.kind]}</td>
                  {threeWay && <td className="py-2 pr-4">{hopLabel(item.hop)}</td>}
                  <td className="app-mono py-2">
                    {item.fields.map((field) => (
                      <div key={field.name}>
                        {field.name}: {field.source ?? "—"} → {field.target ?? "—"}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result.truncated && <p className="mt-3 text-sm">Showing the first {total} mismatched rows.</p>}
    </section>
  );
}

export function hopLabel(hop: number | null): string {
  if (hop === 1) return "Source → middle";
  if (hop === 2) return "Middle → target";
  return "—";
}
