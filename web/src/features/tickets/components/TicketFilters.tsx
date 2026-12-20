import { useState } from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react"
import {
  SortOrder,
  TicketSort,
  type Category,
  type Priority,
  type TicketStatus,
} from "@/api/model"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet"
import {
  categoryLabels,
  orderLabels,
  priorityLabels,
  sortLabels,
  sortOrders,
  statusLabels,
  ticketCategories,
  ticketPriorities,
  ticketSorts,
  ticketStatuses,
} from "../model/metadata"
import {
  countActiveFilters,
  toggleFilterValue,
  type TicketListSearch,
} from "../model/search"

interface TicketFiltersProps {
  value: TicketListSearch
  total?: number
  onChange: (next: TicketListSearch) => void
}

export function TicketFilters({ value, total, onChange }: TicketFiltersProps) {
  const activeFilterCount = countActiveFilters(value)

  function handleStatusToggle(status: TicketStatus) {
    onChange({
      ...value,
      status: toggleFilterValue(value.status, status),
      page: 1,
    })
  }

  function handleCategoryToggle(category: Category) {
    onChange({
      ...value,
      category: toggleFilterValue(value.category, category),
      page: 1,
    })
  }

  function handlePriorityToggle(priority: Priority) {
    onChange({
      ...value,
      priority: toggleFilterValue(value.priority, priority),
      page: 1,
    })
  }

  function handleSortChange(sort: TicketSort) {
    onChange({ ...value, sort, page: 1 })
  }

  function handleOrderChange(order: SortOrder) {
    onChange({ ...value, order, page: 1 })
  }

  function handleClearFilters() {
    onChange({
      ...value,
      status: [],
      category: [],
      priority: [],
      page: 1,
    })
  }

  return (
    <div className="space-y-3">
      <div className="hidden flex-wrap items-center justify-between gap-3 sm:flex">
        <div className="flex flex-wrap items-center gap-2">
          <MultiSelectFilterMenu
            label="Status"
            options={ticketStatuses}
            labels={statusLabels}
            selected={value.status}
            onToggle={handleStatusToggle}
          />

          <MultiSelectFilterMenu
            label="Category"
            options={ticketCategories}
            labels={categoryLabels}
            selected={value.category}
            onToggle={handleCategoryToggle}
          />

          <MultiSelectFilterMenu
            label="Priority"
            options={ticketPriorities}
            labels={priorityLabels}
            selected={value.priority}
            onToggle={handlePriorityToggle}
          />

          <SortMenu value={value.sort} onChange={handleSortChange} />

          <OrderMenu value={value.order} onChange={handleOrderChange} />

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

        {total !== undefined && <TotalCount total={total} />}
      </div>

      <div className="flex items-center justify-between gap-3 sm:hidden">
        <MobileFilterSheet
          value={value}
          activeFilterCount={activeFilterCount}
          onStatusToggle={handleStatusToggle}
          onCategoryToggle={handleCategoryToggle}
          onPriorityToggle={handlePriorityToggle}
          onSortChange={handleSortChange}
          onOrderChange={handleOrderChange}
          onClearFilters={handleClearFilters}
        />

        {total !== undefined && <TotalCount total={total} />}
      </div>
    </div>
  )
}

interface MultiSelectFilterMenuProps<T extends string> {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: readonly T[]
  onToggle: (option: T) => void
}

