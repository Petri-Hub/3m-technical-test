import { expect, test } from "../support/fixtures"
import {
  DEMO_EMPLOYEE_NAME,
  DEMO_SUPPORT_NAME,
  claimTicket,
  createTicket,
  expectAllVisibleTicketsHaveStatus,
  expectAllVisibleTicketsReportedBy,
  expectDetailShowsHistory,
  expectStatusFilterChecked,
  expectTicketRow,
  filterQueueByStatus,
  findTicketReportedBySomeoneOtherThan,
  openTicketFromQueue,
  openTicketsQueue,
  readQueueTotal,
  resolveTicket,
  returnToTicketsQueue,
  signInWithDemo,
  type NewTicketInput,
} from "../support/portal"

test("an employee signs in with the demo button, creates a ticket and sees it in their list", async ({
  page,
}) => {
  const ticket: NewTicketInput = {
    title: "Reception badge printer jams on thick cards",
    description:
      "Printing visitor passes on heavyweight stock stops halfway through with a paper feed error.",
    category: "Facilities",
    priority: "High",
  }

  await signInWithDemo(page, "employee")

  await createTicket(page, ticket)
  await returnToTicketsQueue(page)

  await expectTicketRow(page, {
    title: ticket.title,
    status: "Open",
    priority: ticket.priority,
    category: ticket.category,
    reporter: DEMO_EMPLOYEE_NAME,
  })
})

test("an employee does not see tickets reported by others", async ({
  employeePage,
  supportPage,
}) => {
  await openTicketsQueue(supportPage)
  const supportTotal = await readQueueTotal(supportPage)
  const otherPersonTicket = await findTicketReportedBySomeoneOtherThan(
    supportPage,
    DEMO_EMPLOYEE_NAME,
  )

  await openTicketsQueue(employeePage)
  const employeeTotal = await readQueueTotal(employeePage)

  expect(employeeTotal).toBeLessThan(supportTotal)
  await expectAllVisibleTicketsReportedBy(employeePage, DEMO_EMPLOYEE_NAME)
  await expect(
    employeePage
      .getByRole("table")
      .getByRole("link", { name: otherPersonTicket.title }),
  ).toHaveCount(0)
})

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
  expect(await readQueueTotal(supportPage)).toBeLessThan(unfilteredTotal)

  await supportPage.reload()

  await expect(supportPage).toHaveURL(/status=.*RESOLVED/)
  await expectAllVisibleTicketsHaveStatus(supportPage, "Resolved")
  await expectStatusFilterChecked(supportPage, "Resolved")
})

test.fixme(
  "an employee creates a ticket, a support agent claims and resolves it, and the detail page shows the history",
  {
    annotation: {
      type: "fixme",
      description:
        "Waiting for the ticket detail page with Claim, Resolve and status history.",
    },
  },
  async ({ employeePage, supportPage }) => {
    const ticket: NewTicketInput = {
      title: "Conference phone in room 4C drops audio after five minutes",
      description:
        "Remote participants stop hearing the room microphone five minutes into every call.",
      category: "IT",
      priority: "Urgent",
    }

    await openTicketsQueue(employeePage)
    await createTicket(employeePage, ticket)

    await openTicketsQueue(supportPage)
    await openTicketFromQueue(supportPage, ticket.title)

    await claimTicket(supportPage)
    await resolveTicket(supportPage)

    await expectDetailShowsHistory(supportPage, [
      "Open",
      "In progress",
      "Resolved",
      DEMO_EMPLOYEE_NAME,
      DEMO_SUPPORT_NAME,
    ])
  },
)
