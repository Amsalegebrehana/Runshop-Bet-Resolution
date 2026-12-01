/** Format integer pence as pounds using integer maths only (never a float division of money). */
export function formatPence(pence: number, options: { signed?: boolean } = {}): string {
  const abs = Math.abs(pence)
  const pounds = Math.trunc(abs / 100)
  const rest = abs % 100
  const sign = pence < 0 ? '-' : options.signed && pence > 0 ? '+' : ''
  return `${sign}£${pounds.toLocaleString('en-GB')}.${String(rest).padStart(2, '0')}`
}
