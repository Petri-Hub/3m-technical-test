import { useEffect, useEffectEvent, useState } from "react"
import { SearchIcon, XIcon } from "lucide-react"
import { listTicketsQuerySearchOneMax } from "@/api/zod/tickets/tickets"
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue"
import { cn } from "@/shared/lib/utils"
import { Input } from "@/shared/ui/input"

interface TicketSearchInputProps {
  value: string | undefined
  onChange: (next: string | undefined) => void
  compact?: boolean
  id?: string
  className?: string
}

const SEARCH_DEBOUNCE_MS = 300

export function TicketSearchInput({
  value,
  onChange,
  compact = false,
  id,
  className,
}: TicketSearchInputProps) {
  const [draft, setDraft] = useState(value ?? "")
  const [syncedValue, setSyncedValue] = useState(value)

  if (value !== syncedValue) {
    setSyncedValue(value)
    setDraft(value ?? "")
  }

  const debouncedDraft = useDebouncedValue(draft, SEARCH_DEBOUNCE_MS)

  const commitSearch = useEffectEvent((nextDraft: string) => {
    const normalized = normalizeSearchDraft(nextDraft)
    if (normalized !== value) {
      onChange(normalized)
    }
  })

  useEffect(() => {
    commitSearch(debouncedDraft)
  }, [debouncedDraft])

  function handleClear() {
    setDraft("")
    if (value !== undefined) {
      onChange(undefined)
    }
  }

  return (
    <div className={cn("relative", className)}>
      <SearchIcon
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground",
          compact ? "left-2.5 size-3.5" : "left-3 size-4",
        )}
      />
      <Input
        id={id}
        type="search"
        value={draft}
        maxLength={listTicketsQuerySearchOneMax}
        autoComplete="off"
        aria-label="Search tickets or #id"
        placeholder="Search tickets or #id"
        className={cn(
          "[&::-webkit-search-cancel-button]:appearance-none",
          compact
            ? "h-8 pr-8 pl-8 text-xs sm:h-8"
            : "h-11 min-h-11 pr-11 pl-10 text-sm sm:h-11",
        )}
        onChange={(event) => {
          setDraft(event.target.value)
        }}
      />
      {draft.length > 0 && (
        <button
          type="button"
          aria-label="Clear search"
          className={cn(
            "focus-ring absolute top-0 right-0 inline-flex items-center justify-center text-muted-foreground transition-colors hover:text-foreground",
            compact ? "size-8" : "size-11 min-h-11 min-w-11",
          )}
          onClick={handleClear}
        >
          <XIcon
            aria-hidden="true"
            className={compact ? "size-3.5" : "size-4"}
          />
        </button>
      )}
    </div>
  )
}

function normalizeSearchDraft(draft: string): string | undefined {
  const trimmed = draft.trim()
  if (trimmed.length === 0) {
    return undefined
  }

  return trimmed
}
