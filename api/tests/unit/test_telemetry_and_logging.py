import json
import logging
import sys

import pytest
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from pydantic import SecretStr

from helpdesk.core.settings import Settings
from helpdesk.core.telemetry import JsonLogFormatter, configure_logging


def test_settings_normalize_blank_and_padded_otlp_endpoints() -> None:
    blank = Settings(
        session_secret=SecretStr("test-session-secret"),
        otlp_endpoint="   ",
    )
    padded = Settings(
        session_secret=SecretStr("test-session-secret"),
        otlp_endpoint="  http://collector:4318  ",
    )

    assert blank.otlp_endpoint is None
    assert padded.otlp_endpoint == "http://collector:4318"


def test_json_log_formatter_emits_one_line_without_trace_ids_when_no_span_is_active() -> None:
    formatter = JsonLogFormatter()
    try:
        raise RuntimeError("boom\ndetail")
    except RuntimeError:
        exc_info = sys.exc_info()

    record = logging.LogRecord(
        name="helpdesk.startup",
        level=logging.ERROR,
        pathname=__file__,
        lineno=1,
        msg="line one\nline two",
        args=(),
        exc_info=exc_info,
    )

    formatted = formatter.format(record)

    assert "\n" not in formatted
    parsed = json.loads(formatted)
    assert parsed["level"] == "ERROR"
    assert parsed["logger"] == "helpdesk.startup"
    assert parsed["message"] == "line one\nline two"
    assert "RuntimeError: boom" in parsed["exception"]
    assert "timestamp" in parsed
    assert "trace_id" not in parsed
    assert "span_id" not in parsed


def test_json_log_formatter_includes_trace_and_span_ids_when_span_is_active() -> None:
    formatter = JsonLogFormatter()
    provider = TracerProvider()
    tracer = provider.get_tracer("helpdesk.test")
    record = logging.LogRecord(
        name="helpdesk.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="inside span",
        args=(),
        exc_info=None,
    )

    with tracer.start_as_current_span("sample-operation") as span:
        formatted = formatter.format(record)
        span_context = span.get_span_context()

    parsed = json.loads(formatted)
    assert parsed["trace_id"] == f"{span_context.trace_id:032x}"
    assert parsed["span_id"] == f"{span_context.span_id:016x}"
    assert not trace.get_current_span().get_span_context().is_valid


def test_configure_logging_replaces_plain_handlers_and_routes_uvicorn_loggers(
    capsys: pytest.CaptureFixture[str],
) -> None:
    root_logger = logging.getLogger()
    root_logger.addHandler(logging.StreamHandler())
    uvicorn_access = logging.getLogger("uvicorn.access")
    uvicorn_access.addHandler(logging.StreamHandler())
    uvicorn_access.propagate = False

    configure_logging()
    configure_logging()

    json_handlers = [
        handler
        for handler in root_logger.handlers
        if isinstance(handler.formatter, JsonLogFormatter)
    ]
    plain_stream_handlers = [
        handler for handler in root_logger.handlers if type(handler) is logging.StreamHandler
    ]

    logging.getLogger("helpdesk.test.json").info("structured hello")
    output_lines = [line for line in capsys.readouterr().err.splitlines() if line.strip()]

    assert len(json_handlers) == 1
    assert plain_stream_handlers == []
    assert uvicorn_access.handlers == []
    assert uvicorn_access.propagate is True
    assert len(output_lines) == 1
    parsed = json.loads(output_lines[0])
    assert parsed["logger"] == "helpdesk.test.json"
    assert parsed["message"] == "structured hello"
