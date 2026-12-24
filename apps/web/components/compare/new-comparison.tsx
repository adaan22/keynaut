"use client";

import type { Comparison, DataSource } from "@superbase/shared";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { IntervalSelect, readSchedule, SELECT_CLASS } from "./shared";
import { findTable, TableSide, type Choice } from "./table-side";

type Side = "source" | "middle" | "target";

const LABEL: Record<Side, string> = { source: "Source (truth)", middle: "Middle step", target: "Target" };

const list = (value: FormDataEntryValue | null) =>
  String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function NewComparison({
  sources,
  busy,
  onCreated,
  onError,
}: {
  sources: DataSource[];
  busy: boolean;
  onCreated: (comparison: Comparison) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [custom, setCustom] = useState(false);
  const [threeWay, setThreeWay] = useState(false);
  const [choices, setChoices] = useState<Partial<Record<Side, Choice>>>({});
  // null means "not touched yet", so the suggestion from the chosen tables applies.
  const [pickedKeys, setPickedKeys] = useState<string[] | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const sides: Side[] = threeWay ? ["source", "middle", "target"] : ["source", "target"];
  const choice = (side: Side): Choice => choices[side] ?? { sourceId: sources[0]?.id ?? "", table: "" };

  const chosen = custom ? [] : sides.map((side) => findTable(sources, choice(side)));
  const ready = chosen.length > 0 && chosen.every((table) => table !== undefined);
  const lower = (name: string) => name.toLowerCase();
  // Columns every side has, matched without regard to case.
  const shared = ready
    ? chosen[0]!.columns.filter((column) =>
        chosen.every((table) => table!.columns.some((other) => lower(other.name) === lower(column.name))),
      )
    : [];
  const keys = pickedKeys ?? (ready ? chosen[0]!.primaryKey.filter((key) => shared.some((c) => c.name === key)) : []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const ref = (side: Side) =>
      custom ? { query: String(data.get(`${side}Ref`) ?? "") } : { table: choice(side).table };
    const changeColumn = String(data.get("changeColumn") ?? "");
    const compared = shared
      .map((column) => column.name)
      .filter((name) => !keys.includes(name) && !skipped.includes(name) && name !== changeColumn);
    if (!custom && keys.length === 0) return onError("Tick at least one key column");
    if (!custom && compared.length === 0) return onError("Tick at least one column to compare");
    try {
      await onCreated(
        await api.createComparison({
          name: String(data.get("name")),
          sourceId: choice("source").sourceId,
          targetId: choice("target").sourceId,
          sourceRef: ref("source"),
          targetRef: ref("target"),
          ...(threeWay ? { middleId: choice("middle").sourceId, middleRef: ref("middle") } : {}),
          keys: custom ? list(data.get("keys")) : keys,
          fields: custom ? list(data.get("fields")) : compared,
          ...readSchedule(data),
        }),
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not save");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New comparison</CardTitle>
        <CardDescription>
          Use custom SQL when names differ. Add a middle step to see which hop loses data.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sources.length === 0 ? (
          <p className="text-sm">
            <Link href="/connections" className="underline">Add a connection</Link> first.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Comparison name</Label>
              <Input id="name" name="name" required placeholder="Orders: app vs warehouse" />
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
                Write custom SQL for each side
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={threeWay} onChange={(e) => setThreeWay(e.target.checked)} />
                Add a middle step (three-way)
              </label>
            </div>
            <div className={`grid gap-5 ${threeWay ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {sides.map((side) => (
                <TableSide
                  key={side}
                  side={side}
                  label={LABEL[side]}
                  sources={sources}
                  value={choice(side)}
                  custom={custom}
                  onChange={(value) => {
                    setChoices((current) => ({ ...current, [side]: value }));
                    setPickedKeys(null);
                    setSkipped([]);
                  }}
                />
              ))}
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              {custom ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="keys">Key columns</Label>
                    <Input id="keys" name="keys" required placeholder="id" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fields">Columns to compare</Label>
                    <Input id="fields" name="fields" placeholder="Blank means every shared column" />
                  </div>
                </>
              ) : (
                ready && (
                  <>
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">Key columns (what identifies a row)</legend>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                        {shared.map((column) => (
                          <label key={column.name} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={keys.includes(column.name)}
                              onChange={(e) =>
                                setPickedKeys(
                                  e.target.checked ? [...keys, column.name] : keys.filter((k) => k !== column.name),
                                )
                              }
                            />
                            {column.name}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">Columns to compare</legend>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                        {shared
                          .filter((column) => !keys.includes(column.name))
                          .map((column) => (
                            <label key={column.name} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={!skipped.includes(column.name)}
                                onChange={(e) =>
                                  setSkipped((current) =>
                                    e.target.checked
                                      ? current.filter((name) => name !== column.name)
                                      : [...current, column.name],
                                  )
                                }
                              />
                              {column.name}
                            </label>
                          ))}
                      </div>
                    </fieldset>
                  </>
                )
              )}
              <div className="space-y-2">
                <Label htmlFor="changeColumn">"Last updated" column</Label>
                {custom ? (
                  <Input id="changeColumn" name="changeColumn" placeholder="updated_at" />
                ) : (
                  <select id="changeColumn" name="changeColumn" className={SELECT_CLASS}>
                    <option value="">None</option>
                    {shared
                      .filter((column) => column.time)
                      .map((column) => (
                        <option key={column.name} value={column.name}>
                          {column.name}
                        </option>
                      ))}
                  </select>
                )}
                <p className="text-xs text-mute">
                  Runs then read only what changed. Without it, every run reads every row. In BigQuery, partition
                  tables by this column to pay less.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fullEveryHours">Full check every (hours)</Label>
                <Input id="fullEveryHours" name="fullEveryHours" type="number" min={1} defaultValue={24} />
                <p className="text-xs text-mute">Catches deleted rows and edits that did not set that column.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="intervalMinutes">Runs</Label>
                <IntervalSelect id="intervalMinutes" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="graceMinutes">Grace (minutes)</Label>
                <Input id="graceMinutes" name="graceMinutes" type="number" min={0} defaultValue={0} />
                <p className="text-xs text-mute">A mismatch is confirmed only if it lasts this long.</p>
              </div>
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? "Comparing…" : "Save and run"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
