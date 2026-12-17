// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { ROUTES, billingView, changeDiscardResponse } from '../src/index.js'
import { billingFixtures as billing } from '../src/fixtures/index.js'

/** fleetless/fleetless#1355: a change of add-ons, tier or period counts only when its payment succeeded. */
describe('discarding a change that waits for its payment', () => {
  const route = (key: string) => {
    const found = ROUTES.find((entry) => `${entry.method} ${entry.path}` === key)
    if (!found) throw new Error(`no route ${key}`)
    return found
  }

  it('is an owner-tier route without a body that answers discarded or nothing_waiting', () => {
    expect(route('POST /api/billing/change/discard')).toMatchObject({
      section: 'billing', audience: 'developer', auth: 'developer', ownerTier: true, status: 200, request: null, response: changeDiscardResponse,
    })
    expect(changeDiscardResponse.safeParse({ state: 'discarded' }).success).toBe(true)
    expect(changeDiscardResponse.safeParse({ state: 'nothing_waiting' }).success).toBe(true)
    expect(changeDiscardResponse.safeParse({ state: 'applied' }).success).toBe(false)
    expect(changeDiscardResponse.safeParse({ state: 'discarded', invoice: 'in_1' }).success).toBe(false)
  })

  it('says what it does, when it is called, and what the cloud does on its own', () => {
    const notes = route('POST /api/billing/change/discard').notes ?? ''
    for (const word of ['`discarded`', '`nothing_waiting`', '`no_subscription`', 'an hour', '`billing.change_discarded`', 'voids']) {
      expect(notes).toContain(word)
    }
    expect(route('POST /api/billing/change/discard').errors).toEqual(expect.arrayContaining(['tier_required', 'support_forbidden', 'target_state_conflict']))
  })

  it('a waiting change no longer refuses the next one: the new change replaces it', () => {
    for (const key of ['POST /api/billing/add-ons/preview', 'POST /api/billing/plan/preview']) {
      const notes = route(key).notes ?? ''
      expect(notes).toContain('waits for its payment')
      expect(notes).toMatch(/replace/)
      expect(notes).not.toMatch(/`one_change_at_a_time` while an earlier change waits/)
    }
    expect(route('POST /api/billing/add-ons').notes).toContain('`POST /api/billing/change/discard`')
    // The add-ons answer the rule only for more and fewer in one request; the tier keeps it for its other cases (a cancellation, the switch to monthly).
    expect(route('POST /api/billing/add-ons/preview').notes).toMatch(/more and fewer in one request is rule `one_change_at_a_time`/)
    expect(route('POST /api/billing/plan/preview').notes).toContain('`one_change_at_a_time`')
  })

  it('the billing view names the waiting change\'s invoice, and only that one: a settling SEPA change is an ordinary open invoice', () => {
    const waiting = billingView.parse(billing.view.changeWaiting)
    expect(waiting.waiting_change_invoice).toBe(waiting.invoices[0]!.id)
    expect(waiting.invoices[0]).toMatchObject({ status: 'open', reason: 'subscription_update' })
    const settling = billingView.parse(billing.view.sepaChangeSettling)
    expect(settling.invoices[0]).toMatchObject({ status: 'open', reason: 'subscription_update' })
    expect(settling.waiting_change_invoice).toBeNull()
    expect(billingView.safeParse({ ...billing.view.team, waiting_change_invoice: 'pi_1' }).success).toBe(false)
  })
})
