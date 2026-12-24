import type { ComparisonDefinition } from "@superbase/shared";
import { assertReadOnlySelect } from "../gateway/guard.js";

const TABLE = /^[A-Za-z_][A-Za-z0-9_$-]*(\.[A-Za-z_][A-Za-z0-9_$-]*){1,2}$/;
const COLUMN = /^[A-Za-z_][A-Za-z0-9_$]*$/;

function badRequest(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 400 });
}

/** Both sides must be tables, or both custom SELECTs. */
export function checkDefinition(input: ComparisonDefinition): ComparisonDefinition {
  const custom = Boolean(input.sourceRef.query?.trim() || input.targetRef.query?.trim());
  const ref = (side: ComparisonDefinition["sourceRef"], label: string) => {
    if (custom) {
      if (!side.query?.trim()) throw badRequest(`Give custom SQL for both sides (${label} is empty)`);
      return { query: assertReadOnlySelect(side.query) };
    }
    const table = side.table?.trim() ?? "";
    if (!TABLE.test(table)) throw badRequest(`${label} table must look like schema.table`);
    return { table };
  };
  const names = (list: string[]) =>
    list.map((name) => {
      if (!COLUMN.test(name)) throw badRequest(`Invalid column name: ${name}`);
      return name;
    });
  if (input.keys.length === 0) throw badRequest("Name at least one key column");
  return {
    sourceRef: ref(input.sourceRef, "Source"),
    targetRef: ref(input.targetRef, "Target"),
    keys: names(input.keys),
    fields: names(input.fields),
  };
}
