.PHONY: dev check check-api check-web test test-api test-web fuzz openapi openapi-api openapi-web seed build-web e2e

dev:
	docker compose up --build

check: check-api check-web

check-api:
	cd api && uv run ruff format --check src tests migrations
	cd api && uv run ruff check src tests migrations
	cd api && uv run mypy src tests
	cd api && uv run lint-imports
	@tmp=$$(mktemp) && trap 'rm -f "$$tmp"' EXIT && \
		(cd api && uv run python -m helpdesk.contract "$$tmp") && \
		diff -u contract/openapi.json "$$tmp"
	cd api && uv run pytest --cov

check-web:
	cd web && pnpm format:check && pnpm lint && pnpm typecheck && pnpm test

test: test-api test-web

test-api:
	cd api && uv run pytest

test-web:
	cd web && pnpm test

fuzz:
	cd api && uv run pytest tests/fuzz

openapi: openapi-api openapi-web

openapi-api:
	cd api && uv run python -m helpdesk.contract ../contract/openapi.json

openapi-web:
	cd web && pnpm generate:api

seed:
	cd api && uv run python -m helpdesk.seed

build-web:
	cd web && pnpm build

e2e:
	./e2e/scripts/run-e2e.sh
