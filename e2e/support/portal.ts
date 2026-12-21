import { expect, type Locator, type Page } from "@playwright/test"

export const DEMO_EMPLOYEE_NAME = "Clara Mendes"
export const DEMO_SUPPORT_NAME = "Sofia Almeida"

export type DemoRole = "employee" | "support"
export type TicketCategory = "IT" | "Facilities" | "HR" | "Other"
export type TicketPriority = "Low" | "Medium" | "High" | "Urgent"
export type TicketStatusLabel = "Open" | "In progress" | "Resolved" | "Closed"

export interface RegistrationInput {
  readonly name: string
  readonly email: string
  readonly password: string
}

export interface NewTicketInput {
  readonly title: string
  readonly description: string
  readonly category: TicketCategory
  readonly priority: TicketPriority
}

export interface ExpectedTicketRow {
  readonly title: string
  readonly status: TicketStatusLabel
  readonly priority: TicketPriority
  readonly category: TicketCategory
  readonly reporter: string
}

export interface QueueEntry {
  readonly title: string
  readonly reporter: string
}

const DEMO_BUTTON_LABELS: Record<DemoRole, RegExp> = {
  employee: /Continue as employee/,
  support: /Continue as support agent/,
}

export async function signInWithDemo(
  page: Page,
  role: DemoRole,
): Promise<void> {
  await page.goto("/")

  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()

  await page.getByRole("button", { name: DEMO_BUTTON_LABELS[role] }).click()

  await expectRoleLanding(page, role)
}

export async function composeTicket(
  page: Page,
  input: NewTicketInput,
): Promise<void> {
  await fillTicketComposer(page, input)
  await submitTicketComposer(page, input.title)
}

export async function openAllTicketsFromHome(page: Page): Promise<void> {
  await page.getByRole("link", { name: /All your tickets/ }).click()

  await expect(page).toHaveURL(/\/tickets/)
  await expect(page.getByRole("table")).toBeVisible()
}

export async function registerAccount(
  page: Page,
  input: RegistrationInput,
): Promise<void> {
  await page.goto("/register")

  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible()

  await page.getByLabel("Name").fill(input.name)
  await page.getByLabel("Email").fill(input.email)
  await page.getByLabel("Password").fill(input.password)
  await page.getByRole("button", { name: /Create account/ }).click()

  const firstName = input.name.trim().split(/\s+/, 1)[0] ?? input.name

  await expect(page).toHaveURL(/\/welcome/)
  await expect(
    page.getByRole("heading", { name: `Welcome, ${firstName}` }),
  ).toBeVisible()
}

export async function continueFromWelcome(
  page: Page,
  userName: string,
): Promise<void> {
  await page.getByRole("button", { name: /Go to your home/ }).click()

  await expect(page).not.toHaveURL(/\/welcome/)
  await expect(
    page
      .getByRole("banner")
      .getByRole("button", { name: new RegExp(userName) }),
  ).toBeVisible()
}

export async function openTicketsQueue(page: Page): Promise<void> {
  await page.goto("/tickets")

  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible()
  await expect(page.getByRole("table")).toBeVisible()
}

export async function createTicket(
  page: Page,
  input: NewTicketInput,
): Promise<void> {
  await page.getByRole("link", { name: /New ticket/ }).click()

  await expect(page.getByRole("heading", { name: "New ticket" })).toBeVisible()

  await fillTicketForm(page, input)
  await submitTicketForm(page, input.title)
}

export async function returnToTicketsQueue(page: Page): Promise<void> {
  await page.getByRole("link", { name: /Back to tickets/ }).click()

  await expect(page).toHaveURL(/\/tickets/)
  await expect(page.getByRole("table")).toBeVisible()
}

export async function openTicketFromQueue(
  page: Page,
  title: string,
): Promise<void> {
  await page.getByRole("table").getByRole("link", { name: title }).click()

  await expect(page).toHaveURL(/\/tickets\/\d+$/)
}

export async function filterQueueByStatus(
  page: Page,
  status: TicketStatusLabel,
): Promise<void> {
  await page.getByRole("button", { name: "Status" }).click()

  await page
    .getByRole("menuitemcheckbox", { name: status, exact: true })
    .click()

  await page.keyboard.press("Escape")
}

export async function signOut(page: Page, userName: string): Promise<void> {
  await page
    .getByRole("banner")
    .getByRole("button", { name: new RegExp(userName) })
    .click()

  await page.getByRole("menuitem", { name: "Sign out" }).click()

  await expect(page).toHaveURL(/\/sign-in/)
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()
}

export async function findTicketReportedBySomeoneOtherThan(
  page: Page,
  excludedReporter: string,
): Promise<QueueEntry> {
  const table = page.getByRole("table")
  const titleIndex = await findColumnIndex(table, "Title")
  const reporterIndex = await findColumnIndex(table, "Reporter")
  const rows = ticketDataRows(page, table)
  const rowCount = await rows.count()

  for (let index = 0; index < rowCount; index += 1) {
    const cells = rows.nth(index).getByRole("cell")
    const reporter = await readTrimmedText(cells.nth(reporterIndex))

    if (reporter !== excludedReporter) {
      const title = await readTrimmedText(cells.nth(titleIndex))

      return { title, reporter }
    }
  }

  throw new Error(
    `Expected at least one ticket reported by someone other than ${excludedReporter}`,
  )
}

