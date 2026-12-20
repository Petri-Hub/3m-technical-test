const SECONDS_PER_MINUTE = 60
const SECONDS_PER_HOUR = 3600
const SECONDS_PER_DAY = 86_400
const RELATIVE_DAY_LIMIT = 30

export function formatRelativeTime(
  isoTimestamp: string,
  now: Date = new Date(),
): string {
  const date = new Date(isoTimestamp)

  if (Number.isNaN(date.getTime())) {
    return isoTimestamp
  }

  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  if (diffSeconds < SECONDS_PER_MINUTE) {
    return "just now"
  }

  if (diffSeconds < SECONDS_PER_HOUR) {
    const minutes = Math.floor(diffSeconds / SECONDS_PER_MINUTE)
    return `${String(minutes)}m ago`
  }

  if (diffSeconds < SECONDS_PER_DAY) {
    const hours = Math.floor(diffSeconds / SECONDS_PER_HOUR)
    return `${String(hours)}h ago`
  }

  const days = Math.floor(diffSeconds / SECONDS_PER_DAY)

  if (days < RELATIVE_DAY_LIMIT) {
    return `${String(days)}d ago`
  }

  return formatShortDate(date, now)
}

export function formatAbsoluteTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp)

  if (Number.isNaN(date.getTime())) {
    return isoTimestamp
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatShortTimestamp(
  isoTimestamp: string,
  now: Date = new Date(),
): string {
  const date = new Date(isoTimestamp)

  if (Number.isNaN(date.getTime())) {
    return isoTimestamp
  }

  const sameYear = date.getUTCFullYear() === now.getUTCFullYear()

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)
}

export function formatDuration(
  startIso: string,
  endIso: string,
): string | null {
  const start = new Date(startIso)
  const end = new Date(endIso)

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null
  }

  const diffSeconds = Math.floor((end.getTime() - start.getTime()) / 1000)

  if (diffSeconds < 0) {
    return null
  }

  if (diffSeconds < SECONDS_PER_MINUTE) {
    return "< 1m"
  }

  if (diffSeconds < SECONDS_PER_HOUR) {
    const minutes = Math.floor(diffSeconds / SECONDS_PER_MINUTE)
    return `${String(minutes)}m`
  }

  if (diffSeconds < SECONDS_PER_DAY) {
    const hours = Math.floor(diffSeconds / SECONDS_PER_HOUR)
    const minutes = Math.floor(
      (diffSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE,
    )

    return minutes > 0
      ? `${String(hours)}h ${String(minutes)}m`
      : `${String(hours)}h`
  }

  const days = Math.floor(diffSeconds / SECONDS_PER_DAY)
  const hours = Math.floor((diffSeconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR)

  return hours > 0 ? `${String(days)}d ${String(hours)}h` : `${String(days)}d`
}

function formatShortDate(date: Date, now: Date): string {
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear()

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date)
}
