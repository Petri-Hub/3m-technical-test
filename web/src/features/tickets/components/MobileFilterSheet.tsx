import { useState } from "react"
import { SlidersHorizontalIcon } from "lucide-react"
import { Button } from "@/shared/ui/button"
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
import { toggleFilterValue, type TicketListSearch } from "../model/search"

interface MobileFilterSheetProps {
  value: TicketListSearch
  activeFilterCount: number
  onPatch: (patch: Partial<TicketListSearch>) => void
  onClearFilters: () => void
}

export function MobileFilterSheet({
  value,
  activeFilterCount,
  onPatch,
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
            onToggle={(status) => {
              onPatch({ status: toggleFilterValue(value.status, status) })
            }}
          />

          <MobileFilterGroup
            label="Category"
            options={ticketCategories}
            labels={categoryLabels}
            selected={value.category}
            onToggle={(category) => {
              onPatch({ category: toggleFilterValue(value.category, category) })
            }}
          />

          <MobileFilterGroup
            label="Priority"
            options={ticketPriorities}
            labels={priorityLabels}
            selected={value.priority}
            onToggle={(priority) => {
              onPatch({ priority: toggleFilterValue(value.priority, priority) })
            }}
          />

          <MobileSingleSelectGroup
            label="Sort by"
            options={ticketSorts}
            labels={sortLabels}
            selected={value.sort}
            onSelect={(sort) => {
              onPatch({ sort })
            }}
          />

          <MobileSingleSelectGroup
            label="Sort order"
            options={sortOrders}
            labels={orderLabels}
            selected={value.order}
            onSelect={(order) => {
              onPatch({ order })
            }}
          />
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

interface MobileSingleSelectGroupProps<T extends string> {
  label: string
  options: readonly T[]
  labels: Record<T, string>
  selected: T
  onSelect: (option: T) => void
}

function MobileSingleSelectGroup<T extends string>({
  label,
  options,
  labels,
  selected,
  onSelect,
}: MobileSingleSelectGroupProps<T>) {
  return (
    <div className="space-y-3 py-4">
      <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <Button
            key={option}
            type="button"
            variant={selected === option ? "default" : "outline"}
            className="min-h-11"
            onClick={() => {
              onSelect(option)
            }}
          >
            {labels[option]}
          </Button>
        ))}
      </div>
    </div>
  )
}
