// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { ADD_ONS, PLANS, SELF_HOSTED, TRIAL_DAYS, TRIAL_PLAN, limitWayOutFor, nextPlanRaising, periodNetCents, requiredPlanFor } from '../src/plans.js'
import { orgLock } from '../src/org-plan.js'

const H = 3_600_000
const GB = 1_000_000_000

/* The catalogue against a table typed from the published tiers and prices, independently of the code. */
describe('the tier catalogue, number by number', () => {
  it('prices in cents, net', () => {
    expect(PLANS.core.prices).toEqual({ eur_month: 9_900, eur_year: 106_800 })
    expect(PLANS.team.prices).toEqual({ eur_month: 59_800, eur_year: 585_600 })
    expect(PLANS.enterprise.prices).toBeNull()
    expect(ADD_ONS.seats).toMatchObject({ limit: 'seats', per_unit: 1, prices: { eur_month: 5_000, eur_year: 60_000 } })
    expect(ADD_ONS.robot_packs).toMatchObject({ limit: 'robots', per_unit: 10, prices: { eur_month: 10_000, eur_year: 120_000 } })
    expect(PLANS.team.add_ons).toEqual(['seats', 'robot_packs'])
    expect(PLANS.core.add_ons).toEqual([])
    expect(PLANS.enterprise.add_ons).toEqual([])
    expect(periodNetCents('team', 'monthly', { seats: 2, robot_packs: 1 })).toBe(79_800)
  })
  it('limits', () => {
    expect(PLANS.core.limits).toEqual({ seats: 3, robots: 5, apps: 2, app_users: 50, live_video_ms_per_month: 100 * H, asset_bytes_per_robot: GB, history_days: 30, collection_bytes: GB })
    expect(PLANS.team.limits).toEqual({ seats: 10, robots: 25, apps: 10, app_users: 1000, live_video_ms_per_month: 500 * H, asset_bytes_per_robot: GB, history_days: 90, collection_bytes: 25 * GB })
    expect(PLANS.enterprise.limits).toEqual({ seats: null, robots: null, apps: null, app_users: null, live_video_ms_per_month: null, asset_bytes_per_robot: GB, history_days: null, collection_bytes: null })
  })
  it('features', () => {
    const core = { app_mcp: true, two_factor: true, require_two_factor: true, app_oidc: false, hosted_logo: false, audit_export: true, deploy_tokens: false }
    expect(PLANS.core.features).toEqual(core)
    expect(PLANS.team.features).toEqual({ ...core, app_oidc: true, hosted_logo: true, deploy_tokens: true })
    expect(PLANS.enterprise.features).toEqual(PLANS.team.features)
    expect(PLANS.team.support).toBe('email')
    for (const f of ['app_oidc', 'hosted_logo', 'deploy_tokens'] as const) expect(requiredPlanFor(f)).toBe('team')
  })
  it('self-hosted', () => {
    expect(SELF_HOSTED.core).toEqual({ plan: 'core', licence: false, prices: { eur_month: 0, eur_year: 0 }, billed: 'never', seats: null, robots: null, add_ons: [] })
    expect(SELF_HOSTED.team).toEqual({ plan: 'team', licence: true, prices: { eur_month: 39_900, eur_year: 478_800 }, billed: 'yearly', seats: 10, robots: 25, add_ons: ['seats', 'robot_packs'] })
    expect(SELF_HOSTED.enterprise).toMatchObject({ licence: true, prices: null, billed: 'contract' })
  })
  it('the trial, the lock and the ways out', () => {
    expect(TRIAL_DAYS).toBe(30)
    expect(TRIAL_PLAN).toBe('core')
    expect(orgLock.shape.reason.options).toEqual(['payment', 'plan_ended', 'trial_ended', 'operator'])
    expect(limitWayOutFor('core', 'seats')).toBe('tier')
    expect(limitWayOutFor('team', 'robots')).toBe('add_on')
    expect(limitWayOutFor('team', 'apps')).toBe('enterprise')
    expect(nextPlanRaising('core', 'seats')).toBe('team')
    expect(nextPlanRaising('team', 'app_users')).toBe('enterprise')
  })
})
