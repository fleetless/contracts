// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  ADD_ONS,
  LIMIT_NEAR_PERCENT,
  NO_ADD_ONS,
  PLANS,
  PLAN_ORDER,
  SELF_HOSTED,
  TRIAL_DAYS,
  TRIAL_PLAN,
  addOnQuantities,
  addOnsAllowed,
  limitState,
  limitWayOutFor,
  limitsResponse,
  nextPlanRaising,
  paidPlanId,
  periodNetCents,
  planCatalogueEntry,
  planId,
  planLimitKey,
  planLimits,
  planLimitsFor,
  requiredPlanFor,
  selfHostedEntry,
  addOnCatalogueEntry,
} from '../src/plans.js'
import {
  adminPlanChangeRequest,
  orgLock,
  orgPlan,
  pendingPlanChange,
  planChangeReason,
  planOverrides,
} from '../src/org-plan.js'
import { ERROR_CODES, assetPlanLimitDetails, orgLockedDetails, planLimitDetails } from '../src/errors.js'
import { liveSessionEndReason } from '../src/realtime.js'
import { auditActor } from '../src/audit.js'
import { billingFixtures } from '../src/fixtures/index.js'

/*
 * The rules the catalogue's numbers live under: order, prices, add-ons, the
 * trial and the self-hosted side.
 */

describe('the tier catalogue', () => {
  it('knows Core, Team and Enterprise, cheapest first, and nothing of the plans before them', () => {
    expect(planId.options).toEqual(['core', 'team', 'enterprise'])
    expect(PLAN_ORDER).toEqual(['core', 'team', 'enterprise'])
    expect(paidPlanId.options).toEqual(['core', 'team'])
    for (const old of ['basic', 'plus', 'pro']) expect(planId.safeParse(old).success, old).toBe(false)
    expect(Object.keys(PLANS)).toEqual(['core', 'team', 'enterprise'])
  })
  it('every row parses, names itself and has a base fee unless it is Enterprise', () => {
    for (const plan of PLAN_ORDER) {
      expect(planCatalogueEntry.parse(PLANS[plan]).id).toBe(plan)
      expect(PLANS[plan].prices === null).toBe(plan === 'enterprise')
    }
    expect(PLANS.core.name).toBe('Core')
    expect(PLANS.team.name).toBe('Team')
    expect(PLANS.enterprise.name).toBe('Enterprise')
  })
  it('yearly billing costs less than twelve months and is a whole figure per month', () => {
    for (const plan of paidPlanId.options) {
      const p = PLANS[plan].prices!
      expect(p.eur_year).toBeLessThan(12 * p.eur_month)
      expect(p.eur_year % 12).toBe(0)
    }
  })
  it('only Team takes the two add-ons, at one price a unit whichever the cycle', () => {
    expect(PLANS.team.add_ons).toEqual(['seats', 'robot_packs'])
    expect(PLANS.core.add_ons).toEqual([])
    expect(PLANS.enterprise.add_ons).toEqual([])
    for (const id of ['seats', 'robot_packs'] as const) {
      expect(addOnCatalogueEntry.parse(ADD_ONS[id]).id).toBe(id)
      expect(ADD_ONS[id].prices.eur_year).toBe(12 * ADD_ONS[id].prices.eur_month)
    }
    expect(ADD_ONS.seats).toMatchObject({ limit: 'seats', per_unit: 1 })
    expect(ADD_ONS.robot_packs).toMatchObject({ limit: 'robots', per_unit: 10 })
  })
  it('each tier holds at least what the one below it holds', () => {
    for (const [lower, higher] of [['core', 'team'], ['team', 'enterprise']] as const) {
      for (const key of planLimitKey.options) {
        const a = PLANS[lower].limits[key]
        const b = PLANS[higher].limits[key]
        expect(b === null || (a !== null && b >= a), `${higher}.${key}`).toBe(true)
      }
      for (const [feature, on] of Object.entries(PLANS[lower].features)) {
        if (on) expect(PLANS[higher].features[feature as keyof typeof PLANS.core.features], `${higher}.${feature}`).toBe(true)
      }
    }
  })
  it('asset storage is the same in every tier: no tier differentiator', () => {
    expect(new Set(PLAN_ORDER.map((plan) => PLANS[plan].limits.asset_bytes_per_robot)).size).toBe(1)
  })
  it('the trial has Core\'s limits and features for a number of days', () => {
    expect(TRIAL_PLAN).toBe('core')
    expect(Number.isInteger(TRIAL_DAYS) && TRIAL_DAYS > 0).toBe(true)
  })
  it('the self-hosted side: Core free without a licence, Team on request and yearly, Enterprise by contract', () => {
    for (const plan of PLAN_ORDER) expect(selfHostedEntry.parse(SELF_HOSTED[plan]).plan).toBe(plan)
    expect(SELF_HOSTED.core).toMatchObject({ licence: false, billed: 'never', seats: null, robots: null, add_ons: [] })
    expect(SELF_HOSTED.core.prices).toEqual({ eur_month: 0, eur_year: 0 })
    expect(SELF_HOSTED.team).toMatchObject({ licence: true, billed: 'yearly', add_ons: ['seats', 'robot_packs'] })
    expect(SELF_HOSTED.team.prices!.eur_year).toBe(12 * SELF_HOSTED.team.prices!.eur_month)
    expect(SELF_HOSTED.enterprise).toMatchObject({ licence: true, billed: 'contract', prices: null })
  })
})

