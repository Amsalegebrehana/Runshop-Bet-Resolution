import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { API_URL } from '../api/apiClient'
import type { FixtureDetail, FixtureResult } from '../api/types'
import * as data from './data'

export interface RecordedRequest {
  method: string
  path: string
  search: string
  body: unknown
}

/** Every request the app made in the current test, in order. */
export const requests: RecordedRequest[] = []

const url = (path: string) => `${API_URL}${path}`

async function record(request: Request): Promise<void> {
  const u = new URL(request.url)
  const text = request.method === 'GET' ? '' : await request.clone().text()
  requests.push({
    method: request.method,
    path: u.pathname,
    search: u.search,
    body: text ? JSON.parse(text) : undefined,
  })
}

function savedDetail(id: number, body: { operator_name: string; result: unknown }): FixtureDetail {
  const detail = data.details[id]
  return {
    ...detail,
    summary: { ...detail.summary, settled_count: detail.summary.bet_count - 1, status: 'partial' },
    current_result: {
      inputs: body.result as FixtureResult,
      operator_name: body.operator_name,
      updated_at: new Date(Date.UTC(2026, 11, 1, 12, requests.length)).toISOString(),
    },
  }
}

export const handlers = [
  http.get(url('/fixtures'), async ({ request }) => {
    await record(request)
    const params = new URL(request.url).searchParams
    const status = params.get('status')
    const q = params.get('q')?.toLowerCase()
    return HttpResponse.json(
      data.summaries.filter(
        (f) => (!status || f.status === status) && (!q || f.display_name.toLowerCase().includes(q)),
      ),
    )
  }),
  http.get(url('/fixtures/:id'), async ({ request, params }) => {
    await record(request)
    const detail = data.details[Number(params.id)]
    return detail
      ? HttpResponse.json(detail)
      : HttpResponse.json({ detail: `fixture ${params.id} not found` }, { status: 404 })
  }),
  http.get(url('/fixtures/:id/history'), async ({ request, params }) => {
    await record(request)
    return HttpResponse.json(data.history[Number(params.id)] ?? [])
  }),
  http.put(url('/fixtures/:id/result'), async ({ request, params }) => {
    await record(request)
    const body = (await request.json()) as { operator_name: string; result: unknown }
    return HttpResponse.json(savedDetail(Number(params.id), body))
  }),
  http.delete(url('/fixtures/:id/result'), async ({ request, params }) => {
    await record(request)
    const detail = data.details[Number(params.id)]
    return HttpResponse.json({
      ...detail,
      summary: { ...detail.summary, settled_count: 0, status: 'pending', has_result: false },
      current_result: null,
    })
  }),
  http.get(url('/bets'), async ({ request }) => {
    await record(request)
    const params = new URL(request.url).searchParams
    const status = params.get('status')
    const trader = params.get('trader_id')
    return HttpResponse.json(
      data.bets.filter((b) => (!status || b.status === status) && (!trader || b.trader_id === trader)),
    )
  }),
  http.get(url('/traders'), async ({ request }) => {
    await record(request)
    return HttpResponse.json(data.traders)
  }),
  http.get(url('/markets'), async ({ request }) => {
    await record(request)
    return HttpResponse.json(data.markets)
  }),
  http.get(url('/traders/pnl'), async ({ request }) => {
    await record(request)
    return HttpResponse.json(data.traderPnl)
  }),
]

export const server = setupServer(...handlers)

/** Make one endpoint fail with the given status and body. */
export function failWith(
  method: 'get' | 'put' | 'delete',
  path: string,
  status: number,
  body: Record<string, unknown>,
) {
  server.use(http[method](url(path), () => HttpResponse.json(body, { status })))
}
