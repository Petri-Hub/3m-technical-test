.PHONY: dev check check-web test test-web openapi openapi-web build-web

dev:
	docker compose up --build

check: check-web

check-web:
	cd web && pnpm format:check && pnpm lint && pnpm typecheck && pnpm test

test: test-web

test-web:
	cd web && pnpm test

openapi: openapi-web

openapi-web:
	cd web && pnpm generate:api

build-web:
	cd web && pnpm build
