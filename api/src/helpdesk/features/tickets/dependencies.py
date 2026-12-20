from typing import Annotated

from fastapi import Depends

from helpdesk.core.dependencies import AppLiveUpdates, DatabaseSession
from helpdesk.features.tickets.service import TicketService


def get_ticket_service(
    session: DatabaseSession,
    live_updates: AppLiveUpdates,
) -> TicketService:
    return TicketService(session, live_updates)


CurrentTicketService = Annotated[TicketService, Depends(get_ticket_service)]