export async function readQueueTotal(page: Page): Promise<number> {
  const pagination = page.getByRole("navigation", { name: "Pagination" })
  const text = await readTrimmedText(pagination)
  const match = /(\d+)\s+tickets?/i.exec(text)

  if (match?.[1] === undefined) {
    throw new Error(`Could not read ticket total from pagination: "${text}"`)
  }

  return Number(match[1])
}

export async function expectTicketRow(
  page: Page,
  expected: ExpectedTicketRow,
): Promise<void> {
  const table = page.getByRole("table")
  const row = table
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: expected.title }) })

  await expect(row).toHaveCount(1)

  await expectCellText(table, row, "Status", expected.status)
  await expectCellText(table, row, "Priority", expected.priority)
  await expectCellText(table, row, "Category", expected.category)
  await expectCellText(table, row, "Reporter", expected.reporter)
}

export async function expectAllVisibleTicketsReportedBy(
  page: Page,
  reporter: string,
): Promise<void> {
  await expect
    .poll(async () => {
      const reporters = await readQueueColumnValues(page, "Reporter")

      return (
        reporters.length > 0 && reporters.every((value) => value === reporter)
      )
    })
    .toBe(true)
}

export async function expectAllVisibleTicketsHaveStatus(
  page: Page,
  status: TicketStatusLabel,
): Promise<void> {
  await expect
    .poll(async () => {
      const statuses = await readQueueColumnValues(page, "Status")

      return statuses.length > 0 && statuses.every((value) => value === status)
    })
    .toBe(true)
}

export async function expectStatusFilterChecked(
  page: Page,
  status: TicketStatusLabel,
): Promise<void> {
  await page.getByRole("button", { name: "Status" }).click()

  await expect(
    page.getByRole("menuitemcheckbox", { name: status, exact: true }),
  ).toBeChecked()

  await page.keyboard.press("Escape")
}

export async function claimTicket(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Claim/ }).click()

  await expect(page.getByRole("button", { name: /^Resolve/ })).toBeVisible()
}

export async function resolveTicket(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Resolve/ }).click()

  await expect(page.getByRole("button", { name: /^Close/ })).toBeVisible()
}

export async function expectDetailShowsHistory(
  page: Page,
  entries: readonly string[],
): Promise<void> {
  const main = page.getByRole("main")

  for (const entry of entries) {
    await expect(main.getByText(entry).first()).toBeVisible()
  }
}

async function expectRoleLanding(page: Page, role: DemoRole): Promise<void> {
  if (role === "employee") {
    await expect(page).toHaveURL(/\/$/)
    await expect(
      page.getByRole("heading", { name: "How can we help?" }),
    ).toBeVisible()
    return
  }

  await expect(page).toHaveURL(/\/tickets/)
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible()
}

async function fillTicketComposer(
  page: Page,
  input: NewTicketInput,
): Promise<void> {
  await page
    .getByLabel("What's wrong?")
    .fill(`${input.title}\n${input.description}`)

  await selectFormOption(page, "Category", input.category)
  await selectFormOption(page, "Priority", input.priority)
}

async function submitTicketComposer(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: /^Send/ }).click()

  await expect(
    page
      .getByRole("list", { name: "Recent tickets" })
      .getByRole("link", { name: title }),
  ).toBeVisible()
}

async function fillTicketForm(
  page: Page,
  input: NewTicketInput,
): Promise<void> {
  await page.getByLabel("Title").fill(input.title)
  await page.getByLabel("Description").fill(input.description)

  await selectFormOption(page, "Category", input.category)
  await selectFormOption(page, "Priority", input.priority)
}

async function submitTicketForm(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: /Create ticket/ }).click()

  await expect(page).toHaveURL(/\/tickets\/\d+$/)
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible()
}

async function selectFormOption(
  page: Page,
  fieldLabel: string,
  optionName: string,
): Promise<void> {
  await page.getByLabel(fieldLabel).click()

  await page.getByRole("option", { name: optionName, exact: true }).click()
}

async function readQueueColumnValues(
  page: Page,
  columnName: string,
): Promise<string[]> {
  const table = page.getByRole("table")

  if (!(await table.isVisible())) {
    return []
  }

  const columnIndex = await findColumnIndex(table, columnName)
  const rows = ticketDataRows(page, table)
  const rowCount = await rows.count()
  const values: string[] = []

  for (let index = 0; index < rowCount; index += 1) {
    const text = await readTrimmedText(
      rows.nth(index).getByRole("cell").nth(columnIndex),
    )

    values.push(text)
  }

  return values
}

async function expectCellText(
  table: Locator,
  row: Locator,
  columnName: string,
  expectedText: string,
): Promise<void> {
  const columnIndex = await findColumnIndex(table, columnName)

  await expect(row.getByRole("cell").nth(columnIndex)).toHaveText(expectedText)
}

async function findColumnIndex(
  table: Locator,
  columnName: string,
): Promise<number> {
  const headers = await table.getByRole("columnheader").allTextContents()
  const target = columnName.toLowerCase()
  const index = headers.findIndex(
    (header) => header.trim().toLowerCase() === target,
  )

  if (index === -1) {
    throw new Error(`Column "${columnName}" was not found in tickets table`)
  }

  return index
}

async function readTrimmedText(locator: Locator): Promise<string> {
  return ((await locator.textContent()) ?? "").trim()
}

function ticketDataRows(page: Page, table: Locator): Locator {
  return table.getByRole("row").filter({ has: page.getByRole("cell") })
}
