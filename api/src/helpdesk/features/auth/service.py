import asyncio
from typing import Annotated, Final

from fastapi import Depends
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import DatabaseSession, write_transaction
from helpdesk.core.errors import EmailTakenError, NotAuthenticatedError, NotFoundError
from helpdesk.core.security import AppSettings, Principal, Role
from helpdesk.core.settings import Settings
from helpdesk.features.auth.models import User
from helpdesk.features.auth.passwords import (
    hash_password,
    verify_dummy_password,
    verify_password,
)
from helpdesk.features.auth.repository import UserRepository
from helpdesk.features.auth.schemas import Registration, SignIn, UserProfile

DEMO_EMPLOYEE_EMAIL: Final = "employee@helpdesk.example"
DEMO_SUPPORT_EMAIL: Final = "support@helpdesk.example"
DEMO_EMAILS: Final[dict[Role, str]] = {
    Role.EMPLOYEE: DEMO_EMPLOYEE_EMAIL,
    Role.SUPPORT: DEMO_SUPPORT_EMAIL,
}

_INVALID_CREDENTIALS_MESSAGE: Final = "Invalid email or password"


def demo_email_for(role: Role) -> str:
    return DEMO_EMAILS[role]


class AuthService:
    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self._session = session
        self._settings = settings
        self._users = UserRepository(session)

    async def register(self, registration: Registration) -> UserProfile:
        normalized_email = registration.email.lower()
        password_hash = await asyncio.to_thread(hash_password, registration.password)

        user = await self._create_employee(normalized_email, registration.name, password_hash)

        return UserProfile.model_validate(user)

    async def sign_in(self, credentials: SignIn) -> UserProfile:
        normalized_email = credentials.email.lower()
        user = await self._users.find_by_email(normalized_email)

        verified = await self._verify_credentials(user, credentials.password)
        if user is None or not verified:
            raise NotAuthenticatedError(_INVALID_CREDENTIALS_MESSAGE)

        return UserProfile.model_validate(user)

    async def current_user(self, principal: Principal) -> UserProfile:
        user = await self._users.find_by_id(principal.user_id)
        if user is None:
            raise NotAuthenticatedError("Authentication required")

        return UserProfile.model_validate(user)

    async def demo_sign_in(self, role: Role) -> UserProfile:
        if not self._settings.demo_mode:
            raise NotFoundError("Demo sign-in is disabled")

        user = await self._users.find_by_email(demo_email_for(role))
        if user is None:
            raise NotFoundError("Demo account is not available")

        return UserProfile.model_validate(user)

    async def _create_employee(self, email: str, name: str, password_hash: str) -> User:
        try:
            async with write_transaction(self._session):
                existing = await self._users.find_by_email(email)
                if existing is not None:
                    raise EmailTakenError()

                return await self._users.add(
                    email=email,
                    name=name,
                    password_hash=password_hash,
                    role=Role.EMPLOYEE,
                )
        except IntegrityError as error:
            raise EmailTakenError() from error

    async def _verify_credentials(self, user: User | None, password: str) -> bool:
        if user is None:
            await asyncio.to_thread(verify_dummy_password, password)
            return False

        return await asyncio.to_thread(verify_password, password, user.password_hash)


def get_auth_service(session: DatabaseSession, settings: AppSettings) -> AuthService:
    return AuthService(session, settings)


CurrentAuthService = Annotated[AuthService, Depends(get_auth_service)]
