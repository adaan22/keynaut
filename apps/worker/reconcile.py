"""Thin wrapper over Google's Data Validation Tool.

Reads one JSON request on stdin and writes one JSON response on stdout.
Credentials arrive on stdin so they never appear in the process list.

  {"action": "test",    "source": {...connection}}
  {"action": "tables",  "source": {...}}                        # what can be picked
  {"action": "columns", "source": {...}, "tables": ["schema.table"]}
  {"action": "compare", "source": {...}, "target": {...}, "sourceRef": {...},
   "targetRef": {...}, "keys": [...], "fields": [...], "maxRows": 1000000,
   "middle": {...}, "middleRef": {...},      # middle is optional
   "changeColumn": "updated_at", "since": "<ISO time>", "recheck": [{key}],   # changes only
   "maxBytesBilled": 1000000000}             # BigQuery: refuse any single query above this

With a middle, the data is checked as source -> middle -> target, and each mismatch
carries the hop (1 or 2) where it first appears.

A ref is {"table": "schema.table"} or {"query": "SELECT ..."}.
"""

import contextlib
import json
import logging
import os
import sys
import tempfile
from urllib.parse import quote_plus

import incremental

MAX_DETAILED = 500  # rows returned with values
MAX_TRACKED = 50_000  # keys returned for history; beyond this nothing is marked resolved

SYSTEM_CA = "/etc/ssl/certs/ca-certificates.crt"


def connection_config(conn, workdir, name):
    """Turn our connection shape into the tool's. Field names match its CLI flags."""
    config = {"source_type": conn["type"], **{k: v for k, v in conn["config"].items() if v not in ("", None)}}
    if "port" in config:
        config["port"] = int(config["port"])
    mode = config.pop("ssl_mode", None)
    ca_file = SYSTEM_CA
    certificate = config.pop("ca_certificate", None)
    if certificate:
        ca_file = os.path.join(workdir, f"{name}.ca.pem")
        with open(ca_file, "w", encoding="utf-8") as handle:
            handle.write(certificate)
    if mode:
        config = secure_url(config, mode, ca_file)
    key_json = config.pop("service_account_key", None)
    if key_json:
        path = os.path.join(workdir, f"{name}.key.json")
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(key_json)
        config["google_service_account_key_path"] = path
    return config


def secure_url(config, mode, ca_file):
    """The tool has no TLS setting, so hand the driver a connection URL that does."""
    auth = f"{quote_plus(config['user'])}:{quote_plus(config['password'])}"
    place = f"{config['host']}:{config['port']}/{quote_plus(config['database'])}"
    if config["source_type"] == "Postgres":
        query = f"sslmode={mode}"
        if mode == "verify-full":
            query += f"&sslrootcert={quote_plus(ca_file)}"
        url = f"postgresql+psycopg2://{auth}@{place}?{query}"
    else:
        query = ""
        if mode != "disable":
            query = f"?ssl_ca={quote_plus(ca_file)}&ssl_verify_cert=true&ssl_verify_identity=true"
        url = f"mysql+pymysql://{auth}@{place}{query}"
    return {**config, "url": url}


def schema_of(client, ref):
    from data_validation import clients

    if "query" in ref:
        return client.sql(ref["query"]).schema()
    schema, table = ref["table"].split(".", 1)
    return clients.get_ibis_table(client, schema, table).schema()


def narrow(request, sides, configs, refs, schemas, keys):
    """Swap each side for a query over the changed and suspect rows. None means do a full run."""
    from data_validation import clients

    since = request["since"]
    built = {side: incremental.Side(configs[side]["source_type"], refs[side], schemas[side], keys,
                                    request["changeColumn"]) for side in sides}
    changed = {}
    for side in sides:
        with clients.get_data_client_ctx(configs[side]) as client:
            sql = built[side].changed_keys_sql(since)
            frame = client.sql(sql).execute()
        changed[side] = {tuple(str(value) for value in row) for row in frame.itertuples(index=False, name=None)}
    recheck = {tuple(item[key] for key in keys) for item in request.get("recheck") or []
               if all(key in item for key in keys)}
    candidates = recheck.union(*changed.values())
    limit = incremental.MAX_KEYS if len(keys) == 1 else incremental.MAX_COMPOSITE_KEYS
    if len(candidates) > limit:
        return None
    queries = {side: {"query": built[side].rows_sql(since, candidates - changed[side])} for side in sides}
    return queries, [dict(zip(keys, row)) for row in sorted(candidates)]


