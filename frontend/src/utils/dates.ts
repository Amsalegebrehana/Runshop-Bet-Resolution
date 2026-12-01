const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/London',
})

/** e.g. "28 May, 19:00" in UK time, the operators' time zone. */
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}
