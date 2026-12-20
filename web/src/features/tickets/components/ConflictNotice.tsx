import { Button } from "@/shared/ui/button"

export function ConflictNotice({
  message,
  onDismiss,
}: {
  message: string
  onDismiss: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
    >
      <p>{message}</p>

      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={onDismiss}
        className="min-h-11 shrink-0 self-start text-destructive hover:text-destructive sm:min-h-6 sm:self-auto"
      >
        Dismiss
      </Button>
    </div>
  )
}
