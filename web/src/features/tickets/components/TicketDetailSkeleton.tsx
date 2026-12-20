import { Skeleton } from "@/shared/ui/skeleton"

const METADATA_SKELETON_ROWS = 7
const HISTORY_SKELETON_ROWS = 3

export function TicketDetailSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading ticket"
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8"
    >
      <div aria-hidden="true" className="order-2 space-y-6 lg:order-1">
        <div className="border border-border bg-card">
          <div className="space-y-3 border-b border-border px-6 py-5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-3/4" />
          </div>

          <div className="space-y-2.5 px-6 py-5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>

        <div className="border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-6 py-3.5">
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3.5 w-16" />
          </div>

          <div className="space-y-5 px-6 py-5">
            {Array.from({ length: HISTORY_SKELETON_ROWS }, (_, index) => (
              <div key={index} className="flex gap-4">
                <Skeleton className="mt-1 size-2 shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="order-1 border border-border bg-card lg:order-2"
      >
        <div className="divide-y divide-border">
          {Array.from({ length: METADATA_SKELETON_ROWS }, (_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
