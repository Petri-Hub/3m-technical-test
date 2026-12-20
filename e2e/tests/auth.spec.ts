import { expect, test } from "../support/fixtures"
import {
  DEMO_EMPLOYEE_NAME,
  openTicketsQueue,
  signOut,
} from "../support/portal"

test("signing out returns to the sign-in page", async ({ employeePage }) => {
  await openTicketsQueue(employeePage)

  await signOut(employeePage, DEMO_EMPLOYEE_NAME)

  await employeePage.goto("/tickets")

  await expect(employeePage).toHaveURL(/\/sign-in/)
  await expect(
    employeePage.getByRole("heading", { name: "Sign in" }),
  ).toBeVisible()
})