describe('add-ons and the limits they raise', () => {
  it('counts whole units, never below zero', () => {
    expect(addOnQuantities.safeParse({ seats: 0, robot_packs: 0 }).success).toBe(true)
    expect(addOnQuantities.safeParse({ seats: -1, robot_packs: 0 }).success).toBe(false)
    expect(addOnQuantities.safeParse({ seats: 1.5, robot_packs: 0 }).success).toBe(false)
    expect(addOnQuantities.safeParse({ seats: 1, robot_packs: 0, robots: 10 }).success).toBe(false)
  })
  it('only a tier that sells an add-on takes it', () => {
    expect(addOnsAllowed('team', { seats: 3, robot_packs: 2 })).toBe(true)
    expect(addOnsAllowed('core', NO_ADD_ONS)).toBe(true)
    expect(addOnsAllowed('core', { seats: 1, robot_packs: 0 })).toBe(false)
    expect(addOnsAllowed('enterprise', { seats: 0, robot_packs: 1 })).toBe(false)
  })
  it('a seat adds one seat, a pack ten robots; nothing else moves', () => {
    const team = PLANS.team.limits
    expect(planLimitsFor('team', { seats: 2, robot_packs: 1 })).toEqual({ ...team, seats: team.seats! + 2, robots: team.robots! + 10 })
    expect(planLimitsFor('team')).toEqual(team)
    expect(planLimitsFor('core')).toEqual(PLANS.core.limits)
    expect(planLimitsFor('enterprise')).toEqual(PLANS.enterprise.limits)
    expect(() => planLimitsFor('core', { seats: 1, robot_packs: 0 })).toThrow()
  })
  it('a period costs the base fee plus every add-on, monthly or yearly', () => {
    const t = PLANS.team.prices!
    const s = ADD_ONS.seats.prices
    const r = ADD_ONS.robot_packs.prices
    expect(periodNetCents('team', 'monthly', { seats: 2, robot_packs: 1 })).toBe(t.eur_month + 2 * s.eur_month + r.eur_month)
    expect(periodNetCents('team', 'yearly', { seats: 2, robot_packs: 1 })).toBe(t.eur_year + 2 * s.eur_year + r.eur_year)
    expect(periodNetCents('core', 'monthly')).toBe(PLANS.core.prices!.eur_month)
    expect(periodNetCents('enterprise', 'monthly')).toBeNull()
    expect(() => periodNetCents('core', 'monthly', { seats: 0, robot_packs: 1 })).toThrow()
  })
})

