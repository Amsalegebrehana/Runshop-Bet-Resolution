import { describe, expect, it } from 'vitest'
import { formatDateTime } from './dates'
import { compareDecimalStrings } from './decimal'
import { formatPence } from './money'

describe('formatPence', () => {
  it.each([
    [0, '£0.00'],
    [5, '£0.05'],
    [43904, '£439.04'],
    [-44800, '-£448.00'],
    [123456789, '£1,234,567.89'],
  ])('%i -> %s', (pence, expected) => {
    expect(formatPence(pence)).toBe(expected)
  })

  it('adds a + for profit only when signed', () => {
    expect(formatPence(150, { signed: true })).toBe('+£1.50')
    expect(formatPence(-150, { signed: true })).toBe('-£1.50')
    expect(formatPence(0, { signed: true })).toBe('£0.00')
  })
})

describe('compareDecimalStrings', () => {
  it.each([
    ['10.5', '9.62', 1],
    ['9.62', '10.5', -1],
    ['2.10', '2.1', 0],
    ['2', '2.00', 0],
    ['1.98', '1.99', -1],
    ['12.75', '12.7', 1],
    ['007.5', '7.50', 0],
    ['3.28', '3.14', 1],
  ])('compare(%s, %s) = %i', (a, b, expected) => {
    expect(compareDecimalStrings(a, b)).toBe(expected)
  })

  it('sorts prices numerically without converting them', () => {
    expect(['9.62', '12.75', '1.98', '2.10', '10.5'].sort(compareDecimalStrings)).toEqual([
      '1.98',
      '2.10',
      '9.62',
      '10.5',
      '12.75',
    ])
  })
})

describe('formatDateTime', () => {
  it('shows UK local time (BST in summer, GMT in winter)', () => {
    expect(formatDateTime('2023-05-28T18:00:00Z')).toBe('28 May, 19:00')
    expect(formatDateTime('2026-12-01T09:05:00Z')).toBe('1 Dec, 09:05')
  })
})
