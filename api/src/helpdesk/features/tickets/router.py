from typing import Annotated

from fastapi import APIRouter, Path, Query
from fastapi.responses import StreamingResponse

from helpdesk.core.database import DatabaseSession
from helpdesk.core.errors import NotImplementedYetError, problem_responses
from helpdesk.core.security import CurrentPrincipal, SupportAgent
from helpdesk.features.tickets.schemas import (
    NewTicket,
    TicketDetail,
    TicketEdit,
    TicketListQuery,
    TicketPage,
    TransitionRequest,
)
from helpdesk.features.tickets.service import TicketService

router = APIRouter(tags=["tickets"])


@router.get(
    "/tickets",
    operation_id="listTickets",
    response_model=TicketPage,
    responses=problem_responses(401, 422, 501),
)
async def list_tickets(
    query: Annotated[TicketListQuery, Query()],
    principal: CurrentPrincipal,
    session: DatabaseSession,
) -> TicketPage:
    return await TicketService(session).list_tickets(query, principal)


@router.post(
    "/tickets",
    operation_id="createTicket",
    status_code=201,
    response_model=TicketDetail,
    responses=problem_responses(401, 403, 422, 501),
)
async def create_ticket(
    payload: NewTicket,
    principal: CurrentPrincipal,
    session: DatabaseSession,
) -> TicketDetail:
    return await TicketService(session).create(payload, principal)


@router.get(
    "/tickets/{ticket_id}",
    operation_id="getTicket",
    response_model=TicketDetail,
    responses=problem_responses(401, 403, 404, 422, 501),
)
async def get_ticket(
    ticket_id: Annotated[int, Path(ge=1)],
    principal: CurrentPrincipal,
    session: DatabaseSession,
) -> TicketDetail:
    return await TicketService(session).detail(ticket_id, principal)


@router.patch(
    "/tickets/{ticket_id}",
    operation_id="editTicket",
    response_model=TicketDetail,
    responses=problem_responses(401, 403, 404, 409, 422, 501),
)
async def edit_ticket(
    ticket_id: Annotated[int, Path(ge=1)],
    payload: TicketEdit,
    principal: CurrentPrincipal,
    session: DatabaseSession,
) -> TicketDetail:
    return await TicketService(session).edit(ticket_id, payload, principal)


@router.post(
    "/tickets/{ticket_id}/transitions",
    operation_id="transitionTicket",
    response_model=TicketDetail,
    responses=problem_responses(401, 403, 404, 409, 422, 501),
)
async def transition_ticket(
    ticket_id: Annotated[int, Path(ge=1)],
    payload: TransitionRequest,
    agent: SupportAgent,
    session: DatabaseSession,
) -> TicketDetail:
    return await TicketService(session).transition(
        ticket_id,
        payload.to_status,
        payload.version,
        agent,
    )


@router.get(
    "/events",
    operation_id="streamTicketEvents",
    response_class=StreamingResponse,
    responses={
        200: {
            "description": "Server-Sent Events stream of ticket change notifications",
            "content": {
                "text/event-stream": {
                    "schema": {"type": "string"},
                }
            },
        },
        **problem_responses(401, 501),
    },
)
async def stream_ticket_events(principal: CurrentPrincipal) -> StreamingResponse:
    raise NotImplementedYetError()
