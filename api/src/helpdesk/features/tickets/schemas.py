from datetime import datetime
from enum import StrEnum
from typing import Final, Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from helpdesk.features.tickets.models import Category, Priority, TicketEventType, TicketStatus

MAX_INTEGER: Final = 2_147_483_647
MAX_SEARCH_LENGTH: Final = 100


class TicketSort(StrEnum):
    CREATED = "created"
    PRIORITY = "priority"


class SortOrder(StrEnum):
    DESC = "desc"
    ASC = "asc"


class NewTicket(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=1, max_length=5000)
    category: Category
    priority: Priority


class TicketEdit(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str | None = Field(default=None, min_length=3, max_length=120)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    category: Category | None = None
    priority: Priority | None = None
    version: int = Field(ge=1, le=MAX_INTEGER)

    @model_validator(mode="after")
    def _require_at_least_one_change(self) -> Self:
        editable_values = (self.title, self.description, self.category, self.priority)
        if all(value is None for value in editable_values):
            raise ValueError("At least one editable field must be provided")

        return self


class TicketClassification(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    category: Category | None = None
    priority: Priority | None = None
    version: int = Field(ge=1, le=MAX_INTEGER)

    @model_validator(mode="after")
    def _require_at_least_one_field(self) -> Self:
        if self.category is None and self.priority is None:
            raise ValueError("At least one classification field must be provided")

        return self


class TransitionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    to_status: TicketStatus
    version: int = Field(ge=1, le=MAX_INTEGER)


class PersonRef(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, str_strip_whitespace=True)

    id: int = Field(ge=1)
    name: str = Field(min_length=1, max_length=120)


class TicketSummary(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, str_strip_whitespace=True)

    id: int = Field(ge=1)
    title: str = Field(min_length=3, max_length=120)
    category: Category
    priority: Priority
    status: TicketStatus
    reporter: PersonRef
    assignee: PersonRef | None = None
    version: int = Field(ge=1)
    created_at: datetime
    updated_at: datetime


class TicketEventView(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True, str_strip_whitespace=True)

    id: int = Field(ge=1)
    type: TicketEventType
    from_status: TicketStatus | None = None
    to_status: TicketStatus
    category: Category | None = None
    priority: Priority | None = None
    actor: PersonRef
    occurred_at: datetime


class TicketDetail(TicketSummary):
    description: str = Field(min_length=1, max_length=5000)
    history: list[TicketEventView]


class TicketPage(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    items: list[TicketSummary]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)


class TicketListQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    status: list[TicketStatus] = Field(default_factory=list)
    category: list[Category] = Field(default_factory=list)
    priority: list[Priority] = Field(default_factory=list)
    search: str | None = Field(default=None, max_length=MAX_SEARCH_LENGTH)
    sort: TicketSort = TicketSort.CREATED
    order: SortOrder = SortOrder.DESC
    page: int = Field(default=1, ge=1, le=MAX_INTEGER)
    page_size: int = Field(default=25, ge=1, le=100)

    @field_validator("search", mode="after")
    @classmethod
    def _empty_search_to_none(cls, value: str | None) -> str | None:
        if value == "":
            return None

        return value
