// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  PLAN_ORDER, ROUTES, addOnsPreviewResponse, assetPlanLimitDetails, billingView, cancelPreviewResponse, limitWayOutFor, limitsResponse, meteredLimitKey, orgPlan,
  planLimitDetails, planLimitKey, planPreviewResponse, type C4Display,
} from '../src/index.js'
import { billingFixtures as f, fixtureDisplay } from '../src/fixtures/index.js'

/** A change that waits for the period's end: the day its sentence names, its banner, and what the route notes say about it. */

describe('the day a sentence names', () => {
  const onDay = (display: C4Display, from: string) => fixtureDisplay(display.action as 'cancel', { ...display.values, from })

  it('is the day the change takes effect: fewer add-ons, Team → Core, yearly → monthly, a cancellation', () => {
    const { previewRemove } = f.addOns
    const { previewDowngrade, previewMonthly } = f.plan
    for (const other of ['2027-01-01', '2027-01-03', '2028-05-05']) {
      expect(addOnsPreviewResponse.safeParse({ ...previewRemove, display: onDay(previewRemove.display, other) }).success, other).toBe(false)
      expect(planPreviewResponse.safeParse({ ...previewDowngrade, display: onDay(previewDowngrade.display, other) }).success, other).toBe(false)
      expect(planPreviewResponse.safeParse({ ...previewMonthly, display: onDay(previewMonthly.display, other) }).success, other).toBe(false)
      expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, display: onDay(f.cancel.preview.display, other) }).success, other).toBe(false)
    }
  })
  it('is read in Europe/Berlin: a period that ends at 23:30 UTC in winter ends on the next day', () => {
    const late = '2027-01-01T23:30:00Z'
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, ends_at: late }).success).toBe(true)
    expect(addOnsPreviewResponse.safeParse({ ...f.addOns.previewRemove, effective_at: late }).success).toBe(true)
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, ends_at: late, display: onDay(f.cancel.preview.display, '2027-01-01') }).success).toBe(false)
  })
  it('is the day that begins when the period ends at midnight in Berlin', () => {
    const midnight = '2027-01-01T23:00:00Z'
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, ends_at: midnight }).success).toBe(true)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewDowngrade, effective_at: midnight }).success).toBe(true)
  })
  it('an instant that is none is refused, not thrown', () => {
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, ends_at: 'soon' }).success).toBe(false)
    expect(addOnsPreviewResponse.safeParse({ ...f.addOns.previewRemove, effective_at: 'soon' }).success).toBe(false)
  })
})

describe('the banner of a scheduled change', () => {
  it('a scheduled move to Core says how Core is billed, in the banner and in the plan', () => {
    const [banner] = f.view.planScheduled.banners
    const withCycle = (cycle: unknown) => billingView.safeParse({ ...f.view.planScheduled, banners: [{ ...banner, cycle }] }).success
    expect([withCycle('monthly'), withCycle('yearly'), withCycle(undefined), withCycle(null)]).toEqual([true, true, false, false])
    const pending = f.orgPlan.downgradeScheduled.pending_change!
    expect(pending).toMatchObject({ target_plan: 'core', cycle: 'monthly' })
    expect(orgPlan.safeParse({ ...f.orgPlan.downgradeScheduled, pending_change: { ...pending, cycle: 'yearly', keep: null } }).success).toBe(true)
    expect(orgPlan.safeParse({ ...f.orgPlan.downgradeScheduled, pending_change: { ...pending, cycle: undefined } }).success).toBe(false)
  })
  it('a scheduled banner belongs to a subscription, starts at its period\'s end and names a smaller order', () => {
    const { cycleScheduled, planScheduled, addOnsScheduled, team, trial } = f.view
    const later = '2027-01-03T00:00:00Z'
    for (const view of [cycleScheduled, planScheduled, addOnsScheduled]) {
      const banner = view.banners[0]!
      expect(billingView.safeParse({ ...view, banners: [{ ...banner, from: later }] }).success, banner.kind).toBe(false)
      expect(billingView.safeParse({ ...trial, plan: 'team', banners: [banner] }).success, `${banner.kind} without a subscription`).toBe(false)
    }
    // The same instant, written another way.
    expect(billingView.safeParse({ ...planScheduled, banners: [{ ...planScheduled.banners[0], from: '2027-01-02T00:00:00.000Z' }] }).success).toBe(true)
    const addOns = (add_ons: object) => billingView.safeParse({ ...addOnsScheduled, banners: [{ ...addOnsScheduled.banners[0], add_ons }] }).success
    expect(addOns({ seats: 0, robots: 0 })).toBe(true)
    expect(addOns(team.add_ons)).toBe(false)
    expect(addOns({ seats: 3, robots: 3 })).toBe(false)
    expect(addOns({ seats: 1, robots: 4 })).toBe(false)
    expect(billingView.safeParse({ ...team, banners: [{ ...cycleScheduled.banners[0], from: team.period_end }] }).success).toBe(false)
  })
  it('an order is kept beside an end the VAT check set: both banners show', () => {
    const [vat] = f.view.vatUnconfirmed.banners
    for (const view of [f.view.cycleScheduled, f.view.planScheduled, f.view.addOnsScheduled]) {
      for (const banners of [[vat, ...view.banners], [...view.banners, vat]]) {
        const result = billingView.safeParse({ ...view, banners })
        expect(result.success, JSON.stringify(result.error?.issues)).toBe(true)
      }
      // That end can lie after the period's end, so the period may have moved on while the order is kept.
      expect(billingView.safeParse({ ...view, period_end: '2028-02-02T00:00:00Z', banners: [vat, ...view.banners] }).success).toBe(true)
      expect(billingView.safeParse({ ...view, period_end: '2028-02-02T00:00:00Z' }).success).toBe(false)
    }
    expect(billingView.safeParse({ ...f.view.planScheduled, banners: [vat, ...f.view.planScheduled.banners, ...f.view.addOnsScheduled.banners] }).success).toBe(false)
  })
})