describe('helpers', () => {
  it('the cheapest tier with a feature: Team for its three, Core for the rest', () => {
    for (const f of ['app_oidc', 'hosted_logo', 'deploy_tokens'] as const) expect(requiredPlanFor(f), f).toBe('team')
    for (const f of ['app_mcp', 'two_factor', 'require_two_factor', 'audit_export'] as const) expect(requiredPlanFor(f), f).toBe('core')
  })
  it('the next tier that raises a limit', () => {
    expect(nextPlanRaising('core', 'robots')).toBe('team')
    expect(nextPlanRaising('team', 'robots')).toBe('enterprise')
    expect(nextPlanRaising('enterprise', 'robots')).toBeNull()
    expect(nextPlanRaising('core', 'asset_bytes_per_robot')).toBeNull()
    expect(nextPlanRaising('team', 'apps')).toBe('enterprise')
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
    expect(limitState(null, 50)).toEqual({ percent: null, near: false, reached: false })
    expect(limitState(null, null)).toEqual({ percent: null, near: false, reached: false })
  })
  it('see the tiers on Core and the trial; the add-on at Team\'s seats and robots; Enterprise at Team\'s other limits', () => {
    for (const key of ['seats', 'robots', 'apps', 'app_users', 'live_video_ms_per_month', 'collection_bytes'] as const) {
      expect(limitWayOutFor('core', key), `core.${key}`).toBe('tier')
      expect(limitWayOutFor('enterprise', key), `enterprise.${key}`).toBeNull()
    }
    expect(limitWayOutFor('team', 'seats')).toBe('add_on')
    expect(limitWayOutFor('team', 'robots')).toBe('add_on')
    for (const key of ['apps', 'app_users', 'live_video_ms_per_month', 'collection_bytes'] as const) expect(limitWayOutFor('team', key), key).toBe('enterprise')
    for (const plan of PLAN_ORDER) {
      expect(limitWayOutFor(plan, 'history_days')).toBeNull()
      expect(limitWayOutFor(plan, 'asset_bytes_per_robot')).toBeNull()
    }
  })
  it('the fixtures at 80 % and 100 % flag what they should', () => {
    const near = billingFixtures.limits.near80.meters
    expect(near.filter((m) => m.near).map((m) => m.key)).toEqual(['app_users', 'live_video_ms_per_month'])
    expect(near.every((m) => !m.reached && m.way_out === 'tier')).toBe(true)
    const full = billingFixtures.limits.reached100.meters
    expect(full.filter((m) => m.reached).map((m) => [m.key, m.way_out])).toEqual([['robots', 'add_on'], ['seats', 'add_on'], ['apps', 'enterprise']])
    expect(billingFixtures.limits.reached100.meters[0]).toMatchObject({ key: 'robots', limit: 35 })
  })
  it('takes null for live video nobody meters, without a percent or a flag, and for no other use', () => {
    const base = billingFixtures.limits.near80
    const unmetered = (key: string, over: object = {}) => ({
      ...base, meters: base.meters.map((m) => (m.key === key ? { ...m, used: null, percent: null, near: false, reached: false, ...over } : m)),
    })
    for (const { key } of base.meters) expect(limitsResponse.safeParse(unmetered(key)).success, key).toBe(key === 'live_video_ms_per_month')
    for (const over of [{ percent: 0 }, { near: true }, { reached: true }]) {
      expect(limitsResponse.safeParse(unmetered('live_video_ms_per_month', over)).success, JSON.stringify(over)).toBe(false)
    }
  })
  it('refuses a meter whose flags do not follow from its numbers, meters out of order, or add-ons on Core', () => {
    const base = billingFixtures.limits.near80
    const lying = { ...base, meters: base.meters.map((m, i) => (i === 1 ? { ...m, near: false } : m)) }
    expect(limitsResponse.safeParse(lying).success).toBe(false)
    expect(limitsResponse.safeParse({ ...base, meters: [...base.meters].reverse() }).success).toBe(false)
    const byApp = { ...base, meters: base.meters.map((m, i) => (i === 0 ? { ...m, by_app: [] } : m)) }
    expect(limitsResponse.safeParse(byApp).success).toBe(false)
    expect(limitsResponse.safeParse({ ...base, add_ons: { seats: 1, robot_packs: 0 } }).success).toBe(false)
    expect(limitsResponse.safeParse({ ...base, robots_paid: 1 }).success).toBe(false)
  })
})

