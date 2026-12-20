import json
import logging
import os
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from pydantic import SecretStr

from helpdesk.core.database import Database
from helpdesk.core.settings import Settings
from helpdesk.core.telemetry import Telemetry
from helpdesk.main import create_app


async def test_no_span_exporter_is_created_without_otlp_endpoint(
    app: FastAPI,
    client: AsyncClient,
) -> None:
    telemetry = app.state.telemetry
    assert isinstance(telemetry, Telemetry)
    assert telemetry.exporter is None
    assert telemetry.tracer_provider._active_span_processor._span_processors == ()

    response = await client.get("/health")

    assert response.status_code == 200


@pytest.mark.parametrize(
    ("configured_endpoint", "expected_traces_endpoint"),
    [
        ("http://127.0.0.1:4318", "http://127.0.0.1:4318/v1/traces"),
        ("http://127.0.0.1:4318/", "http://127.0.0.1:4318/v1/traces"),
        ("http://127.0.0.1:4318/v1/traces", "http://127.0.0.1:4318/v1/traces"),
    ],
)
async def test_otlp_span_exporter_is_created_when_otlp_endpoint_is_set(
    tmp_path: Path,
    configured_endpoint: str,
    expected_traces_endpoint: str,
) -> None:
    settings = Settings(
        database_path=tmp_path / "helpdesk.db",
        session_secret=SecretStr("test-session-secret"),
        otlp_endpoint=configured_endpoint,
    )
    app = create_app(settings)

    try:
        telemetry = app.state.telemetry
        assert isinstance(telemetry, Telemetry)
        assert isinstance(telemetry.exporter, OTLPSpanExporter)
        assert telemetry.exporter._endpoint == expected_traces_endpoint
        assert len(telemetry.tracer_provider._active_span_processor._span_processors) == 1
    finally:
        telemetry = app.state.telemetry
        if isinstance(telemetry, Telemetry):
            telemetry.tracer_provider.shutdown()
        database = app.state.database
        if isinstance(database, Database):
            await database.dispose()


async def test_request_produces_fastapi_and_sqlalchemy_spans_in_one_trace(
    app: FastAPI,
    client: AsyncClient,
) -> None:
    telemetry = app.state.telemetry
    assert isinstance(telemetry, Telemetry)
    exporter = InMemorySpanExporter()
    telemetry.tracer_provider.add_span_processor(SimpleSpanProcessor(exporter))

    response = await client.get("/health")

    assert response.status_code == 200
    spans = exporter.get_finished_spans()
    server_spans = [span for span in spans if span.kind is SpanKind.SERVER]
    query_spans = [
        span
        for span in spans
        if span.kind is SpanKind.CLIENT
        and span.attributes is not None
        and span.attributes.get("db.operation") == "SELECT"
    ]

    assert len(server_spans) == 1
    assert len(query_spans) == 1
    assert server_spans[0].attributes is not None
    assert server_spans[0].attributes["http.route"] == "/health"
    assert server_spans[0].attributes["http.status_code"] == 200
    assert query_spans[0].context is not None
    assert server_spans[0].context is not None
    assert query_spans[0].context.trace_id == server_spans[0].context.trace_id
    assert query_spans[0].parent is not None
    assert query_spans[0].parent.span_id == server_spans[0].context.span_id
    assert all("http send" not in span.name and "http receive" not in span.name for span in spans)


async def test_log_line_inside_request_carries_active_trace_and_span_ids(
    migrated_settings: Settings,
    capsys: pytest.CaptureFixture[str],
) -> None:
    app = create_app(migrated_settings)
    telemetry = app.state.telemetry
    assert isinstance(telemetry, Telemetry)
    exporter = InMemorySpanExporter()
    telemetry.tracer_provider.add_span_processor(SimpleSpanProcessor(exporter))
    test_logger = logging.getLogger("helpdesk.test.request")

    @app.get("/_telemetry-log-probe", operation_id="telemetryLogProbe")
    async def telemetry_log_probe() -> dict[str, bool]:
        test_logger.info("request handled inside active span")
        return {"ok": True}

    capsys.readouterr()

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as test_client:
            response = await test_client.get("/_telemetry-log-probe")
    finally:
        database = app.state.database
        if isinstance(database, Database):
            await database.dispose()

    assert response.status_code == 200
    server_span = next(
        span for span in exporter.get_finished_spans() if span.kind is SpanKind.SERVER
    )
    assert server_span.context is not None

    log_lines = [json.loads(line) for line in capsys.readouterr().err.splitlines() if line.strip()]
    probe_entries = [
        entry for entry in log_lines if entry.get("message") == "request handled inside active span"
    ]

    assert len(probe_entries) == 1
    assert probe_entries[0]["logger"] == "helpdesk.test.request"
    assert probe_entries[0]["level"] == "INFO"
    assert probe_entries[0]["trace_id"] == f"{server_span.context.trace_id:032x}"
    assert probe_entries[0]["span_id"] == f"{server_span.context.span_id:016x}"


def test_startup_module_emits_single_line_json_logs(tmp_path: Path) -> None:
    env = {
        **os.environ,
        "HELPDESK_DATABASE_PATH": str(tmp_path / "helpdesk.db"),
        "HELPDESK_SESSION_SECRET": "test-session-secret",
    }

    completed = subprocess.run(
        [sys.executable, "-m", "helpdesk.startup"],
        cwd=Path(__file__).resolve().parents[2],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )

    assert completed.returncode == 0, completed.stderr
    lines = [line for line in completed.stderr.splitlines() if line.strip()]
    assert lines
    for line in lines:
        parsed = json.loads(line)
        assert {"timestamp", "level", "logger", "message"}.issubset(parsed)
        assert "trace_id" not in parsed
        assert "span_id" not in parsed
