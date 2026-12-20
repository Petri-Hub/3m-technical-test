---
paths:
  - "api/src/helpdesk/features/*/workflow.py"
  - "api/src/helpdesk/features/*/service.py"
---

# Workflow

## Purpose

> Governs the ticket status state machine in `workflow.py` and how services execute status transitions. Putting every allowed edge and assignment rule in one pure data table keeps lifecycle rules explicit, easy to audit against ADR-0003 and testable across every status pair without a database. Good workflow code keeps `MOVES` as the single source of truth, leaves `workflow.py` free of I/O and raises `InvalidTransitionError` on every unlisted edge. This rule does not apply to ticket editing or the frontend's mirror of allowed next actions.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Declare every allowed edge in `MOVES`** | Represent each valid status transition as a frozen `Move` entry in `MOVES` — scattering `if current == ...` branches across services makes the state graph drift from ADR-0003 |
| **Keep `workflow.py` pure with zero I/O** | Pass only domain statuses, tickets and actor ids into `workflow.py` — database sessions or HTTP types in the workflow module make exhaustive unit tests slow and couple rules to transport |
| **Assign only on claim (`OPEN → IN_PROGRESS`)** | Set `claims=True` only on the `OPEN → IN_PROGRESS` move and return `ticket.assignee_id` on every other move — overwriting `assignee_id` on resolve, close or reopen erases who originally owned the ticket |
| **Raise `InvalidTransitionError` for unlisted pairs** | Let `workflow.move(current, target)` raise `InvalidTransitionError(current, target)` when no row in `MOVES` matches — returning `None` forces every caller to remember its own `409` handling |
| **Test all 16 status pairs in unit tests** | Parametrize unit tests over the full Cartesian product of `TicketStatus × TicketStatus` — testing only happy paths misses accidental self-transitions or backward moves out of `CLOSED` |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No transitions out of `CLOSED`** | Don't add a move whose `from_status` is `TicketStatus.CLOSED` — `CLOSED` is terminal by ADR-0003 and recurring issues open a new ticket |
| **No status updates bypassing `workflow.move()`** | Don't write `Ticket.status` directly in a service or router without consulting `workflow.move()` — bypassing the table lets disallowed jumps skip assignment and audit rules |
| **No role checks inside `workflow.py`** | Don't inspect `Principal` or `Role` inside `workflow.py` — authorization belongs to `SupportAgent` and the service boundary, while `workflow.py` owns only valid state moves |

## Reference

| From | To | `claims` | Assignee after move |
|------|----|----------|---------------------|
| `OPEN` | `IN_PROGRESS` | `True` | Acting support agent (`actor_id`) |
| `IN_PROGRESS` | `RESOLVED` | `False` | Existing `ticket.assignee_id` |
| `RESOLVED` | `CLOSED` | `False` | Existing `ticket.assignee_id` |
| `RESOLVED` | `IN_PROGRESS` | `False` | Existing `ticket.assignee_id` |

## Patterns

### ✅ Correct

```python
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
```

### 🚫 Wrong

```python
def apply_status(ticket: Ticket, target: TicketStatus, actor_id: int) -> None:
    if ticket.status == TicketStatus.CLOSED:
        raise ValueError("closed")
    ticket.status = target
    if target == TicketStatus.IN_PROGRESS:
        ticket.assignee_id = actor_id
```

> Checking only `CLOSED` allows illegal jumps like `OPEN → CLOSED` and self-transitions, raising `ValueError` returns `500` instead of `409 /problems/invalid-transition`, and assigning whenever `target == IN_PROGRESS` overwrites the original assignee when another agent reopens a `RESOLVED` ticket.
