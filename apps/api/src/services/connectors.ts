import type { ConnectorField, ConnectorType } from "@superbase/shared";

const field = (
  name: string,
  label: string,
  extra: Partial<ConnectorField> = {},
): ConnectorField => ({ name, label, input: "text", required: true, ...extra });

const tls = (options: string[]): ConnectorField =>
  field("ssl_mode", "Encryption", { input: "select", options, required: false });

const ca = field("ca_certificate", "CA certificate (PEM, optional)", { input: "textarea", required: false });

const server = (port: number): ConnectorField[] => [
  field("host", "Host", { placeholder: "db.internal" }),
  field("port", "Port", { input: "number", placeholder: String(port) }),
  field("user", "User"),
  field("password", "Password", { input: "password" }),
];

/** Add a database here and both the API validation and the web form pick it up. */
export const CONNECTORS: ConnectorType[] = [
  {
    type: "Postgres",
    label: "Postgres (incl. Cloud SQL)",
    tested: true,
    fields: [...server(5432), field("database", "Database"), tls(["verify-full", "require", "prefer", "disable"]), ca],
  },
  {
    type: "MySQL",
    label: "MySQL / MariaDB (incl. Cloud SQL)",
    tested: true,
    note: "The server needs its time zone tables loaded (mysql_tzinfo_to_sql).",
    fields: [...server(3306), field("database", "Database"), tls(["verify-full", "disable"]), ca],
  },
  {
    type: "Oracle",
    label: "Oracle",
    tested: false,
    note: "The worker also needs the oracledb Python package.",
    fields: [...server(1521), field("database", "Service name")],
  },
  {
    type: "MSSQL",
    label: "SQL Server",
    tested: false,
    note: "The worker also needs pyodbc and Microsoft's ODBC driver.",
    fields: [...server(1433), field("database", "Database")],
  },
  {
    type: "BigQuery",
    label: "BigQuery",
    tested: false,
    fields: [
      field("project_id", "Project ID"),
      field("service_account_key", "Service account key (JSON)", { input: "textarea" }),
    ],
  },
  {
    type: "Snowflake",
    label: "Snowflake",
    tested: false,
    note: "The worker also needs the Snowflake SQLAlchemy driver.",
    fields: [
      field("account", "Account"),
      field("user", "User"),
      field("password", "Password", { input: "password" }),
      field("database", "Database/schema", { placeholder: "ANALYTICS/PUBLIC" }),
    ],
  },
];

/** Keep only the fields the connector declares, so a caller cannot smuggle in other settings. */
export function cleanConfig(type: string, input: Record<string, string>): Record<string, string> {
  const connector = CONNECTORS.find((item) => item.type === type);
  if (!connector) {
    throw Object.assign(new Error(`Unknown connector type: ${type}`), { statusCode: 400 });
  }
  const config: Record<string, string> = {};
  for (const item of connector.fields) {
    let value = input[item.name]?.trim() ? input[item.name] : "";
    if (item.options) {
      // The first option is the safe default.
      value ||= item.options[0];
      if (!item.options.includes(value)) {
        throw Object.assign(new Error(`${item.label} must be one of ${item.options.join(", ")}`), { statusCode: 400 });
      }
    }
    if (item.required && !value) {
      throw Object.assign(new Error(`${item.label} is required`), { statusCode: 400 });
    }
    config[item.name] = value;
  }
  return config;
}
