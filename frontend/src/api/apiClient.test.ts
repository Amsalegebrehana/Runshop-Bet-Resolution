import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/server'
import { API_URL, ApiError, apiFetch, buildUrl, errorMessage } from './apiClient'

describe('buildUrl', () => {
  it('drops empty and undefined params', () => {
    expect(buildUrl('/bets', { trader_id: 't1', status: undefined, q: '', market_id: 11 })).toBe(
      `${API_URL}/bets?trader_id=t1&market_id=11`,
    )
    expect(buildUrl('/fixtures')).toBe(`${API_URL}/fixtures`)
  })
})

describe('apiFetch', () => {
  it('sends JSON and parses the response', async () => {
    let seen: { type: string | null; body: unknown } | null = null
    server.use(
      http.put(`${API_URL}/echo`, async ({ request }) => {
        seen = { type: request.headers.get('content-type'), body: await request.json() }
        return HttpResponse.json({ ok: true })
      }),
    )
    await expect(apiFetch('/echo', { method: 'PUT', body: { a: 1 } })).resolves.toEqual({ ok: true })
    expect(seen).toEqual({ type: 'application/json', body: { a: 1 } })
  })

  it('turns a string detail into an ApiError with that message', async () => {
    server.use(http.get(`${API_URL}/x`, () => HttpResponse.json({ detail: 'nope' }, { status: 404 })))
    const error = await apiFetch('/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, detail: 'nope', message: 'nope' })
  })

  it('keeps a validation detail list', async () => {
    const detail = [{ loc: ['body', 'result', 'home_score'], msg: 'bad' }]
    server.use(http.get(`${API_URL}/x`, () => HttpResponse.json({ detail }, { status: 422 })))
    const error = (await apiFetch('/x').catch((e: unknown) => e)) as ApiError
    expect(error.detail).toEqual(detail)
    expect(error.message).toBe('Request failed (422)')
  })

  it('handles an error response with no JSON body', async () => {
    server.use(http.get(`${API_URL}/x`, () => new HttpResponse('boom', { status: 500 })))
    const error = (await apiFetch('/x').catch((e: unknown) => e)) as ApiError
    expect(error).toMatchObject({ status: 500, detail: undefined })
  })
})

describe('errorMessage', () => {
  it('joins validation messages, uses Error messages, falls back otherwise', () => {
    expect(errorMessage(new ApiError(422, [{ loc: [], msg: 'a' }, { loc: [], msg: 'b' }]))).toBe('a; b')
    expect(errorMessage(new ApiError(404, 'gone'))).toBe('gone')
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe('Failed to fetch')
    expect(errorMessage('weird')).toBe('Something went wrong')
  })
})
