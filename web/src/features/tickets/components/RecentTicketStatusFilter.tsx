import { Button } from "@/shared/ui/button"
import { homeStatusFilters, type HomeStatusFilter } from "../model/homeSearch"
import { homeStatusFilterLabels } from "../model/metadata"

interface RecentTicketStatusFilterProps {
  selected: HomeStatusFilter
  onChange: (filter: HomeStatusFilter) => void
}

export function RecentTicketStatusFilter({
  selected,
  onChange,
}: RecentTicketStatusFilterProps) {
  return (
    <div
      role="group"
      aria-label="Filter by status"
      className="flex flex-wrap gap-1.5"
    >
      {homeStatusFilters.map((filter) => (
        <Button
          key={filter}
          type="button"
          size="sm"
          variant={getFilterVariant(filter, selected)}
          aria-pressed={isSelected(filter, selected)}
          onClick={() => {
            onChange(filter)
          }}
          className="min-h-11 font-mono text-[11px] tracking-wider uppercase sm:min-h-8"
        >
          {homeStatusFilterLabels[filter]}
        </Button>
      ))}
    </div>
  )
}

function getFilterVariant(
  filter: HomeStatusFilter,
  selected: HomeStatusFilter,
): "default" | "outline" {
  return isSelected(filter, selected) ? "default" : "outline"
}

function isSelected(
  filter: HomeStatusFilter,
  selected: HomeStatusFilter,
): boolean {
  return filter === selected
}
