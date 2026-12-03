// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest'
import { ERROR_CODES, ROUTES, billingFixtures, orgPlan } from '../src/index.js'

const GATED = [
  'POST /api/billing/checkout/session',
  'POST /api/billing/robots/preview',
  'POST /api/billing/robots',
  'POST /api/billing/plan/preview',
  'POST /api/billing/plan',
]

const TO_BASIC = ['POST /api/org/plan/change/prepare', 'PUT /api/org/plan/change']

const row = (key: string) => {
  const [method, path] = key.split(' ')
  return ROUTES.find((r) => r.method === method && r.path === path)
}

const { paid_plans: _paid, ...plan } = billingFixtures.orgPlan.basic

describe('open beta: paid plans unlocked per organization', () => {
  it('registers plan_purchase_closed as a refusal code, distinct from forbidden and signup_closed', () => {
    const codes: readonly string[] = ERROR_CODES
    expect(codes).toContain('plan_purchase_closed')
    expect(codes).toContain('forbidden')
    expect(codes).toContain('signup_closed')
  })

  it('lists plan_purchase_closed on exactly the five purchase routes, and on the move to Basic for another target', () => {
    const listing = ROUTES
      .filter((r) => (r.errors as readonly string[]).includes('plan_purchase_closed'))
      .map((r) => `${r.method} ${r.path}`)
    expect(listing.sort()).toEqual([...GATED, ...TO_BASIC].sort())
  })

  // The cloud's purchase gate answers a target other than Basic before the body is checked, which 21's request refuses
  // anyway: a move to Basic itself is never refused with it.
  it.each(TO_BASIC)('answers %s with it only for a target other than Basic', (key) => {
    expect(row(key)?.notes).toMatch(/A target other than Basic answers `403 plan_purchase_closed` while paid plans are closed/)
  })

  it.each([
    'GET /api/billing',
    'POST /api/billing/cancel/preview',
    'POST /api/billing/cancel',
    'POST /api/billing/resume',
    'POST /api/billing/portal',
    'POST /api/billing/stripe/webhook',
    'DELETE /api/org/plan/change',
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
    expect(ROUTES.find((r) => r.method === 'POST' && r.path === '/api/billing/robots/preview')?.notes).toMatch(/Fewer robots are never refused by `plan_purchase_closed`/)
  })

  it('orgPlan carries paid_plans, open or closed, and requires it', () => {
    expect(orgPlan.safeParse({ ...plan, paid_plans: 'open' }).success).toBe(true)
    expect(orgPlan.safeParse({ ...plan, paid_plans: 'closed' }).success).toBe(true)
    expect(orgPlan.safeParse(plan).success).toBe(false)
    expect(orgPlan.safeParse({ ...plan, paid_plans: 'unlocked' }).success).toBe(false)
    expect(orgPlan.shape.paid_plans.description).toMatch(/403 plan_purchase_closed/)
  })
})
