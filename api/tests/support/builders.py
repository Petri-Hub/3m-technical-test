from typing import Final

from helpdesk.core.database import Database, write_transaction
from helpdesk.core.security import Role
from helpdesk.features.auth.models import User
from helpdesk.features.auth.passwords import hash_password
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL, DEMO_SUPPORT_EMAIL

DEFAULT_USER_PASSWORD: Final = "correct-horse-battery-staple"


def make_user(
    *,
    email: str = "alex.rivera@helpdesk.example",
    name: str = "Alex Rivera",
    password: str = DEFAULT_USER_PASSWORD,
    role: Role = Role.EMPLOYEE,
) -> User:
    return User(
        email=email.lower(),
        name=name,
        password_hash=hash_password(password),
        role=role,
    )


async def persist_user(
    database: Database,
    *,
    email: str = "alex.rivera@helpdesk.example",
    name: str = "Alex Rivera",
    password: str = DEFAULT_USER_PASSWORD,
    role: Role = Role.EMPLOYEE,
) -> User:
    user = make_user(email=email, name=name, password=password, role=role)
    async with database.session_factory() as session, write_transaction(session):
        session.add(user)

    return user


async def persist_demo_users(database: Database) -> tuple[User, User]:
    employee = await persist_user(
        database,
        email=DEMO_EMPLOYEE_EMAIL,
        name="Demo Employee",
        role=Role.EMPLOYEE,
    )
    support = await persist_user(
        database,
        email=DEMO_SUPPORT_EMAIL,
        name="Demo Support",
        role=Role.SUPPORT,
    )

    return employee, support
