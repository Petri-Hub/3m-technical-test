from typing import Annotated

from fastapi import Depends, Request

from helpdesk.core.dependencies import AppRateLimiter, AppSettings, DatabaseSession
from helpdesk.core.rate_limit import client_ip
from helpdesk.features.auth.schemas import DemoSignIn, Registration, SignIn
from helpdesk.features.auth.service import AuthService, demo_email_for


def get_auth_service(session: DatabaseSession, settings: AppSettings) -> AuthService:
    return AuthService(session, settings)


CurrentAuthService = Annotated[AuthService, Depends(get_auth_service)]


async def limit_registration(
    payload: Registration,
    request: Request,
    rate_limiter: AppRateLimiter,
) -> Registration:
    await rate_limiter.enforce(
        "auth:register",
        ("ip", client_ip(request)),
        ("email", payload.email.lower()),
    )

    return payload


LimitedRegistration = Annotated[Registration, Depends(limit_registration)]


async def limit_sign_in(
    payload: SignIn,
    request: Request,
    rate_limiter: AppRateLimiter,
) -> SignIn:
    await rate_limiter.enforce(
        "auth:login",
        ("ip", client_ip(request)),
        ("email", payload.email.lower()),
    )

    return payload


LimitedSignIn = Annotated[SignIn, Depends(limit_sign_in)]


async def limit_demo_sign_in(
    payload: DemoSignIn,
    request: Request,
    rate_limiter: AppRateLimiter,
) -> DemoSignIn:
    await rate_limiter.enforce(
        "auth:demo-sign-in",
        ("ip", client_ip(request)),
        ("email", demo_email_for(payload.role)),
    )

    return payload


LimitedDemoSignIn = Annotated[DemoSignIn, Depends(limit_demo_sign_in)]