function MultiSelectFilterMenu<T extends string>({
  label,
  options,
  labels,
  selected,
  onToggle,
}: MultiSelectFilterMenuProps<T>) {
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
            "h-8 gap-1.5 border-border bg-card px-2.5",
            hasSelection && "border-foreground/40 text-foreground",
          )}
        >
          <span>{label}</span>
          {hasSelection && (
            <span className="bg-muted px-1 py-0.5 text-[10px] leading-none text-foreground tabular-nums">
              {selected.length}
            </span>
          )}
          <ChevronDownIcon
            aria-hidden="true"
            className="size-3.5 text-muted-foreground"
          />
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
              onToggle(option)
            }}
          >
            {labels[option]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function SortMenu({
  value,
  onChange,
}: {
  value: TicketSort
  onChange: (next: TicketSort) => void
}) {
  function handleValueChange(next: string) {
    if (isTicketSort(next)) {
      onChange(next)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Sort by"
          className="h-8 gap-1.5 border-border bg-card px-2.5"
        >
          <span className="text-muted-foreground">Sort:</span>
          <span>{sortLabels[value]}</span>
          <ChevronDownIcon
            aria-hidden="true"
            className="size-3.5 text-muted-foreground"
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuRadioGroup value={value} onValueChange={handleValueChange}>
          {ticketSorts.map((sort) => (
            <DropdownMenuRadioItem key={sort} value={sort}>
              {sortLabels[sort]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function OrderMenu({
  value,
  onChange,
}: {
  value: SortOrder
  onChange: (next: SortOrder) => void
}) {
  function handleValueChange(next: string) {
    if (isSortOrder(next)) {
      onChange(next)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Sort order"
          className="h-8 gap-1.5 border-border bg-card px-2.5"
        >
          {value === SortOrder.desc ? (
            <ArrowDownIcon
              aria-hidden="true"
              className="size-3.5 text-muted-foreground"
            />
          ) : (
            <ArrowUpIcon
              aria-hidden="true"
              className="size-3.5 text-muted-foreground"
            />
          )}
          <span>{orderLabels[value]}</span>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuRadioGroup value={value} onValueChange={handleValueChange}>
          {sortOrders.map((order) => (
            <DropdownMenuRadioItem key={order} value={order}>
              {orderLabels[order]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface MobileFilterSheetProps {
  value: TicketListSearch
  activeFilterCount: number
  onStatusToggle: (status: TicketStatus) => void
  onCategoryToggle: (category: Category) => void
  onPriorityToggle: (priority: Priority) => void
  onSortChange: (sort: TicketSort) => void
  onOrderChange: (order: SortOrder) => void
  onClearFilters: () => void
}

function MobileFilterSheet({
  value,
  activeFilterCount,
  onStatusToggle,
  onCategoryToggle,
  onPriorityToggle,
  onSortChange,
  onOrderChange,
  onClearFilters,
}: MobileFilterSheetProps) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 gap-2 border-border bg-card px-3"
        >
          <SlidersHorizontalIcon aria-hidden="true" className="size-4" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="bg-muted px-1.5 py-0.5 text-[10px] leading-none text-foreground tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </SheetTrigger>

      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto p-0">
        <SheetHeader className="border-b border-border px-4 py-4">
          <SheetTitle className="font-mono text-xs font-medium tracking-wider uppercase">
            Filter &amp; sort tickets
          </SheetTitle>
          <SheetDescription className="sr-only">
            Choose ticket filters and sort order
          </SheetDescription>
        </SheetHeader>

        <div className="divide-y divide-border px-4">
          <MobileFilterGroup
            label="Status"
            options={ticketStatuses}
            labels={statusLabels}
            selected={value.status}
            onToggle={onStatusToggle}
          />

          <MobileFilterGroup
            label="Category"
            options={ticketCategories}
            labels={categoryLabels}
            selected={value.category}
            onToggle={onCategoryToggle}
          />

          <MobileFilterGroup
            label="Priority"
            options={ticketPriorities}
            labels={priorityLabels}
            selected={value.priority}
            onToggle={onPriorityToggle}
          />

          <div className="space-y-3 py-4">
            <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Sort by
            </p>
            <div className="grid grid-cols-2 gap-2">
              {ticketSorts.map((sort) => (
                <Button
                  key={sort}
                  type="button"
                  variant={value.sort === sort ? "default" : "outline"}
                  className="min-h-11"
                  onClick={() => {
                    onSortChange(sort)
                  }}
                >
                  {sortLabels[sort]}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-3 py-4">
            <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Sort order
            </p>
            <div className="grid grid-cols-2 gap-2">
              {sortOrders.map((order) => (
                <Button
                  key={order}
                  type="button"
                  variant={value.order === order ? "default" : "outline"}
                  className="min-h-11"
                  onClick={() => {
                    onOrderChange(order)
                  }}
                >
                  {orderLabels[order]}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <SheetFooter className="flex-row gap-2 border-t border-border p-4">
          {activeFilterCount > 0 && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1"
              onClick={onClearFilters}
            >
              Clear filters
            </Button>
          )}
          <Button
            type="button"
            className="min-h-11 flex-1"
            onClick={() => {
              setOpen(false)
            }}
          >
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

interface MobileFilterGroupProps<T extends string> {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: readonly T[]
  onToggle: (option: T) => void
}

function MobileFilterGroup<T extends string>({
  label,
  options,
  labels,
  selected,
  onToggle,
}: MobileFilterGroupProps<T>) {
  return (
    <div className="space-y-3 py-4">
      <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const isSelected = selected.includes(option)

          return (
            <Button
              key={option}
              type="button"
              variant={isSelected ? "default" : "outline"}
              aria-pressed={isSelected}
              className="min-h-11"
              onClick={() => {
                onToggle(option)
              }}
            >
              {labels[option]}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

function TotalCount({ total }: { total: number }) {
  return (
    <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase tabular-nums">
      {total} total
    </p>
  )
}

function isTicketSort(value: string): value is TicketSort {
  return value === TicketSort.created || value === TicketSort.priority
}

function isSortOrder(value: string): value is SortOrder {
  return value === SortOrder.desc || value === SortOrder.asc
}
