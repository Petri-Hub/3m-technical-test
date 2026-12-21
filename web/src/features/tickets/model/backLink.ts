import { Role } from "@/api/model"

export interface BackLinkTarget {
  readonly label: string
  readonly to: "/" | "/tickets"
}

const HOME_LINK: BackLinkTarget = { label: "Back to home", to: "/" }
const QUEUE_LINK: BackLinkTarget = { label: "Back to tickets", to: "/tickets" }

export function backLinkFor(role: Role | undefined): BackLinkTarget {
  return role === Role.SUPPORT ? QUEUE_LINK : HOME_LINK
}