def limit_bigquery(max_bytes):
    """Make BigQuery reject any query that would bill more than this."""
    from google.cloud import bigquery

    original = bigquery.Client.query

    def query(self, sql, job_config=None, *args, **kwargs):
        job_config = job_config or bigquery.QueryJobConfig()
        job_config.maximum_bytes_billed = max_bytes
        return original(self, sql, job_config, *args, **kwargs)

    bigquery.Client.query = query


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


SYSTEM_SCHEMAS = {"information_schema", "pg_catalog", "pg_toast", "mysql", "performance_schema", "sys"}
MAX_LISTED = 5_000


def tables(request, workdir):
    from data_validation import clients

    found = []
    with clients.get_data_client_ctx(connection_config(request["source"], workdir, "source")) as client:
        # Postgres calls these schemas and keeps "database" for something else; MySQL has only databases.
        list_schemas = getattr(client, "list_schemas", None)
        keyword = "schema" if list_schemas else "database"
        for schema in sorted(list_schemas() if list_schemas else client.list_databases()):
            if schema.lower() in SYSTEM_SCHEMAS or schema.startswith("pg_"):
                continue
            try:
                names = client.list_tables(**{keyword: schema})
            except Exception:  # a schema this user may not read
                continue
            found += [f"{schema}.{name}" for name in sorted(names)]
            if len(found) >= MAX_LISTED:
                break
    return {"tables": found[:MAX_LISTED]}


def columns(request, workdir):
    from data_validation import clients

    described = []
    with clients.get_data_client_ctx(connection_config(request["source"], workdir, "source")) as client:
        for table in request["tables"]:
            schema = schema_of(client, {"table": table})
            described.append({
                "table": table,
                "columns": [{"name": name, "type": str(kind).lstrip("!"), "time": kind.is_timestamp() or kind.is_date()}
                            for name, kind in zip(schema.names, schema.types)],
                "primaryKey": primary_key(client, table),
            })
    return {"tables": described}


def primary_key(client, table):
    """Only a suggestion for the form, so databases that cannot say are left blank."""
    try:
        from sqlalchemy import inspect

        schema, name = table.split(".", 1)
        return inspect(client.con).get_pk_constraint(name, schema=schema)["constrained_columns"]
    except Exception:
        return []


