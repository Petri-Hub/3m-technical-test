from dataclasses import dataclass
from typing import Final

from helpdesk.features.tickets.errors import InvalidTransitionError
from helpdesk.features.tickets.models import Ticket, TicketStatus


@dataclass(frozen=True)
class Move:
    from_status: TicketStatus
    to_status: TicketStatus
    claims: bool = False

    def assignee_after(self, ticket: Ticket, actor_id: int) -> int | None:
        return actor_id if self.claims else ticket.assignee_id


MOVES: Final = (
    Move(TicketStatus.OPEN, TicketStatus.IN_PROGRESS, claims=True),
    Move(TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED),
    Move(TicketStatus.RESOLVED, TicketStatus.CLOSED),
    Move(TicketStatus.RESOLVED, TicketStatus.IN_PROGRESS),
)


def move(current: TicketStatus, target: TicketStatus) -> Move:
    for candidate in MOVES:
        if candidate.from_status == current and candidate.to_status == target:
            return candidate

    raise InvalidTransitionError(current, target)
