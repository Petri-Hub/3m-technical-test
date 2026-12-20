from typing import ClassVar


class DomainError(Exception):
    status: ClassVar[int]
    problem: ClassVar[str]
    title: ClassVar[str]

    def __init__(self, detail: str | None = None) -> None:
        super().__init__(detail or self.title)
        self.detail = detail

    def extensions(self) -> dict[str, object]:
        return {}


class NotAuthenticatedError(DomainError):
    status = 401
    problem = "/problems/unauthenticated"
    title = "Authentication required"


class ForbiddenError(DomainError):
    status = 403
    problem = "/problems/forbidden"
    title = "Forbidden"


class NotFoundError(DomainError):
    status = 404
    problem = "/problems/not-found"
    title = "Not found"


class EmailTakenError(DomainError):
    status = 409
    problem = "/problems/email-taken"
    title = "Email already registered"


class TicketNotEditableError(DomainError):
    status = 409
    problem = "/problems/ticket-not-editable"
    title = "Ticket cannot be edited"


class RateLimitedError(DomainError):
    status = 429
    problem = "/problems/rate-limited"
    title = "Too many requests"


class InvalidTransitionError(DomainError):
    status = 409
    problem = "/problems/invalid-transition"
    title = "Invalid status transition"

    def __init__(self, from_status: str, to_status: str) -> None:
        super().__init__(f"Cannot move ticket from {from_status} to {to_status}")
        self.from_status = from_status
        self.to_status = to_status


class ServiceUnavailableError(DomainError):
    status = 503
    problem = "/problems/service-unavailable"
    title = "Service unavailable"
