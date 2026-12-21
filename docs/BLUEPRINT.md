# Blueprint

## 🎯 In short

> How the code is laid out and written, shown before it exists: the folder trees, one sketch per pattern, and what SOLID, DRY, KISS and YAGNI mean in this codebase. The sketches are close to the real code but not final; the code is the source of truth once it lands, and this page is updated with it.

## ✅ Principles in this codebase

| Principle | What it means here | Example |
|---|---|---|
| **Single responsibility** | Each file has one reason to change | A router changes when the HTTP shape changes, a service when a business rule changes, a repository when a query changes |
| **Open for extension** | New behavior is new data or a new class, not another branch in old code | A new status move is a row in the workflow table; a new error is a new `DomainError` subclass |
| **Liskov substitution** | Every subclass works wherever its base does | The one error handler maps any `DomainError` to Problem Details without knowing which one it got |
| **Interface segregation** | Depend on the smallest thing that does the job | `current_principal` and `require_support` are two small dependencies; components receive only the props they render |
| **Dependency inversion** | Code receives what it needs instead of building it | Routers get services through `Depends`, services get the session in their constructor, tests swap them with `dependency_overrides` |
| **DRY** | One piece of knowledge lives in one place | The API contract drives the web types, form validation and test mocks; status labels and colours live in one map |
| **KISS** | The plainest code that does the job | Plain functions where nothing needs state; one SQLite file; offset pagination; an in-memory broker |
| **YAGNI** | Nothing built for a future nobody asked for | No interface without a second implementation, no base repository, no event bus, no feature flags |

> [!NOTE]
> **One deliberate duplication.** The web app keeps its own copy of the workflow table to decide which action buttons to show. The API stays the authority: a move the UI wrongly offers still fails with `409`.

## 📁 Folder structure

The API contract sits between the two apps, at `contract/openapi.json`: the API exports it, the web app generates its client from it, and CI fails when either side drifts.

### API

```text
api/
├── pyproject.toml              # uv project; ruff, mypy, pytest and import-linter settings
├── alembic.ini
├── migrations/                 # Alembic, in batch mode for SQLite
├── src/helpdesk/
│   ├── main.py                 # create_app(): the one place the app is wired: CORS, error handlers, OpenAPI, routers, tracing
│   ├── seed.py                 # deterministic seed data, only into an empty database
│   ├── core/
│   │   ├── settings.py         # every setting, read from the environment
│   │   ├── database.py         # engine, pragmas, write_transaction()
│   │   ├── security.py         # Principal, session tokens and cookies, nothing injected
│   │   ├── dependencies.py     # every shared FastAPI dependency: settings, session, principal, support agent, Origin check
│   │   ├── errors.py           # DomainError and the generic errors (not found, forbidden, rate limited)
│   │   ├── problem_details.py  # Problem Details models, the error-to-response functions and the OpenAPI rewrite
│   │   ├── live_updates.py     # the in-memory broker behind the live stream
│   │   └── telemetry.py        # OpenTelemetry setup
│   └── features/
│       ├── auth/
│       │   ├── router.py       # /auth/register, /login, /logout, /me, /demo-sign-in
│       │   ├── service.py      # registration, sign-in, demo sign-in
│       │   ├── dependencies.py # the service provider and the sign-in rate limits
│       │   ├── errors.py       # EmailTakenError
│       │   ├── repository.py   # user queries
│       │   ├── schemas.py      # request and response models
│       │   ├── models.py       # User
│       │   └── passwords.py    # Argon2id hashing
│       └── tickets/
│           ├── router.py       # /tickets, /tickets/{id}, /tickets/{id}/transitions, /events
│           ├── service.py      # create, list, detail, transition
│           ├── dependencies.py # the service provider
│           ├── errors.py       # version conflict, not editable, invalid transition
│           ├── repository.py   # ticket and history queries
│           ├── schemas.py
│           ├── models.py       # Ticket, TicketEvent
│           └── workflow.py     # the transition table
└── tests/
    ├── conftest.py             # pytest fixtures: a fresh database, the app client, signed-in users
    ├── support/
    │   └── builders.py         # make_user(), make_ticket(): defaults for everything
    ├── unit/                   # workflow, schemas, page bounds
    └── integration/            # the real app over HTTP, against a real SQLite file
```

