.PHONY: dev check check-api test test-api openapi openapi-api

dev:
	docker compose up --build

check: check-api

check-api:
	cd api && uv run ruff format --check src tests migrations
	cd api && uv run ruff check src tests migrations
	cd api && uv run mypy src tests
	cd api && uv run lint-imports
	@tmp=$$(mktemp) && trap 'rm -f "$$tmp"' EXIT && \
		(cd api && uv run python -m helpdesk.contract "$$tmp") && \
		diff -u contract/openapi.json "$$tmp"
	cd api && uv run pytest --cov

test: test-api

test-api:
	cd api && uv run pytest

openapi: openapi-api

openapi-api:
	cd api && uv run python -m helpdesk.contract ../contract/openapi.json
