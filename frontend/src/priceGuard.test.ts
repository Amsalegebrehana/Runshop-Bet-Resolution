/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Prices are decimal strings from the API and must never become floats (FRONTEND_PLAN §4.6).
// This scan stands in for the plan's ESLint rule (the project uses oxlint).
const FORBIDDEN = /\b(?:Number|parseFloat|parseInt|Number\.parseFloat|Number\.parseInt)\s*\(\s*[\w.?]*price\b/i

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') && !name.endsWith('.test.tsx') ? [path] : []
  })
}

describe('price guard', () => {
  it('the pattern catches conversions of price values', () => {
    for (const bad of ['Number(price)', 'parseFloat(bet.price)', 'Number.parseFloat(row?.bottom_price)']) {
      expect(bad).toMatch(FORBIDDEN)
    }
    expect('Number.parseInt(v.home_score, 10)').not.toMatch(FORBIDDEN)
  })

  it('no source file converts a price to a number', () => {
    const offenders = sourceFiles(join(process.cwd(), 'src')).filter((file) =>
      FORBIDDEN.test(readFileSync(file, 'utf8')),
    )
    expect(offenders).toEqual([])
  })
})
