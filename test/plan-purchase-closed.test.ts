// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest'
import { ERROR_CODES, ROUTES, orgPlan } from '../src/index.js'
import { billingFixtures } from '../src/fixtures/index.js'

const GATED = [
  'POST /api/billing/checkout/session',
  'POST /api/billing/add-ons/preview',
  'POST /api/billing/add-ons',
  'POST /api/billing/plan/preview',
  'POST /api/billing/plan',
]

const row = (key: string) => {
  const [method, path] = key.split(' ')
  return ROUTES.find((r) => r.method === method && r.path === path)
}

const { paid_plans: _paid, ...plan } = billingFixtures.orgPlan.trial

describe('open beta: tiers unlocked per organization', () => {
  it('registers plan_purchase_closed as a refusal code, distinct from forbidden and signup_closed', () => {
    const codes: readonly string[] = ERROR_CODES
    expect(codes).toContain('plan_purchase_closed')
    expect(codes).toContain('forbidden')
    expect(codes).toContain('signup_closed')
  })

  it('lists plan_purchase_closed on exactly the five purchase routes', () => {
    const listing = ROUTES
      .filter((r) => (r.errors as readonly string[]).includes('plan_purchase_closed'))
      .map((r) => `${r.method} ${r.path}`)
    expect(listing.sort()).toEqual([...GATED].sort())
  })

  it('the move to a free plan is gone', () => {
    for (const key of ['POST /api/org/plan/change/prepare', 'PUT /api/org/plan/change', 'DELETE /api/org/plan/change', 'GET /api/org/plan/change/decisions']) {
      expect(row(key), key).toBeUndefined()
    }
  })

  it.each([
    'GET /api/billing',
    'POST /api/billing/cancel/preview',
    'POST /api/billing/cancel',
    'POST /api/billing/resume',
    'POST /api/billing/portal',
    'POST /api/billing/stripe/webhook',
    'GET /api/org/plan',
  ])('never refuses %s with it', (key) => {
    const route = row(key)
    expect(route).toBeDefined()
    expect(route?.errors).not.toContain('plan_purchase_closed')
  })

  it('says on orgPlan.paid_plans when the gate applies and that a cancellation is never refused', () => {
    const description = orgPlan.shape.paid_plans.description ?? ''
    expect(description).toMatch(/403 plan_purchase_closed/)
    expect(description).toMatch(/cancellation is never refused/)
    expect(ROUTES.find((r) => r.method === 'POST' && r.path === '/api/billing/add-ons/preview')?.notes).toMatch(/Fewer add-ons are never refused by `plan_purchase_closed`/)
  })

  it('orgPlan carries paid_plans, open or closed, and requires it', () => {
    expect(orgPlan.safeParse({ ...plan, paid_plans: 'open' }).success).toBe(true)
    expect(orgPlan.safeParse({ ...plan, paid_plans: 'closed' }).success).toBe(true)
    expect(orgPlan.safeParse(plan).success).toBe(false)
    expect(orgPlan.safeParse({ ...plan, paid_plans: 'unlocked' }).success).toBe(false)
    expect(orgPlan.shape.paid_plans.description).toMatch(/403 plan_purchase_closed/)
  })
})