### Web

Every file in a feature sits in one of four folders: `pages/`, `components/`, `hooks/` or `model/`. Nothing lives loose in the feature folder.

```text
web/
├── index.html                  # the Content Security Policy meta tag
├── vite.config.ts · orval.config.ts · eslint.config.js · tsconfig.json
└── src/
    ├── main.tsx
    ├── app/
    │   ├── router.tsx          # the route tree, composed from feature pages
    │   ├── providers.tsx       # QueryClient, theme, toaster
    │   ├── layout.tsx          # top bar, navigation, responsive shell
    │   ├── layouts/            # RootLayout, RequireSessionLayout, GuestOnlyLayout, HomeByRole
    │   └── theme.css           # the design tokens
    ├── features/
    │   ├── auth/
    │   │   ├── pages/          # SignInPage, RegisterPage
    │   │   ├── components/     # SignInForm, DemoSignIn
    │   │   └── hooks/          # useSession
    │   └── tickets/
    │       ├── pages/          # EmployeeHomePage, TicketListPage, TicketDetailPage, NewTicketPage
    │       ├── components/     # TicketComposer, RecentTicketList, RecentTicketCard, TicketTable,
    │       │                   # TicketFilters, StatusBadge, PriorityBadge, HistoryTimeline,
    │       │                   # TransitionActions, TicketForm
    │       ├── hooks/          # useTicketTransition, useLiveTicketUpdates
    │       └── model/          # composer.ts: title derivation from free text;
    │                           # search.ts: the list's typed search params;
    │                           # workflow.ts: the UI's copy of the transition table
    ├── shared/
    │   ├── ui/                 # shadcn components
    │   ├── hooks/              # useServerEvents
    │   └── lib/                # date formatting, Problem Details parsing
    └── api/                    # generated by Orval: never edited by hand
```

## 🧱 API patterns

### A thin router

Routers translate HTTP into a service call and nothing else.

```python
router = APIRouter(prefix="/tickets", tags=["tickets"])


@router.post("/{ticket_id}/transitions", operation_id="transitionTicket")
async def transition_ticket(
    ticket_id: int,
    request: TransitionRequest,
    agent: Annotated[Principal, Depends(require_support)],
    tickets: Annotated[TicketService, Depends(ticket_service)],
) -> TicketDetail:
    return await tickets.transition(ticket_id, request.to_status, request.expected_version, agent)
```

### Strict schemas

Request models forbid unknown fields, so a client can never set `status`, `reporter_id` or a timestamp.

```python
class TransitionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    to_status: TicketStatus
    expected_version: int = Field(alias="version", ge=1)


class NewTicket(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=1, max_length=5000)
    category: Category
    priority: Priority
```

### A service that owns the rules and the transaction

Each step of a method is its own paragraph, and anything that interrupts the story moves into a named helper.

```python
class TicketService:
    def __init__(self, session: AsyncSession, live_updates: LiveUpdates) -> None:
        self._session = session
        self._tickets = TicketRepository(session)
        self._live_updates = live_updates

    async def transition(
        self, ticket_id: int, to_status: TicketStatus, expected_version: int, agent: Principal
    ) -> TicketDetail:
        async with write_transaction(self._session):
            ticket = await self._existing_ticket(ticket_id)
            move = workflow.move(ticket.status, to_status)

            await self._apply(move, ticket, expected_version, agent)
            await self._tickets.record_status_change(ticket, to_status, agent.user_id)

        self._live_updates.publish(TicketChanged.updated(ticket.id, expected_version + 1, ticket.reporter_id))

        return await self._tickets.detail(ticket.id)

    async def _existing_ticket(self, ticket_id: int) -> Ticket:
        ticket = await self._tickets.find(ticket_id)

        if ticket is None:
            raise TicketNotFoundError(ticket_id)

        return ticket

    async def _apply(self, move: Move, ticket: Ticket, expected_version: int, agent: Principal) -> None:
        assignee_id = move.assignee_after(ticket, agent.user_id)
        applied = await self._tickets.apply_move(ticket.id, expected_version, move.to_status, assignee_id)

        if not applied:
            raise VersionConflictError(await self._tickets.detail(ticket.id))
```