def compare(request, workdir):
    from data_validation import clients

    sides = ["source", "middle", "target"] if request.get("middle") else ["source", "target"]
    configs = {side: connection_config(request[side], workdir, side) for side in sides}
    for side, config in configs.items():
        with open(os.path.join(workdir, f"{side}.connection.json"), "w", encoding="utf-8") as handle:
            json.dump(config, handle)

    refs = {side: request[f"{side}Ref"] for side in sides}
    keys = [key.lower() for key in request["keys"]]
    fields = [field.lower() for field in request.get("fields") or []]
    max_rows = int(request.get("maxRows") or 0)
    totals = {}
    available = {}
    schemas = {}
    for side in sides:
        with clients.get_data_client_ctx(configs[side]) as client:
            schemas[side] = schema_of(client, refs[side])
            available[side] = [column.lower() for column in schemas[side].names]

    for side in sides:
        missing = [name for name in keys + fields if name not in available[side]]
        if missing:
            raise ValueError(f"The {side} has no column named {', '.join(missing)}")
    if not fields:
        # Each database stamps its own update time, so that column is not compared unless asked for.
        stamp = (request.get("changeColumn") or "").lower()
        fields = [c for c in available["source"]
                  if c not in keys and c != stamp and all(c in available[side] for side in sides)]
    if not fields:
        raise ValueError("The sides share no columns to compare. Use custom SQL and give columns matching names.")

    checked = None
    if request.get("changeColumn") and request.get("since"):
        narrowed = narrow(request, sides, configs, refs, schemas, keys)
        if narrowed:
            refs, checked = narrowed

    for side in sides:
        if checked == []:  # nothing changed and nothing suspect
            totals[side] = 0
            continue
        with clients.get_data_client_ctx(configs[side]) as client:
            totals[side] = count_rows(client, refs[side])
        # The tool loads rows into memory, so refuse early rather than run out.
        if max_rows and totals[side] > max_rows:
            raise ValueError(f"The {side} has {totals[side]:,} rows to check; the limit is {max_rows:,}. "
                             "Narrow it with custom SQL or raise RECONCILE_MAX_ROWS.")
    if checked == []:
        sides_to_compare = []
    else:
        sides_to_compare = list(zip(sides, sides[1:]))

    mismatches = {}
    for hop, (left, right) in enumerate(sides_to_compare, start=1):
        for key, item in diff(left, right, refs, keys, fields).items():
            # The first hop where a row differs is where it broke.
            mismatches.setdefault(key, {**item, "hop": hop if request.get("middle") else None})

    found = list(mismatches.values())
    counts = {kind: sum(1 for item in found if item["kind"] == kind)
              for kind in ("missing_in_target", "missing_in_source", "different")}
    return {
        "sourceRows": totals["source"],
        "targetRows": totals["target"],
        "comparedFields": fields,
        "mode": "full" if checked is None else "changes",
        "rowsRead": sum(totals.values()),
        # None means every key was checked.
        "checked": None if checked is None else checked,
        "counts": counts,
        "mismatches": found[:MAX_DETAILED],
        "tracked": [{"key": item["key"], "kind": item["kind"], "hop": item["hop"],
                     "fields": [field["name"] for field in item["fields"]]}
                    for item in found[:MAX_TRACKED]],
        "complete": len(found) <= MAX_TRACKED,
        "truncated": len(found) > MAX_DETAILED,
    }


def diff(left, right, refs, keys, fields):
    """One run of the tool between two sides, folded into {key: mismatch}."""
    from data_validation import __main__ as dvt_main
    from data_validation import cli_tools
    from data_validation.data_validation import DataValidation

    if "query" in refs[left]:
        argv = ["validate", "custom-query", "row", "--source-query", refs[left]["query"],
                "--target-query", refs[right]["query"]]
    else:
        argv = ["validate", "row", "--tables-list", f"{refs[left]['table']}={refs[right]['table']}"]
    argv += ["--source-conn", left, "--target-conn", right, "--primary-keys", ",".join(keys),
             "--comparison-fields", ",".join(fields), "--filter-status", "fail"]

    sys.argv = ["data-validation", *argv]
    args = cli_tools.get_parsed_args()
    mismatches = {}
    for manager in dvt_main.build_config_managers_from_args(args):
        with DataValidation(manager.config) as validation:
            frame = validation.execute()
        for row in frame.to_dict("records"):
            collect(mismatches, row)
    return mismatches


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


def safe_message(error, request):
    """Database errors can quote row values and connection strings; keep both out."""
    if "DataError" in type(error).__name__ or "DataError" in str(error)[:200]:
        return "The database rejected a value while comparing. Check that the column types are compatible."
    message = str(error).split("\n[SQL")[0].split("\n(Background")[0]
    for side in ("source", "middle", "target"):
        password = (request.get(side) or {}).get("config", {}).get("password")
        if password:
            message = message.replace(password, "***").replace(quote_plus(password), "***")
    return message[:600]


def main():
    request = json.load(sys.stdin)
    logging.disable(logging.CRITICAL)
    with tempfile.TemporaryDirectory() as workdir:
        os.environ["PSO_DV_CONN_HOME"] = workdir
        try:
            # The tool prints its own tables; keep stdout for our JSON.
            with contextlib.redirect_stdout(sys.stderr):
                if request.get("maxBytesBilled"):
                    limit_bigquery(int(request["maxBytesBilled"]))
                result = {"test": test, "tables": tables, "columns": columns, "compare": compare}[request["action"]](request, workdir)
        except Exception as error:  # reported to the caller, not swallowed
            result = {"error": safe_message(error, request)}
    json.dump(result, sys.stdout)


if __name__ == "__main__":
    main()
