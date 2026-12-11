// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { BUYER_COUNTRY_HEADER, ROUTES, adaptivePricingResponse } from '../src/index.js'

/** fleetless/fleetless#1474: Adaptive Pricing goes by the buyer's country as Cloudflare reports it. */
describe('Adaptive Pricing by the buyer country', () => {
  const route = (key: string) => {
    const found = ROUTES.find((entry) => `${entry.method} ${entry.path}` === key)
    if (!found) throw new Error(`no route ${key}`)
    return found
  }

  it('names the header once, lower-case, for cloud and console alike', () => {
    expect(BUYER_COUNTRY_HEADER).toBe('fleetless-buyer-country')
  })

  it('is an owner-tier read, not rate-limited, that answers a boolean', () => {
    expect(route('GET /api/billing/adaptive-pricing')).toMatchObject({
      section: 'billing', audience: 'developer', auth: 'developer', ownerTier: true, rateLimited: false,
      status: 200, request: null, query: null, response: adaptivePricingResponse,
    })
    expect(route('GET /api/billing/adaptive-pricing').errors).toEqual(expect.arrayContaining(['tier_required']))
    expect(adaptivePricingResponse.safeParse({ adaptive_pricing: true }).success).toBe(true)
    expect(adaptivePricingResponse.safeParse({ adaptive_pricing: false }).success).toBe(true)
    expect(adaptivePricingResponse.safeParse({ adaptive_pricing: 'on' }).success).toBe(false)
    expect(adaptivePricingResponse.safeParse({ adaptive_pricing: true, country: 'US' }).success).toBe(false)
  })

  it('says that a call through api. answers false, and the checkout follows the same rule', () => {
    const notes = route('GET /api/billing/adaptive-pricing').notes ?? ''
    for (const word of ['outside the EU and the EEA', '`fleetless-buyer-country`', '`X-Forwarded-Host`', '`false`']) {
      expect(notes).toContain(word)
    }
    expect(route('POST /api/billing/checkout/session').notes).toContain('`GET /api/billing/adaptive-pricing`')
  })
})