describe("the organization's plan", () => {
  const team = billingFixtures.orgPlan.team
  it('carries the add-ons, the cycle and the subscription status', () => {
    expect(orgPlan.safeParse(team).success).toBe(true)
    expect(orgPlan.safeParse({ ...team, robots_in_use: 3 }).success).toBe(false)
    expect(orgPlan.safeParse({ ...team, cycle: null }).success).toBe(false)
    expect(orgPlan.safeParse({ ...team, limits: { ...team.limits, robots: 25 } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...team, limits: { ...team.limits, seats: 10 } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.core, add_ons: { seats: 1, robot_packs: 0 } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...team, billing_status: 'unpaid' }).success).toBe(true)
    expect(orgPlan.safeParse(billingFixtures.orgPlan.overdueLocked).success).toBe(true)
  })

  it('has no switch and no robots paid for any more', () => {
    expect(Object.keys(orgPlan.shape)).not.toContain('switch')
    expect(Object.keys(orgPlan.shape)).not.toContain('robots_paid')
  })

  it('the trial: Core without a subscription; its end locks the org', () => {
    const trial = billingFixtures.orgPlan.trial
    expect(orgPlan.safeParse(trial).success).toBe(true)
    expect(trial.trial).toEqual({ ends_at: expect.any(String), ended: false })
    expect(orgPlan.safeParse({ ...trial, plan: 'team', limits: planLimitsFor('team'), features: PLANS.team.features }).success).toBe(false)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.core, trial: trial.trial }).success).toBe(false)
    expect(orgPlan.safeParse({ ...trial, trial: { ...trial.trial!, ended: true } }).success).toBe(false)
    expect(orgPlan.safeParse(billingFixtures.orgPlan.trialEnded).success).toBe(true)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.trialEnded, trial: { ...trial.trial!, ended: false } }).success).toBe(false)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.trialEnded, trial: null }).success).toBe(false)
  })

  it('shows a Team → Core keep the billing routes stored, undated until the webhook applies it', () => {
    expect(orgPlan.safeParse(billingFixtures.orgPlan.downgradeScheduled).success).toBe(true)
    expect(planChangeReason.options).toEqual(['downgrade'])
    const pending = billingFixtures.orgPlan.downgradeScheduled.pending_change!
    for (const gone of ['cancel', 'migration', 'lock']) expect(pendingPlanChange.safeParse({ ...pending, reason: gone }).success, gone).toBe(false)
  })
})

describe('the lock', () => {
  const since = '2027-01-16T09:00:00Z'
  const later = '2027-02-15T09:00:00Z'
  it('a lock of ours is called operator; migration and payment are gone; the trial and an overdue org have their own', () => {
    expect(orgLock.shape.reason.options).toEqual(['overdue', 'plan_ended', 'trial_ended', 'operator'])
    expect(orgLock.safeParse({ reason: 'payment', since, kept_until: later }).success).toBe(false)
    expect(orgLock.safeParse({ reason: 'migration', since, kept_until: later }).success).toBe(false)
  })
  it('names until when everything is kept, as an instant after the lock, and nothing for our own lock', () => {
    for (const reason of ['plan_ended', 'trial_ended'] as const) {
      expect(orgLock.safeParse({ reason, since, kept_until: later }).success, reason).toBe(true)
      expect(orgLock.safeParse({ reason, since, kept_until: null }).success, `${reason} without a day`).toBe(false)
      expect(orgLock.safeParse({ reason, since, kept_until: since }).success, `${reason} kept until the lock`).toBe(false)
    }
    expect(orgLock.safeParse({ reason: 'operator', since, kept_until: null }).success).toBe(true)
    expect(orgLock.safeParse({ reason: 'operator', since, kept_until: later }).success).toBe(false)
    expect(orgLock.safeParse({ reason: 'plan_ended', since }).success).toBe(false)
  })
  it('an overdue lock is kept from its start: kept_until is since, and nothing else', () => {
    expect(orgLock.safeParse({ reason: 'overdue', since, kept_until: since }).success).toBe(true)
    expect(orgLock.safeParse({ reason: 'overdue', since, kept_until: later }).success).toBe(false)
    expect(orgLock.safeParse({ reason: 'overdue', since, kept_until: null }).success).toBe(false)
  })
  it('the org_locked refusal says the same', () => {
    expect(orgLockedDetails.safeParse({ reason: 'trial_ended', since, kept_until: later }).success).toBe(true)
    expect(orgLockedDetails.safeParse({ reason: 'operator', since, kept_until: null }).success).toBe(true)
    expect(orgLockedDetails.safeParse({ reason: 'operator', since, kept_until: later }).success).toBe(false)
    expect(orgLockedDetails.safeParse({ reason: 'payment', since, kept_until: later }).success).toBe(false)
    expect(orgLockedDetails.safeParse({ reason: 'migration', since, kept_until: null }).success).toBe(false)
    expect(orgLockedDetails.safeParse({ reason: 'overdue', since, kept_until: since }).success).toBe(true)
    expect(orgLockedDetails.safeParse({ reason: 'plan_ended', since, kept_until: since }).success).toBe(false)
    expect(orgLockedDetails.safeParse({ reason: 'plan_ended', since: later, kept_until: since }).success).toBe(false)
  })
  it('every lock fixture follows the rule', () => {
    expect(billingFixtures.orgPlan.operatorLocked.lock).toMatchObject({ reason: 'operator', kept_until: null })
    for (const name of ['overdueLocked', 'planEnded', 'trialEnded'] as const) expect(billingFixtures.orgPlan[name].lock!.kept_until, name).not.toBeNull()
  })
})

