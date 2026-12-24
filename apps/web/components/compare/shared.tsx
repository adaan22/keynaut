import type { MismatchKind } from "@superbase/shared";

export const KINDS: Record<MismatchKind, string> = {
  missing_in_target: "Missing in target",
  missing_in_source: "Only in target",
  different: "Values differ",
};

export const SELECT_CLASS = "h-9 w-full rounded-md border border-input bg-white px-3 text-sm";

export const INTERVALS: Array<{ value: string; label: string }> = [
  { value: "", label: "Only when I press Run" },
  { value: "5", label: "Every 5 minutes" },
  { value: "15", label: "Every 15 minutes" },
  { value: "60", label: "Every hour" },
  { value: "1440", label: "Every day" },
];

export function IntervalSelect({ id, value }: { id: string; value?: number | null }) {
  return (
    <select id={id} name="intervalMinutes" defaultValue={value ? String(value) : ""} className={SELECT_CLASS}>
      {INTERVALS.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

export function readSchedule(data: FormData) {
  const interval = String(data.get("intervalMinutes") ?? "");
  return {
    intervalMinutes: interval ? Number(interval) : null,
    graceMinutes: Number(data.get("graceMinutes") ?? 0),
    changeColumn: String(data.get("changeColumn") ?? "").trim() || null,
    fullEveryHours: Number(data.get("fullEveryHours") || 24),
  };
}
