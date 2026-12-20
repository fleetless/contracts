// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { billingInvoice, billingView, robotsRequestRequest } from '../src/billing.js'
import { billingFixtures as f } from '../src/fixtures/billing/index.js'
import { PLANS, SELF_SERVICE_ROBOTS_MAX } from '../src/plans.js'

const takes = (view: object) => billingView.safeParse(view).success
const included = PLANS.core.limits.robots!
const mostAdded = SELF_SERVICE_ROBOTS_MAX - included

describe('what an organization uses beyond the included seats and robots', () => {
  it('stands in every state: on the trial, on a tier, after a lock and by contract', () => {
    for (const [name, view] of Object.entries(f.view)) {
      expect(takes(view), name).toBe(true)
      expect(takes({ ...view, add_ons_in_use: undefined }), name).toBe(false)
      expect(view.add_ons_in_use.robots, name).toBe(Math.max(0, view.robots_in_use - included))
    }
  })
})

describe('the tier offered for a first purchase', () => {
  it('is there without a subscription only, and never on Enterprise', () => {
    expect(f.view.trial.first_purchase).toEqual({ smallest_plan: 'core' })
    expect(f.view.planEnded.first_purchase).toEqual({ smallest_plan: 'team' })
    expect(f.view.enterprise.first_purchase).toBeNull()
    expect(takes({ ...f.view.team, first_purchase: { smallest_plan: 'team' } })).toBe(false)
    expect(takes({ ...f.view.trial, first_purchase: { smallest_plan: 'enterprise' } })).toBe(false)
  })

  it('is none for more robots than self-service sells, and may be none below that', () => {
    const using = (robots: number, smallest_plan: 'core' | 'team' | null) =>
      takes({ ...f.view.trial, add_ons_in_use: { seats: 0, robots }, first_purchase: { smallest_plan } })
    expect(using(mostAdded, 'core')).toBe(true)
    expect(using(mostAdded + 1, 'core')).toBe(false)
    expect(using(mostAdded + 1, 'team')).toBe(false)
    expect(using(mostAdded + 1, null)).toBe(true)
    expect(using(0, null)).toBe(true)
  })
})

describe('how the payment of an invoice stands', () => {
  const open = f.view.overdue.invoices[0]!
  const paid = f.view.team.invoices[0]!
  const at = '2027-01-16T23:00:00Z'
  const invoice = (from: object, over: object) => billingInvoice.safeParse({ ...from, ...over }).success

  it('a debit is on its way for an open invoice only, with or without a day from which it is overdue', () => {
    expect(invoice(open, { payment_state: 'processing', overdue_from: at })).toBe(true)
    expect(invoice(open, { payment_state: 'processing', overdue_from: null })).toBe(true)
    expect(invoice(paid, { payment_state: 'processing', overdue_from: at })).toBe(false)
  })

  it('an amount is owed beside a paid invoice too: its debit was returned', () => {
    expect(invoice(paid, { payment_state: 'overdue' })).toBe(true)
    expect(invoice(open, { payment_state: 'overdue', overdue_from: at })).toBe(false)
    expect(invoice(open, { payment_state: null, overdue_from: at })).toBe(false)
  })
})

describe('asking the owners', () => {
  it('names the limit, or none', () => {
    for (const limit of ['robots', 'seats', 'apps', 'app_users']) expect(robotsRequestRequest.safeParse({ limit }).success, limit).toBe(true)
    expect(robotsRequestRequest.safeParse({}).success).toBe(true)
    for (const limit of ['collection_bytes', 'history_days', null]) expect(robotsRequestRequest.safeParse({ limit }).success, String(limit)).toBe(false)
  })
})
