import { Skeleton } from "@/shared/ui/skeleton"

const SKELETON_CARD_COUNT = 3

export function RecentTicketListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading recent tickets"
      aria-busy="true"
      className="space-y-2.5"
    >
      <div aria-hidden="true" className="space-y-2.5">
        {Array.from({ length: SKELETON_CARD_COUNT }, (_, index) => (
          <div
            key={index}
            className="flex flex-col gap-2.5 border border-border bg-card px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-28" />
            </div>

            <div className="flex items-center gap-1.5">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-5 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
