from helpdesk.core.errors import DomainError
from helpdesk.features.tickets.schemas import TicketDetail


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


class TicketNotEditableError(DomainError):
    status = 409
    problem = "/problems/ticket-not-editable"
    title = "Ticket cannot be edited"


class InvalidTransitionError(DomainError):
    status = 409
    problem = "/problems/invalid-transition"
    title = "Invalid status transition"

    def __init__(self, from_status: str, to_status: str) -> None:
        super().__init__(f"Cannot move ticket from {from_status} to {to_status}")
        self.from_status = from_status
        self.to_status = to_status
