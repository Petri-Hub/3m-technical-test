from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Annotated, Final, TypeGuard

import jwt
from fastapi import Depends, Request, Response
from fastapi.security import APIKeyCookie

from helpdesk.core.errors import ForbiddenError, NotAuthenticatedError
from helpdesk.core.settings import Settings

SESSION_COOKIE_NAME: Final = "helpdesk_session"
SESSION_ALGORITHM: Final = "HS256"
SESSION_LIFETIME: Final = timedelta(hours=8)

_REQUIRED_CLAIMS: Final = ("sub", "role", "iat", "exp")
_STATE_CHANGING_METHODS: Final = frozenset({"POST", "PUT", "PATCH", "DELETE"})
_SESSION_COOKIE_SCHEME: Final = APIKeyCookie(
    name=SESSION_COOKIE_NAME,
    scheme_name="sessionCookie",
    auto_error=False,
)


class Role(StrEnum):
    EMPLOYEE = "EMPLOYEE"
    SUPPORT = "SUPPORT"


@dataclass(frozen=True)
class Principal:
    user_id: int
    role: Role


def create_session_token(principal: Principal, settings: Settings) -> str:
    issued_at = datetime.now(UTC)
    payload = {
        "sub": str(principal.user_id),
        "role": principal.role.value,
        "iat": issued_at,
        "exp": issued_at + SESSION_LIFETIME,
    }

    return jwt.encode(
        payload,
        settings.session_secret.get_secret_value(),
        algorithm=SESSION_ALGORITHM,
    )


def decode_session_token(token: str, settings: Settings) -> Principal:
    try:
        payload = jwt.decode(
            token,
            settings.session_secret.get_secret_value(),
            algorithms=[SESSION_ALGORITHM],
            options={"require": list(_REQUIRED_CLAIMS)},
        )
    except jwt.PyJWTError as error:
        raise NotAuthenticatedError("Invalid or expired session") from error

    return Principal(
        user_id=_parse_user_id(payload.get("sub")),
        role=_parse_role(payload.get("role")),
    )


def set_session_cookie(response: Response, principal: Principal, settings: Settings) -> None:
    token = create_session_token(principal, settings)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=int(SESSION_LIFETIME.total_seconds()),
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite="strict",
    )


def clear_session_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        secure=settings.cookie_secure,
        httponly=True,
        samesite="strict",
    )


def get_settings(request: Request) -> Settings:
    settings = request.app.state.settings
    if not isinstance(settings, Settings):
        raise RuntimeError("Settings have not been initialized on application state")

    return settings


AppSettings = Annotated[Settings, Depends(get_settings)]


def require_valid_origin(request: Request, settings: AppSettings) -> None:
    if request.method.upper() not in _STATE_CHANGING_METHODS:
        return

    origin = request.headers.get("origin")
    if origin != settings.frontend_origin:
        raise ForbiddenError("Invalid or missing Origin header")


async def current_principal(
    settings: AppSettings,
    session_token: Annotated[str | None, Depends(_SESSION_COOKIE_SCHEME)] = None,
) -> Principal:
    if session_token is None:
        raise NotAuthenticatedError("Authentication required")

    return decode_session_token(session_token, settings)


CurrentPrincipal = Annotated[Principal, Depends(current_principal)]


async def require_support(principal: CurrentPrincipal) -> Principal:
    if principal.role is not Role.SUPPORT:
        raise ForbiddenError("Support role required")

    return principal


SupportAgent = Annotated[Principal, Depends(require_support)]


def _parse_user_id(raw_subject: object) -> int:
    if not _is_numeric_text(raw_subject):
        raise NotAuthenticatedError("Invalid session claims")

    user_id = int(raw_subject)
    if user_id < 1:
        raise NotAuthenticatedError("Invalid session claims")

    return user_id


def _is_numeric_text(value: object) -> TypeGuard[str]:
    return isinstance(value, str) and value.isdigit()


def _parse_role(raw_role: object) -> Role:
    if not isinstance(raw_role, str):
        raise NotAuthenticatedError("Invalid session claims")

    try:
        return Role(raw_role)
    except ValueError as error:
        raise NotAuthenticatedError("Invalid session claims") from error
