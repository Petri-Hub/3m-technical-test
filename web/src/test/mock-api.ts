import { setupServer } from "msw/node"
import { getAuthMock } from "@/api/endpoints/auth/auth.msw"
import { getHealthMock } from "@/api/endpoints/health/health.msw"
import { getTicketsMock } from "@/api/endpoints/tickets/tickets.msw"

export const mockApi = setupServer(
  ...getAuthMock(),
  ...getTicketsMock(),
  ...getHealthMock(),
)
