from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.security import Role
from helpdesk.features.auth.models import User


class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def find_by_id(self, user_id: int) -> User | None:
        return await self._session.get(User, user_id)

    async def find_by_email(self, email: str) -> User | None:
        statement = select(User).where(User.email == email)
        result = await self._session.execute(statement)

        return result.scalar_one_or_none()

    async def add(self, *, email: str, name: str, password_hash: str, role: Role) -> User:
        user = User(
            email=email,
            name=name,
            password_hash=password_hash,
            role=role,
        )
        self._session.add(user)
        await self._session.flush()

        return user
