import type { Schedule } from "@superbase/shared";

/** Databases that charge for the work a query does. */
const METERED = ["BigQuery", "Snowflake"];

/** Refuse schedules that would run up a large bill. */
export function checkSchedule(schedule: Schedule, sourceTypes: string[]): Schedule {
  const refuse = (message: string) => Object.assign(new Error(message), { statusCode: 400 });
  if (schedule.changeColumn && !/^[A-Za-z_][A-Za-z0-9_$]*$/.test(schedule.changeColumn)) {
    throw refuse(`Invalid column name: ${schedule.changeColumn}`);
  }
  const metered = sourceTypes.find((type) => METERED.includes(type));
  if (!metered) return schedule;
  if (schedule.fullEveryHours < 24) {
    throw refuse(`${metered} charges for each query, so full checks can run at most once a day`);
  }
  const fastest = schedule.changeColumn ? 60 : 1440;
  if (schedule.intervalMinutes !== null && schedule.intervalMinutes < fastest) {
    throw refuse(
      schedule.changeColumn
        ? `${metered} charges for each query, so runs can be at most hourly`
        : `${metered} charges for each query. Name a "last updated" column to run more than once a day`,
    );
  }
  return schedule;
}

/** Most runs read only changes; a full one is due when the last attempt is old enough. */
export function planRun(input: {
  changeColumn: string | null;
  fullEveryHours: number;
  graceMinutes: number;
  lastFullAt: Date | null;
  lastSuccessAt: Date | null;
  forceFull: boolean;
  overlapMinutes: number;
  now: Date;
}): { mode: "full" } | { mode: "changes"; since: string } {
  const { lastFullAt, now } = input;
  const since = input.lastSuccessAt ?? lastFullAt;
  if (input.forceFull || !input.changeColumn || !lastFullAt || !since) return { mode: "full" };
  // Counted from the attempt, so a failing full check is not retried on every tick.
  if (now.getTime() - lastFullAt.getTime() >= input.fullEveryHours * 3_600_000) return { mode: "full" };
  // Look back further than the last run to allow for slow copies and clock differences.
  const overlap = Math.max(input.overlapMinutes, input.graceMinutes) * 60_000;
  return { mode: "changes", since: new Date(since.getTime() - overlap).toISOString() };
}
