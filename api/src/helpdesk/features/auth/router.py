from fastapi import APIRouter, Response

from helpdesk.core.dependencies import AppSettings, CurrentPrincipal
from helpdesk.core.problem_details import problem_responses
from helpdesk.core.security import Principal, clear_session_cookie, set_session_cookie
from helpdesk.features.auth.dependencies import (
    CurrentAuthService,
    LimitedDemoSignIn,
    LimitedRegistration,
    LimitedSignIn,
)
from helpdesk.features.auth.schemas import UserProfile

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    operation_id="register",
    status_code=201,
    response_model=UserProfile,
    responses=problem_responses(400, 403, 409, 422, 429),
)
async def register(
    payload: LimitedRegistration,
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
    responses=problem_responses(400, 401, 403, 422, 429),
)
async def sign_in(
    payload: LimitedSignIn,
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
    responses=problem_responses(403),
)
async def sign_out(response: Response, settings: AppSettings) -> None:
    clear_session_cookie(response, settings)


@router.get(
    "/me",
    operation_id="getCurrentUser",
    response_model=UserProfile,
    responses=problem_responses(401),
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
    responses=problem_responses(400, 403, 404, 422, 429),
)
async def demo_sign_in(
    payload: LimitedDemoSignIn,
    response: Response,
    service: CurrentAuthService,
    settings: AppSettings,
) -> UserProfile:
    profile = await service.demo_sign_in(payload.role)
    set_session_cookie(response, Principal(user_id=profile.id, role=profile.role), settings)

    return profile
