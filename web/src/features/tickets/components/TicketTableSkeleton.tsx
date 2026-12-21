import { Skeleton } from "@/shared/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table"

const DESKTOP_SKELETON_ROWS = 8
const MOBILE_SKELETON_ROWS = 6

export function TicketTableSkeleton() {
  return (
    <div role="status" aria-label="Loading tickets" aria-busy="true">
      <div
        aria-hidden="true"
        className="hidden border border-border bg-card md:block"
      >
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-20">#</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-28">Priority</TableHead>
              <TableHead className="w-28">Category</TableHead>
              <TableHead className="w-36">Reporter</TableHead>
              <TableHead className="w-36">Assignee</TableHead>
              <TableHead className="w-28 text-right">Created</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {Array.from({ length: DESKTOP_SKELETON_ROWS }, (_, index) => (
              <TableRow key={index} className="hover:bg-transparent">
                <TableCell>
                  <Skeleton className="h-3.5 w-10" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-3/4" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-5 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-3.5 w-16" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-3.5 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-3.5 w-20" />
                </TableCell>
                <TableCell>
                  <Skeleton className="ml-auto h-3.5 w-14" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div
        aria-hidden="true"
        className="divide-y divide-border border border-border bg-card md:hidden"
      >
        {Array.from({ length: MOBILE_SKELETON_ROWS }, (_, index) => (
          <div key={index} className="space-y-2.5 px-4 py-3.5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-12" />
              <Skeleton className="h-3.5 w-14" />
            </div>
            <Skeleton className="h-4 w-4/5" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-5 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
