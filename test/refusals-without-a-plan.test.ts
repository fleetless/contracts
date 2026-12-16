// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  PLAN_ORDER,
  assetPlanLimitDetails,
  featureWayOut,
  licenceFixtures,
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
import { assetPlanLimitDetails2240, planLimitDetails2240, planRequiredDetails2240 } from './fixtures/refusals-22.4.0.js'

/** Every `plan_limit` a cloud builds from the catalogue: each plan, each limit that refuses, below and at the most robots a plan sells. */
const limitRefusals = PLAN_ORDER.flatMap((plan) => planLimitKey.exclude(['history_days']).options.flatMap((limit) => [4, 100].map((robots) => ({
  limit, used: 4, max: 4, plan, lifted_by: { plan: nextPlanRaising(plan, limit) }, way_out: limitWayOutFor(plan, limit, robots),
}))))
const requiredRefusals = PLAN_ORDER.flatMap((plan) => planFeature.options.map((feature) => ({ feature, plan, required_plan: requiredPlanFor(feature) })))
const asset = { store_bytes: 1000, used_bytes: 900, size_bytes: 200 }

describe('a refusal between a server and a client on different versions', () => {
  it('builds refusals with every way out a plan has', () => {
    expect(new Set(limitRefusals.map((d) => d.way_out))).toEqual(new Set(['add_robot', 'upgrade_pro', 'enterprise', null]))
    expect(requiredRefusals).toHaveLength(PLAN_ORDER.length * planFeature.options.length)
  })

  it('reads what a 22.4.0 server sends, unchanged', () => {
    for (const details of limitRefusals) {
      const sent = planLimitDetails2240.parse(details)
      expect(planLimitDetails.parse(sent)).toEqual(sent)
      const sentAsset = assetPlanLimitDetails2240.parse({ ...details, ...asset })
      expect(assetPlanLimitDetails.parse(sentAsset)).toEqual(sentAsset)
    }
    for (const details of requiredRefusals) {
      const sent = planRequiredDetails2240.parse(details)
      expect(planRequiredDetails.parse(sent)).toEqual(sent)
    }
  })

  it('is read by a 22.4.0 client as long as it names the plans and an old way out', () => {
    for (const details of limitRefusals) {
      expect(planLimitDetails2240.parse(planLimitDetails.parse(details))).toEqual(details)
      expect(assetPlanLimitDetails2240.parse(assetPlanLimitDetails.parse({ ...details, ...asset }))).toEqual({ ...details, ...asset })
    }
    for (const details of requiredRefusals) expect(planRequiredDetails2240.parse(planRequiredDetails.parse(details))).toEqual(details)
  })

  it('is refused by a 22.4.0 client with `extension`, or without the plans', () => {
    const [details] = limitRefusals
    expect(planLimitDetails2240.safeParse({ ...details, way_out: 'extension' }).success).toBe(false)
    expect(planLimitDetails2240.safeParse({ ...details, plan: undefined }).success).toBe(false)
    expect(planLimitDetails2240.safeParse({ ...details, lifted_by: {} }).success).toBe(false)
    const [required] = requiredRefusals
    expect(planRequiredDetails2240.safeParse({ ...required, plan: undefined }).success).toBe(false)
    expect(planRequiredDetails2240.safeParse({ ...required, required_plan: undefined }).success).toBe(false)
  })

  it('loses the way out of plan_required in a 22.4.0 client, and nothing else', () => {
    const [required] = requiredRefusals
    for (const way_out of featureWayOut.options) expect(planRequiredDetails2240.parse({ ...required, way_out })).toEqual(required)
  })
})

describe('GET /api/limits for a client on an older version', () => {
  it('says at the meter what `extension` does to the whole answer', () => {
    expect(limitMeter.shape.way_out.meta()?.description).toContain('refuses the whole answer')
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
    expect(limitWayOut.options).toEqual(['add_robot', 'upgrade_pro', 'enterprise', 'extension'])
    expect(featureWayOut.options).toEqual(['tier', 'licence'])
    expect(planLimitDetails.safeParse({ ...licenceFixtures.limitSeats, way_out: 'licence' }).success).toBe(false)
    expect(planRequiredDetails.safeParse({ ...licenceFixtures.featureMissing, way_out: 'extension' }).success).toBe(false)
  })

  it('leaves org_locked as it was', () => {
    for (const reason of ['payment', 'plan_ended', 'migration']) expect(orgLockedDetails.safeParse({ reason }).success, reason).toBe(true)
    expect(orgLockedDetails.safeParse({}).success).toBe(false)
  })
})
