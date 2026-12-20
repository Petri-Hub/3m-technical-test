---
paths:
  - "e2e/**"
---

# End-to-End Tests

## Purpose

> Governs Playwright tests, session fixtures, portal helpers and configuration inside `e2e/`. End-to-end tests drive the real React SPA against the real FastAPI API in Docker Compose with demo mode and seed data enabled, catching wiring, cookie, CORS and URL-state bugs that lower test layers miss. Good tests read like plain sentences through accessible role and label locators, reuse worker-scoped demo sessions to stay under the live authentication rate limit, wait with web-first assertions and leave no containers or volumes behind. This rule does not apply to Vitest component tests under `web/` or pytest integration tests under `api/`.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Locate elements by role and label** | Query the UI with `getByRole` and `getByLabel` (plus `columnheader` lookup in `support/portal.ts`) — accessible locators test what users and screen readers interact with and survive markup refactors |
| **Reuse worker-scoped demo sessions** | Use `employeePage` and `supportPage` from `support/fixtures.ts` for tests that do not test the demo sign-in button itself — `POST /api/v1/auth/demo-sign-in` enforces a live 5-per-minute rate limit, so signing in inside every test hits `429` without weakening security |
| **Use web-first assertions and polling** | Wait on async navigation and filtered table updates with `expect(page).toHaveURL(...)`, `expect(locator).toBeVisible()` and `expect.poll(...)` — one-shot reads race against TanStack Query refetches and loading skeletons |
| **Read DOM text with `textContent()`** | Extract table headers, badges and pagination counts through `textContent()` or `allTextContents()` rather than `innerText()` — uppercase Tailwind classes make `innerText()` return `"STATUS"` and `"61 TICKETS"` instead of DOM casing |
| **Write test names as behavior sentences** | Name every `test(...)` block as a plain sentence about user-visible behavior, such as `"signing out returns to the sign-in page"` — sentence names pinpoint what broke in CI reports |
| **Start each run with a fresh volume** | Run browser suites through `make e2e` (`e2e/scripts/run-e2e.sh`), which wipes the Compose volume before starting and tears it down on `EXIT` — stale SQLite volumes leak tickets across runs and orphaned containers block ports |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **No CSS selectors or test ids** | Don't use `page.locator(".foo")`, `[data-testid]` or DOM tag selectors — brittle selectors couple tests to styling details and hide broken accessible names |
| **No hard-coded sleeps or timeouts** | Don't call `page.waitForTimeout(...)` — fixed delays slow green runs and still flake under CI load |
| **No passwords or weakened auth checks** | Don't put credentials in test files or bypass rate limits, Origin checks or cookie flags — demo sign-in buttons exercise the real `HttpOnly` cookie flow without secrets |
| **No `any`, casts or non-null assertions** | Don't use `any`, `as` casts or `!` in specs, helpers or fixtures — strict TypeScript and `typescript-eslint` catch broken fixture types before browsers launch |
| **No parallel mutation of one database** | Don't raise `workers` above `1` against the single Compose SQLite stack — concurrent writes contend on SQLite locks and cause flaky queue counts |

## Reference

| Item | Location | Purpose |
|------|----------|---------|
| Config | `e2e/playwright.config.ts` | Chromium-only project, `E2E_BASE_URL` (default `http://localhost:5173`), `trace: "on-first-retry"`, single worker |
| Fixtures | `e2e/support/fixtures.ts` | Worker-scoped `employeeStorageState` / `supportStorageState` and per-test `employeePage` / `supportPage` |
| Portal helpers | `e2e/support/portal.ts` | Role- and label-based actions (`signInWithDemo`, `createTicket`, `filterQueueByStatus`, `signOut`) |
| Runner script | `e2e/scripts/run-e2e.sh` | Fresh `docker compose down -v`, `up --build -d`, health waits, `pnpm test`, guaranteed teardown |
| Commands | `e2e/package.json` | `pnpm test`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck` |

## Patterns

### ✅ Correct

```ts
test("a support agent sees the whole queue and filtering by status writes to the URL and survives a reload", async ({
  supportPage,
}) => {
  await openTicketsQueue(supportPage)
  const unfilteredTotal = await readQueueTotal(supportPage)

  expect(unfilteredTotal).toBeGreaterThanOrEqual(60)
  await findTicketReportedBySomeoneOtherThan(supportPage, DEMO_SUPPORT_NAME)

  await filterQueueByStatus(supportPage, "Resolved")

  await expect(supportPage).toHaveURL(/status=.*RESOLVED/)
  await expectAllVisibleTicketsHaveStatus(supportPage, "Resolved")

  await supportPage.reload()

  await expect(supportPage).toHaveURL(/status=.*RESOLVED/)
  await expectAllVisibleTicketsHaveStatus(supportPage, "Resolved")
})
```

### 🚫 Wrong

```ts
test("filter status", async ({ page }) => {
  await page.goto("http://localhost:5173/sign-in")
  await page.locator(".demo-support-btn").click()
  await page.waitForTimeout(1000)
  await page.locator('[data-testid="status-filter"]').click()
  const headers = await page.locator("th").allInnerTexts()
  expect(headers).toContain("Status")
})
```

> Hard-coded URLs ignore `E2E_BASE_URL`, CSS and test-id selectors break when classes change, signing in directly on every test trips the 5-per-minute demo sign-in rate limit, `waitForTimeout` flakes under load and `allInnerTexts()` returns `"STATUS"` because table headers use CSS `uppercase`.
