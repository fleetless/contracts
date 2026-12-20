// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  PLAN_ORDER,
  assetPlanLimitDetails,
  featureWayOut,
  limitMeter,
  limitWayOut,
  limitWayOutFor,
  nextPlanRaising,
  orgLockedDetails,
  planFeature,
  planLimitDetails,
  planLimitKey,
  planRequiredDetails,
  requiredPlanFor,
} from '../src/index.js'
import { licenceFixtures } from '../src/fixtures/index.js'
import { assetPlanLimitDetails2240, planLimitDetails2240, planRequiredDetails2240 } from './fixtures/refusals-22.4.0.js'

/** Every `plan_limit` a cloud builds from the catalogue: each tier, each limit that refuses. */
const limitRefusals = PLAN_ORDER.flatMap((plan) => planLimitKey.exclude(['history_days']).options.map((limit) => ({
  limit, used: 4, max: 4, plan, lifted_by: { plan: nextPlanRaising(plan, limit) }, way_out: limitWayOutFor(plan, limit, { trial: false, max: 4 }),
})))
const requiredRefusals = PLAN_ORDER.flatMap((plan) => planFeature.options.map((feature) => ({ feature, plan, required_plan: requiredPlanFor(feature) })))
const asset = { store_bytes: 1000, used_bytes: 900, size_bytes: 200 }

describe('a refusal of 25.0.0 between a server and a client on different versions', () => {
  it('builds refusals with every way out a tier has', () => {
    expect(new Set(limitRefusals.map((d) => d.way_out))).toEqual(new Set(['tier', 'add_on', 'enterprise', null]))
    expect(requiredRefusals).toHaveLength(PLAN_ORDER.length * planFeature.options.length)
    for (const details of limitRefusals) expect(planLimitDetails.parse(details)).toEqual(details)
    for (const details of limitRefusals) expect(assetPlanLimitDetails.parse({ ...details, ...asset })).toEqual({ ...details, ...asset })
    for (const details of requiredRefusals) expect(planRequiredDetails.parse(details)).toEqual(details)
  })

  it('is refused by a client before 25.0.0 whenever it names Core or Team: the tiers replace the plans, a major change', () => {
    const names = (d: { plan: string; lifted_by?: { plan: string | null }; required_plan?: string }) =>
      [d.plan, d.lifted_by?.plan, d.required_plan].some((p) => p === 'core' || p === 'team')
    for (const details of limitRefusals) {
      expect(planLimitDetails2240.safeParse(details).success, `${details.plan}.${details.limit}`).toBe(!names(details) && details.way_out === null)
      expect(assetPlanLimitDetails2240.safeParse({ ...details, ...asset }).success).toBe(!names(details) && details.way_out === null)
    }
    for (const details of requiredRefusals) expect(planRequiredDetails2240.safeParse(details).success, `${details.plan}.${details.feature}`).toBe(!names(details))
    // Only Enterprise's refusals, which name nothing new, still pass.
    expect(limitRefusals.filter((d) => planLimitDetails2240.safeParse(d).success).every((d) => d.plan === 'enterprise')).toBe(true)
  })

  it('a refusal of a server before 25.0.0 names a plan a client of 25.0.0 refuses', () => {
    const old = { limit: 'robots', used: 1, max: 1, plan: 'basic', lifted_by: { plan: 'plus' }, way_out: 'upgrade_pro' }
    expect(planLimitDetails2240.safeParse(old).success).toBe(true)
    expect(planLimitDetails.safeParse(old).success).toBe(false)
    expect(planLimitDetails.safeParse({ ...old, plan: 'core', lifted_by: { plan: 'enterprise' } }).success).toBe(false)
  })
})

describe('GET /api/limits', () => {
  it('names every way out at the meter', () => {
    expect(limitMeter.shape.way_out.meta()?.description).toMatch(/`tier`, `add_on`, `enterprise` or `extension` \(of the licence\); `release_change`/)
  })
})

describe('a refusal a licence decides', () => {
  it('names no plan', () => {
    expect(planLimitDetails.parse(licenceFixtures.limitSeats)).toEqual({ limit: 'seats', used: 15, max: 15, lifted_by: {}, way_out: 'extension' })
    expect(planRequiredDetails.parse(licenceFixtures.featureMissing)).toEqual({ feature: 'app_oidc', way_out: 'licence' })
  })

  it('still names the limit, both numbers and the way out', () => {
    for (const key of ['limit', 'used', 'max', 'lifted_by', 'way_out']) {
      expect(planLimitDetails.safeParse({ ...licenceFixtures.limitSeats, [key]: undefined }).success, key).toBe(false)
    }
    expect(planRequiredDetails.safeParse({ way_out: 'licence' }).success).toBe(false)
  })

  it('takes no way out it does not know, and keeps the two vocabularies apart', () => {
    expect(limitWayOut.options).toEqual(['tier', 'add_on', 'enterprise', 'extension', 'release_change'])
    expect(featureWayOut.options).toEqual(['tier', 'licence'])
    expect(planLimitDetails.safeParse({ ...licenceFixtures.limitSeats, way_out: 'licence' }).success).toBe(false)
    expect(planRequiredDetails.safeParse({ ...licenceFixtures.featureMissing, way_out: 'extension' }).success).toBe(false)
  })

  it('org_locked names the lock and until when the org is kept', () => {
    const since = '2027-01-16T09:00:00Z'
    for (const reason of ['plan_ended', 'trial_ended']) {
      expect(orgLockedDetails.safeParse({ reason, since, kept_until: '2027-02-15T09:00:00Z' }).success, reason).toBe(true)
    }
    expect(orgLockedDetails.safeParse({ reason: 'operator', since, kept_until: null }).success).toBe(true)
    expect(orgLockedDetails.safeParse({ reason: 'overdue', since, kept_until: since }).success).toBe(true)
    expect(orgLockedDetails.safeParse({ reason: 'payment', since, kept_until: '2027-02-15T09:00:00Z' }).success).toBe(false)
    expect(orgLockedDetails.safeParse({}).success).toBe(false)
  })
})
