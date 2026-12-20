import type { TicketStatus } from "@/api/model"
import { Button } from "@/shared/ui/button"
import type { WorkflowAction } from "../model/workflow"

interface TransitionActionsProps {
  actions: readonly WorkflowAction[]
  pendingStatus: TicketStatus | null
  onTransition: (toStatus: TicketStatus) => void
}

export function TransitionActions({
  actions,
  pendingStatus,
  onTransition,
}: TransitionActionsProps) {
  const isTransitionPending = pendingStatus !== null

  return (
    <div className="space-y-2 border-b border-border p-4">
      {actions.map((action) => (
        <Button
          key={action.toStatus}
          type="button"
          variant={getButtonVariant(action)}
          disabled={isTransitionPending}
          onClick={() => {
            onTransition(action.toStatus)
          }}
          className="min-h-11 w-full sm:min-h-9"
        >
          {getActionLabel(action, pendingStatus)}
        </Button>
      ))}
    </div>
  )
}

function getButtonVariant(action: WorkflowAction): "default" | "outline" {
  return isPrimaryAction(action) ? "default" : "outline"
}

function getActionLabel(
  action: WorkflowAction,
  pendingStatus: TicketStatus | null,
): string {
  if (isActionPending(action, pendingStatus)) {
    return action.pendingLabel
  }

  if (isPrimaryAction(action)) {
    return `${action.label} →`
  }

  return action.label
}

function isActionPending(
  action: WorkflowAction,
  pendingStatus: TicketStatus | null,
): boolean {
  return pendingStatus === action.toStatus
}

function isPrimaryAction(action: WorkflowAction): boolean {
  return action.variant === "primary"
}
