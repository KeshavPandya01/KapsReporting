export function ago(when: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - Date.parse(when)) / 60_000))
  if (minutes < 2) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  const days = Math.round(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

/** Some sources give a day and no time, so an "hours ago" would be made up. */
export const date = (when: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(when))

/** When a story was reported. A day without a time is shown as a date. */
export const reported = (p: { at: string; dayOnly?: boolean }) => (p.dayOnly || p.at.endsWith('T00:00:00.000Z') ? date(p.at) : ago(p.at))
