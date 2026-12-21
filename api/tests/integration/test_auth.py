from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from helpdesk.core.database import Database
from helpdesk.core.problem_details import PROBLEM_MEDIA_TYPE
from helpdesk.core.security import SESSION_COOKIE_NAME, Principal, Role, create_session_token
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL, DEMO_SUPPORT_EMAIL
from helpdesk.main import create_app
from tests.support.builders import DEFAULT_USER_PASSWORD, persist_demo_users, persist_user


async def test_register_creates_lowercase_employee_hashes_password_and_sets_session(
    client: AsyncClient,
    database: Database,
) -> None:
    plaintext_password = "Long-Unique-Passphrase-7"

    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "Sam.Rivera@Example.COM",
            "name": "Sam Rivera",
            "password": plaintext_password,
        },
    )

    assert response.status_code == 201
    profile = response.json()
    assert profile["email"] == "sam.rivera@example.com"
    assert profile["name"] == "Sam Rivera"
    assert profile["role"] == "EMPLOYEE"
    assert "password" not in profile
    assert "password_hash" not in profile
    assert SESSION_COOKIE_NAME in response.cookies

    async with database.session_factory() as session:
        stored = (await session.execute(select(User).where(User.id == profile["id"]))).scalar_one()

    assert stored.email == "sam.rivera@example.com"
    assert stored.role is Role.EMPLOYEE
    assert stored.password_hash.startswith("$argon2id$")
    assert plaintext_password not in stored.password_hash

    me_response = await client.get("/api/v1/auth/me")
    assert me_response.status_code == 200
    assert me_response.json() == profile


async def test_register_rejects_duplicate_email_case_insensitively_with_conflict(
    client: AsyncClient,
    database: Database,
) -> None:
    await persist_user(database, email="jordan.lee@helpdesk.example")

    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "Jordan.Lee@Helpdesk.Example",
            "name": "Duplicate User",
            "password": DEFAULT_USER_PASSWORD,
        },
    )

    assert response.status_code == 409
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/email-taken"
    assert body["status"] == 409


async def test_register_rejects_short_password_and_extra_fields_with_validation_problem(
    client: AsyncClient,
) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "taylor@helpdesk.example",
            "name": "Taylor",
            "password": "short",
            "role": "SUPPORT",
        },
    )

    assert response.status_code == 422
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/validation-error"
    assert body["status"] == 422


async def test_register_returns_clean_password_policy_message_in_validation_problem(
    client: AsyncClient,
) -> None:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "taylor@helpdesk.example",
            "name": "Taylor",
            "password": "alllowercase12",
        },
    )

    assert response.status_code == 422
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    body = response.json()
    assert body["type"] == "/problems/validation-error"
    assert body["errors"] == [
        {
            "field": "password",
            "message": "Add an uppercase letter and a special character",
        }
    ]


async def test_sign_in_still_accepts_existing_password_that_fails_registration_policy(
    client: AsyncClient,
    database: Database,
) -> None:
    legacy_password = "legacy-lowercase-only"
    await persist_user(
        database,
        email="legacy.user@helpdesk.example",
        name="Legacy User",
        password=legacy_password,
    )

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "legacy.user@helpdesk.example", "password": legacy_password},
    )

    assert response.status_code == 200
    assert response.json()["email"] == "legacy.user@helpdesk.example"


async def test_sign_in_authenticates_case_insensitively_and_sets_session_cookie(
    client: AsyncClient,
    database: Database,
) -> None:
    user = await persist_user(
        database,
        email="morgan.kim@helpdesk.example",
        name="Morgan Kim",
        password=DEFAULT_USER_PASSWORD,
        role=Role.SUPPORT,
    )

    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "Morgan.Kim@Helpdesk.Example", "password": DEFAULT_USER_PASSWORD},
    )

    assert response.status_code == 200
    assert response.json() == {
        "id": user.id,
        "email": "morgan.kim@helpdesk.example",
        "name": "Morgan Kim",
        "role": "SUPPORT",
    }
    assert SESSION_COOKIE_NAME in response.cookies

    me_response = await client.get("/api/v1/auth/me")
    assert me_response.status_code == 200
    assert me_response.json()["id"] == user.id


async def test_sign_in_returns_identical_generic_error_for_wrong_email_and_wrong_password(
    client: AsyncClient,
    database: Database,
) -> None:
    await persist_user(database, email="sam.patel@helpdesk.example", password=DEFAULT_USER_PASSWORD)

    unknown_email = await client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@helpdesk.example", "password": DEFAULT_USER_PASSWORD},
    )
    wrong_password = await client.post(
        "/api/v1/auth/login",
        json={"email": "sam.patel@helpdesk.example", "password": "wrong-password-123"},
    )

    assert unknown_email.status_code == 401
    assert wrong_password.status_code == 401
    assert unknown_email.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert wrong_password.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert unknown_email.json() == wrong_password.json()
    assert unknown_email.json()["type"] == "/problems/unauthenticated"
    assert "set-cookie" not in unknown_email.headers
    assert "set-cookie" not in wrong_password.headers