describe('the way out of a limit while a change is scheduled', () => {
  const LIFTED = meteredLimitKey.options
  const at = (scheduled?: 'lowers' | 'keeps' | null, over = {}) => ({ trial: false, max: 5, scheduled, ...over })
  const LOWERED = meteredLimitKey.exclude(['live_video_ms_per_month']).options

  it('a limit the change lowers: release the change, for every limit and before any other way out', () => {
    for (const plan of ['core', 'team'] as const) {
      for (const key of LOWERED) expect(limitWayOutFor(plan, key, at('lowers')), `${plan}.${key}`).toBe('release_change')
    }
    expect(limitWayOutFor('team', 'robots', at('lowers', { max: 50 }))).toBe('release_change')
  })
  it('a limit the change keeps: the same where a tier or an add-on is refused until then; Enterprise is not', () => {
    for (const key of LIFTED) {
      expect(limitWayOutFor('core', key, at('keeps')), `core.${key}`).toBe('release_change')
      expect(limitWayOutFor('team', key, at('keeps')), `team.${key}`).toBe(key === 'seats' || key === 'robots' ? 'release_change' : 'enterprise')
    }
    for (const plan of ['core', 'team'] as const) expect(limitWayOutFor(plan, 'robots', at('keeps', { max: 50 })), plan).toBe('enterprise')
  })
  it('live video keeps Team\'s limit until Core holds: never lowered ahead, and no start to name', () => {
    expect(limitWayOutFor('team', 'live_video_ms_per_month', at('lowers'))).toBe('enterprise')
    expect(limitWayOutFor('team', 'live_video_ms_per_month', at('lowers'))).toBe(limitWayOutFor('team', 'live_video_ms_per_month', at()))
    const coming = { ...f.refusals.planLimitAppsCoreScheduled, limit: 'live_video_ms_per_month' }
    expect(planLimitDetails.safeParse(coming).success).toBe(false)
    expect(planLimitDetails.safeParse({ ...coming, max_from: undefined }).success).toBe(true)
    for (const limit of LOWERED) expect(planLimitDetails.safeParse({ ...coming, limit }).success, limit).toBe(true)
  })
  it('never without a scheduled change, and never where nothing is offered', () => {
    for (const plan of PLAN_ORDER) {
      for (const key of planLimitKey.options) {
        expect(limitWayOutFor(plan, key, at()), `${plan}.${key}`).not.toBe('release_change')
        expect(limitWayOutFor(plan, key, at(null))).toBe(limitWayOutFor(plan, key, at()))
        if (limitWayOutFor(plan, key, at()) === null) expect([limitWayOutFor(plan, key, at('lowers')), limitWayOutFor(plan, key, at('keeps'))], `${plan}.${key}`).toEqual([null, null])
      }
    }
  })
  it('asset storage offers nothing, scheduled change or not', () => {
    for (const scheduled of ['lowers', 'keeps', null] as const) expect(limitWayOutFor('team', 'asset_bytes_per_robot', at(scheduled))).toBeNull()
  })
  it('a refusal at a coming limit says from when it holds, and names the tier it belongs to', () => {
    const { planLimitSeatsRemovalScheduled: seats, planLimitAppsCoreScheduled: apps, planLimitRobotsChangeScheduled: robots } = f.refusals
    expect(seats).toMatchObject({ max: 4, max_from: f.world.PERIOD_END, plan: 'team', way_out: 'release_change' })
    expect(apps).toMatchObject({ max: 2, max_from: f.world.PERIOD_END, plan: 'core', way_out: 'release_change' })
    expect(robots).not.toHaveProperty('max_from')
    // At Team's 10 apps as well: the coming limit is named, and releasing the change still comes first.
    expect(planLimitDetails.safeParse({ ...apps, used: 10 }).success).toBe(true)
    for (const way_out of ['tier', 'add_on', 'enterprise', null]) expect(planLimitDetails.safeParse({ ...apps, way_out }).success, String(way_out)).toBe(false)
    expect(planLimitDetails.safeParse({ ...seats, max_from: 'soon' }).success).toBe(false)
    expect(planLimitDetails.safeParse({ ...seats, max_from: null }).success).toBe(false)
  })
  it('asset storage has no coming limit to name', () => expect(assetPlanLimitDetails.shape).not.toHaveProperty('max_from'))
  it('a meter names the same way out, with the limit that holds now', () => {
    const now = f.limits.reached100
    const meters = now.meters.map((m) => ({ ...m, way_out: limitWayOutFor('team', m.key, at('lowers', { max: m.limit })) }))
    expect(limitsResponse.safeParse({ ...now, meters }).success).toBe(true)
  })
})

