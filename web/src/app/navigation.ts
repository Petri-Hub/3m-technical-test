import { Role } from "@/api/model"

export interface NavigationItem {
  readonly label: string
  readonly to: "/tickets"
  readonly roles: readonly Role[]
}

const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  { label: "Tickets", to: "/tickets", roles: [Role.SUPPORT] },
]

export function navigationItemsFor(
  role: Role | undefined,
): readonly NavigationItem[] {
  if (role === undefined) {
    return []
  }

  return NAVIGATION_ITEMS.filter((item) => item.roles.includes(role))
}
