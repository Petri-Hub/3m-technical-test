import type { TicketDetail } from "@/api/model"
import { Button } from "@/shared/ui/button"
import { TicketForm, type TicketFormValues } from "./TicketForm"

export function TicketContentCard({
  ticket,
  canEdit,
  showEditForm,
  onStartEdit,
  onCancelEdit,
  onSubmitEdit,
}: {
  ticket: TicketDetail
  canEdit: boolean
  showEditForm: boolean
  onStartEdit: () => void
  onCancelEdit: () => void
  onSubmitEdit: (values: TicketFormValues) => Promise<void>
}) {
  return (
    <article className="border border-border bg-card">
      <div className="flex flex-col gap-4 border-b border-border bg-[image:var(--glow)] px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase tabular-nums">
            Ticket #{ticket.id}
          </p>

          <h1 className="mt-1.5 text-2xl font-light tracking-tight break-words text-foreground sm:text-3xl">
            {ticket.title}
          </h1>
        </div>

        {canEdit && !showEditForm && (
          <Button
            type="button"
            variant="outline"
            onClick={onStartEdit}
            className="min-h-11 shrink-0 self-start sm:min-h-8"
          >
            Edit
          </Button>
        )}
      </div>

      {showEditForm ? (
        <TicketForm
          key={ticket.version}
          defaultValues={{
            title: ticket.title,
            description: ticket.description,
            category: ticket.category,
            priority: ticket.priority,
          }}
          includeClassification={false}
          submitLabel="Save changes →"
          pendingLabel="Saving..."
          onCancel={onCancelEdit}
          onSubmit={onSubmitEdit}
          className="border-0"
        />
      ) : (
        <div className="px-6 py-5">
          <h2 className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Description
          </h2>

          <p className="mt-3 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground">
            {ticket.description}
          </p>
        </div>
      )}
    </article>
  )
}