`write_transaction()` opens the transaction with `BEGIN IMMEDIATE`, so two claims queue up instead of one failing with a database error.

### A repository that only queries

```python
class TicketRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def apply_move(
        self, ticket_id: int, expected_version: int, to_status: TicketStatus, assignee_id: int | None
    ) -> bool:
        result = await self._session.execute(
            update(Ticket)
            .where(Ticket.id == ticket_id, Ticket.version == expected_version)
            .values(
                status=to_status,
                assignee_id=assignee_id,
                version=Ticket.version + 1,
                updated_at=utc_now(),
            )
        )
        return result.rowcount == 1
```

### The workflow as data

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

### Errors raised once, mapped once

```python
class DomainError(Exception):
    status: ClassVar[int]
    problem: ClassVar[str]
    title: ClassVar[str]

    def extensions(self) -> dict[str, object]:
        return {}


class TicketNotFoundError(DomainError):
    status = 404
    problem = "/problems/not-found"
    title = "Ticket not found"


class VersionConflictError(DomainError):
    status = 409
    problem = "/problems/version-conflict"
    title = "Someone changed this ticket first"

    def __init__(self, current: TicketDetail) -> None:
        self.current = current

    def extensions(self) -> dict[str, object]:
        return {"current": self.current.model_dump(mode="json")}


async def respond_to_domain_error(request: Request, error: DomainError) -> JSONResponse:
    return JSONResponse(
        {"type": error.problem, "title": error.title, "status": error.status, **error.extensions()},
        status_code=error.status,
        media_type="application/problem+json",
    )
```

### Who is asking

```python
async def current_principal(
    session_token: Annotated[str | None, Cookie(alias="helpdesk_session")] = None,
) -> Principal:
    if session_token is None:
        raise NotAuthenticatedError()
    return decode_session(session_token)


async def require_support(principal: Annotated[Principal, Depends(current_principal)]) -> Principal:
    if principal.role is not Role.SUPPORT:
        raise ForbiddenError()
    return principal
```

### Live updates

The broker keeps one bounded queue per open stream and drops a stream whose queue fills up; the client reconnects and refetches.

```python
@dataclass(frozen=True)
class TicketChanged:
    kind: Literal["ticket.created", "ticket.updated"]
    ticket_id: int
    version: int
    reporter_id: int

    @classmethod
    def updated(cls, ticket_id: int, version: int, reporter_id: int) -> "TicketChanged":
        return cls("ticket.updated", ticket_id, version, reporter_id)

    def visible_to(self, principal: Principal) -> bool:
        return principal.role is Role.SUPPORT or principal.user_id == self.reporter_id


class LiveUpdates:
    def __init__(self, queue_size: int = 100) -> None:
        self._queue_size = queue_size
        self._streams: dict[Principal, set[asyncio.Queue[TicketChanged]]] = defaultdict(set)

    def publish(self, change: TicketChanged) -> None: ...  # offer to every visible stream

    @asynccontextmanager
    async def stream_for(self, principal: Principal) -> AsyncIterator[asyncio.Queue[TicketChanged]]: ...
```

## 🧩 Web patterns

### Pages read the URL, hooks read the API

