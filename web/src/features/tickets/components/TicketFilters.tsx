import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  XIcon,
} from "lucide-react"
import { SortOrder } from "@/api/model"
import { Button } from "@/shared/ui/button"
import * as metadata from "../model/metadata"
import {
  clearFilters,
  countActiveFilters,
  type TicketListSearch,
} from "../model/search"
import { MobileFilterSheet } from "./MobileFilterSheet"
import { MultiSelectFilterMenu } from "./MultiSelectFilterMenu"
import { SingleSelectMenu } from "./SingleSelectMenu"
import { TicketSearchInput } from "./TicketSearchInput"

interface TicketFiltersProps {
  value: TicketListSearch
  total?: number
  onChange: (next: TicketListSearch) => void
}

const MENU_ICON_CLASS = "size-3.5 text-muted-foreground"

export function TicketFilters({ value, total, onChange }: TicketFiltersProps) {
  const activeFilterCount = countActiveFilters(value)
  const OrderIcon = value.order === SortOrder.desc ? ArrowDownIcon : ArrowUpIcon

  function patchSearch(patch: Partial<TicketListSearch>) {
    onChange({ ...value, ...patch, page: 1 })
  }

  function handleClearFilters() {
    onChange(clearFilters(value))
  }

  const totalCount =
    total !== undefined ? (
      <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase tabular-nums">
        {total} total
      </p>
    ) : null

  return (
    <div className="space-y-3">
      <div className="hidden flex-wrap items-center justify-between gap-3 sm:flex">
        <div className="flex flex-wrap items-center gap-2">
          <TicketSearchInput
            value={value.search}
            compact
            className="w-56 lg:w-64"
            onChange={(search) => {
              patchSearch({ search })
            }}
          />
          <MultiSelectFilterMenu
            label="Status"
            options={metadata.ticketStatuses}
            labels={metadata.statusLabels}
            selected={value.status}
            onChange={(status) => {
              patchSearch({ status })
            }}
          />
          <MultiSelectFilterMenu
            label="Category"
            options={metadata.ticketCategories}
            labels={metadata.categoryLabels}
            selected={value.category}
            onChange={(category) => {
              patchSearch({ category })
            }}
          />
          <MultiSelectFilterMenu
            label="Priority"
            options={metadata.ticketPriorities}
            labels={metadata.priorityLabels}
            selected={value.priority}
            onChange={(priority) => {
              patchSearch({ priority })
            }}
          />
          <SingleSelectMenu
            ariaLabel="Sort by"
            options={metadata.ticketSorts}
            labels={metadata.sortLabels}
            value={value.sort}
            leading={<span className="text-muted-foreground">Sort:</span>}
            trailing={
              <ChevronDownIcon aria-hidden className={MENU_ICON_CLASS} />
            }
            onChange={(sort) => {
              patchSearch({ sort })
            }}
          />
          <SingleSelectMenu
            ariaLabel="Sort order"
            options={metadata.sortOrders}
            labels={metadata.orderLabels}
            value={value.order}
            leading={<OrderIcon aria-hidden className={MENU_ICON_CLASS} />}
            onChange={(order) => {
              patchSearch({ order })
            }}
          />
          {activeFilterCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-muted-foreground hover:text-foreground"
              onClick={handleClearFilters}
            >
              <XIcon aria-hidden="true" />
              <span>Clear filters</span>
            </Button>
          )}
        </div>
        {totalCount}
      </div>

      <div className="flex items-center justify-between gap-3 sm:hidden">
        <MobileFilterSheet
          value={value}
          activeFilterCount={activeFilterCount}
          onPatch={patchSearch}
          onClearFilters={handleClearFilters}
        />
        {totalCount}
      </div>
    </div>
  )
}
