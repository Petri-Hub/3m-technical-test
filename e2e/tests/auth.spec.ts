import { expect, test } from "../support/fixtures"
import {
  DEMO_EMPLOYEE_NAME,
  continueFromWelcome,
  openTicketsQueue,
  registerAccount,
  signOut,
} from "../support/portal"

test("registering an account shows the welcome screen before continuing", async ({
  page,
}) => {
  await registerAccount(page, {
    name: "Nadia Gomes",
    email: "nadia.gomes@helpdesk.example",
    password: "Helpdesk-Pass-2026!",
  })

  await continueFromWelcome(page, "Nadia Gomes")
})

test("signing out returns to the sign-in page", async ({ employeePage }) => {
  await openTicketsQueue(employeePage)

  await signOut(employeePage, DEMO_EMPLOYEE_NAME)

  await employeePage.goto("/tickets")

  await expect(employeePage).toHaveURL(/\/sign-in/)
  await expect(
    employeePage.getByRole("heading", { name: "Sign in" }),
  ).toBeVisible()
})
