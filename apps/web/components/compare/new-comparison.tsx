"use client";

import type { Comparison, DataSource } from "@superbase/shared";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { IntervalSelect, readSchedule, SELECT_CLASS } from "./shared";

type Side = "source" | "middle" | "target";

const LABEL: Record<Side, string> = { source: "Source (truth)", middle: "Middle step", target: "Target" };
const TABLE: Record<Side, string> = { source: "public.orders", middle: "staging.orders", target: "warehouse.orders" };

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
  const sides: Side[] = threeWay ? ["source", "middle", "target"] : ["source", "target"];

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const ref = (side: Side) => {
      const value = String(data.get(`${side}Ref`) ?? "");
      return custom ? { query: value } : { table: value };
    };
    try {
      await onCreated(
        await api.createComparison({
          name: String(data.get("name")),
          sourceId: String(data.get("sourceId")),
          targetId: String(data.get("targetId")),
          sourceRef: ref("source"),
          targetRef: ref("target"),
          ...(threeWay ? { middleId: String(data.get("middleId")), middleRef: ref("middle") } : {}),
          keys: list(data.get("keys")),
          fields: list(data.get("fields")),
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
                <div key={side} className="space-y-2">
                  <Label htmlFor={`${side}Id`}>{LABEL[side]}</Label>
                  <select id={`${side}Id`} name={`${side}Id`} className={SELECT_CLASS}>
                    {sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {source.name} ({source.type})
                      </option>
                    ))}
                  </select>
                  {custom ? (
                    <Textarea
                      key="query"
                      name={`${side}Ref`}
                      aria-label={`${side} SQL`}
                      required
                      rows={5}
                      className="app-mono"
                      placeholder={`SELECT order_id AS id, amount AS total FROM ${TABLE[side]}`}
                    />
                  ) : (
                    <Input
                      key="table"
                      name={`${side}Ref`}
                      aria-label={`${side} table`}
                      required
                      placeholder={TABLE[side]}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="keys">Key columns</Label>
                <Input id="keys" name="keys" required placeholder="id" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fields">Columns to compare</Label>
                <Input id="fields" name="fields" placeholder="Blank means every shared column" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="changeColumn">"Last updated" column</Label>
                <Input id="changeColumn" name="changeColumn" placeholder="updated_at" />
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
