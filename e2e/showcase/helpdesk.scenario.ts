import { defineScenario, type Scene } from "@phil65/demoreel"
import { expect } from "@playwright/test"
import {
  DEMO_BUTTON_LABELS,
  DEMO_EMPLOYEE_NAME,
  DEMO_SUPPORT_NAME,
  expectDetailShowsHistory,
  type DemoRole,
  type NewTicketInput,
} from "../support/portal.ts"

const SHOWCASE_TICKET: NewTicketInput = {
  title: "Badge reader at east entrance fails",
  description:
    "Keycard scans flash red twice before unlocking the east wing door.",
  category: "Facilities",
  priority: "High",
}

export default defineScenario({
  name: "helpdesk-showcase",
  viewport: { width: 1920, height: 1080 },
  cssZoom: 1.35,
  colorScheme: "light",
  seed: 42,
  pacing: {
    speed: 1,
    beforeAction: 130,
    afterClick: 300,
    afterType: 280,
    typeDelay: 20,
    aimDwell: 110,
  },
  zoom: {
    maxDepth: 2,
    leadMs: 350,
    holdMs: 650,
    mergeGapMs: 1100,
    clampToVideo: true,
  },
  look: {
    wallpaper: "linear-gradient(135deg, #18181b 0%, #2d1f33 50%, #5b2333 100%)",
    padding: 36,
    borderRadius: 12,
    shadowIntensity: 0.65,
    motionBlurAmount: 0.15,
    aspectRatio: "16:9",
    showKeys: false,
  },
  cursor: {
    size: 2.6,
    smoothing: 0.3,
    clickBounce: 0.9,
    motionBlur: 0.15,
    show: true,
  },
  async run(scene) {
    const baseUrl = resolveBaseUrl()

    await signInFromLandingPage(scene, baseUrl, "employee")
    await composeTicketFromHome(scene, SHOWCASE_TICKET)
    await switchToSupportAgent(scene, DEMO_EMPLOYEE_NAME)
    await searchQueueAndOpenTicket(scene, SHOWCASE_TICKET.title)
    await raisePriority(scene, "Urgent")
    await claimAndResolveTicket(scene)
  },
})

async function signInFromLandingPage(
  scene: Scene,
  baseUrl: string,
  role: DemoRole,
): Promise<void> {
  // Paint /sign-in before the first Scene action starts screencast capture so frame 0 is not blank.
  await scene.page.goto(`${baseUrl}/sign-in`, { waitUntil: "networkidle" })

  await expect(
    scene.page.getByRole("heading", { name: "Sign in" }),
  ).toBeVisible()

  await scene.pause(1100)

  await scene.click(
    { role: "button", name: DEMO_BUTTON_LABELS[role] },
    { label: `sign in as ${role}`, zoom: false },
  )

  await waitForEmployeeHome(scene)
}

async function composeTicketFromHome(
  scene: Scene,
  ticket: NewTicketInput,
): Promise<void> {
  await scene.pause(1200)

  await scene.type(
    { label: "What's wrong?" },
    `${ticket.title}\n${ticket.description}`,
    { label: "describe the problem", zoom: { depth: 1 } },
  )

  await selectFormField(scene, "Category", ticket.category)
  await selectFormField(scene, "Priority", ticket.priority)

  await scene.click(
    { role: "button", name: /^Send/ },
    { label: "send ticket", zoom: false },
  )

  await expect(
    scene.page
      .getByRole("list", { name: "Recent tickets" })
      .getByRole("link", { name: new RegExp(ticket.title) }),
  ).toBeVisible()

  await scene.pause(1600)
}

async function searchQueueAndOpenTicket(
  scene: Scene,
  ticketTitle: string,
): Promise<void> {
  await scene.pause(900)

  await scene.type({ label: "Search tickets" }, "badge", {
    label: "search the queue",
    zoom: { depth: 1 },
  })

  const ticketLink = scene.page
    .getByRole("table")
    .getByRole("link", { name: ticketTitle })

  await expect(ticketLink).toBeVisible()
  await scene.pause(1000)

  await scene.click(ticketLink, {
    label: "open reported ticket",
    zoom: false,
  })

  await expect(scene.page).toHaveURL(/\/tickets\/\d+$/)
  await expect(scene.page.getByRole("button", { name: /^Claim/ })).toBeVisible()

  await scene.pause(900)
}

