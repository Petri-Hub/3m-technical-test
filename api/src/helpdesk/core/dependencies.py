from collections.abc import AsyncIterator
from typing import Annotated, Final

from fastapi import Depends, Request
from fastapi.security import APIKeyCookie
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import Database
from helpdesk.core.errors import ForbiddenError, NotAuthenticatedError
from helpdesk.core.live_updates import LiveUpdates
from helpdesk.core.rate_limit import RateLimiter
from helpdesk.core.security import SESSION_COOKIE_NAME, Principal, Role, decode_session_token
from helpdesk.core.settings import Settings

_STATE_CHANGING_METHODS: Final = frozenset({"POST", "PUT", "PATCH", "DELETE"})
_SESSION_COOKIE_SCHEME: Final = APIKeyCookie(
    name=SESSION_COOKIE_NAME,
    scheme_name="sessionCookie",
    auto_error=False,
)


def get_settings(request: Request) -> Settings:
    settings = request.app.state.settings
    if not isinstance(settings, Settings):
        raise RuntimeError("Settings have not been initialized on application state")

    return settings


AppSettings = Annotated[Settings, Depends(get_settings)]


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    database = request.app.state.database
    if not isinstance(database, Database):
        raise RuntimeError("Database has not been initialized on application state")

    async with database.session_factory() as session:
        yield session


DatabaseSession = Annotated[AsyncSession, Depends(get_session)]


def get_rate_limiter(request: Request) -> RateLimiter:
    rate_limiter = request.app.state.rate_limiter
    if not isinstance(rate_limiter, RateLimiter):
        raise RuntimeError("Rate limiter has not been initialized on application state")

    return rate_limiter


AppRateLimiter = Annotated[RateLimiter, Depends(get_rate_limiter)]


def get_live_updates(request: Request) -> LiveUpdates:
    live_updates = request.app.state.live_updates
    if not isinstance(live_updates, LiveUpdates):
        raise RuntimeError("Live updates broker has not been initialized on application state")

    return live_updates


AppLiveUpdates = Annotated[LiveUpdates, Depends(get_live_updates)]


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
