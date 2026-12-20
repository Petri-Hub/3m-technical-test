export const apiUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")

interface ProblemBody {
  type: string
  title: string
  detail?: string
}

export class ApiError<TBody = unknown> extends Error {
  readonly status: number
  readonly type: string
  readonly title: string
  readonly detail: string | undefined
  readonly body: TBody

  constructor(status: number, body: TBody) {
    const problem = parseProblemBody(body)
    super(
      problem?.detail ??
        problem?.title ??
        `Request failed with status ${String(status)}`,
    )
    this.name = "ApiError"
    this.status = status
    this.type = problem?.type ?? "about:blank"
    this.title = problem?.title ?? `HTTP ${String(status)}`
    this.detail = problem?.detail
    this.body = body
  }
}

export type ErrorType<TBody> = ApiError<TBody>

export async function apiFetch<T>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(resolveApiUrl(url), {
    ...options,
    credentials: "include",
  })

  if (!response.ok) {
    throw new ApiError(response.status, await readResponseBody(response))
  }

  return (await readResponseBody(response)) as T
}

function resolveApiUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl
  }

  return `${apiUrl}${pathOrUrl}`
}

async function readResponseBody(response: Response): Promise<unknown> {
  if (
    response.status === 204 ||
    response.status === 205 ||
    response.status === 304
  ) {
    return undefined
  }

  const text = await response.text()
  if (!text) {
    return undefined
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

function parseProblemBody(body: unknown): ProblemBody | null {
  if (typeof body !== "object" || body === null) {
    return null
  }

  const type =
    "type" in body && typeof body.type === "string" ? body.type : null
  const title =
    "title" in body && typeof body.title === "string" ? body.title : null

  if (type === null || title === null) {
    return null
  }

  const detail =
    "detail" in body && typeof body.detail === "string"
      ? body.detail
      : undefined

  return { type, title, detail }
}
