from helpdesk.core.errors import DomainError


class EmailTakenError(DomainError):
    status = 409
    problem = "/problems/email-taken"
    title = "Email already registered"
