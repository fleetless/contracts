// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { billingBanner, billingView } from '../src/billing.js'
import { ERROR_CODES, orgConsoleLockedDetails } from '../src/errors.js'
import { billingFixtures as f } from '../src/fixtures/billing/index.js'
import { orgOverdue, orgPlan } from '../src/org-plan.js'

/** The calendar day and the time of day of an instant in Europe/Berlin. */
function berlin(at: string): { day: string, time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(at))
  const part = (type: string) => parts.find((p) => p.type === type)!.value
  return { day: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` }
}

const daysBetween = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

describe('an overdue org (fleetless/fleetless#1494)', () => {
  const overdue = f.orgPlan.overdue.overdue!

  it('every overdue fixture is an org plan', () => {
    for (const name of ['overdue', 'overdueConsoleLocked', 'overdueLocked', 'overdueWithoutStages'] as const) {
      expect(orgPlan.safeParse(f.orgPlan[name]).success, name).toBe(true)
    }
    expect(f.orgPlan.team.overdue).toBeNull()
  })

  it('day 10 and day 30 begin at midnight in Berlin, counted from the day after the period fell due', () => {
    const due = berlin(overdue.since).day
    for (const [at, days] of [[overdue.console_lock_at!, 10], [overdue.lock_at!, 30]] as const) {
      expect(berlin(at).time).toBe('00:00')
      expect(daysBetween(due, berlin(at).day)).toBe(days)
    }
  })

  it('only a period fee brings the stages, and its instants follow each other', () => {
    expect(orgOverdue.safeParse(f.orgPlan.overdueWithoutStages.overdue).success).toBe(true)
    expect(orgOverdue.safeParse({ ...overdue, locks: false }).success).toBe(false)
    expect(orgOverdue.safeParse({ ...overdue, lock_at: null }).success).toBe(false)
    expect(orgOverdue.safeParse({ ...f.orgPlan.overdueWithoutStages.overdue, stage: 'console_locked' }).success).toBe(false)
    expect(orgOverdue.safeParse({ ...overdue, console_lock_at: overdue.lock_at, lock_at: overdue.console_lock_at }).success).toBe(false)
    expect(orgOverdue.safeParse({ ...overdue, console_lock_at: overdue.since }).success).toBe(false)
    expect(orgOverdue.safeParse({ ...overdue, days_left: 3 }).success).toBe(false)
  })

  it('only a tier with a subscription is overdue', () => {
    expect(orgPlan.safeParse({ ...f.orgPlan.trial, overdue }).success).toBe(false)
    expect(orgPlan.safeParse({ ...f.orgPlan.overdue, billing_status: 'none', cycle: null }).success).toBe(false)
  })

  it('day 30 locks with the reason overdue, from lock_at, kept from the lock\'s start', () => {
    const locked = f.orgPlan.overdueLocked
    expect(locked.lock).toEqual({ reason: 'overdue', since: overdue.lock_at, kept_until: overdue.lock_at })
    expect(orgPlan.safeParse({ ...locked, lock: null }).success).toBe(false)
    expect(orgPlan.safeParse({ ...locked, lock: { ...locked.lock!, since: overdue.console_lock_at, kept_until: overdue.console_lock_at } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...f.orgPlan.overdueConsoleLocked, lock: locked.lock }).success).toBe(false)
  })

  it('the band names no invoice, no date and no amount, only Pay now', () => {
    for (const name of ['overdue', 'overdueDeveloper', 'overdueConsoleLocked', 'overdueLocked'] as const) {
      expect(billingView.safeParse(f.view[name]).success, name).toBe(true)
      for (const banner of f.view[name].banners) expect(Object.keys(banner).sort(), name).toEqual(['hosted_invoice_url', 'kind'])
    }
    const band = f.view.overdue.banners[0]!
    expect(billingBanner.safeParse({ ...band, invoice_number: 'FL-2027-0003' }).success).toBe(false)
    expect(billingBanner.safeParse({ ...band, lock_at: overdue.lock_at }).success).toBe(false)
    expect(billingBanner.safeParse({ kind: 'past_due', hosted_invoice_url: null }).success).toBe(false)
    expect(billingBanner.safeParse({ kind: 'locked', hosted_invoice_url: null }).success).toBe(false)
    expect(f.view.overdueDeveloper.banners[0]).toEqual({ kind: 'overdue', hosted_invoice_url: null })
  })

  it('shows one band, the one of its stage', () => {
    const two = [...f.view.overdue.banners, ...f.view.overdueConsoleLocked.banners]
    expect(billingView.safeParse({ ...f.view.overdue, banners: two }).success).toBe(false)
  })

  it('day 10 refuses the team with org_console_locked, naming day 30 and an owner\'s way to pay', () => {
    expect(ERROR_CODES).toContain('org_console_locked')
    const details = { since: overdue.since, lock_at: overdue.lock_at!, hosted_invoice_url: overdue.hosted_invoice_url }
    expect(orgConsoleLockedDetails.safeParse(details).success).toBe(true)
    expect(orgConsoleLockedDetails.safeParse({ ...details, hosted_invoice_url: null }).success).toBe(true)
    expect(orgConsoleLockedDetails.safeParse({ ...details, lock_at: details.since }).success).toBe(false)
    expect(orgConsoleLockedDetails.safeParse({ since: details.since }).success).toBe(false)
  })
})
