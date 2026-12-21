import { ALL_STATUSES, type HomeStatusFilter } from "./homeSearch"
import {
  Category,
  Priority,
  SortOrder,
  TicketEventType,
  TicketSort,
  TicketStatus,
} from "@/api/model"

export const ticketStatuses: readonly TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.IN_PROGRESS,
  TicketStatus.RESOLVED,
  TicketStatus.CLOSED,
]

export const ticketCategories: readonly Category[] = [
  Category.IT,
  Category.FACILITIES,
  Category.HR,
  Category.OTHER,
]

export const ticketPriorities: readonly Priority[] = [
  Priority.LOW,
  Priority.MEDIUM,
  Priority.HIGH,
  Priority.URGENT,
]

export const ticketSorts: readonly TicketSort[] = [
  TicketSort.created,
  TicketSort.priority,
]

export const sortOrders: readonly SortOrder[] = [SortOrder.desc, SortOrder.asc]

export const statusLabels: Record<TicketStatus, string> = {
  [TicketStatus.OPEN]: "Open",
  [TicketStatus.IN_PROGRESS]: "In progress",
  [TicketStatus.RESOLVED]: "Resolved",
  [TicketStatus.CLOSED]: "Closed",
}

export const homeStatusFilterLabels: Record<HomeStatusFilter, string> = {
  ...statusLabels,
  [ALL_STATUSES]: "All",
}

export const statusBadgeClasses: Record<TicketStatus, string> = {
  [TicketStatus.OPEN]:
    "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300",
  [TicketStatus.IN_PROGRESS]:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  [TicketStatus.RESOLVED]:
    "border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950/50 dark:text-green-300",
  [TicketStatus.CLOSED]:
    "border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300",
}

export const statusMarkerClasses: Record<TicketStatus, string> = {
  [TicketStatus.OPEN]: "bg-blue-600 dark:bg-blue-400",
  [TicketStatus.IN_PROGRESS]: "bg-amber-500 dark:bg-amber-400",
  [TicketStatus.RESOLVED]: "bg-green-600 dark:bg-green-400",
  [TicketStatus.CLOSED]: "bg-neutral-500 dark:bg-neutral-400",
}

export const statusGlowClasses: Record<TicketStatus, string> = {
  [TicketStatus.OPEN]:
    "bg-[radial-gradient(ellipse_55%_130%_at_100%_0%,color-mix(in_oklch,var(--color-blue-500)_10%,transparent),transparent_70%)]",
  [TicketStatus.IN_PROGRESS]:
    "bg-[radial-gradient(ellipse_55%_130%_at_100%_0%,color-mix(in_oklch,var(--color-amber-500)_12%,transparent),transparent_70%)]",
  [TicketStatus.RESOLVED]:
    "bg-[radial-gradient(ellipse_55%_130%_at_100%_0%,color-mix(in_oklch,var(--color-green-500)_10%,transparent),transparent_70%)]",
  [TicketStatus.CLOSED]:
    "bg-[radial-gradient(ellipse_55%_130%_at_100%_0%,color-mix(in_oklch,var(--color-neutral-500)_10%,transparent),transparent_70%)]",
}

export const priorityIconClasses: Record<Priority, string> = {
  [Priority.LOW]: "text-blue-600 dark:text-blue-400",
  [Priority.MEDIUM]: "text-amber-500 dark:text-amber-400",
  [Priority.HIGH]: "text-orange-600 dark:text-orange-400",
  [Priority.URGENT]: "text-red-600 dark:text-red-400",
}

export const priorityLabels: Record<Priority, string> = {
  [Priority.LOW]: "Low",
  [Priority.MEDIUM]: "Medium",
  [Priority.HIGH]: "High",
  [Priority.URGENT]: "Urgent",
}

export const priorityBadgeClasses: Record<Priority, string> = {
  [Priority.LOW]:
    "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-950/40 dark:text-neutral-400",
  [Priority.MEDIUM]:
    "border-neutral-300 bg-neutral-100 text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900/70 dark:text-neutral-200",
  [Priority.HIGH]:
    "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
  [Priority.URGENT]:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
}

export const categoryLabels: Record<Category, string> = {
  [Category.IT]: "IT",
  [Category.FACILITIES]: "Facilities",
  [Category.HR]: "HR",
  [Category.OTHER]: "Other",
}

export const sortLabels: Record<TicketSort, string> = {
  [TicketSort.created]: "Created",
  [TicketSort.priority]: "Priority",
}

export const orderLabels: Record<SortOrder, string> = {
  [SortOrder.desc]: "Descending",
  [SortOrder.asc]: "Ascending",
}

export const eventTypeLabels: Record<TicketEventType, string> = {
  [TicketEventType.CREATED]: "Created",
  [TicketEventType.EDITED]: "Edited",
  [TicketEventType.RECLASSIFIED]: "Reclassified",
  [TicketEventType.STATUS_CHANGED]: "Status changed",
}

export function formatReclassifiedEvent(
  category: Category | null | undefined,
  priority: Priority | null | undefined,
): string {
  const parts = [
    category != null ? categoryLabels[category] : null,
    priority != null ? priorityLabels[priority] : null,
  ].filter(isDefinedText)

  if (parts.length === 0) {
    return eventTypeLabels[TicketEventType.RECLASSIFIED]
  }

  return `${eventTypeLabels[TicketEventType.RECLASSIFIED]} as ${parts.join(" · ")}`
}

function isDefinedText(value: string | null): value is string {
  return value !== null
}
