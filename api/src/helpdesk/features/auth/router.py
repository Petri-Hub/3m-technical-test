from fastapi import APIRouter

from helpdesk.core.database import DatabaseSession
from helpdesk.core.errors import NotImplementedYetError, problem_responses
from helpdesk.core.security import CurrentPrincipal
from helpdesk.features.auth.schemas import DemoSignIn, Registration, SignIn, UserProfile

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    operation_id="register",
    status_code=201,
    response_model=UserProfile,
    responses=problem_responses(403, 409, 422, 429, 501),
)
async def register(payload: Registration, session: DatabaseSession) -> UserProfile:
    raise NotImplementedYetError()


@router.post(
    "/login",
    operation_id="signIn",
    response_model=UserProfile,
    responses=problem_responses(401, 403, 422, 429, 501),
)
async def sign_in(payload: SignIn, session: DatabaseSession) -> UserProfile:
    raise NotImplementedYetError()


@router.post(
    "/logout",
    operation_id="signOut",
    status_code=204,
    responses=problem_responses(403, 501),
)
async def sign_out() -> None:
    raise NotImplementedYetError()


@router.get(
    "/me",
    operation_id="getCurrentUser",
    response_model=UserProfile,
    responses=problem_responses(401, 501),
)
async def get_current_user(principal: CurrentPrincipal, session: DatabaseSession) -> UserProfile:
    raise NotImplementedYetError()


@router.post(
    "/demo-sign-in",
    operation_id="demoSignIn",
    response_model=UserProfile,
    responses=problem_responses(403, 404, 422, 429, 501),
)
async def demo_sign_in(payload: DemoSignIn, session: DatabaseSession) -> UserProfile:
    raise NotImplementedYetError()
