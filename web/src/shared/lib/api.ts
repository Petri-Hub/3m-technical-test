import { z } from "zod"

export const apiUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")

const problemFieldErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
})

const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  detail: z.string().optional(),
  errors: z.array(problemFieldErrorSchema).catch([]),
})

type Problem = z.infer<typeof problemSchema>

export type ProblemFieldError = z.infer<typeof problemFieldErrorSchema>

export class ApiError<TBody = unknown> extends Error {
  readonly status: number
  readonly type: string
  readonly title: string
  readonly detail: string | undefined
  readonly fieldErrors: readonly ProblemFieldError[]
  readonly body: TBody

  constructor(status: number, body: TBody) {
    const problem = parseProblem(body)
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
    this.fieldErrors = problem?.errors ?? []
    this.body = body
  }
}

export type ErrorType<TBody> = ApiError<TBody>

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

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

function parseProblem(body: unknown): Problem | null {
  const result = problemSchema.safeParse(body)

  return result.success ? result.data : null
}
