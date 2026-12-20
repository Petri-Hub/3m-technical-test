from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import DatabaseSession, utc_now, write_transaction
from helpdesk.core.errors import DomainError, ForbiddenError, TicketNotEditableError
from helpdesk.core.live_updates import AppLiveUpdates, LiveUpdates, TicketChanged
from helpdesk.core.security import Principal, Role
from helpdesk.features.auth.models import User
from helpdesk.features.tickets import workflow
from helpdesk.features.tickets.models import Ticket, TicketEvent, TicketStatus
from helpdesk.features.tickets.repository import TicketRepository
from helpdesk.features.tickets.schemas import (
    NewTicket,
    PersonRef,
    TicketDetail,
    TicketEdit,
    TicketEventView,
    TicketListQuery,
    TicketPage,
    TicketSummary,
)


class TicketNotFoundError(DomainError):
    status = 404
    problem = "/problems/not-found"
    title = "Ticket not found"

    def __init__(self, ticket_id: int) -> None:
        super().__init__(f"Ticket #{ticket_id} was not found")
        self.ticket_id = ticket_id


class VersionConflictError(DomainError):
    status = 409
    problem = "/problems/version-conflict"
    title = "Someone changed this ticket first"

    def __init__(self, current: TicketDetail) -> None:
        changed_by = current.history[-1].actor if current.history else current.reporter
        super().__init__(f"Ticket #{current.id} was updated by {changed_by.name}")
        self.current = current
        self.changed_by = changed_by

    def extensions(self) -> dict[str, object]:
        return {
            "current": self.current.model_dump(mode="json"),
            "changed_by": self.changed_by.model_dump(mode="json"),
        }


class TicketService:
    def __init__(self, session: AsyncSession, live_updates: LiveUpdates) -> None:
        self._session = session
        self._tickets = TicketRepository(session)
        self._live_updates = live_updates

    async def list_tickets(self, query: TicketListQuery, principal: Principal) -> TicketPage:
        reporter_id = principal.user_id if principal.role is Role.EMPLOYEE else None
        tickets, total = await self._tickets.list_page(query, reporter_id)

        return TicketPage(
            items=[_to_ticket_summary(ticket) for ticket in tickets],
            total=total,
            page=query.page,
            page_size=query.page_size,
        )

    async def create(self, payload: NewTicket, principal: Principal) -> TicketDetail:
        async with write_transaction(self._session):
            ticket = await self._tickets.create(payload, principal.user_id, utc_now())

        self._live_updates.publish(
            TicketChanged.created(ticket.id, ticket.version, ticket.reporter_id)
        )

        return await self._load_detail(ticket.id)

    async def detail(self, ticket_id: int, principal: Principal) -> TicketDetail:
        ticket = await self._existing_detail(ticket_id)
        _require_can_view(ticket, principal)

        return _to_ticket_detail(ticket)

    async def edit(
        self,
        ticket_id: int,
        payload: TicketEdit,
        principal: Principal,
    ) -> TicketDetail:
        async with write_transaction(self._session):
            ticket = await self._existing_ticket(ticket_id)
            _require_reporter(ticket, principal)
            await self._require_current_version(ticket, payload.version)
            _require_open(ticket)

            changed_at = utc_now()
            applied = await self._tickets.apply_edit(ticket.id, payload, changed_at)
            if not applied:
                raise VersionConflictError(await self._load_detail(ticket.id))

            await self._tickets.record_edit(ticket.id, principal.user_id, changed_at)

        self._live_updates.publish(
            TicketChanged.updated(ticket.id, payload.version + 1, ticket.reporter_id)
        )

        return await self._load_detail(ticket.id)

    async def transition(
        self,
        ticket_id: int,
        to_status: TicketStatus,
        expected_version: int,
        agent: Principal,
    ) -> TicketDetail:
        async with write_transaction(self._session):
            ticket = await self._existing_ticket(ticket_id)
            previous_status = ticket.status
            assignee_id = _next_assignee(ticket, to_status, expected_version, agent.user_id)

            changed_at = utc_now()
            applied = await self._tickets.apply_move(
                ticket.id,
                expected_version,
                to_status,
                assignee_id,
                changed_at,
            )
            if not applied:
                raise VersionConflictError(await self._load_detail(ticket.id))

            await self._tickets.record_status_change(
                ticket.id,
                previous_status,
                to_status,
                agent.user_id,
                changed_at,
            )

        self._live_updates.publish(
            TicketChanged.updated(ticket.id, expected_version + 1, ticket.reporter_id)
        )

        return await self._load_detail(ticket.id)

    async def _existing_ticket(self, ticket_id: int) -> Ticket:
        ticket = await self._tickets.find(ticket_id)
        if ticket is None:
            raise TicketNotFoundError(ticket_id)

        return ticket

    async def _require_current_version(self, ticket: Ticket, expected_version: int) -> None:
        if ticket.version != expected_version:
            raise VersionConflictError(await self._load_detail(ticket.id))

    async def _load_detail(self, ticket_id: int) -> TicketDetail:
        return _to_ticket_detail(await self._existing_detail(ticket_id))

    async def _existing_detail(self, ticket_id: int) -> Ticket:
        ticket = await self._tickets.find_detail(ticket_id)
        if ticket is None:
            raise TicketNotFoundError(ticket_id)

        return ticket


