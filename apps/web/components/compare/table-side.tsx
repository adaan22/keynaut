import type { DataSource, SourceTable } from "@superbase/shared";
import Link from "next/link";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SELECT_CLASS } from "./shared";

export type Choice = { sourceId: string; table: string };

/** One side of a comparison: a connection, then one of its chosen tables or some SQL. */
export function TableSide({
  side,
  label,
  sources,
  value,
  custom,
  onChange,
}: {
  side: string;
  label: string;
  sources: DataSource[];
  value: Choice;
  custom: boolean;
  onChange: (value: Choice) => void;
}) {
  const source = sources.find((item) => item.id === value.sourceId);
  return (
    <div className="space-y-2">
      <Label htmlFor={`${side}Id`}>{label}</Label>
      <select
        id={`${side}Id`}
        value={value.sourceId}
        onChange={(event) => onChange({ sourceId: event.target.value, table: "" })}
        className={SELECT_CLASS}
      >
        {sources.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} ({item.type})
          </option>
        ))}
      </select>
      {custom ? (
        <Textarea name={`${side}Ref`} aria-label={`${side} SQL`} required rows={5} className="app-mono" />
      ) : source && source.tables.length > 0 ? (
        <select
          aria-label={`${side} table`}
          value={value.table}
          required
          onChange={(event) => onChange({ ...value, table: event.target.value })}
          className={SELECT_CLASS}
        >
          <option value="">Pick a table…</option>
          {source.tables.map((item) => (
            <option key={item.table} value={item.table}>
              {item.table}
            </option>
          ))}
        </select>
      ) : (
        <p className="text-sm">
          <Link href={`/connections/${value.sourceId}`} className="underline">
            Choose tables
          </Link>{" "}
          for this connection first.
        </p>
      )}
    </div>
  );
}

export function findTable(sources: DataSource[], choice: Choice): SourceTable | undefined {
  return sources.find((item) => item.id === choice.sourceId)?.tables.find((item) => item.table === choice.table);
}
