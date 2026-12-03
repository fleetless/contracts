// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  LIMIT_NEAR_PERCENT,
  PLANS,
  PLAN_ORDER,
  PLAN_ROBOTS_MAX,
  adminPlanChangeRequest,
  limitState,
  limitWayOutFor,
  limitsResponse,
  nextPlanRaising,
  orgPlan,
  pendingPlanChange,
  planChangeDecisionLookupQuery,
  planChangeDecisionStatusResponse,
  planChangePrepareRequest,
  planChangeReason,
  planChangeRequest,
  planLimitKey,
  planLimits,
  planLimitsFor,
  planOverrides,
  planRobots,
  pricesFromEurMonth,
  requiredPlanFor,
  usdCentsFromEurCents,
  yearlyEurCents,
} from '../src/plans.js'
import { ERROR_CODES, assetPlanLimitDetails, planLimitDetails } from '../src/errors.js'
import { liveSessionEndReason } from '../src/realtime.js'
import { auditActor } from '../src/audit.js'
import { billingFixtures } from '../src/index.js'

const HOUR_MS = 3_600_000
const GB = 1_000_000_000

describe('the plan catalogue per robot (fleetless/fleetless#1355)', () => {
  it('limits per organization; the robots are the most a plan sells', () => {
    expect(PLANS.basic.limits).toEqual({
      seats: 1, robots: 1, apps: 1, app_users: 10, live_video_ms_per_month: 10 * HOUR_MS, asset_bytes_per_robot: GB, history_days: 7, collection_bytes: GB,
    })
    expect(PLANS.plus.limits).toEqual({
      seats: 5, robots: 100, apps: 5, app_users: 50, live_video_ms_per_month: 100 * HOUR_MS, asset_bytes_per_robot: GB, history_days: 30, collection_bytes: 10 * GB,
    })
    expect(PLANS.pro.limits).toEqual({
      seats: 25, robots: 100, apps: null, app_users: 500, live_video_ms_per_month: 500 * HOUR_MS, asset_bytes_per_robot: GB, history_days: 365, collection_bytes: 100 * GB,
    })
    expect(Object.values(PLANS.enterprise.limits).every((v) => v === null)).toBe(true)
    expect(PLAN_ROBOTS_MAX).toBe(100)
  })
  it('features: OIDC, the hosted logo, deploy tokens, the audit export and the team two-factor rule on Pro only', () => {
    expect(PLANS.basic.features).toEqual({ app_mcp: false, two_factor: true, require_two_factor: false, app_oidc: false, hosted_logo: false, audit_export: false, deploy_tokens: false })
    expect(PLANS.plus.features).toEqual({ app_mcp: true, two_factor: true, require_two_factor: false, app_oidc: false, hosted_logo: false, audit_export: false, deploy_tokens: false })
    expect(PLANS.pro.features).toEqual({ app_mcp: true, two_factor: true, require_two_factor: true, app_oidc: true, hosted_logo: true, audit_export: true, deploy_tokens: true })
    expect(Object.values(PLANS.enterprise.features).every(Boolean)).toBe(true)
  })
  it('EUR prices per robot in cents, yearly 15 % off', () => {
    expect(PLANS.basic.prices).toEqual({ eur_month_per_robot: 0, eur_year_per_robot: 0 })
    expect(PLANS.plus.prices).toEqual({ eur_month_per_robot: 1900, eur_year_per_robot: 19380 })
    expect(PLANS.pro.prices).toEqual({ eur_month_per_robot: 2900, eur_year_per_robot: 29580 })
    expect(PLANS.enterprise.prices).toBeNull()
  })
  it('asset storage is the same on every sold plan: no plan differentiator', () => {
    expect(new Set([PLANS.basic, PLANS.plus, PLANS.pro].map((plan) => plan.limits.asset_bytes_per_robot))).toEqual(new Set([GB]))
  })
  it('names no add-on, no audit_days and no collection_records', () => {
    expect(planLimitKey.options).not.toContain('collection_records')
    expect(planLimitKey.options).not.toContain('audit_days')
    expect(Object.keys(PLANS.pro.features)).not.toContain('addons')
  })
})

