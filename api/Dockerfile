FROM python:3.14-slim AS builder

COPY --from=ghcr.io/astral-sh/uv:0.12.21 /uv /uvx /bin/

ENV UV_PYTHON_DOWNLOADS=0 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy

WORKDIR /app

RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    uv sync --frozen --no-install-project --no-dev --no-editable

COPY pyproject.toml uv.lock ./
COPY src ./src

RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-editable


FROM python:3.14-slim AS runtime

RUN groupadd --system helpdesk \
    && useradd --system --gid helpdesk --create-home helpdesk \
    && mkdir -p /data \
    && chown helpdesk:helpdesk /data

WORKDIR /app

COPY --from=builder --chown=helpdesk:helpdesk /app/.venv /app/.venv
COPY --chown=helpdesk:helpdesk alembic.ini ./
COPY --chown=helpdesk:helpdesk migrations ./migrations

ENV PATH="/app/.venv/bin:$PATH" \
    HELPDESK_DATABASE_PATH="/data/helpdesk.db" \
    HELPDESK_FORWARDED_ALLOW_IPS="127.0.0.1"

VOLUME ["/data"]
EXPOSE 8000

USER helpdesk

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3)"]

CMD ["sh", "-c", "python -m helpdesk.startup && exec uvicorn helpdesk.main:create_app --factory --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips \"$HELPDESK_FORWARDED_ALLOW_IPS\""]
