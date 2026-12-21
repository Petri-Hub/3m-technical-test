import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/alert-dialog"

interface ConfirmCloseDialogProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmCloseDialog({
  open,
  onConfirm,
  onCancel,
}: ConfirmCloseDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onCancel()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Close this ticket?</AlertDialogTitle>
          <AlertDialogDescription>
            Closing is final. A closed ticket can't be reopened, edited or
            reclassified.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>Keep it resolved</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            Close ticket
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