@pytest.mark.parametrize("cookie_secure", [True, False])
async def test_session_cookie_flags_match_security_policy_and_cookie_secure_setting(
    migrated_settings: Settings,
    cookie_secure: bool,
) -> None:
    configured = migrated_settings.model_copy(update={"cookie_secure": cookie_secure})

    async with _client_for_settings(configured) as (test_client, _database):
        response = await test_client.post(
            "/api/v1/auth/register",
            json={
                "email": "cookie.check@helpdesk.example",
                "name": "Cookie Check",
                "password": DEFAULT_USER_PASSWORD,
            },
        )

    assert response.status_code == 201
    set_cookie = response.headers["set-cookie"]
    attributes = [part.strip() for part in set_cookie.split(";")]
    lower_attributes = [part.lower() for part in attributes]

    assert attributes[0].startswith(f"{SESSION_COOKIE_NAME}=")
    assert "httponly" in lower_attributes
    assert "samesite=strict" in lower_attributes
    assert "path=/" in lower_attributes
    assert "max-age=28800" in lower_attributes
    assert not any(part.startswith("domain=") for part in lower_attributes)
    assert ("secure" in lower_attributes) is cookie_secure


async def test_sign_out_clears_session_cookie_and_returns_no_content(
    client: AsyncClient,
    database: Database,
) -> None:
    await persist_user(database, email="riley@helpdesk.example", password=DEFAULT_USER_PASSWORD)
    login_response = await client.post(
        "/api/v1/auth/login",
        json={"email": "riley@helpdesk.example", "password": DEFAULT_USER_PASSWORD},
    )
    assert login_response.status_code == 200

    logout_response = await client.post("/api/v1/auth/logout")

    assert logout_response.status_code == 204
    assert logout_response.content == b""
    set_cookie = logout_response.headers["set-cookie"].lower()
    assert f"{SESSION_COOKIE_NAME}=" in set_cookie
    assert "max-age=0" in set_cookie
    assert "httponly" in set_cookie
    assert "samesite=strict" in set_cookie
    assert "path=/" in set_cookie

    me_response = await client.get("/api/v1/auth/me")
    assert me_response.status_code == 401
    assert me_response.json()["type"] == "/problems/unauthenticated"


async def test_get_current_user_rejects_token_for_nonexistent_user(
    client: AsyncClient,
    migrated_settings: Settings,
) -> None:
    orphan_token = create_session_token(
        Principal(user_id=9999, role=Role.EMPLOYEE),
        migrated_settings,
    )
    client.cookies.set(SESSION_COOKIE_NAME, orphan_token)

    response = await client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json()["type"] == "/problems/unauthenticated"


async def test_demo_sign_in_returns_not_found_when_demo_mode_is_disabled(
    client: AsyncClient,
    database: Database,
) -> None:
    await persist_demo_users(database)

    response = await client.post("/api/v1/auth/demo-sign-in", json={"role": "EMPLOYEE"})

    assert response.status_code == 404
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json()["type"] == "/problems/not-found"
    assert "set-cookie" not in response.headers


async def test_demo_sign_in_signs_in_demo_employee_and_support_when_enabled(
    migrated_settings: Settings,
) -> None:
    demo_settings = migrated_settings.model_copy(update={"demo_mode": True})

    async with _client_for_settings(demo_settings) as (test_client, test_database):
        employee, support = await persist_demo_users(test_database)

        employee_response = await test_client.post(
            "/api/v1/auth/demo-sign-in",
            json={"role": "EMPLOYEE"},
        )
        assert employee_response.status_code == 200
        assert employee_response.json() == {
            "id": employee.id,
            "email": DEMO_EMPLOYEE_EMAIL,
            "name": "Demo Employee",
            "role": "EMPLOYEE",
        }
        assert (await test_client.get("/api/v1/auth/me")).json()["id"] == employee.id

        support_response = await test_client.post(
            "/api/v1/auth/demo-sign-in",
            json={"role": "SUPPORT"},
        )
        assert support_response.status_code == 200
        assert support_response.json() == {
            "id": support.id,
            "email": DEMO_SUPPORT_EMAIL,
            "name": "Demo Support",
            "role": "SUPPORT",
        }
        assert (await test_client.get("/api/v1/auth/me")).json()["id"] == support.id


async def test_demo_sign_in_returns_not_found_when_demo_account_has_not_been_seeded(
    migrated_settings: Settings,
) -> None:
    demo_settings = migrated_settings.model_copy(update={"demo_mode": True})

    async with _client_for_settings(demo_settings) as (test_client, _database):
        response = await test_client.post("/api/v1/auth/demo-sign-in", json={"role": "SUPPORT"})

    assert response.status_code == 404
    assert response.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert response.json()["type"] == "/problems/not-found"