describe('the admin request and plan errors', () => {
  it('Enterprise takes its limits by contract; Core and Team only the asset storage override', () => {
    expect(adminPlanChangeRequest.safeParse({ plan: 'enterprise', overrides: { seats: 40, robots: 250, apps: null } }).success).toBe(true)
    expect(adminPlanChangeRequest.safeParse({ plan: 'team', overrides: { asset_bytes_per_robot: null } }).success).toBe(true)
    expect(adminPlanChangeRequest.safeParse({ plan: 'team', overrides: { robots: 40 } }).success).toBe(false)
    expect(adminPlanChangeRequest.safeParse({ plan: 'team', robots: 12 }).success).toBe(false)
    expect(planOverrides.safeParse({ robot_packs: 2 }).success).toBe(false)
    expect(adminPlanChangeRequest.safeParse({ plan: 'pro' }).success).toBe(false)
  })

  it('plan_limit details carry the tier that lifts the limit and the way out', () => {
    expect(planLimitDetails.safeParse({ limit: 'robots', used: 5, max: 5, plan: 'core', lifted_by: { plan: 'team' }, way_out: 'tier' }).success).toBe(true)
    expect(planLimitDetails.safeParse({ limit: 'robots', used: 35, max: 35, plan: 'team', lifted_by: { plan: 'enterprise' }, way_out: 'add_on' }).success).toBe(true)
    expect(planLimitDetails.safeParse({ limit: 'robots', used: 1, max: 1, plan: 'core', lifted_by: { plan: 'team' }, way_out: 'upgrade_pro' }).success).toBe(false)
    expect(planLimitDetails.safeParse({ limit: 'robots', used: 1, max: 1, plan: 'core', lifted_by: { plan: 'team' }, way_out: 'add_robot' }).success).toBe(false)
    expect(planLimitDetails.safeParse({ limit: 'history_days', used: 1, max: 1, plan: 'core', lifted_by: { plan: 'team' }, way_out: null }).success).toBe(false)
    expect(assetPlanLimitDetails.safeParse({
      limit: 'asset_bytes_per_robot', used: 9, max: 10, plan: 'core', lifted_by: { plan: null }, way_out: null, store_bytes: 10, used_bytes: 9, size_bytes: 2,
    }).success).toBe(true)
  })

  it('knows the codes, reason and actor; the robot ceiling is gone', () => {
    for (const c of ['plan_limit', 'plan_required', 'org_locked', 'org_console_locked']) expect(ERROR_CODES).toContain(c)
    expect(ERROR_CODES).not.toContain('robots_above_plan_max')
    expect(ERROR_CODES).not.toContain('billing_documents_unavailable')
    expect(liveSessionEndReason.options).toContain('plan_limit')
    expect(auditActor.shape.kind.options).toContain('fleetless')
  })
})

describe('planLimits', () => {
  it('every limit has a description and refuses zero', () => {
    for (const key of planLimitKey.options) {
      expect(planLimits.shape[key].meta()?.description, key).toMatch(/\S/)
      expect(planLimits.safeParse({ ...PLANS.core.limits, [key]: 0 }).success, `${key} is positive`).toBe(false)
    }
  })
})
