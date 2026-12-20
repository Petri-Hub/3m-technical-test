import json
import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Final, TextIO

from fastapi import FastAPI
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
from opentelemetry.sdk.resources import SERVICE_NAME, SERVICE_VERSION, Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, SpanExporter

from helpdesk.core.database import Database
from helpdesk.core.settings import Settings

_SERVICE_NAME: Final = "helpdesk-api"
_TRACES_PATH: Final = "/v1/traces"
_UVICORN_LOGGERS: Final = ("uvicorn", "uvicorn.error", "uvicorn.access")


@dataclass(frozen=True)
class Telemetry:
    tracer_provider: TracerProvider
    exporter: SpanExporter | None


def configure_telemetry(app: FastAPI, database: Database, settings: Settings) -> Telemetry:
    configure_logging()
    telemetry = _build_telemetry(settings, service_version=app.version)

    app.state.telemetry = telemetry
    _instrument_fastapi(app, telemetry.tracer_provider)
    _instrument_sqlalchemy(database, telemetry.tracer_provider)

    return telemetry


def configure_logging(level: int = logging.INFO) -> None:
    root_logger = logging.getLogger()
    root_logger.setLevel(level)

    _replace_stream_handlers(root_logger, _JsonStreamHandler())
    _route_uvicorn_loggers_to_root()


class JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.fromtimestamp(record.created, tz=UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        payload.update(_active_trace_fields())

        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)

        return json.dumps(payload, ensure_ascii=False)


class _JsonStreamHandler(logging.StreamHandler[TextIO]):
    def __init__(self) -> None:
        super().__init__()
        self.setFormatter(JsonLogFormatter())


def _build_telemetry(settings: Settings, *, service_version: str) -> Telemetry:
    resource = Resource.create({SERVICE_NAME: _SERVICE_NAME, SERVICE_VERSION: service_version})
    tracer_provider = TracerProvider(resource=resource)
    exporter = _build_otlp_exporter(settings.otlp_endpoint)

    if exporter is not None:
        tracer_provider.add_span_processor(BatchSpanProcessor(exporter))

    return Telemetry(tracer_provider=tracer_provider, exporter=exporter)


def _build_otlp_exporter(otlp_endpoint: str | None) -> OTLPSpanExporter | None:
    if otlp_endpoint is None:
        return None

    return OTLPSpanExporter(endpoint=_traces_endpoint(otlp_endpoint))


def _traces_endpoint(otlp_endpoint: str) -> str:
    trimmed = otlp_endpoint.rstrip("/")
    if trimmed.endswith(_TRACES_PATH):
        return trimmed

    return f"{trimmed}{_TRACES_PATH}"


def _instrument_fastapi(app: FastAPI, tracer_provider: TracerProvider) -> None:
    FastAPIInstrumentor.instrument_app(
        app,
        tracer_provider=tracer_provider,
        exclude_spans=["receive", "send"],
    )


def _instrument_sqlalchemy(database: Database, tracer_provider: TracerProvider) -> None:
    instrumentor = SQLAlchemyInstrumentor()
    if instrumentor.is_instrumented_by_opentelemetry:
        instrumentor.uninstrument()

    instrumentor.instrument(
        engine=database.engine.sync_engine,
        tracer_provider=tracer_provider,
    )


def _replace_stream_handlers(logger: logging.Logger, replacement: logging.Handler) -> None:
    retained = [
        handler
        for handler in logger.handlers
        if type(handler) is not logging.StreamHandler
        and not isinstance(handler, _JsonStreamHandler)
    ]
    retained.append(replacement)
    logger.handlers = retained


def _route_uvicorn_loggers_to_root() -> None:
    for logger_name in _UVICORN_LOGGERS:
        logger = logging.getLogger(logger_name)
        logger.handlers.clear()
        logger.propagate = True


def _active_trace_fields() -> dict[str, str]:
    span_context = trace.get_current_span().get_span_context()
    if not span_context.is_valid:
        return {}

    return {
        "trace_id": f"{span_context.trace_id:032x}",
        "span_id": f"{span_context.span_id:016x}",
    }