async def test_origin_check_rejects_missing_and_wrong_origin_and_allows_matching_origin(
    app: FastAPI,
    database: Database,
    migrated_settings: Settings,
) -> None:
    user = await persist_user(database, email="origin.user@helpdesk.example")
    token = create_session_token(Principal(user_id=user.id, role=user.role), migrated_settings)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as raw:
        raw.cookies.set(SESSION_COOKIE_NAME, token)

        missing_logout = await raw.post("/api/v1/auth/logout")
        wrong_logout = await raw.post(
            "/api/v1/auth/logout",
            headers={"Origin": "https://evil.example"},
        )
        missing_ticket_edit = await raw.patch(
            "/api/v1/tickets/1",
            json={"title": "Updated title", "version": 1},
        )
        safe_me = await raw.get("/api/v1/auth/me")
        valid_logout = await raw.post(
            "/api/v1/auth/logout",
            headers={"Origin": migrated_settings.frontend_origin},
        )

    assert missing_logout.status_code == 403
    assert missing_logout.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert missing_logout.json()["type"] == "/problems/forbidden"

    assert wrong_logout.status_code == 403
    assert wrong_logout.json()["type"] == "/problems/forbidden"

    assert missing_ticket_edit.status_code == 403
    assert missing_ticket_edit.json()["type"] == "/problems/forbidden"

    assert safe_me.status_code == 200
    assert valid_logout.status_code == 204


async def test_login_rate_limit_trips_per_ip_after_five_attempts(client: AsyncClient) -> None:
    for attempt in range(5):
        response = await client.post(
            "/api/v1/auth/login",
            json={"email": f"user{attempt}@helpdesk.example", "password": "wrong-password"},
        )
        assert response.status_code == 401

    blocked = await client.post(
        "/api/v1/auth/login",
        json={"email": "user5@helpdesk.example", "password": "wrong-password"},
    )

    assert blocked.status_code == 429
    assert blocked.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert blocked.json()["type"] == "/problems/rate-limited"
    assert blocked.json()["status"] == 429


async def test_login_rate_limit_trips_per_email_across_distinct_client_ips(
    app: FastAPI,
    migrated_settings: Settings,
) -> None:
    target_email = "target.account@helpdesk.example"
    headers = {"Origin": migrated_settings.frontend_origin}

    for attempt in range(5):
        transport = ASGITransport(app=app, client=(f"203.0.113.{attempt + 1}", 1000 + attempt))
        async with AsyncClient(
            transport=transport,
            base_url="http://testserver",
            headers=headers,
        ) as ip_client:
            response = await ip_client.post(
                "/api/v1/auth/login",
                json={"email": target_email, "password": "wrong-password"},
            )
            assert response.status_code == 401

    sixth_transport = ASGITransport(app=app, client=("203.0.113.99", 2000))
    async with AsyncClient(
        transport=sixth_transport,
        base_url="http://testserver",
        headers=headers,
    ) as sixth_client:
        blocked = await sixth_client.post(
            "/api/v1/auth/login",
            json={"email": target_email.upper(), "password": "wrong-password"},
        )

    assert blocked.status_code == 429
    assert blocked.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert blocked.json()["type"] == "/problems/rate-limited"


async def test_register_rate_limit_trips_after_five_attempts(client: AsyncClient) -> None:
    for attempt in range(5):
        response = await client.post(
            "/api/v1/auth/register",
            json={
                "email": f"new.user.{attempt}@helpdesk.example",
                "name": f"User {attempt}",
                "password": DEFAULT_USER_PASSWORD,
            },
        )
        assert response.status_code == 201

    blocked = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "new.user.5@helpdesk.example",
            "name": "User 5",
            "password": DEFAULT_USER_PASSWORD,
        },
    )

    assert blocked.status_code == 429
    assert blocked.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert blocked.json()["type"] == "/problems/rate-limited"


async def test_demo_sign_in_rate_limit_trips_after_five_attempts(
    migrated_settings: Settings,
) -> None:
    demo_settings = migrated_settings.model_copy(update={"demo_mode": True})

    async with _client_for_settings(demo_settings) as (test_client, test_database):
        await persist_demo_users(test_database)

        for _ in range(5):
            response = await test_client.post(
                "/api/v1/auth/demo-sign-in",
                json={"role": "EMPLOYEE"},
            )
            assert response.status_code == 200

        blocked = await test_client.post(
            "/api/v1/auth/demo-sign-in",
            json={"role": "EMPLOYEE"},
        )

    assert blocked.status_code == 429
    assert blocked.headers["content-type"] == PROBLEM_MEDIA_TYPE
    assert blocked.json()["type"] == "/problems/rate-limited"


@asynccontextmanager
async def _client_for_settings(
    settings: Settings,
) -> AsyncIterator[tuple[AsyncClient, Database]]:
    application = create_app(settings)
    test_database = application.state.database
    assert isinstance(test_database, Database)

    try:
        async with AsyncClient(
            transport=ASGITransport(app=application),
            base_url="http://testserver",
            headers={"Origin": settings.frontend_origin},
        ) as http_client:
            yield http_client, test_database
    finally:
        await test_database.dispose()
