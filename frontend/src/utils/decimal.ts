/**
 * Compare two non-negative decimal strings (e.g. prices) numerically, digit by digit,
 * without converting them to floating-point numbers.
 */
export function compareDecimalStrings(a: string, b: string): number {
  const [aInt, aFrac = ''] = a.trim().split('.')
  const [bInt, bFrac = ''] = b.trim().split('.')
  const ai = aInt.replace(/^0+(?=\d)/, '')
  const bi = bInt.replace(/^0+(?=\d)/, '')
  if (ai.length !== bi.length) return ai.length < bi.length ? -1 : 1
  if (ai !== bi) return ai < bi ? -1 : 1
  const width = Math.max(aFrac.length, bFrac.length)
  const af = aFrac.padEnd(width, '0')
  const bf = bFrac.padEnd(width, '0')
  if (af === bf) return 0
  return af < bf ? -1 : 1
}