describe('robots per organization', () => {
  it('a paid plan sells 1 to 100 robots', () => {
    expect(planRobots.safeParse(1).success).toBe(true)
    expect(planRobots.safeParse(100).success).toBe(true)
    expect(planRobots.safeParse(0).success).toBe(false)
    expect(planRobots.safeParse(101).success).toBe(false)
    expect(planRobots.safeParse(2.5).success).toBe(false)
  })
  it('the robot limit of a paid plan is the number paid for; Basic is one, Enterprise by contract', () => {
    expect(planLimitsFor('pro', 4)).toEqual({ ...PLANS.pro.limits, robots: 4 })
    expect(planLimitsFor('plus', 100).robots).toBe(100)
    expect(planLimitsFor('basic', 7)).toEqual(PLANS.basic.limits)
    expect(planLimitsFor('enterprise', 7)).toEqual(PLANS.enterprise.limits)
    expect(() => planLimitsFor('pro', 101)).toThrow()
    expect(() => planLimitsFor('plus', 0)).toThrow()
  })
})

describe('the USD rule: EUR × 1.15, up to the next whole dollar', () => {
  it.each([[2900, 3400], [14900, 17200], [900, 1100], [1900, 2200], [1000, 1200], [29580, 34100], [151980, 174800], [2000, 2300], [0, 0]])('%i → %i', (eur, usd) => {
    expect(usdCentsFromEurCents(eur)).toBe(usd)
  })
  it('yearly is 15 % off twelve months', () => {
    expect(yearlyEurCents(2900)).toBe(29580)
    expect(yearlyEurCents(1900)).toBe(19380)
    expect(pricesFromEurMonth(1000)).toEqual({ eur_month_per_robot: 1000, eur_year_per_robot: 10200 })
  })
})

describe('helpers', () => {
  it('order and gates', () => {
    expect(PLAN_ORDER).toEqual(['basic', 'plus', 'pro', 'enterprise'])
    expect(requiredPlanFor('app_mcp')).toBe('plus')
    expect(requiredPlanFor('require_two_factor')).toBe('pro')
    expect(requiredPlanFor('two_factor')).toBe('basic')
    expect(requiredPlanFor('audit_export')).toBe('pro')
    expect(requiredPlanFor('deploy_tokens')).toBe('pro')
    expect(requiredPlanFor('app_oidc')).toBe('pro')
    expect(requiredPlanFor('hosted_logo')).toBe('pro')
  })
  it('the next plan that raises a limit', () => {
    expect(nextPlanRaising('basic', 'robots')).toBe('plus')
    expect(nextPlanRaising('pro', 'robots')).toBe('enterprise')
    expect(nextPlanRaising('enterprise', 'robots')).toBeNull()
    expect(nextPlanRaising('basic', 'asset_bytes_per_robot')).toBe('enterprise')
    expect(nextPlanRaising('plus', 'collection_bytes')).toBe('pro')
  })
})

describe('limits: the 80 % flag and the way out', () => {
  it('turns amber from 80 % and is reached at the limit, in integers', () => {
    expect(LIMIT_NEAR_PERCENT).toBe(80)
    expect(limitState(39, 50)).toEqual({ percent: 78, near: false, reached: false })
    expect(limitState(40, 50)).toEqual({ percent: 80, near: true, reached: false })
    expect(limitState(50, 50)).toEqual({ percent: 100, near: true, reached: true })
    expect(limitState(4, 5)).toEqual({ percent: 80, near: true, reached: false })
    expect(limitState(799, 1000)).toEqual({ percent: 79, near: false, reached: false })
    expect(limitState(12, null)).toEqual({ percent: null, near: false, reached: false })
  })
  it('add a robot on Plus and Pro, upgrade to Pro on Basic and Plus, Enterprise on Pro and at 100 robots', () => {
    expect(limitWayOutFor('basic', 'robots', 1)).toBe('upgrade_pro')
    expect(limitWayOutFor('plus', 'robots', 4)).toBe('add_robot')
    expect(limitWayOutFor('pro', 'robots', 99)).toBe('add_robot')
    expect(limitWayOutFor('pro', 'robots', 100)).toBe('enterprise')
    expect(limitWayOutFor('plus', 'robots', 100)).toBe('enterprise')
    expect(limitWayOutFor('basic', 'app_users', 1)).toBe('upgrade_pro')
    expect(limitWayOutFor('plus', 'seats', 3)).toBe('upgrade_pro')
    expect(limitWayOutFor('pro', 'seats', 3)).toBe('enterprise')
    expect(limitWayOutFor('pro', 'asset_bytes_per_robot', 3)).toBeNull()
    expect(limitWayOutFor('plus', 'history_days', 3)).toBeNull()
    expect(limitWayOutFor('enterprise', 'seats', 3)).toBeNull()
  })
  it('the fixtures at 80 % and 100 % flag what they should', () => {
    const near = billingFixtures.limits.near80.meters
    expect(near.filter((m) => m.near).map((m) => m.key)).toEqual(['app_users', 'live_video_ms_per_month'])
    expect(near.every((m) => !m.reached)).toBe(true)
    const full = billingFixtures.limits.reached100.meters
    expect(full.filter((m) => m.reached).map((m) => [m.key, m.way_out])).toEqual([['robots', 'add_robot'], ['seats', 'enterprise']])
    expect(billingFixtures.limits.robotsAtPlanMax.meters[0]).toMatchObject({ key: 'robots', used: 100, limit: 100, reached: true, way_out: 'enterprise' })
  })
  it('refuses a meter whose flags do not follow from its numbers, or meters out of order', () => {
    const base = billingFixtures.limits.near80
    const lying = { ...base, meters: base.meters.map((m, i) => (i === 1 ? { ...m, near: false } : m)) }
    expect(limitsResponse.safeParse(lying).success).toBe(false)
    expect(limitsResponse.safeParse({ ...base, meters: [...base.meters].reverse() }).success).toBe(false)
    const byApp = { ...base, meters: base.meters.map((m, i) => (i === 0 ? { ...m, by_app: [] } : m)) }
    expect(limitsResponse.safeParse(byApp).success).toBe(false)
  })
})

