from datetime import datetime
from typing import Any, Final

from sqlalchemy import ColumnElement, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from helpdesk.features.tickets.models import (
    Category,
    Priority,
    Ticket,
    TicketEvent,
    TicketEventType,
    TicketStatus,
)
from helpdesk.features.tickets.schemas import (
    MAX_INTEGER,
    NewTicket,
    SortOrder,
    TicketEdit,
    TicketListQuery,
    TicketSort,
)

_LIKE_ESCAPE: Final = "\\"


def page_offset(page: int, page_size: int) -> int:
    return (page - 1) * page_size


class TicketRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(
        self,
        payload: NewTicket,
        reporter_id: int,
        created_at: datetime,
    ) -> Ticket:
        ticket = await self._insert_ticket(payload, reporter_id, created_at)
        await self._record_creation(ticket.id, reporter_id, created_at)

        return ticket

    async def list_page(
        self,
        query: TicketListQuery,
        reporter_id: int | None,
    ) -> tuple[list[Ticket], int]:
        conditions = _filter_conditions(query, reporter_id)
        total = await self._count_matching(conditions)
        tickets = await self._fetch_page(conditions, query)

        return (tickets, total)

    async def find(self, ticket_id: int) -> Ticket | None:
        result = await self._session.execute(
            select(Ticket).where(Ticket.id == ticket_id).execution_options(populate_existing=True)
        )
        return result.scalar_one_or_none()

    async def find_detail(self, ticket_id: int) -> Ticket | None:
        result = await self._session.execute(
            select(Ticket)
            .options(
                selectinload(Ticket.reporter),
                selectinload(Ticket.assignee),
                selectinload(Ticket.events).selectinload(TicketEvent.actor),
            )
            .where(Ticket.id == ticket_id)
            .execution_options(populate_existing=True)
        )
        return result.scalar_one_or_none()

    async def apply_edit(
        self,
        ticket_id: int,
        payload: TicketEdit,
        changed_at: datetime,
    ) -> bool:
        changes = _edit_values(payload, changed_at)
        result = await self._session.execute(
            update(Ticket)
            .where(
                Ticket.id == ticket_id,
                Ticket.version == payload.version,
                Ticket.status == TicketStatus.OPEN,
            )
            .values(**changes)
            .returning(Ticket.id)
        )
        return result.scalar_one_or_none() is not None

    async def record_edit(
        self,
        ticket_id: int,
        actor_id: int,
        occurred_at: datetime,
    ) -> None:
        self._session.add(
            TicketEvent(
                ticket_id=ticket_id,
                type=TicketEventType.EDITED,
                from_status=TicketStatus.OPEN,
                to_status=TicketStatus.OPEN,
                actor_id=actor_id,
                occurred_at=occurred_at,
            )
        )
        await self._session.flush()

    async def apply_classification(
        self,
        ticket_id: int,
        expected_version: int,
        category: Category,
        priority: Priority,
        changed_at: datetime,
    ) -> bool:
        result = await self._session.execute(
            update(Ticket)
            .where(
                Ticket.id == ticket_id,
                Ticket.version == expected_version,
                Ticket.status != TicketStatus.CLOSED,
            )
            .values(
                category=category,
                priority=priority,
                version=Ticket.version + 1,
                updated_at=changed_at,
            )
            .returning(Ticket.id)
        )
        return result.scalar_one_or_none() is not None

    async def record_reclassification(
        self,
        ticket_id: int,
        status: TicketStatus,
        category: Category,
        priority: Priority,
        actor_id: int,
        occurred_at: datetime,
    ) -> None:
        self._session.add(
            TicketEvent(
                ticket_id=ticket_id,
                type=TicketEventType.RECLASSIFIED,
                from_status=None,
                to_status=status,
                category=category,
                priority=priority,
                actor_id=actor_id,
                occurred_at=occurred_at,
            )
        )
        await self._session.flush()

    async def apply_move(
        self,
        ticket_id: int,
        expected_version: int,
        to_status: TicketStatus,
        assignee_id: int | None,
        changed_at: datetime,
    ) -> bool:
        result = await self._session.execute(
            update(Ticket)
            .where(Ticket.id == ticket_id, Ticket.version == expected_version)
            .values(
                status=to_status,
                assignee_id=assignee_id,
                version=Ticket.version + 1,
                updated_at=changed_at,
            )
            .returning(Ticket.id)
        )
        return result.scalar_one_or_none() is not None

    async def record_status_change(
        self,
        ticket_id: int,
        from_status: TicketStatus,
        to_status: TicketStatus,
        actor_id: int,
        occurred_at: datetime,
    ) -> None:
        self._session.add(
            TicketEvent(
                ticket_id=ticket_id,
                type=TicketEventType.STATUS_CHANGED,
                from_status=from_status,
                to_status=to_status,
                actor_id=actor_id,
                occurred_at=occurred_at,
            )
        )
        await self._session.flush()

    async def _insert_ticket(
        self,
        payload: NewTicket,
        reporter_id: int,
        created_at: datetime,
    ) -> Ticket:
        ticket = Ticket(
            title=payload.title,
            description=payload.description,
            category=payload.category,
            priority=payload.priority,
            status=TicketStatus.OPEN,
            reporter_id=reporter_id,
            version=1,
            created_at=created_at,
            updated_at=created_at,
        )
        self._session.add(ticket)
        await self._session.flush()

        return ticket

    async def _record_creation(
        self,
        ticket_id: int,
        reporter_id: int,
        occurred_at: datetime,
    ) -> None:
        self._session.add(
            TicketEvent(
                ticket_id=ticket_id,
                type=TicketEventType.CREATED,
                from_status=None,
                to_status=TicketStatus.OPEN,
                actor_id=reporter_id,
                occurred_at=occurred_at,
            )
        )
        await self._session.flush()

    async def _count_matching(self, conditions: list[ColumnElement[bool]]) -> int:
        result = await self._session.execute(select(func.count(Ticket.id)).where(*conditions))

        return int(result.scalar_one())

    async def _fetch_page(
        self,
        conditions: list[ColumnElement[bool]],
        query: TicketListQuery,
    ) -> list[Ticket]:
        rows = (
            await self._session.execute(
                select(Ticket)
                .options(selectinload(Ticket.reporter), selectinload(Ticket.assignee))
                .where(*conditions)
                .order_by(*_sort_order(query))
                .offset(page_offset(query.page, query.page_size))
                .limit(query.page_size)
            )
        ).scalars()

        return list(rows)


