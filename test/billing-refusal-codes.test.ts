// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest'
import { ERROR_CODES, ROUTES } from '../src/index.js'

// fleetless/fleetless#1291 (André, 2026-11-29: every refusal named; the Terms refusal a new code, the instance's 423 kept
// out of the public codes): the refusals the cloud
// already answered on the routes that take billing details, named where it answers them.
const listing = (code: string) => ROUTES
  .filter((r) => (r.errors as readonly string[]).includes(code))
  .map((r) => `${r.method} ${r.path}`)
  .sort()
const errorsOf = (key: string) => {
  const [method, path] = key.split(' ')
  const route = ROUTES.find((r) => r.method === method && r.path === path)
  if (!route) throw new Error(`No route ${key}`)
  return route.errors as readonly string[]
}

describe('the refusals of the billing-details and checkout routes', () => {
  it('registers legal_acceptance_required before the collections, and keeps the instance\'s 423 private', () => {
    const codes: readonly string[] = ERROR_CODES
    expect(codes).toContain('legal_acceptance_required')
    expect(codes.indexOf('legal_acceptance_required')).toBeLessThan(codes.indexOf('record_referenced'))
    expect(codes).not.toContain('instance_read_only')
  })

  it('lists legal_acceptance_required on exactly the routes behind the cloud\'s Terms gate', () => {
    expect(listing('legal_acceptance_required')).toEqual([
      'POST /api/billing/checkout/session',
      'POST /api/billing/plan',
      'POST /api/billing/plan/preview',
      'POST /api/billing/robots',
      'POST /api/billing/robots/preview',
      'POST /api/org/academic/application',
      'POST /api/org/academic/code',
      'POST /api/org/invitations',
      'POST /api/org/plan/change/prepare',
      'PUT /api/org/plan/change',
    ])
  })

  it('names the synthetic-org and support refusals where the cloud answers them', () => {
    // The checkout is a customer declaration: support_forbidden in either mode.
    expect(errorsOf('POST /api/billing/checkout/session')).toEqual(expect.arrayContaining(['forbidden', 'support_forbidden']))
    expect(errorsOf('POST /api/billing/checkout/session')).not.toContain('support_read_only')
    // Every billing write reaches Stripe or is a declaration: support_forbidden, never support_read_only.
    for (const route of ROUTES.filter((r) => r.section === 'billing' && r.method === 'POST' && r.auth === 'developer')) {
      expect(route.errors, `${route.method} ${route.path}`).toContain('support_forbidden')
      expect(route.errors, `${route.method} ${route.path}`).not.toContain('support_read_only')
    }
    // The invite decides support by its body (an Owner invite is a declaration) and counts the seats.
    expect(errorsOf('POST /api/org/invitations')).toEqual(expect.arrayContaining(['plan_limit', 'forbidden', 'support_forbidden', 'support_read_only']))
  })
})