def get_ticket_service(
    session: DatabaseSession,
    live_updates: AppLiveUpdates,
) -> TicketService:
    return TicketService(session, live_updates)


CurrentTicketService = Annotated[TicketService, Depends(get_ticket_service)]


def _require_can_view(ticket: Ticket, principal: Principal) -> None:
    if principal.role is Role.EMPLOYEE and ticket.reporter_id != principal.user_id:
        raise ForbiddenError("You can only view your own tickets")


def _require_reporter(ticket: Ticket, principal: Principal) -> None:
    if ticket.reporter_id != principal.user_id:
        raise ForbiddenError("Only the reporter can edit this ticket")


def _require_open(ticket: Ticket) -> None:
    if ticket.status is not TicketStatus.OPEN:
        raise TicketNotEditableError("Tickets can only be edited while OPEN")


def _next_assignee(
    ticket: Ticket,
    to_status: TicketStatus,
    expected_version: int,
    actor_id: int,
) -> int | None:
    if ticket.version != expected_version:
        return ticket.assignee_id

    move = workflow.move(ticket.status, to_status)
    return move.assignee_after(ticket, actor_id)


def _to_ticket_summary(ticket: Ticket) -> TicketSummary:
    return TicketSummary(
        id=ticket.id,
        title=ticket.title,
        category=ticket.category,
        priority=ticket.priority,
        status=ticket.status,
        reporter=_to_person_ref(ticket.reporter),
        assignee=_to_person_ref(ticket.assignee) if ticket.assignee is not None else None,
        version=ticket.version,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
    )


def _to_ticket_detail(ticket: Ticket) -> TicketDetail:
    return TicketDetail(
        id=ticket.id,
        title=ticket.title,
        description=ticket.description,
        category=ticket.category,
        priority=ticket.priority,
        status=ticket.status,
        reporter=_to_person_ref(ticket.reporter),
        assignee=_to_person_ref(ticket.assignee) if ticket.assignee is not None else None,
        version=ticket.version,
        created_at=ticket.created_at,
        updated_at=ticket.updated_at,
        history=[_to_event_view(event) for event in ticket.events],
    )


def _to_event_view(event: TicketEvent) -> TicketEventView:
    return TicketEventView(
        id=event.id,
        type=event.type,
        from_status=event.from_status,
        to_status=event.to_status,
        actor=_to_person_ref(event.actor),
        occurred_at=event.occurred_at,
    )


def _to_person_ref(user: User) -> PersonRef:
    return PersonRef(id=user.id, name=user.name)
