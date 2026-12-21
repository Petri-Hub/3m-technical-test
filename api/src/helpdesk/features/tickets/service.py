from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from helpdesk.core.database import utc_now, write_transaction
from helpdesk.core.errors import ForbiddenError, NotFoundError
from helpdesk.core.live_updates import LiveUpdates, TicketChanged
from helpdesk.core.security import Principal, Role
from helpdesk.features.tickets import workflow
from helpdesk.features.tickets.errors import TicketNotEditableError, VersionConflictError
from helpdesk.features.tickets.models import Category, Priority, Ticket, TicketStatus
from helpdesk.features.tickets.repository import TicketRepository
from helpdesk.features.tickets.schemas import (
    NewTicket,
    TicketClassification,
    TicketDetail,
    TicketEdit,
    TicketEventView,
    TicketListQuery,
    TicketPage,
    TicketSummary,
)


class TicketService:
    def __init__(self, session: AsyncSession, live_updates: LiveUpdates) -> None:
        self._session = session
        self._tickets = TicketRepository(session)
        self._live_updates = live_updates

    async def list_tickets(self, query: TicketListQuery, principal: Principal) -> TicketPage:
        reporter_id = principal.user_id if principal.role is Role.EMPLOYEE else None
        tickets, total = await self._tickets.list_page(query, reporter_id)

        return TicketPage(
            items=[
                TicketSummary.model_validate(ticket, from_attributes=True) for ticket in tickets
            ],
            total=total,
            page=query.page,
            page_size=query.page_size,
        )

    async def create(self, payload: NewTicket, principal: Principal) -> TicketDetail:
        async with write_transaction(self._session):
            ticket = await self._tickets.create(payload, principal.user_id, utc_now())

        self._publish_created(ticket)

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
            await self._save_edit(ticket.id, payload, changed_at)
            await self._tickets.record_edit(ticket.id, principal.user_id, changed_at)

        self._publish_updated(ticket, version=payload.version + 1)

        return await self._load_detail(ticket.id)

    async def classify(
        self,
        ticket_id: int,
        payload: TicketClassification,
        agent: Principal,
    ) -> TicketDetail:
        async with write_transaction(self._session):
            ticket = await self._existing_ticket(ticket_id)
            await self._require_current_version(ticket, payload.version)
            _require_not_closed(ticket)

            current_status = ticket.status
            next_category = payload.category or ticket.category
            next_priority = payload.priority or ticket.priority
            changed_at = utc_now()

            await self._save_classification(
                ticket.id,
                payload.version,
                next_category,
                next_priority,
                changed_at,
            )
            await self._tickets.record_reclassification(
                ticket.id,
                current_status,
                next_category,
                next_priority,
                agent.user_id,
                changed_at,
            )

        self._publish_updated(ticket, version=payload.version + 1)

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
            await self._save_transition(
                ticket.id,
                expected_version,
                to_status,
                assignee_id,
                changed_at,
            )
            await self._tickets.record_status_change(
                ticket.id,
                previous_status,
                to_status,
                agent.user_id,
                changed_at,
            )

        self._publish_updated(ticket, version=expected_version + 1)

        return await self._load_detail(ticket.id)

    async def _existing_ticket(self, ticket_id: int) -> Ticket:
        ticket = await self._tickets.find(ticket_id)
        if ticket is None:
            raise NotFoundError(f"Ticket #{ticket_id} was not found")

        return ticket

    async def _require_current_version(self, ticket: Ticket, expected_version: int) -> None:
        if ticket.version != expected_version:
            raise VersionConflictError(await self._load_detail(ticket.id))

    async def _save_edit(
        self,
        ticket_id: int,
        payload: TicketEdit,
        changed_at: datetime,
    ) -> None:
        applied = await self._tickets.apply_edit(ticket_id, payload, changed_at)
        if not applied:
            raise VersionConflictError(await self._load_detail(ticket_id))

    async def _save_classification(
        self,
        ticket_id: int,
        expected_version: int,
        category: Category,
        priority: Priority,
        changed_at: datetime,
    ) -> None:
        applied = await self._tickets.apply_classification(
            ticket_id,
            expected_version,
            category,
            priority,
            changed_at,
        )
        if not applied:
            raise VersionConflictError(await self._load_detail(ticket_id))

    async def _save_transition(
        self,
        ticket_id: int,
        expected_version: int,
        to_status: TicketStatus,
        assignee_id: int | None,
        changed_at: datetime,
    ) -> None:
        applied = await self._tickets.apply_move(
            ticket_id,
            expected_version,
            to_status,
            assignee_id,
            changed_at,
        )
        if not applied:
            raise VersionConflictError(await self._load_detail(ticket_id))

    def _publish_created(self, ticket: Ticket) -> None:
        self._live_updates.publish(
            TicketChanged.created(ticket.id, ticket.version, ticket.reporter_id)
        )

    def _publish_updated(self, ticket: Ticket, *, version: int) -> None:
        self._live_updates.publish(TicketChanged.updated(ticket.id, version, ticket.reporter_id))

    async def _load_detail(self, ticket_id: int) -> TicketDetail:
        return _to_ticket_detail(await self._existing_detail(ticket_id))

    async def _existing_detail(self, ticket_id: int) -> Ticket:
        ticket = await self._tickets.find_detail(ticket_id)
        if ticket is None:
            raise NotFoundError(f"Ticket #{ticket_id} was not found")

        return ticket


def _require_can_view(ticket: Ticket, principal: Principal) -> None:
    if principal.role is Role.EMPLOYEE and ticket.reporter_id != principal.user_id:
        raise ForbiddenError("You can only view your own tickets")


def _require_reporter(ticket: Ticket, principal: Principal) -> None:
    if ticket.reporter_id != principal.user_id:
        raise ForbiddenError("Only the reporter can edit this ticket")


def _require_open(ticket: Ticket) -> None:
    if ticket.status is not TicketStatus.OPEN:
        raise TicketNotEditableError("Tickets can only be edited while OPEN")


def _require_not_closed(ticket: Ticket) -> None:
    if ticket.status is TicketStatus.CLOSED:
        raise TicketNotEditableError("Closed tickets can't be reclassified")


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


def _to_ticket_detail(ticket: Ticket) -> TicketDetail:
    summary = TicketSummary.model_validate(ticket, from_attributes=True)
    history = [
        TicketEventView.model_validate(event, from_attributes=True) for event in ticket.events
    ]

    return TicketDetail.model_validate(
        {
            **summary.model_dump(),
            "description": ticket.description,
            "history": history,
        }
    )