async function raisePriority(scene: Scene, priority: string): Promise<void> {
  await selectFormField(scene, "Priority", priority)

  await expect(
    scene.page.getByText(`Priority set to ${priority}`),
  ).toBeVisible()

  await scene.pause(900)
}

async function switchToSupportAgent(
  scene: Scene,
  currentUserName: string,
): Promise<void> {
  const userMenuTrigger = scene.page
    .getByRole("banner")
    .getByRole("button", { name: new RegExp(currentUserName) })

  await scene.click(userMenuTrigger, {
    label: "open account menu",
    zoom: false,
  })

  await scene.click(
    { role: "menuitem", name: "Sign out" },
    { label: "sign out", zoom: false },
  )

  await expect(scene.page).toHaveURL(/\/sign-in/)
  await expect(
    scene.page.getByRole("heading", { name: "Sign in" }),
  ).toBeVisible()

  await scene.pause(600)

  await scene.click(
    { role: "button", name: DEMO_BUTTON_LABELS.support },
    { label: "sign in as support agent", zoom: false },
  )

  await waitForTicketsQueue(scene)
}

async function claimAndResolveTicket(scene: Scene): Promise<void> {
  await scene.click(
    { role: "button", name: /^Claim/ },
    { label: "claim ticket", zoom: { depth: 2 } },
  )

  await expect(
    scene.page.getByRole("button", { name: /^Resolve/ }),
  ).toBeEnabled()
  await expectDetailShowsHistory(scene.page, [
    "Moved from Open to In progress",
    DEMO_SUPPORT_NAME,
  ])

  await scene.pause(900)

  await scene.click(
    { role: "button", name: /^Resolve/ },
    { label: "resolve ticket", zoom: { depth: 2 } },
  )

  await expect(scene.page.getByRole("button", { name: /^Close/ })).toBeEnabled()

  await expectDetailShowsHistory(scene.page, [
    "Created",
    "Moved from Open to In progress",
    "Moved from In progress to Resolved",
    DEMO_EMPLOYEE_NAME,
    DEMO_SUPPORT_NAME,
  ])

  await focusHistoryTimeline(scene)
}

async function focusHistoryTimeline(scene: Scene): Promise<void> {
  const historyRegion = scene.page.getByRole("region", { name: "History" })

  await scene.pause(400)
  await scene.moveTo(historyRegion, { label: "view history timeline" })
  await scene.zoom(historyRegion, {
    depth: 1,
    duration: 2400,
    label: "focus history timeline",
  })
  await scene.pause(2400)
}

async function selectFormField(
  scene: Scene,
  fieldLabel: string,
  optionName: string,
): Promise<void> {
  await scene.click(
    { label: fieldLabel },
    { label: `open ${fieldLabel.toLowerCase()}`, zoom: { depth: 1 } },
  )

  await scene.click(
    { role: "option", name: optionName, exact: true },
    { label: `select ${optionName}`, zoom: { depth: 1 } },
  )
}

async function waitForEmployeeHome(scene: Scene): Promise<void> {
  await expect(
    scene.page.getByRole("heading", { name: /how can we help\?/i }),
  ).toBeVisible()
  await expect(
    scene.page.getByRole("list", { name: "Recent tickets" }),
  ).toBeVisible()
}

async function waitForTicketsQueue(scene: Scene): Promise<void> {
  await expect(scene.page).toHaveURL(/\/tickets/)
  await expect(
    scene.page.getByRole("heading", { name: "Tickets" }),
  ).toBeVisible()
  await expect(scene.page.getByRole("table")).toBeVisible()
}

function resolveBaseUrl(): string {
  return process.env.SHOWCASE_BASE_URL ?? "http://localhost:5273"
}
