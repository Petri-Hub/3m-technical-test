from pathlib import Path

from httpx import ASGITransport, AsyncClient
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from helpdesk.core.database import Database
from helpdesk.core.problem_details import PROBLEM_MEDIA_TYPE
from helpdesk.core.settings import Settings
from helpdesk.main import create_app


async def test_health_returns_ok_when_database_is_reachable(client: AsyncClient) -> None:
    response = await client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_health_returns_service_unavailable_problem_details_when_database_is_unreachable(
    tmp_path: Path,
) -> None:
    unreachable_path = tmp_path / "missing-directory" / "helpdesk.db"
    settings = Settings(
        database_path=unreachable_path,
        session_secret=SecretStr("test-session-secret"),
    )
    app = create_app(settings)

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as test_client:
            response = await test_client.get("/health")
    finally:
        database = app.state.database
        if isinstance(database, Database):
            await database.dispose()

    assert response.status_code == 503
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json() == {
        "type": "/problems/service-unavailable",
        "title": "Service unavailable",
        "status": 503,
        "detail": "Database is unreachable",
    }


async def test_unknown_route_returns_not_found_problem_details(client: AsyncClient) -> None:
    response = await client.get("/does-not-exist")

    assert response.status_code == 404
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/not-found"
    assert body["title"] == "Not found"
    assert body["status"] == 404


async def test_wrong_method_returns_method_not_allowed_problem_details(
    client: AsyncClient,
) -> None:
    response = await client.post("/health")

    assert response.status_code == 405
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/method-not-allowed"
    assert body["title"] == "Method not allowed"
    assert body["status"] == 405


async def test_validation_error_returns_problem_details_with_field_errors(
    settings: Settings,
) -> None:
    class SamplePayload(BaseModel):
        model_config = ConfigDict(extra="forbid")

        title: str = Field(min_length=3)

    app = create_app(settings)

    @app.post("/sample", operation_id="createSample")
    async def create_sample(payload: SamplePayload) -> SamplePayload:
        return payload

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as test_client:
            response = await test_client.post("/sample", json={"title": "a"})
    finally:
        database = app.state.database
        if isinstance(database, Database):
            await database.dispose()

    assert response.status_code == 422
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/validation-error"
    assert body["title"] == "Validation error"
    assert body["status"] == 422
    assert len(body["errors"]) == 1
    assert body["errors"][0]["field"] == "title"

    openapi = app.openapi()
    validation_response = openapi["paths"]["/sample"]["post"]["responses"]["422"]
    assert PROBLEM_MEDIA_TYPE in validation_response["content"]
    assert (
        validation_response["content"][PROBLEM_MEDIA_TYPE]["schema"]["$ref"]
        == "#/components/schemas/ValidationProblemDetails"
    )
    assert "HTTPValidationError" not in openapi["components"]["schemas"]


async def test_cors_allows_configured_frontend_origin_with_credentials(
    client: AsyncClient,
) -> None:
    allowed = await client.get("/health", headers={"Origin": "http://localhost:5173"})
    disallowed = await client.get("/health", headers={"Origin": "https://evil.example"})

    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert allowed.headers["access-control-allow-credentials"] == "true"
    assert "access-control-allow-origin" not in disallowed.headers
