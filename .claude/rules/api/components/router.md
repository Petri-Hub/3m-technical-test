---
paths:
  - "api/src/helpdesk/features/*/router.py"
  - "api/src/helpdesk/main.py"
---

# Router

## Purpose

> Governs how HTTP endpoints are declared, typed and documented across feature routers and the health endpoint. Routers are the API contract's entry point: every path, status code, operation id and error model declared here flows directly into `contract/openapi.json` and the generated web client. Good routers stay thin, declare every response shape explicitly and delegate domain logic to services. This rule does not apply to middleware, exception handlers or lifespan wiring.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Declare a module-level `APIRouter`** | Define `router = APIRouter(...)` at module level and mount it from `_include_routers()` in `main.py` — nested route declarations hide endpoints from readers and module-level inspection |
| **Set a camelCase `operation_id` on every route** | Pass an explicit `operation_id` such as `"listTickets"` or `"editTicket"` to every decorator — Orval names generated React Query hooks directly from `operation_id` and produces unreadable path-based names without it |
| **Use the shared dependency aliases** | Take `DatabaseSession`, `CurrentPrincipal` and `SupportAgent` in route signatures instead of repeating `Annotated[..., Depends(...)]` — aliases keep auth and session wiring uniform and prevent forgetting role guards |
| **Declare success and Problem Details responses** | Set `response_model` (or `status_code=204` / `text/event-stream`) and `responses=problem_responses(...)` on every route — undeclared status codes are missing from OpenAPI, break generated error types and fail schema fuzzing |
| **Validate path and query bounds in the signature** | Annotate integer ids with `Path(ge=1)` and group query parameters in a Pydantic `Query()` model — bounds in the signature reject invalid inputs with `422` Problem Details before any query runs |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No business logic or queries in routers** | Don't open transactions, query SQLAlchemy models or check workflow rules inside route handlers — routers cannot be reused from seed scripts or background jobs, and mixed layers hide domain rules |
| **No `HTTPException` for domain failures** | Don't raise FastAPI's `HTTPException` inside route handlers — raise a `DomainError` subclass so the client always receives a stable `/problems/<slug>` URI |
| **No untagged routers** | Don't omit `tags=[...]` on a router — Orval splits generated hooks, Zod schemas and MSW handlers by tag, and untagged routes fall into a generic `default` bucket |

## Reference

| Route need | Signature annotation |
|------------|----------------------|
| Database access | `session: DatabaseSession` |
| Any signed-in user | `principal: CurrentPrincipal` |
| Support agent only | `agent: SupportAgent` |
| Positive integer path id | `ticket_id: Annotated[int, Path(ge=1)]` |
| Structured query filters | `query: Annotated[TicketListQuery, Query()]` |
| Problem Details error docs | `responses=problem_responses(401, 403, 404, 409, 422)` |

## Patterns

### ✅ Correct

```python
router = APIRouter(tags=["tickets"])


@router.patch(
    "/tickets/{ticket_id}",
    operation_id="editTicket",
    response_model=TicketDetail,
    responses=problem_responses(401, 403, 404, 409, 422),
)
async def edit_ticket(
    ticket_id: Annotated[int, Path(ge=1)],
    payload: TicketEdit,
    principal: CurrentPrincipal,
    session: DatabaseSession,
) -> TicketDetail:
    return await TicketService(session).edit(ticket_id, payload, principal)
```

### 🚫 Wrong

```python
@router.patch("/tickets/{ticket_id}")
async def edit_ticket(
    ticket_id: int,
    payload: dict[str, object],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> dict[str, object]:
    ticket = await session.get(Ticket, ticket_id)
    if ticket is None:
        raise HTTPException(status_code=404, detail="Not found")
    ...
```

> Missing `operation_id`, typed schemas and `problem_responses(...)` leave the OpenAPI contract incomplete and break Orval generation, while querying models and raising `HTTPException` inside the router leaks storage and HTTP concerns together.
