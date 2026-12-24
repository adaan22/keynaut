"""Thin wrapper over Google's Data Validation Tool.

Reads one JSON request on stdin and writes one JSON response on stdout.
Credentials arrive on stdin so they never appear in the process list.

  {"action": "test",    "source": {...connection}}
  {"action": "compare", "source": {...}, "target": {...}, "sourceRef": {...},
   "targetRef": {...}, "keys": [...], "fields": [...]}

A ref is {"table": "schema.table"} or {"query": "SELECT ..."}.
"""

import contextlib
import json
import logging
import os
import sys
import tempfile

MAX_MISMATCHES = 500


def connection_config(conn, workdir, name):
    """Turn our connection shape into the tool's. Field names match its CLI flags."""
    config = {"source_type": conn["type"], **{k: v for k, v in conn["config"].items() if v not in ("", None)}}
    if "port" in config:
        config["port"] = int(config["port"])
    key_json = config.pop("service_account_key", None)
    if key_json:
        path = os.path.join(workdir, f"{name}.key.json")
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(key_json)
        config["google_service_account_key_path"] = path
    return config


def columns_of(client, ref):
    from data_validation import clients

    if "query" in ref:
        return list(client.sql(ref["query"]).columns)
    schema, table = ref["table"].split(".", 1)
    return list(clients.get_ibis_table(client, schema, table).columns)


def count_rows(client, ref):
    from data_validation import clients

    if "query" in ref:
        return int(client.sql(ref["query"]).count().execute())
    schema, table = ref["table"].split(".", 1)
    return int(clients.get_ibis_table(client, schema, table).count().execute())


def test(request, workdir):
    from data_validation import clients

    with clients.get_data_client_ctx(connection_config(request["source"], workdir, "source"), verify_connection=True):
        pass
    return {"ok": True}


def compare(request, workdir):
    from data_validation import __main__ as dvt_main
    from data_validation import cli_tools, clients
    from data_validation.data_validation import DataValidation

    configs = {side: connection_config(request[side], workdir, side) for side in ("source", "target")}
    for side, config in configs.items():
        with open(os.path.join(workdir, f"{side}.connection.json"), "w", encoding="utf-8") as handle:
            json.dump(config, handle)

    refs = {"source": request["sourceRef"], "target": request["targetRef"]}
    keys = [key.lower() for key in request["keys"]]
    fields = [field.lower() for field in request.get("fields") or []]
    totals = {}
    available = {}
    for side in ("source", "target"):
        with clients.get_data_client_ctx(configs[side]) as client:
            available[side] = [column.lower() for column in columns_of(client, refs[side])]
            totals[side] = count_rows(client, refs[side])

    for side in ("source", "target"):
        missing = [name for name in keys + fields if name not in available[side]]
        if missing:
            raise ValueError(f"The {side} has no column named {', '.join(missing)}")
    if not fields:
        fields = [c for c in available["source"] if c in available["target"] and c not in keys]
    if not fields:
        raise ValueError("The two sides share no columns to compare. Use custom SQL and give columns matching names.")

    if "query" in refs["source"]:
        argv = ["validate", "custom-query", "row", "--source-query", refs["source"]["query"],
                "--target-query", refs["target"]["query"]]
    else:
        argv = ["validate", "row", "--tables-list", f"{refs['source']['table']}={refs['target']['table']}"]
    argv += ["--source-conn", "source", "--target-conn", "target", "--primary-keys", ",".join(keys),
             "--comparison-fields", ",".join(fields), "--filter-status", "fail"]

    sys.argv = ["data-validation", *argv]
    args = cli_tools.get_parsed_args()
    mismatches = {}
    for manager in dvt_main.build_config_managers_from_args(args):
        with DataValidation(manager.config) as validation:
            frame = validation.execute()
        for row in frame.to_dict("records"):
            collect(mismatches, row)

    found = list(mismatches.values())
    counts = {kind: sum(1 for item in found if item["kind"] == kind)
              for kind in ("missing_in_target", "missing_in_source", "different")}
    return {
        "sourceRows": totals["source"],
        "targetRows": totals["target"],
        "comparedFields": fields,
        "counts": counts,
        "mismatches": found[:MAX_MISMATCHES],
        "truncated": len(found) > MAX_MISMATCHES,
    }


def text(value):
    if value is None or value != value:  # NaN
        return None
    return str(value)


def collect(mismatches, row):
    """Fold the tool's one-row-per-field output into one entry per key."""
    key = text(row.get("group_by_columns")) or "{}"
    item = mismatches.setdefault(key, {"key": json.loads(key), "kind": "different", "fields": []})
    source_column = text(row.get("source_column_name"))
    target_column = text(row.get("target_column_name"))
    if target_column is None:
        item["kind"] = "missing_in_target"
    elif source_column is None:
        item["kind"] = "missing_in_source"
    item["fields"].append({
        "name": text(row.get("validation_name")),
        "source": text(row.get("source_agg_value")),
        "target": text(row.get("target_agg_value")),
    })


def main():
    request = json.load(sys.stdin)
    logging.disable(logging.CRITICAL)
    with tempfile.TemporaryDirectory() as workdir:
        os.environ["PSO_DV_CONN_HOME"] = workdir
        try:
            # The tool prints its own tables; keep stdout for our JSON.
            with contextlib.redirect_stdout(sys.stderr):
                result = {"test": test, "compare": compare}[request["action"]](request, workdir)
        except Exception as error:  # reported to the caller, not swallowed
            result = {"error": str(error).split("\n[SQL")[0].split("\n(Background")[0][:600]}
    json.dump(result, sys.stdout)


if __name__ == "__main__":
    main()
