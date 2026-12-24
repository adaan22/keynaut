"""Read only what changed since the last run, so warehouses are not scanned in full each time.

Rows changed since `since` on any side, plus keys still under suspicion, are looked up on every
side. When every side already has a changed row, the query filters on the change column alone, so
a table partitioned on it is only partly scanned. Looking up a key can scan the whole table.
"""

from datetime import datetime, timezone
from decimal import Decimal

# Past this many keys the lookup list costs more than it saves.
MAX_KEYS = 20_000
MAX_COMPOSITE_KEYS = 1_000


def quote_name(source_type, name):
    mark = "`" if source_type in ("MySQL", "BigQuery") else '"'
    return f"{mark}{name.replace(mark, '')}{mark}"


def literal(source_type, value, numeric=False):
    """One SQL literal. Key values come from customer data, so never paste them in raw."""
    if numeric:
        number = Decimal(str(value))
        if not number.is_finite():
            raise ValueError("A key is not a finite number")
        return format(number, "f")
    value = str(value)
    if source_type == "BigQuery":
        value = value.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n").replace("\r", "\\r")
    else:
        if source_type in ("MySQL", "Snowflake"):
            value = value.replace("\\", "\\\\")
        value = value.replace("'", "''")
    return f"'{value}'"


def time_literal(source_type, since, aware):
    moment = datetime.fromisoformat(since.replace("Z", "+00:00")).astimezone(timezone.utc)
    text = moment.strftime("%Y-%m-%d %H:%M:%S.%f")
    # Postgres ignores the offset on a column without a zone; others reject it there.
    if source_type == "Postgres" or (aware and source_type in ("BigQuery", "Snowflake")):
        text += "+00:00"
    return f"'{text}'"


def base_sql(source_type, ref):
    if "query" in ref:
        return f"({ref['query'].strip().rstrip(';')}\n) AS q"
    return ".".join(quote_name(source_type, part) for part in ref["table"].split("."))


class Side:
    """What one side needs in order to build its queries."""

    def __init__(self, source_type, ref, schema, keys, change_column):
        self.source_type = source_type
        self.base = base_sql(source_type, ref)
        names = {name.lower(): name for name in schema.names}
        missing = [name for name in [*keys, change_column.lower()] if name not in names]
        if missing:
            raise ValueError(f"No column named {', '.join(missing)}")
        change_type = schema[names[change_column.lower()]]
        if not (change_type.is_timestamp() or change_type.is_date()):
            raise ValueError(f"{change_column} must be a date or timestamp column")
        self.aware = bool(getattr(change_type, "timezone", None))
        self.change = quote_name(source_type, names[change_column.lower()])
        self.keys = [(quote_name(source_type, names[key]), schema[names[key]].is_numeric()) for key in keys]

    def changed(self, since):
        return f"{self.change} >= {time_literal(self.source_type, since, self.aware)}"

    def changed_keys_sql(self, since):
        columns = ", ".join(name for name, _ in self.keys)
        return f"SELECT {columns} FROM {self.base} WHERE {self.changed(since)}"

    def rows_sql(self, since, lookup):
        where = self.changed(since)
        if lookup:
            where += f" OR {self.matching(sorted(lookup))}"
        return f"SELECT * FROM {self.base} WHERE {where}"

    def matching(self, tuples):
        if len(self.keys) == 1:
            name, numeric = self.keys[0]
            values = ", ".join(literal(self.source_type, row[0], numeric) for row in tuples)
            return f"{name} IN ({values})"
        return " OR ".join(
            "(" + " AND ".join(f"{name} = {literal(self.source_type, value, numeric)}"
                               for (name, numeric), value in zip(self.keys, row)) + ")"
            for row in tuples
        )
