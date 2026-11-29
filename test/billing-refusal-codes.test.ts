// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest'
import { ERROR_CODES, ROUTES } from '../src/index.js'

// fleetless/fleetless#1291 (André, 2026-11-29: all four named, the two unknown ones as new codes): the refusals the cloud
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
  it('registers legal_acceptance_required and instance_read_only, before the collections', () => {
    const codes: readonly string[] = ERROR_CODES
    expect(codes).toContain('legal_acceptance_required')
    expect(codes).toContain('instance_read_only')
    expect(codes.indexOf('instance_read_only')).toBeLessThan(codes.indexOf('record_referenced'))
  })

  it('lists legal_acceptance_required on exactly the routes behind the cloud\'s Terms gate', () => {
    expect(listing('legal_acceptance_required')).toEqual([
      'POST /api/billing/change',
      'POST /api/billing/checkout',
      'POST /api/billing/intents/:id/confirm',
      'POST /api/billing/intents/:id/display',
      'POST /api/org/invitations',
      'POST /api/org/plan/change/prepare',
      'PUT /api/org/plan/change',
    ])
  })

  it('names the synthetic-org, support and read-only-instance refusals on the two routes', () => {
    expect(errorsOf('POST /api/billing/checkout')).toEqual(expect.arrayContaining(['forbidden', 'support_forbidden', 'instance_read_only']))
    expect(errorsOf('PATCH /api/billing/details')).toEqual(expect.arrayContaining(['forbidden', 'instance_read_only']))
    // A support session reaches the details edit in edit mode; it is never support_forbidden there.
    expect(errorsOf('PATCH /api/billing/details')).not.toContain('support_forbidden')
  })
})