describe("the organization's plan", () => {
  const pro = billingFixtures.orgPlan.pro
  it('carries the robots paid for, the cycle and the subscription status', () => {
    expect(orgPlan.safeParse(pro).success).toBe(true)
    expect(orgPlan.safeParse({ ...pro, robots_in_use: 3 }).success).toBe(false)
    expect(orgPlan.safeParse({ ...pro, cycle: null }).success).toBe(false)
    expect(orgPlan.safeParse({ ...pro, limits: { ...pro.limits, robots: 5 } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...pro, robots_paid: null }).success).toBe(false)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.basic, robots_paid: 2, limits: { ...PLANS.basic.limits, robots: 2 } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...pro, billing_status: 'unpaid' }).success).toBe(false)
    expect(orgPlan.safeParse(billingFixtures.orgPlan.locked).success).toBe(true)
  })

  it('shows a cancellation and a Pro → Plus keep the billing routes stored, undated until the webhook applies them', () => {
    const pending = {
      // The cloud stores a downgrade row only with a keep (`storeKeep`).
      target_plan: 'plus', reason: 'downgrade', effective_at: null, history_days_after: 30,
      keep: { robots: ['6f1c3b0e-2d4a-4c8e-9b1a-0e5f7d3c2a91'], apps: [], app_users: [], developers: [] },
      chosen_by: '039172ce-712c-4ec8-897c-15492a7eeb76', chosen_at: '2026-12-03T10:00:00Z',
    }
    expect(orgPlan.safeParse({ ...pro, pending_change: pending }).success).toBe(true)
    expect(orgPlan.safeParse({ ...pro, pending_change: { ...pending, target_plan: 'basic', reason: 'cancel', keep: null, history_days_after: 7 } }).success).toBe(true)
    expect(planChangeReason.options).toContain('downgrade')
    expect(pendingPlanChange.shape.reason.description).toContain('`downgrade` (the owner chose what stays on a move from Pro to Plus)')
    expect(pendingPlanChange.shape.effective_at.description).toMatch(/`null` for a `cancel` or `downgrade` the billing routes stored/)
    expect(pendingPlanChange.shape.reason.description).not.toMatch(/only on changes stored before Stripe/)
  })
})

