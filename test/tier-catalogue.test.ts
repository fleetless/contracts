// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { ADD_ONS, PLANS, SELF_HOSTED, SELF_SERVICE_ROBOTS_MAX, TRIAL_DAYS, TRIAL_PLAN, limitWayOutFor, nextPlanRaising, periodNetCents, requiredPlanFor } from '../src/plans.js'
import { orgLock } from '../src/org-plan.js'

const H = 3_600_000
const GB = 1_000_000_000

/* The catalogue against a table typed from the published tiers and prices, independently of the code. */
describe('the tier catalogue, number by number', () => {
  it('prices in cents, net', () => {
    expect(PLANS.core.prices).toEqual({ eur_month: 9_900, eur_year: 106_800 })
    expect(PLANS.team.prices).toEqual({ eur_month: 20_900, eur_year: 226_800 })
    expect(PLANS.enterprise.prices).toBeNull()
    expect(ADD_ONS.seats).toMatchObject({ limit: 'seats', per_unit: 1, prices: { eur_month: 3_300, eur_year: 36_000 } })
    expect(ADD_ONS.robots).toMatchObject({ limit: 'robots', per_unit: 1, prices: { eur_month: 2_200, eur_year: 24_000 } })
    expect(PLANS.team.add_ons).toEqual(['seats', 'robots'])
    expect(PLANS.core.add_ons).toEqual(['seats', 'robots'])
    expect(PLANS.enterprise.add_ons).toEqual([])
    expect(periodNetCents('team', 'monthly', { seats: 2, robots: 3 })).toBe(34_100)
    expect(periodNetCents('team', 'yearly', { seats: 2, robots: 3 })).toBe(370_800)
    expect(periodNetCents('core', 'monthly', { seats: 2, robots: 3 })).toBe(23_100)
    expect(periodNetCents('core', 'yearly', { seats: 2, robots: 3 })).toBe(250_800)
  })
  it('limits', () => {
    expect(PLANS.core.limits).toEqual({ seats: 3, robots: 5, apps: 2, app_users: 50, live_video_ms_per_month: 100 * H, asset_bytes_per_robot: GB, history_days: 30, collection_bytes: GB })
    expect(PLANS.team.limits).toEqual({ seats: 3, robots: 5, apps: 10, app_users: 1000, live_video_ms_per_month: 500 * H, asset_bytes_per_robot: GB, history_days: 90, collection_bytes: 25 * GB })
    expect(PLANS.enterprise.limits).toEqual({ seats: null, robots: null, apps: null, app_users: null, live_video_ms_per_month: null, asset_bytes_per_robot: GB, history_days: null, collection_bytes: null })
  })
  it('features', () => {
    const core = { app_mcp: true, two_factor: true, require_two_factor: true, app_oidc: false, hosted_logo: false, audit_export: true, deploy_tokens: false }
    expect(PLANS.core.features).toEqual(core)
    expect(PLANS.team.features).toEqual({ ...core, app_oidc: true, hosted_logo: true, deploy_tokens: true })
    expect(PLANS.enterprise.features).toEqual(PLANS.team.features)
    expect([PLANS.core.support, PLANS.team.support, PLANS.enterprise.support]).toEqual(['email', 'email', 'contract'])
    for (const f of ['app_oidc', 'hosted_logo', 'deploy_tokens'] as const) expect(requiredPlanFor(f)).toBe('team')
  })
  it('self-hosted', () => {
    expect(SELF_HOSTED.core).toEqual({ plan: 'core', licence: false, prices: { eur_month: 0, eur_year: 0 }, billed: 'never', seats: null, robots: null, add_ons: [] })
    expect(SELF_HOSTED.team).toEqual({ plan: 'team', licence: true, prices: { eur_month: 10_000, eur_year: 120_000 }, billed: 'yearly', seats: 3, robots: 5, add_ons: ['seats', 'robots'] })
    expect(SELF_HOSTED.enterprise).toMatchObject({ licence: true, prices: null, billed: 'contract' })
  })
  it('the trial, the lock, the most robots and the ways out', () => {
    expect(TRIAL_DAYS).toBe(30)
    expect(TRIAL_PLAN).toBe('core')
    expect(orgLock.shape.reason.options).toEqual(['overdue', 'plan_ended', 'trial_ended', 'operator'])
    expect(SELF_SERVICE_ROBOTS_MAX).toBe(50)
    for (const plan of ['core', 'team'] as const) {
      expect(limitWayOutFor(plan, 'seats', { trial: false, max: 3 })).toBe('add_on')
      expect(limitWayOutFor(plan, 'robots', { trial: false, max: 49 })).toBe('add_on')
      expect(limitWayOutFor(plan, 'robots', { trial: false, max: 50 })).toBe('enterprise')
    }
    expect(limitWayOutFor('core', 'robots', { trial: true, max: 5 })).toBe('tier')
    expect(limitWayOutFor('core', 'apps', { trial: false, max: 2 })).toBe('tier')
    expect(limitWayOutFor('team', 'apps', { trial: false, max: 10 })).toBe('enterprise')
    expect(nextPlanRaising('core', 'apps')).toBe('team')
    expect(nextPlanRaising('core', 'seats')).toBe('enterprise')
    expect(nextPlanRaising('team', 'app_users')).toBe('enterprise')
  })
})
