import os

from worker.config import PipelineConfig
from worker.connectors.base import ReadOnlyConnector


def build_connectors(config: PipelineConfig) -> dict[str, ReadOnlyConnector]:
    from worker.connectors.bigquery import build_bigquery
    from worker.connectors.postgres import PostgresConnector
    from worker.connectors.sap_odata import build_sap

    builders = {"sap_staging": build_sap, "sap_odata": build_sap, "bigquery": build_bigquery, "postgres": PostgresConnector}
    connectors = {}
    for name, source in config.sources.items():
        dsn = os.environ.get(source.connection_env)
        if not dsn:
            raise RuntimeError(f"environment variable {source.connection_env} is not set (source {name})")
        connectors[name] = builders[source.type](source, config.reconciliation.primary_key, dsn)
    return connectors
