import {
  test as base,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test"
import { signInWithDemo, type DemoRole } from "./portal"

type StorageState = NonNullable<BrowserContextOptions["storageState"]>

interface PortalWorkerFixtures {
  employeeStorageState: StorageState
  supportStorageState: StorageState
}

interface PortalTestFixtures {
  employeePage: Page
  supportPage: Page
}

export const test = base.extend<PortalTestFixtures, PortalWorkerFixtures>({
  employeeStorageState: [
    async ({ browser }, use, workerInfo) => {
      const storageState = await captureDemoSession(
        browser,
        "employee",
        workerInfo.project.use.baseURL,
      )

      await use(storageState)
    },
    { scope: "worker" },
  ],

  supportStorageState: [
    async ({ browser }, use, workerInfo) => {
      const storageState = await captureDemoSession(
        browser,
        "support",
        workerInfo.project.use.baseURL,
      )

      await use(storageState)
    },
    { scope: "worker" },
  ],

  employeePage: async ({ browser, baseURL, employeeStorageState }, use) => {
    await withAuthenticatedPage(browser, baseURL, employeeStorageState, use)
  },

  supportPage: async ({ browser, baseURL, supportStorageState }, use) => {
    await withAuthenticatedPage(browser, baseURL, supportStorageState, use)
  },
})

export { expect } from "@playwright/test"

async function captureDemoSession(
  browser: Browser,
  role: DemoRole,
  baseURL: string | undefined,
): Promise<StorageState> {
  const context = await browser.newContext({ baseURL })

  try {
    const page = await context.newPage()

    await signInWithDemo(page, role)

    return await context.storageState()
  } finally {
    await context.close()
  }
}

async function withAuthenticatedPage(
  browser: Browser,
  baseURL: string | undefined,
  storageState: StorageState,
  use: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({ baseURL, storageState })

  try {
    const page = await context.newPage()

    await use(page)
  } finally {
    await context.close()
  }
}
