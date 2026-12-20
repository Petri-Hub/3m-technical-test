import { Link, useNavigate } from "@tanstack/react-router"
import type { TicketSummary } from "@/api/model"
import { Skeleton } from "@/shared/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table"
import { categoryLabels } from "../model/metadata"
import {
  formatAbsoluteTimestamp,
  formatRelativeTime,
} from "../model/relativeTime"
import { PriorityBadge } from "./PriorityBadge"
import { StatusBadge } from "./StatusBadge"

interface TicketTableProps {
  tickets: readonly TicketSummary[]
  loading: boolean
}

const DESKTOP_SKELETON_ROWS = 8
const MOBILE_SKELETON_ROWS = 6

export function TicketTable({ tickets, loading }: TicketTableProps) {
  const navigate = useNavigate()

  if (loading) {
    return <TicketTableSkeleton />
  }

  function openTicket(ticketId: number, target: EventTarget) {
    if (isAnchorClick(target) || hasActiveTextSelection()) {
      return
    }

    void navigate({
      to: "/tickets/$ticketId",
      params: { ticketId: String(ticketId) },
    })
  }

  return (
    <>
      <div className="hidden border border-border bg-card md:block">
        <Table>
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
            {tickets.map((ticket) => (
              <TableRow
                key={ticket.id}
                className="group/row cursor-pointer"
                onClick={(event) => {
                  openTicket(ticket.id, event.target)
                }}
              >
                <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                  #{ticket.id}
                </TableCell>

                <TableCell className="max-w-md">
                  <Link
                    to="/tickets/$ticketId"
                    params={{ ticketId: String(ticket.id) }}
                    className="focus-ring block truncate font-medium text-foreground group-hover/row:underline"
                  >
                    {ticket.title}
                  </Link>
                </TableCell>

                <TableCell>
                  <StatusBadge status={ticket.status} />
                </TableCell>

                <TableCell>
                  <PriorityBadge priority={ticket.priority} />
                </TableCell>

                <TableCell className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
                  {categoryLabels[ticket.category]}
                </TableCell>

                <TableCell className="truncate text-sm text-foreground">
                  {ticket.reporter.name}
                </TableCell>

                <TableCell className="truncate text-sm text-muted-foreground">
                  {ticket.assignee?.name ?? "—"}
                </TableCell>

                <TableCell className="text-right font-mono text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                  <time
                    dateTime={ticket.created_at}
                    title={formatAbsoluteTimestamp(ticket.created_at)}
                  >
                    {formatRelativeTime(ticket.created_at)}
                  </time>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul
        aria-label="Tickets"
        className="divide-y divide-border border border-border bg-card md:hidden"
      >
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <Link
              to="/tickets/$ticketId"
              params={{ ticketId: String(ticket.id) }}
              className="focus-ring block min-h-11 px-4 py-3.5 transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground tabular-nums">
                <span>#{ticket.id}</span>
                <time
                  dateTime={ticket.created_at}
                  title={formatAbsoluteTimestamp(ticket.created_at)}
                >
                  {formatRelativeTime(ticket.created_at)}
                </time>
              </div>

              <p className="mt-1.5 text-sm font-medium text-foreground">
                {ticket.title}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                  {categoryLabels[ticket.category]}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function TicketTableSkeleton() {
  return (
    <div role="status" aria-label="Loading tickets" aria-busy="true">
      <div
        aria-hidden="true"
        className="hidden border border-border bg-card md:block"
      >
        <Table>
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

function isAnchorClick(target: EventTarget): boolean {
  return target instanceof Element && target.closest("a") !== null
}

function hasActiveTextSelection(): boolean {
  const selection = window.getSelection()
  return selection !== null && selection.toString().length > 0
}
