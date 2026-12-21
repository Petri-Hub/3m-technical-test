import {
  Role,
  TicketStatus,
  type TicketDetail,
  type UserProfile,
} from "@/api/model"

export interface WorkflowAction {
  readonly toStatus: TicketStatus
  readonly label: string
  readonly pendingLabel: string
  readonly variant: "primary" | "secondary"
  readonly claims: boolean
}

const WORKFLOW_ACTIONS: Record<TicketStatus, readonly WorkflowAction[]> = {
  [TicketStatus.OPEN]: [
    {
      toStatus: TicketStatus.IN_PROGRESS,
      label: "Claim",
      pendingLabel: "Claiming...",
      variant: "primary",
      claims: true,
    },
  ],
  [TicketStatus.IN_PROGRESS]: [
    {
      toStatus: TicketStatus.RESOLVED,
      label: "Resolve",
      pendingLabel: "Resolving...",
      variant: "primary",
      claims: false,
    },
  ],
  [TicketStatus.RESOLVED]: [
    {
      toStatus: TicketStatus.CLOSED,
      label: "Close",
      pendingLabel: "Closing...",
      variant: "primary",
      claims: false,
    },
    {
      toStatus: TicketStatus.IN_PROGRESS,
      label: "Reopen",
      pendingLabel: "Reopening...",
      variant: "secondary",
      claims: false,
    },
  ],
  [TicketStatus.CLOSED]: [],
}

export function getAllowedTransitions(
  status: TicketStatus,
  user: UserProfile | null,
): readonly WorkflowAction[] {
  if (user?.role !== Role.SUPPORT) {
    return []
  }

  return WORKFLOW_ACTIONS[status]
}

export function findWorkflowAction(
  fromStatus: TicketStatus,
  toStatus: TicketStatus,
): WorkflowAction | undefined {
  return WORKFLOW_ACTIONS[fromStatus].find(
    (action) => action.toStatus === toStatus,
  )
}

export function canEditTicket(
  ticket: TicketDetail,
  user: UserProfile | null,
): boolean {
  if (user === null) {
    return false
  }

  return ticket.status === TicketStatus.OPEN && ticket.reporter.id === user.id
}

export function canReclassifyTicket(
  ticket: TicketDetail,
  user: UserProfile | null,
): boolean {
  if (user === null) {
    return false
  }

  return user.role === Role.SUPPORT && ticket.status !== TicketStatus.CLOSED
}

export function needsConfirmation(toStatus: TicketStatus): boolean {
  return toStatus === TicketStatus.CLOSED
}
