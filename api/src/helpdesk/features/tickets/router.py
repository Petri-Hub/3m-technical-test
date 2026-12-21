from typing import Annotated

from fastapi import APIRouter, Path, Query, Request
from fastapi.responses import StreamingResponse
from fastapi.sse import EventSourceResponse

from helpdesk.core.dependencies import AppLiveUpdates, AppSettings, CurrentPrincipal, SupportAgent
from helpdesk.core.problem_details import problem_responses
from helpdesk.core.security import session_expires_at
from helpdesk.features.tickets.dependencies import CurrentTicketService
from helpdesk.features.tickets.schemas import (
    MAX_INTEGER,
    NewTicket,
    TicketClassification,
    TicketDetail,
    TicketEdit,
    TicketListQuery,
    TicketPage,
    TransitionRequest,
)

TicketId = Annotated[int, Path(ge=1, le=MAX_INTEGER)]

router = APIRouter(tags=["tickets"])


@router.get(
    "/tickets",
    operation_id="listTickets",
    response_model=TicketPage,
    responses=problem_responses(401, 422),
)
async def list_tickets(
    query: Annotated[TicketListQuery, Query()],
    principal: CurrentPrincipal,
    service: CurrentTicketService,
) -> TicketPage:
    return await service.list_tickets(query, principal)


@router.post(
    "/tickets",
    operation_id="createTicket",
    status_code=201,
    response_model=TicketDetail,
    responses=problem_responses(400, 401, 403, 422),
)
async def create_ticket(
    payload: NewTicket,
    principal: CurrentPrincipal,
    service: CurrentTicketService,
) -> TicketDetail:
    return await service.create(payload, principal)


@router.get(
    "/tickets/{ticket_id}",
    operation_id="getTicket",
    response_model=TicketDetail,
    responses=problem_responses(401, 403, 404, 422),
)
async def get_ticket(
    ticket_id: TicketId,
    principal: CurrentPrincipal,
    service: CurrentTicketService,
) -> TicketDetail:
    return await service.detail(ticket_id, principal)


@router.patch(
    "/tickets/{ticket_id}",
    operation_id="editTicket",
    response_model=TicketDetail,
    responses=problem_responses(400, 401, 403, 404, 409, 422),
)
async def edit_ticket(
    ticket_id: TicketId,
    payload: TicketEdit,
    principal: CurrentPrincipal,
    service: CurrentTicketService,
) -> TicketDetail:
    return await service.edit(ticket_id, payload, principal)


@router.patch(
    "/tickets/{ticket_id}/classification",
    operation_id="classifyTicket",
    response_model=TicketDetail,
    responses=problem_responses(400, 401, 403, 404, 409, 422),
)
async def classify_ticket(
    ticket_id: TicketId,
    payload: TicketClassification,
    agent: SupportAgent,
    service: CurrentTicketService,
) -> TicketDetail:
    return await service.classify(ticket_id, payload, agent)


@router.post(
    "/tickets/{ticket_id}/transitions",
    operation_id="transitionTicket",
    response_model=TicketDetail,
    responses=problem_responses(400, 401, 403, 404, 409, 422),
)
async def transition_ticket(
    ticket_id: TicketId,
    payload: TransitionRequest,
    agent: SupportAgent,
    service: CurrentTicketService,
) -> TicketDetail:
    return await service.transition(
        ticket_id,
        payload.to_status,
        payload.version,
        agent,
    )


# FastAPI's generator SSE mode (response_class=EventSourceResponse) emits OpenAPI 3.2
# itemSchema, which Orval's OpenAPI 3.1 validator rejects, and injects its own : ping timer.
# Declaring StreamingResponse here while returning EventSourceResponse keeps the contract
# OpenAPI 3.1 compliant and lets LiveUpdates control the : keep-alive cadence and expiry.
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
        **problem_responses(401),
    },
)
async def stream_ticket_events(
    request: Request,
    principal: CurrentPrincipal,
    settings: AppSettings,
    live_updates: AppLiveUpdates,
) -> EventSourceResponse:
    expires_at = session_expires_at(request, settings)

    return live_updates.response_for(principal, expires_at=expires_at)
