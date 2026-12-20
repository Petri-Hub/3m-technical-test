import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Button } from "@/shared/ui/button"

interface TicketPaginationProps {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

type PageSlot = number | "ellipsis"

export function TicketPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: TicketPaginationProps) {
  if (total === 0) {
    return null
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const slots = buildPageSlots(page, totalPages)
  const ticketWord = total === 1 ? "ticket" : "tickets"

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row"
    >
      <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase tabular-nums">
        Page {page} of {totalPages} · {total} {ticketWord}
      </p>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 px-3 sm:min-h-8 sm:px-2.5"
          disabled={page <= 1}
          onClick={() => {
            onPageChange(page - 1)
          }}
        >
          <ChevronLeftIcon aria-hidden="true" />
          <span>Prev</span>
        </Button>

        {slots.map((slot, index) =>
          slot === "ellipsis" ? (
            <span
              key={`ellipsis-${String(index)}`}
              aria-hidden="true"
              className="px-2 font-mono text-xs text-muted-foreground"
            >
              …
            </span>
          ) : (
            <Button
              key={slot}
              type="button"
              variant={slot === page ? "default" : "outline"}
              size="sm"
              aria-current={slot === page ? "page" : undefined}
              className="min-h-11 min-w-11 px-2 tabular-nums sm:min-h-8 sm:min-w-8"
              onClick={() => {
                onPageChange(slot)
              }}
            >
              {slot}
            </Button>
          ),
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 px-3 sm:min-h-8 sm:px-2.5"
          disabled={page >= totalPages}
          onClick={() => {
            onPageChange(page + 1)
          }}
        >
          <span>Next</span>
          <ChevronRightIcon aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}

function buildPageSlots(currentPage: number, totalPages: number): PageSlot[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const clampedCurrent = Math.min(Math.max(currentPage, 1), totalPages)
  const slots: PageSlot[] = [1]
  const windowStart = Math.max(2, clampedCurrent - 1)
  const windowEnd = Math.min(totalPages - 1, clampedCurrent + 1)

  if (windowStart > 2) {
    slots.push("ellipsis")
  }

  for (let number = windowStart; number <= windowEnd; number += 1) {
    slots.push(number)
  }

  if (windowEnd < totalPages - 1) {
    slots.push("ellipsis")
  }

  slots.push(totalPages)

  return slots
}