```tsx
const ticketList = getRouteApi("/tickets")

export function TicketListPage() {
  const search = ticketList.useSearch()
  const navigate = ticketList.useNavigate()
  const { data, isPending } = useListTickets(search)

  return (
    <>
      <TicketFilters value={search} onChange={(filters) => navigate({ search: { ...filters, page: 1 } })} />
      <TicketTable tickets={data?.items ?? []} loading={isPending} />
      <Pagination
        page={search.page}
        pageSize={search.page_size}
        total={data?.total ?? 0}
        onPageChange={(page) => navigate({ search: (previous) => ({ ...previous, page }) })}
      />
    </>
  )
}
```

### Typed search params

```ts
export const ticketListSearch = z.object({
  status: z.array(ticketStatus).catch([]),
  category: z.array(ticketCategory).catch([]),
  priority: z.array(ticketPriority).catch([]),
  sort: z.enum(["created", "priority"]).catch("created"),
  order: z.enum(["desc", "asc"]).catch("desc"),
  page: z.number().int().min(1).catch(1),
  page_size: z.number().int().min(1).max(100).catch(25),
})
```

### An optimistic transition that rolls back

```ts
export function useTicketTransition(ticketId: number) {
  const queryClient = useQueryClient()
  const ticketKey = getGetTicketQueryKey(ticketId)

  return useTransitionTicket({
    mutation: {
      onMutate: async ({ data }) => {
        await queryClient.cancelQueries({ queryKey: ticketKey })
        const previous = queryClient.getQueryData(ticketKey)
        queryClient.setQueryData(ticketKey, (ticket) => ticket && { ...ticket, status: data.to_status })
        return { previous }
      },
      onError: (error, _variables, context) => {
        queryClient.setQueryData(ticketKey, context?.previous)
        toast.error(describeProblem(error))
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: ticketKey }),
    },
  })
}
```

### Live updates invalidate, never patch

The browser's own `EventSource` handles the connection and reconnects by itself. One small shared hook owns its lifecycle, and `useEffectEvent` lets the handler see fresh values without reconnecting.

```ts
export function useServerEvents(path: string, eventNames: readonly string[], onEvent: (data: string) => void) {
  const handleEvent = useEffectEvent((event: MessageEvent<string>) => onEvent(event.data))

  useEffect(() => {
    const stream = new EventSource(`${apiUrl}${path}`, { withCredentials: true })
    eventNames.forEach((name) => stream.addEventListener(name, handleEvent))

    return () => stream.close()
  }, [path, eventNames])
}
```

```ts
const ticketEvents = ["ticket.created", "ticket.updated"] as const

export function useLiveTicketUpdates() {
  const queryClient = useQueryClient()

  useServerEvents("/api/v1/events", ticketEvents, (data) => {
    const change = ticketChange.parse(JSON.parse(data))

    void queryClient.invalidateQueries({ queryKey: getListTicketsQueryKey() })
    void queryClient.invalidateQueries({ queryKey: getGetTicketQueryKey(change.ticket_id) })
  })
}
```

### The UI's copy of the workflow

```ts
export const nextStatuses: Record<TicketStatus, readonly TicketStatus[]> = {
  OPEN: ["IN_PROGRESS"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
}
```

## 🔁 How review findings become rules

A one-off is fixed where it was found; a pattern is fixed and becomes a rule or a lint setting in the same pull request. [RULES.md](RULES.md) has the format and the steps.

## 🔗 Related

- [AGENTS.md](../AGENTS.md) — The rules every coding agent follows.
- [API.md](API.md) — The contract these routers implement.
- [ARCHITECTURE.md](ARCHITECTURE.md) — Where each part runs.
- [DATA.md](DATA.md) — The tables behind the models.
- [DESIGN.md](DESIGN.md) — The tokens behind the components.
- [RULES.md](RULES.md) — How the coding rules are organized and written.
- [TESTING.md](TESTING.md) — What each test layer covers.
- [0007-feature-sliced-architecture.md](adrs/0007-feature-sliced-architecture.md) — Why the code is split by feature.
