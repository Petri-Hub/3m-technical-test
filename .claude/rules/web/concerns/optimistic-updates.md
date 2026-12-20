---
paths:
  - "web/src/features/tickets/hooks/*.ts"
  - "web/src/features/tickets/components/*.tsx"
---

# Optimistic Updates

## Purpose

> Governs optimistic cache writes, conflict rollback and pending-state controls for ticket mutations in `web/src/features/tickets/`. Updating the cached ticket before the server responds makes claims, status transitions and reporter edits feel immediate while keeping optimistic locking intact when two people act on the same ticket. Good mutations cancel in-flight queries, snapshot the cached ticket before patching it, roll back on error, show a conflict message on `409`, disable action buttons while pending and invalidate both detail and list queries on settlement. This rule does not apply to ticket creation, which has no existing detail cache entry to patch before the server assigns an id.

## Rules

### ✅ Do

| Rule | Directive |
|------|-----------|
| **Cancel queries and snapshot in `onMutate`** | Call `queryClient.cancelQueries({ queryKey: ticketKey })` and save `queryClient.getQueryData(ticketKey)` before calling `setQueryData` — an in-flight refetch can overwrite the optimistic update and lose the rollback snapshot |
| **Send the cached ticket's `version`** | Pass `ticket.version` on every transition and reporter edit request — omitting or hard-coding the version bypasses optimistic locking and silently overwrites another user's change |
| **Restore the snapshot in `onError`** | Write `context.previous` back into `getGetTicketQueryKey(ticketId)` when a mutation fails — leaving an unconfirmed status or edit in cache misleads the user about saved state |
| **Surface `409` conflicts with a clear message** | Narrow `409` responses through `isTicketConflict` and `describeTicketConflict`, notify the user that someone else changed the ticket and let settlement refetch the latest version — generic failure text hides why the button reverted |
| **Invalidate detail and list queries in `onSettled`** | Call `invalidateQueries` on both `getGetTicketQueryKey(ticketId)` and `getListTicketsQueryKey()` in `onSettled` — invalidating only the detail cache leaves the queue table showing the stale status |
| **Disable transition actions while pending** | Pass `pendingStatus` into `TicketMetadataPanel` and disable every status button until the mutation settles — allowing a second click fires a transition against a stale `version` |

### 🚫 Don't

| Rule | Directive |
|------|-----------|
| **Don't fabricate server-owned fields optimistically** | Don't increment `version` or synthesize `history` event ids in `onMutate` — fabricated versions desynchronize optimistic locking and fake history rows flicker when the server response arrives |
| **Don't skip `onSettled` invalidation on success** | Don't rely on `setQueryData` alone without invalidating in `onSettled` — concurrent edits or list-page summaries remain stale until both caches refresh |
| **Don't leave edit forms open after a `409` conflict** | Don't keep stale form inputs mounted when an edit fails with `409` — close edit mode so the user sees the refetched latest ticket alongside the conflict notice |
| **Don't bypass the workflow table in UI components** | Don't hard-code status buttons inside components; read allowed moves from `getAllowedTransitions` in `model/workflow.ts` — duplicating transition branches lets roles see forbidden actions |

## Reference

| Lifecycle callback | Cache action | User feedback |
|---|---|---|
| `onMutate` | Cancel `ticketKey`, snapshot `previous`, patch visible fields (`status`, `assignee` on claim, or edited fields) | Action button disabled with pending label |
| `onSuccess` | Write authoritative `TicketDetail` into `ticketKey` | Clear conflict notice and show confirmation toast |
| `onError` | Restore `context.previous` into `ticketKey` | On `409`: conflict notice + error toast; otherwise problem toast or form field errors |
| `onSettled` | Invalidate `getGetTicketQueryKey(ticketId)` and `getListTicketsQueryKey()` | Refetches latest version after both success and `409` |

## Patterns

### ✅ Correct

```ts
export function useTicketTransition({
  ticketId,
  currentUser,
  onConflict,
  onResolved,
}: UseTicketTransitionOptions) {
  const queryClient = useQueryClient()
  const ticketKey = getGetTicketQueryKey(ticketId)

  return useTransitionTicket<TransitionTicketMutationError, TransitionContext>({
    mutation: {
      onMutate: async ({ data }) => {
        await queryClient.cancelQueries({ queryKey: ticketKey })

        const previous = queryClient.getQueryData<TicketDetail>(ticketKey)

        queryClient.setQueryData<TicketDetail>(ticketKey, (ticket) =>
          applyOptimisticStatus(ticket, data.to_status, currentUser),
        )

        return { previous }
      },
      onSuccess: (updatedTicket) => {
        queryClient.setQueryData(ticketKey, updatedTicket)
        onResolved?.()
        toast.success(`Ticket moved to ${statusLabels[updatedTicket.status]}`)
      },
      onError: (error, _variables, context) => {
        restoreTicketSnapshot(queryClient, ticketKey, context?.previous)
        reportTransitionError(error, onConflict)
      },
      onSettled: async () => {
        await invalidateTicketQueries(queryClient, ticketKey)
      },
    },
  })
}
```

### 🚫 Wrong

```ts
export function useTicketTransition(ticketId: number) {
  const queryClient = useQueryClient()

  return useTransitionTicket({
    mutation: {
      onMutate: ({ data }) => {
        queryClient.setQueryData(getGetTicketQueryKey(ticketId), (ticket) =>
          ticket
            ? { ...ticket, status: data.to_status, version: ticket.version + 1 }
            : ticket,
        )
      },
    },
  })
}
```

> Mutating cache without cancelling in-flight queries lets a stale refetch clobber the optimistic state, incrementing `version` client-side corrupts optimistic locking, and omitting `onError` rollback and `onSettled` invalidation leaves the screen stuck on a rejected transition after a `409` conflict.