describe('the route notes on scheduled changes', () => {
  const BILLING = ROUTES.filter((x) => x.section === 'billing').map((x) => `${x.method} ${x.path}`)
  const notes = (key: string): string => ROUTES.find((x) => `${x.method} ${x.path}` === key)?.notes ?? ''

  it('an end the VAT check set refuses a tier or cycle change, add-ons only beside an order, and loses no order', () => {
    for (const k of ['GET /api/billing', 'POST /api/billing/add-ons', 'POST /api/billing/plan']) {
      expect(notes(k), k).toContain('a tier or cycle change is refused, and add-ons can be added and removed only while no order for the period\'s end stands')
      expect(notes(k), k).toContain('beside one, every other change of add-ons, tier or cycle is rule `one_change_at_a_time`, and `POST /api/billing/resume` releases the order')
      expect(notes(k), k).toContain('one ordered before that end, or fewer add-ons ordered during it, is not lost')
      expect(notes(k), k).toContain('the end has precedence, and both banners may show')
      expect(notes(k), k).toContain('the order holds again and starts at the end of the current period')
      expect(notes(k), k).toContain('if the tier ends by the VAT check, the order falls away with it')
    }
    expect(notes('POST /api/billing/add-ons/preview')).toContain('an order kept beside an end the VAT check set included, every add-ons change')
    expect(notes('POST /api/billing/add-ons')).toContain('Allowed during an end the VAT check set while no order stands')
    expect(notes('POST /api/billing/resume')).toContain('An order is released also while an end the VAT check set stands (`vat_unconfirmed`), and that end stays')
  })

  it('an order falls away with the change it was smaller than', () => {
    expect(notes('GET /api/billing')).toContain('no longer smaller than what runs, because a change paid by debit was taken back, falls away with that change')
  })

  it('says what a meter does not show: the coming limit, and when a tier opens on Core under a VAT end', () => {
    expect(notes('GET /api/limits')).toContain('`limit` is the one that holds now; while a change is scheduled, the coming one follows from its banner in the billing view')
    expect(notes('GET /api/limits')).toContain('On Core, while an end the VAT check set stands (banner `vat_unconfirmed`), the way out `tier` opens once the VAT ID is confirmed')
    expect(notes('POST /api/billing/plan')).toContain('Live video keeps Team\'s limit until Core holds')
  })

  it('says when each change takes effect: a smaller order waits, without a charge or a credit', () => {
    expect(notes('POST /api/billing/add-ons/preview')).toContain(
      'fewer wait for the period\'s end (`effective: period_end`, no `proration_date`), charge nothing today and credit nothing',
    )
    expect(notes('POST /api/billing/add-ons')).toContain(
      'Fewer add-ons are ordered for the period\'s end and answer `scheduled`: nothing is charged or credited, the add-ons stay until then',
    )
    expect(notes('POST /api/billing/plan/preview')).toContain('Core → Team and monthly → yearly apply at once')
    expect(notes('POST /api/billing/plan/preview')).toContain(
      'Team → Core and yearly → monthly wait for the paid period\'s end (`effective: period_end`, no `proration_date`), charge nothing today and credit nothing',
    )
    expect(notes('POST /api/billing/plan')).toContain('orders Team → Core and yearly → monthly for the period\'s end (`scheduled`), with nothing charged or credited')
    for (const k of BILLING) expect(notes(k), k).not.toMatch(/create_prorations|at once with a credit/)
  })

  it('one change is scheduled at a time, adding add-ons included', () => {
    expect(notes('POST /api/billing/add-ons/preview')).toContain('every add-ons change, more as well as fewer, is rule `one_change_at_a_time`')
    for (const k of BILLING) expect(notes(k), k).not.toMatch(/with one exception|may be added while/)
  })

  it('says what holds between an order and the period\'s end, and that releasing it is the way out', () => {
    expect(notes('POST /api/billing/add-ons')).toContain('From the order on, nothing may be added beyond the coming smaller limit')
    expect(notes('POST /api/billing/plan')).toContain('also without a `keep`')
    expect(notes('POST /api/billing/plan')).toContain('From the order on, what is created is checked against Core\'s limits first, then Team\'s')
    expect(notes('GET /api/limits')).toContain('`way_out` is `release_change` where the change lowers the limit')
    expect(notes('GET /api/limits')).toContain('for a scheduled cancellation that means taking the cancellation back')
    for (const k of ['POST /api/billing/add-ons', 'POST /api/billing/plan']) {
      expect(notes(k), k).toContain('the way out is to release the change (`POST /api/billing/resume`)')
      expect(notes(k), k).toContain('`409 plan_limit` (`details.way_out: release_change`, with the coming limit as `max` and its start as `max_from`)')
    }
  })
})
