import httpx

from tests.fakes import ago
from worker.config import Source
from worker.connectors.base import EPOCH, FAR_FUTURE
from worker.connectors.sap_odata import SapODataConnector

SOURCE = Source(
    type="sap_odata", connection_env="X", entity_set="sap_vbak",
    watermark_query="SELECT MAX(CAST(aedat AS TIMESTAMPTZ)) AS wm FROM sap_vbak",
    extract_query="SELECT vbeln AS order_id, aedat FROM sap_vbak "
                  "WHERE CAST(aedat AS TIMESTAMPTZ) BETWEEN :window_start AND :cutoff_watermark",
)


def test_follows_next_links_and_runs_the_spec_sql():
    def handler(request):
        if "page=2" in str(request.url):
            return httpx.Response(200, json={"d": {"results": [{"VBELN": "B", "AEDAT": "/Date(1700000000000)/"}]}})
        return httpx.Response(200, json={"d": {
            "results": [{"__metadata": {}, "VBELN": "A", "AEDAT": ago(5).isoformat()}],
            "__next": "sap_vbak?page=2",
        }})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    with SapODataConnector(SOURCE, "order_id", "http://sap.test/odata", client) as sap:
        assert {r["order_id"] for r in sap.extract(EPOCH, FAR_FUTURE)} == {"A", "B"}
        assert [r["order_id"] for r in sap.lookup(["B"])] == ["B"]
        assert sap.watermark() == ago(5)