def _filter_conditions(
    query: TicketListQuery,
    reporter_id: int | None,
) -> list[ColumnElement[bool]]:
    conditions: list[ColumnElement[bool]] = []

    if reporter_id is not None:
        conditions.append(Ticket.reporter_id == reporter_id)

    if query.status:
        conditions.append(Ticket.status.in_(query.status))

    if query.category:
        conditions.append(Ticket.category.in_(query.category))

    if query.priority:
        conditions.append(Ticket.priority.in_(query.priority))

    if query.search is not None:
        conditions.append(_search_condition(query.search))

    return conditions


def _search_condition(term: str) -> ColumnElement[bool]:
    pattern = f"%{_escape_like(term)}%"
    text_matches: list[ColumnElement[bool]] = [
        Ticket.title.ilike(pattern, escape=_LIKE_ESCAPE),
        Ticket.description.ilike(pattern, escape=_LIKE_ESCAPE),
    ]

    ticket_id = _parse_ticket_id(term)
    if ticket_id is not None:
        text_matches.append(Ticket.id == ticket_id)

    return or_(*text_matches)


def _escape_like(value: str) -> str:
    return (
        value.replace(_LIKE_ESCAPE, _LIKE_ESCAPE + _LIKE_ESCAPE)
        .replace("%", f"{_LIKE_ESCAPE}%")
        .replace("_", f"{_LIKE_ESCAPE}_")
    )


def _parse_ticket_id(term: str) -> int | None:
    digits = term.removeprefix("#")
    if not digits or not digits.isascii() or not digits.isdigit():
        return None

    ticket_id = int(digits)
    if ticket_id < 1 or ticket_id > MAX_INTEGER:
        return None

    return ticket_id


def _sort_order(query: TicketListQuery) -> tuple[ColumnElement[Any], ...]:
    if query.sort is TicketSort.PRIORITY:
        if query.order is SortOrder.DESC:
            return (Ticket.priority.desc(), Ticket.id.desc())
        return (Ticket.priority.asc(), Ticket.id.asc())

    if query.order is SortOrder.DESC:
        return (Ticket.id.desc(),)
    return (Ticket.id.asc(),)


def _edit_values(payload: TicketEdit, changed_at: datetime) -> dict[str, Any]:
    changes: dict[str, Any] = {
        "version": Ticket.version + 1,
        "updated_at": changed_at,
    }

    if payload.title is not None:
        changes["title"] = payload.title

    if payload.description is not None:
        changes["description"] = payload.description

    if payload.category is not None:
        changes["category"] = payload.category

    if payload.priority is not None:
        changes["priority"] = payload.priority

    return changes
