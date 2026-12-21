from datetime import UTC, datetime, timedelta

import jwt
import pytest
import time_machine
from pydantic import ValidationError

from helpdesk.core.errors import NotAuthenticatedError
from helpdesk.core.security import (
    SESSION_ALGORITHM,
    Principal,
    Role,
    create_session_token,
    decode_session_token,
)
from helpdesk.core.settings import Settings
from helpdesk.features.auth.schemas import Registration, SignIn
from helpdesk.features.tickets.models import Category, Priority
from helpdesk.features.tickets.schemas import NewTicket, TicketClassification, TicketEdit


def test_session_token_round_trips_principal(settings: Settings) -> None:
    principal = Principal(user_id=42, role=Role.SUPPORT)

    token = create_session_token(principal, settings)
    decoded = decode_session_token(token, settings)

    assert decoded == principal


def test_expired_session_token_raises_not_authenticated(settings: Settings) -> None:
    start = datetime(2026, 12, 20, 10, 0, 0, tzinfo=UTC)
    with time_machine.travel(start):
        token = create_session_token(Principal(user_id=7, role=Role.EMPLOYEE), settings)

    after_expiry = start + timedelta(hours=8, seconds=1)
    with time_machine.travel(after_expiry), pytest.raises(NotAuthenticatedError):
        decode_session_token(token, settings)


def test_tampered_session_token_raises_not_authenticated(settings: Settings) -> None:
    token = create_session_token(Principal(user_id=7, role=Role.EMPLOYEE), settings)
    tampered = f"{token[:-4]}xxxx"

    with pytest.raises(NotAuthenticatedError):
        decode_session_token(tampered, settings)


def test_session_token_with_invalid_claims_raises_not_authenticated(settings: Settings) -> None:
    secret = settings.session_secret.get_secret_value()
    now = datetime.now(UTC)

    bad_subject = jwt.encode(
        {
            "sub": "not-an-int",
            "role": Role.EMPLOYEE.value,
            "iat": now,
            "exp": now + timedelta(hours=1),
        },
        secret,
        algorithm=SESSION_ALGORITHM,
    )
    bad_role = jwt.encode(
        {"sub": "5", "role": "ADMIN", "iat": now, "exp": now + timedelta(hours=1)},
        secret,
        algorithm=SESSION_ALGORITHM,
    )

    with pytest.raises(NotAuthenticatedError):
        decode_session_token(bad_subject, settings)

    with pytest.raises(NotAuthenticatedError):
        decode_session_token(bad_role, settings)


def test_ticket_edit_requires_at_least_one_editable_field() -> None:
    with pytest.raises(ValidationError):
        TicketEdit(version=1)

    valid = TicketEdit(title="  Updated VPN title  ", version=2)
    assert valid.title == "Updated VPN title"
    assert valid.version == 2


def test_ticket_classification_requires_at_least_one_field_and_forbids_extras() -> None:
    with pytest.raises(ValidationError):
        TicketClassification(version=1)

    with pytest.raises(ValidationError):
        TicketClassification.model_validate({"priority": "HIGH", "version": 1, "status": "CLOSED"})

    valid = TicketClassification(priority=Priority.URGENT, version=2)
    assert valid.category is None
    assert valid.priority is Priority.URGENT
    assert valid.version == 2


def test_request_schemas_strip_strings_and_forbid_extra_fields() -> None:
    ticket = NewTicket(
        title="  VPN drops  ",
        description="  Disconnects every ten minutes.  ",
        category=Category.IT,
        priority=Priority.HIGH,
    )

    assert ticket.title == "VPN drops"
    assert ticket.description == "Disconnects every ten minutes."

    with pytest.raises(ValidationError):
        NewTicket.model_validate(
            {
                "title": "VPN drops",
                "description": "Disconnects",
                "category": "IT",
                "priority": "HIGH",
                "status": "CLOSED",
            }
        )

    with pytest.raises(ValidationError):
        Registration(email="sam@example.com", name="Sam", password="too-short")


def test_registration_accepts_password_meeting_every_policy_rule() -> None:
    registration = Registration(
        email="sam@example.com",
        name="Sam",
        password="Correct-Horse-9",
    )

    assert registration.password == "Correct-Horse-9"


@pytest.mark.parametrize(
    ("password", "expected_message"),
    [
        ("lowercase-1234!", "Add an uppercase letter"),
        ("UPPERCASE-1234!", "Add a lowercase letter"),
        ("NoDigitsHere!!!", "Add a number"),
        ("NoSpecialChar12", "Add a special character"),
        ("alllowercase12", "Add an uppercase letter and a special character"),
        (
            "alllowercaseonly",
            "Add an uppercase letter, a number and a special character",
        ),
        (
            "123456789012",
            "Add an uppercase letter, a lowercase letter and a special character",
        ),
        (
            "!!!!!!!!!!!!",
            "Add an uppercase letter, a lowercase letter and a number",
        ),
    ],
)
def test_registration_rejects_passwords_missing_required_character_classes(
    password: str,
    expected_message: str,
) -> None:
    with pytest.raises(ValidationError) as exc_info:
        Registration(email="sam@example.com", name="Sam", password=password)

    errors = exc_info.value.errors()
    assert len(errors) == 1
    assert errors[0]["loc"] == ("password",)
    assert errors[0]["msg"] == expected_message
    assert not errors[0]["msg"].startswith("Value error,")


def test_sign_in_does_not_enforce_registration_password_policy() -> None:
    credentials = SignIn(email="sam@example.com", password="legacy")

    assert credentials.password == "legacy"
