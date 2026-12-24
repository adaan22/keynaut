/** One record value: redaction bar when missing or withheld, highlighter when it differs. */
export default function Value({ value, differs }: { value: string | null | undefined; differs?: boolean }) {
  if (value === undefined) return <span className="redact font-mono">missing</span>;
  if (value === null) return <span className="text-mute">null</span>;
  // Digests and masks stand for values the worker did not send.
  if (value.startsWith("#") || value === "••••") return <span className="redact font-mono">{value}</span>;
  return <span className={differs ? "hl font-mono" : "font-mono"}>{value}</span>;
}

export function SeverityBadge({ severity }: { severity: string }) {
  const tone = severity === "CRITICAL" ? "bg-coral text-ink" : severity === "HIGH" ? "bg-brand text-white" : "bg-brand-soft text-ink";
  return <span className={`badge ${tone}`}>{severity}</span>;
}
