from collections.abc import Callable
from typing import Final

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic_core import PydanticCustomError

from helpdesk.core.security import Role

PASSWORD_POLICY_DESCRIPTION: Final = (
    "12 to 128 characters, including at least one uppercase letter, "
    "one lowercase letter, one number and one special character."
)

_PASSWORD_REQUIREMENTS: Final[tuple[tuple[str, Callable[[str], bool]], ...]] = (
    ("an uppercase letter", lambda value: any(character.isupper() for character in value)),
    ("a lowercase letter", lambda value: any(character.islower() for character in value)),
    ("a number", lambda value: any(character.isdigit() for character in value)),
    ("a special character", lambda value: any(not character.isalnum() for character in value)),
)


class Registration(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr = Field(max_length=254)
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(
        min_length=12,
        max_length=128,
        description=PASSWORD_POLICY_DESCRIPTION,
    )

    @field_validator("password")
    @classmethod
    def _enforce_password_policy(cls, value: str) -> str:
        missing = _missing_password_requirements(value)
        if not missing:
            return value

        raise PydanticCustomError(
            "password_policy",
            "Add {missing}",
            {"missing": _join_phrases(missing)},
        )


class SignIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=1, max_length=128)


class DemoSignIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    role: Role


class UserProfile(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, str_strip_whitespace=True)

    id: int = Field(ge=1)
    email: EmailStr = Field(max_length=254)
    name: str = Field(min_length=1, max_length=120)
    role: Role


def _missing_password_requirements(password: str) -> list[str]:
    return [phrase for phrase, check in _PASSWORD_REQUIREMENTS if not check(password)]


def _join_phrases(phrases: list[str]) -> str:
    if len(phrases) == 1:
        return phrases[0]

    return f"{', '.join(phrases[:-1])} and {phrases[-1]}"