describe('the move to Basic, the admin request and plan errors', () => {
  const key = '0c15bc92-c26c-4a56-aac8-0046ff758391'
  const id = '039172ce-712c-4ec8-897c-15492a7eeb76'
  const proof = 'x'.repeat(43)
  const final = { change_id: id, operation_key: key, target_plan: 'basic', keep: null, confirmation_proof: proof }

  it('prepares and confirms a move to Basic only', () => {
    expect(planChangePrepareRequest.safeParse({ operation_key: key, target_plan: 'basic', keep: null }).success).toBe(true)
    expect(planChangePrepareRequest.safeParse({ operation_key: key, target_plan: 'plus', keep: null }).success).toBe(false)
    expect(planChangePrepareRequest.safeParse({ operation_key: key, target_plan: 'basic', keep: null, cancellation_reason: 'x' }).success).toBe(false)
    expect(planChangeRequest.safeParse(final).success).toBe(true)
    expect(planChangeRequest.safeParse({ ...final, target_plan: 'plus' }).success).toBe(false)
    expect(planChangeRequest.safeParse({ ...final, confirmation_proof: undefined }).success).toBe(false)
    expect(planChangeRequest.parse({ ...final, cancellation_reason: '  reason  ' })).toMatchObject({ cancellation_reason: 'reason' })
    expect(planChangeRequest.safeParse({ ...final, cancellation_reason: 'x'.repeat(501) }).success).toBe(false)
    expect(planChangeRequest.safeParse({ ...final, keep: { robots: [], apps: [], app_users: [], developers: [], owners: [] } }).success).toBe(false)
  })

  it('looks up the decision and distinguishes prepared from accepted', () => {
    expect(planChangeDecisionLookupQuery.parse({ operation_key: key })).toEqual({ operation_key: key })
    expect(planChangeDecisionStatusResponse.safeParse({ state: 'accepted', change_id: id }).success).toBe(false)
    expect(planChangeDecisionStatusResponse.safeParse({ state: 'accepted', change_id: id, result: billingFixtures.orgPlan.basic }).success).toBe(true)
  })

  it('the admin request takes robots for an operator assignment and only the asset storage override', () => {
    expect(adminPlanChangeRequest.safeParse({ plan: 'pro', robots: 12 }).success).toBe(true)
    expect(adminPlanChangeRequest.safeParse({ plan: 'pro', robots: 101 }).success).toBe(false)
    expect(adminPlanChangeRequest.safeParse({ plan: 'pro', addons: { robots: 2 } }).success).toBe(false)
    expect(adminPlanChangeRequest.safeParse({ plan: 'pro', overrides: { asset_bytes_per_robot: null } }).success).toBe(true)
    expect(planOverrides.safeParse({ robots: 40 }).success).toBe(false)
    expect(adminPlanChangeRequest.safeParse({ plan: 'gold' }).success).toBe(false)
  })

  it('plan_limit details carry the plan that lifts the limit and the way out', () => {
    expect(planLimitDetails.safeParse({ limit: 'robots', used: 1, max: 1, plan: 'basic', lifted_by: { plan: 'plus' }, way_out: 'upgrade_pro' }).success).toBe(true)
    expect(planLimitDetails.safeParse({ limit: 'robots', used: 1, max: 1, plan: 'basic', lifted_by: { plan: 'plus', addon: null }, way_out: 'upgrade_pro' }).success).toBe(false)
    expect(planLimitDetails.safeParse({ limit: 'history_days', used: 1, max: 1, plan: 'basic', lifted_by: { plan: 'plus' }, way_out: null }).success).toBe(false)
    expect(planLimitDetails.safeParse({ limit: 'seats', used: 25, max: 25, plan: 'pro', lifted_by: { plan: 'enterprise' }, way_out: 'raise' }).success).toBe(false)
    expect(assetPlanLimitDetails.safeParse({
      limit: 'asset_bytes_per_robot', used: 9, max: 10, plan: 'basic', lifted_by: { plan: 'enterprise' }, way_out: null, store_bytes: 10, used_bytes: 9, size_bytes: 2,
    }).success).toBe(true)
  })

  it('knows the codes, reason and actor', () => {
    for (const c of ['plan_limit', 'plan_required', 'org_locked', 'robots_above_plan_max']) expect(ERROR_CODES).toContain(c)
    expect(ERROR_CODES).not.toContain('billing_documents_unavailable')
    expect(liveSessionEndReason.options).toContain('plan_limit')
    expect(auditActor.shape.kind.options).toContain('fleetless')
  })
})

describe('planLimits', () => {
  it('every limit has a description and refuses zero', () => {
    for (const key of planLimitKey.options) {
      expect(planLimits.shape[key].meta()?.description, key).toMatch(/\S/)
      expect(planLimits.safeParse({ ...PLANS.basic.limits, [key]: 0 }).success, `${key} is positive`).toBe(false)
    }
  })
})
