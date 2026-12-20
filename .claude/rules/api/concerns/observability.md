---
paths:
  - "api/src/helpdesk/core/telemetry.py"
  - "api/src/helpdesk/core/settings.py"
  - "api/src/helpdesk/main.py"
  - "api/src/helpdesk/startup.py"
---

# Observability

## Purpose

> Governs OpenTelemetry tracing and structured JSON logging across the Helpdesk API and its startup script. Keeping tracing opt-in for network export while still generating local spans lets every request correlate its SQLAlchemy queries and JSON log lines without requiring a running collector during development or tests. Good observability code routes every entry point through one logging setup, attaches an OTLP exporter only when `HELPDESK_OTLP_ENDPOINT` is configured and binds instrumentation to each application's own `TracerProvider`. This rule does not apply to frontend telemetry, Docker Compose collector profiles or Alembic migration scripts.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Use `configure_logging()` for every entry point** | Set up logging in both the API app factory and `startup.py` through `core.telemetry.configure_logging()` — separate `logging.basicConfig()` calls split plain-text and JSON formats across the same container stream |
| **Gate OTLP export on `HELPDESK_OTLP_ENDPOINT`** | Instantiate `OTLPSpanExporter` and `BatchSpanProcessor` only when `settings.otlp_endpoint` is non-empty — attaching an exporter unconditionally triggers background network calls and retry errors in tests and local runs without a collector |
| **Pass the app's `TracerProvider` to instrumentors** | Hand `telemetry.tracer_provider` directly to `FastAPIInstrumentor.instrument_app()` and `SQLAlchemyInstrumentor().instrument()` instead of mutating the global provider — OpenTelemetry forbids replacing the global provider across repeated `create_app()` calls in tests |
| **Target `engine.sync_engine` for async SQLAlchemy** | Pass `database.engine.sync_engine` to `SQLAlchemyInstrumentor().instrument()` and uninstrument any prior registration first — SQLAlchemy hooks fire on the synchronous engine, and leaving an old instrumentor active drops query spans on subsequent app instances |
| **Emit one JSON line per log event with trace context** | Format every log record through `JsonLogFormatter`, adding `trace_id` and `span_id` only when the active span context is valid — raw multi-line tracebacks break log shippers, and zeroed placeholder ids pollute logs outside requests |
| **Verify traces with `InMemorySpanExporter`** | Attach `SimpleSpanProcessor(InMemorySpanExporter())` to `app.state.telemetry.tracer_provider` in integration tests — in-memory export tests real FastAPI and SQLAlchemy instrumentation without mocks or network calls |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No `logging.basicConfig()` in modules or scripts** | Don't configure logging with `logging.basicConfig()` anywhere in the API — it emits unstructured text without trace ids and duplicates handlers alongside `JsonLogFormatter` |
| **No `print()` for operational logs** | Don't write status or diagnostic output with `print()` — standard output is reserved for CLI tools like `helpdesk.contract`, and `print()` bypasses JSON formatting and trace correlation |
| **No secrets or raw credentials in log messages** | Don't log passwords, session cookies, JWTs or `session_secret` values — structured logs are shipped to external aggregators where leaked credentials cannot be recalled |
| **No tracing internal ASGI `receive`/`send` events** | Don't omit `exclude_spans=["receive", "send"]` on `FastAPIInstrumentor.instrument_app()` — low-level ASGI chunk spans flood traces, especially on long-lived SSE streams |

## Reference

| Configuration | Behavior |
|---------------|----------|
| `HELPDESK_OTLP_ENDPOINT` unset or blank | Local `TracerProvider` with no span processor, no exporter and zero network calls; requests still carry active `trace_id` and `span_id` for JSON logs |
| `HELPDESK_OTLP_ENDPOINT=http://host:4318` | `OTLPSpanExporter` exports over OTLP/HTTP to `http://host:4318/v1/traces` via `BatchSpanProcessor` |
| `HELPDESK_OTLP_ENDPOINT=http://host:4318/v1/traces` | `OTLPSpanExporter` exports to the given traces URL without duplicating `/v1/traces` |
| Active request span during logging | JSON line includes 32-hex `trace_id` and 16-hex `span_id` |
| No active span (such as `startup.py`) | JSON line omits `trace_id` and `span_id` |

## Patterns

### ✅ Correct

```python
def _build_telemetry(settings: Settings, *, service_version: str) -> Telemetry:
    resource = Resource.create({SERVICE_NAME: _SERVICE_NAME, SERVICE_VERSION: service_version})
    tracer_provider = TracerProvider(resource=resource)
    exporter = _build_otlp_exporter(settings.otlp_endpoint)

    if exporter is not None:
        tracer_provider.add_span_processor(BatchSpanProcessor(exporter))

    return Telemetry(tracer_provider=tracer_provider, exporter=exporter)
```

### 🚫 Wrong

```python
def configure_telemetry(app: FastAPI, database: Database) -> None:
    provider = TracerProvider()
    provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    trace.set_tracer_provider(provider)
    FastAPIInstrumentor.instrument_app(app)
    SQLAlchemyInstrumentor().instrument(engine=database.engine)
```

> Constructing `OTLPSpanExporter()` unconditionally attempts network exports to `localhost:4318` in every test and local run, calling `trace.set_tracer_provider()` fails on the second `create_app()` call in pytest, and passing the async `database.engine` instead of `database.engine.sync_engine` skips SQLAlchemy event hooks.
