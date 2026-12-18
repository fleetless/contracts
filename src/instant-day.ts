// SPDX-License-Identifier: Apache-2.0
import { formatBillingDate } from './billing.js'

/**
 * **The day a message names for an instant** (fleetless/fleetless#1494). An
 * end is exclusive: at `ends_at` a licence, a trial or the time an organization
 * is kept is over, so the last day, the one a message names, is the calendar
 * day of the instant just before it. A start names the day of the instant
 * itself. Both are read in Europe/Berlin, whatever time zone the server or the
 * browser runs in: `2028-01-14T23:00:00Z` is "Jan 14, 2028" as an end and
 * "Jan 15, 2028" as a start.
 *
 * Pages, refusals, warnings and mails name these days through this one
 * function, so the console and the server never name two days for one instant.
 */

/** Whether an instant starts something or ends it (exclusively). */
export type InstantRole = 'start' | 'end'

const BERLIN = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', year: 'numeric', month: 'numeric', day: 'numeric' })

/** The calendar day (`2028-01-14`) a message names for `instant`, in Europe/Berlin. Throws for anything that is no instant. */
export function berlinDayOf(instant: string | Date, role: InstantRole): string {
  const ms = typeof instant === 'string' ? Date.parse(instant) : instant.getTime()
  if (!Number.isFinite(ms)) throw new Error(`berlinDayOf: ${String(instant)} is not an instant`)
  const parts = BERLIN.formatToParts(new Date(role === 'end' ? ms - 1 : ms))
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value)
  return `${part('year')}-${String(part('month')).padStart(2, '0')}-${String(part('day')).padStart(2, '0')}`
}

/** The day a message names for `instant`, written as the console writes a date: `Jan 14, 2028`. */
export function formatInstantDay(instant: string | Date, role: InstantRole): string {
  return formatBillingDate(berlinDayOf(instant, role))
}
