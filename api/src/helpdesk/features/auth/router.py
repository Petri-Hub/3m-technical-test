from fastapi import APIRouter, Depends, Request, Response

from helpdesk.core.errors import problem_responses
from helpdesk.core.rate_limit import AppRateLimiter, client_ip
from helpdesk.core.security import (
    AppSettings,
    CurrentPrincipal,
    Principal,
    clear_session_cookie,
    set_session_cookie,
)
from helpdesk.features.auth.schemas import DemoSignIn, Registration, SignIn, UserProfile
from helpdesk.features.auth.service import CurrentAuthService, demo_email_for

router = APIRouter(prefix="/auth", tags=["auth"])


async def _limit_registration(
    payload: Registration,
    request: Request,
    rate_limiter: AppRateLimiter,
) -> None:
    await rate_limiter.enforce(
        "auth:register",
        ("ip", client_ip(request)),
        ("email", payload.email.lower()),
    )


async def _limit_sign_in(
    payload: SignIn,
    request: Request,
    rate_limiter: AppRateLimiter,
) -> None:
    await rate_limiter.enforce(
        "auth:login",
        ("ip", client_ip(request)),
        ("email", payload.email.lower()),
    )


async def _limit_demo_sign_in(
    payload: DemoSignIn,
    request: Request,
    rate_limiter: AppRateLimiter,
) -> None:
    await rate_limiter.enforce(
        "auth:demo-sign-in",
        ("ip", client_ip(request)),
        ("email", demo_email_for(payload.role)),
    )


@router.post(
    "/register",
    operation_id="register",
    status_code=201,
    response_model=UserProfile,
    responses=problem_responses(400, 403, 409, 422, 429, 501),
    dependencies=[Depends(_limit_registration)],
)
async def register(
    payload: Registration,
    response: Response,
    service: CurrentAuthService,
    settings: AppSettings,
) -> UserProfile:
    profile = await service.register(payload)
    set_session_cookie(response, Principal(user_id=profile.id, role=profile.role), settings)

    return profile


@router.post(
    "/login",
    operation_id="signIn",
    response_model=UserProfile,
    responses=problem_responses(400, 401, 403, 422, 429, 501),
    dependencies=[Depends(_limit_sign_in)],
)
async def sign_in(
    payload: SignIn,
    response: Response,
    service: CurrentAuthService,
    settings: AppSettings,
) -> UserProfile:
    profile = await service.sign_in(payload)
    set_session_cookie(response, Principal(user_id=profile.id, role=profile.role), settings)

    return profile


@router.post(
    "/logout",
    operation_id="signOut",
    status_code=204,
    responses=problem_responses(403, 501),
)
async def sign_out(response: Response, settings: AppSettings) -> None:
    clear_session_cookie(response, settings)


@router.get(
    "/me",
    operation_id="getCurrentUser",
    response_model=UserProfile,
    responses=problem_responses(401, 501),
)
async def get_current_user(
    principal: CurrentPrincipal,
    service: CurrentAuthService,
) -> UserProfile:
    return await service.current_user(principal)


@router.post(
    "/demo-sign-in",
    operation_id="demoSignIn",
    response_model=UserProfile,
    responses=problem_responses(400, 403, 404, 422, 429, 501),
    dependencies=[Depends(_limit_demo_sign_in)],
)
async def demo_sign_in(
    payload: DemoSignIn,
    response: Response,
    service: CurrentAuthService,
    settings: AppSettings,
) -> UserProfile:
    profile = await service.demo_sign_in(payload.role)
    set_session_cookie(response, Principal(user_id=profile.id, role=profile.role), settings)

    return profile
