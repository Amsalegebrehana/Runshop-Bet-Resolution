export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

/** One FastAPI validation error item. */
export interface ValidationIssue {
  loc: (string | number)[]
  msg: string
}

export class ApiError extends Error {
  readonly status: number
  /** FastAPI `detail`: a string for domain errors, a list for request validation errors. */
  readonly detail: string | ValidationIssue[] | undefined

  constructor(status: number, detail: string | ValidationIssue[] | undefined) {
    super(typeof detail === 'string' ? detail : `Request failed (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

type Query = Record<string, string | number | undefined>

export function buildUrl(path: string, query: Query = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return `${API_URL}${path}${qs ? `?${qs}` : ''}`
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; query?: Query; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  })
  const data: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const detail = (data as { detail?: string | ValidationIssue[] } | undefined)?.detail
    throw new ApiError(response.status, detail)
  }
  return data as T
}

/** A short, readable message for any error thrown by a query or mutation. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (Array.isArray(error.detail)) return error.detail.map((d) => d.msg).join('; ')
    return error.message
  }
  return error instanceof Error ? error.message : 'Something went wrong'
}
