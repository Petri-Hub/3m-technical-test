import type { TicketStatus } from "@/api/model"
import { Button } from "@/shared/ui/button"
import type { WorkflowAction } from "../model/workflow"

export function TransitionActions({
  actions,
  pendingStatus,
  onTransition,
}: {
  actions: readonly WorkflowAction[]
  pendingStatus: TicketStatus | null
  onTransition: (toStatus: TicketStatus) => void
}) {
  const isPending = pendingStatus !== null

  return (
    <div className="space-y-2 border-b border-border p-4">
      {actions.map((action) => {
        const isCurrentPending = pendingStatus === action.toStatus
        const buttonLabel = isCurrentPending
          ? action.pendingLabel
          : action.variant === "primary"
            ? `${action.label} →`
            : action.label

        return (
          <Button
            key={action.toStatus}
            type="button"
            variant={action.variant === "primary" ? "default" : "outline"}
            disabled={isPending}
            onClick={() => {
              onTransition(action.toStatus)
            }}
            className="min-h-11 w-full sm:min-h-9"
          >
            {buttonLabel}
          </Button>
        )
      })}
    </div>
  )
}
