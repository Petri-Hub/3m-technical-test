import { z } from "zod"
import {
  Category,
  Priority,
  SortOrder,
  TicketSort,
  TicketStatus,
  type ListTicketsParams,
} from "@/api/model"
import {
  listTicketsQueryPageDefault,
  listTicketsQueryPageMin,
  listTicketsQueryPageSizeDefault,
  listTicketsQueryPageSizeMax,
  listTicketsQueryPageSizeMin,
  listTicketsQuerySearchOneMax,
} from "@/api/zod/tickets/tickets"

export type TicketListSearch = z.output<typeof ticketListSearchSchema>

const statusSchema = z.enum(TicketStatus)
const categorySchema = z.enum(Category)
const prioritySchema = z.enum(Priority)
const sortSchema = z.enum(TicketSort)
const orderSchema = z.enum(SortOrder)
const searchTextSchema = z
  .union([z.string(), z.number(), z.boolean()])
  .transform(String)
  .pipe(z.string().trim().max(listTicketsQuerySearchOneMax))

export const ticketListSearchSchema = z.object({
  status: z
    .union([z.array(statusSchema), statusSchema])
    .optional()
    .catch(undefined)
    .transform(toUniqueArray),
  category: z
    .union([z.array(categorySchema), categorySchema])
    .optional()
    .catch(undefined)
    .transform(toUniqueArray),
  priority: z
    .union([z.array(prioritySchema), prioritySchema])
    .optional()
    .catch(undefined)
    .transform(toUniqueArray),
  search: searchTextSchema
    .optional()
    .catch(undefined)
    .transform(normalizeSearchTerm),
  sort: sortSchema
    .optional()
    .catch(undefined)
    .transform((value) => value ?? TicketSort.created),
  order: orderSchema
    .optional()
    .catch(undefined)
    .transform((value) => value ?? SortOrder.desc),
  page: z
    .number()
    .int()
    .min(listTicketsQueryPageMin)
    .optional()
    .catch(undefined)
    .transform((value) => value ?? listTicketsQueryPageDefault),
  page_size: z
    .number()
    .int()
    .min(listTicketsQueryPageSizeMin)
    .max(listTicketsQueryPageSizeMax)
    .optional()
    .catch(undefined)
    .transform((value) => value ?? listTicketsQueryPageSizeDefault),
})

export const ticketListSearchDefaults: TicketListSearch = {
  status: [],
  category: [],
  priority: [],
  search: undefined,
  sort: TicketSort.created,
  order: SortOrder.desc,
  page: listTicketsQueryPageDefault,
  page_size: listTicketsQueryPageSizeDefault,
}

export function toListTicketsParams(
  search: TicketListSearch,
): ListTicketsParams {
  return {
    status: search.status.length > 0 ? search.status : undefined,
    category: search.category.length > 0 ? search.category : undefined,
    priority: search.priority.length > 0 ? search.priority : undefined,
    search: search.search,
    sort: search.sort,
    order: search.order,
    page: search.page,
    page_size: search.page_size,
  }
}

export function countActiveFilters(search: TicketListSearch): number {
  const searchCount = search.search !== undefined ? 1 : 0

  return (
    search.status.length +
    search.category.length +
    search.priority.length +
    searchCount
  )
}

export function clearFilters(search: TicketListSearch): TicketListSearch {
  return {
    ...search,
    status: [],
    category: [],
    priority: [],
    search: undefined,
    page: 1,
  }
}

export function toggleFilterValue<T extends string>(
  current: readonly T[],
  value: T,
): T[] {
  if (current.includes(value)) {
    return current.filter((item) => item !== value)
  }

  return [...current, value]
}

function toUniqueArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) {
    return []
  }

  if (Array.isArray(value)) {
    return Array.from(new Set(value))
  }

  return [value]
}

function normalizeSearchTerm(value: string | undefined): string | undefined {
  if (value === undefined || value.length === 0) {
    return undefined
  }

  return value
}
