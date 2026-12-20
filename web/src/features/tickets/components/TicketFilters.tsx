import type { ReactNode } from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  XIcon,
} from "lucide-react"
import { SortOrder } from "@/api/model"
import { cn } from "@/shared/lib/utils"
import { Button } from "@/shared/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu"
import * as metadata from "../model/metadata"
import {
  clearFilters,
  countActiveFilters,
  toggleFilterValue,
  type TicketListSearch,
} from "../model/search"
import { MobileFilterSheet } from "./MobileFilterSheet"

const MENU_TRIGGER_CLASS = "h-8 gap-1.5 border-border bg-card px-2.5"
const MENU_ICON_CLASS = "size-3.5 text-muted-foreground"

interface TicketFiltersProps {
  value: TicketListSearch
  total?: number
  onChange: (next: TicketListSearch) => void
}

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

function MultiSelectFilterMenu<T extends string>({
  label,
  options,
  labels,
  selected,
  onChange,
}: {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: readonly T[]
  onChange: (next: T[]) => void
}) {
  const hasSelection = selected.length > 0

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={label}
          className={cn(
            MENU_TRIGGER_CLASS,
            hasSelection && "border-foreground/40 text-foreground",
          )}
        >
          <span>{label}</span>
          {hasSelection && (
            <span className="bg-muted px-1 py-0.5 text-[10px] leading-none text-foreground tabular-nums">
              {selected.length}
            </span>
          )}
          <ChevronDownIcon aria-hidden="true" className={MENU_ICON_CLASS} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option}
            checked={selected.includes(option)}
            onSelect={(event) => {
              event.preventDefault()
            }}
            onCheckedChange={() => {
              onChange(toggleFilterValue(selected, option))
            }}
          >
            {labels[option]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SingleSelectMenu<T extends string>({
  ariaLabel,
  options,
  labels,
  value,
  leading,
  trailing,
  onChange,
}: {
  ariaLabel: string
  options: readonly T[]
  labels: Record<T, string>
  value: T
  leading?: ReactNode
  trailing?: ReactNode
  onChange: (next: T) => void
}) {
  function handleValueChange(next: string) {
    const matched = options.find((option) => option === next)
    if (matched !== undefined) {
      onChange(matched)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={ariaLabel}
          className={MENU_TRIGGER_CLASS}
        >
          {leading}
          <span>{labels[value]}</span>
          {trailing}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuRadioGroup value={value} onValueChange={handleValueChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option} value={option}>
              {labels[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
