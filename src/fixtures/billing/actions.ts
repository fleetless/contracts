// SPDX-License-Identifier: Apache-2.0
/**
 * Every billing request and answer of fleetless/fleetless#1355 in the fixtures'
 * world, with amounts as Stripe would preview them: Pro at 29 € and Plus at
 * 19 € per robot and month, 15 of 31 days left, 19 % German VAT unless the
 * fixture says otherwise. Each C.4 display is built with `c4Declaration`, so
 * the words are the ones the console shows.
 */
import {
  c4Declaration,
  type BillingAmounts,
  type BillingCancelRequest,
  type BillingCancelResponse,
  type BillingConflictDetails,
  type BillingPortalResponse,
  type BillingPreviewLine,
  type BillingResumeRequest,
  type BillingResumeResponse,
  type C4Action,
  type C4Display,
  type C4Values,
  type CancelPreviewRequest,
  type CancelPreviewResponse,
  type CheckoutSessionRequest,
  type CheckoutSessionResponse,
  type PlanChangeConfirmRequest,
  type PlanChangeConfirmResponse,
  type PlanChangePrepareResponse,
  type PlanPreviewRequest,
  type PlanPreviewResponse,
  type RobotsChangeRequest,
  type RobotsChangeResponse,
  type RobotsPreviewRequest,
  type RobotsPreviewResponse,
  type RobotsRequestResponse,
  type TaxLine,
  type VatStatusResponse,
} from '../../billing.js'
import type { PaymentProviderUnavailableDetails, PlanLimitDetails, RobotsAbovePlanMaxDetails } from '../../errors.js'
import type { ChangeDiscardResponse } from '../../billing-change-discard.js'
import { PLANS, type PlanChangeKeep } from '../../plans.js'
import {
  CLIENT_SECRET_CHECKOUT,
  CLIENT_SECRET_PAYMENT,
  DECISION_ID,
  DPA,
  HOSTED_INVOICE_URL,
  NOW,
  OPERATION_KEY,
  ORG_NAME,
  PAYMENT_METHOD,
  PERIOD_END,
  PERIOD_END_DATE,
  PORTAL_URL,
  PRO_MONTH,
  PROOF,
  PROOF_EXPIRES_AT,
  PRORATION_DATE,
  PUBLISHABLE_KEY,
  TERMS,
  YEAR_END,
  YEAR_END_DATE,
} from './world.js'

const amounts = (net: number, vat: number): BillingAmounts => ({ net_cents: net, vat_cents: vat, gross_cents: net + vat })
const DE: TaxLine = { treatment: 'de_standard', rate_percent: 19 }
const REVERSE_CHARGE: TaxLine = { treatment: 'reverse_charge', rate_percent: 0 }
const OUTSIDE_EU: TaxLine = { treatment: 'outside_eu', rate_percent: 0 }

/** A C.4 display of `action`, its words from `c4Declaration`. */
export function fixtureDisplay(action: Exclude<C4Action, 'checkout'>, values: Omit<C4Values, 'org'>, decisionId = DECISION_ID): C4Display {
  const full: C4Values = { org: ORG_NAME, ...values }
  return {
    decision_id: decisionId,
    operation_key: OPERATION_KEY,
    action,
    values: full,
    declaration: { ...c4Declaration(action, full), terms: TERMS, dpa: DPA },
    confirmation_proof: PROOF,
    expires_at: PROOF_EXPIRES_AT,
  }
}

const line = (kind: BillingPreviewLine['kind'], plan: 'plus' | 'pro', robots: number, start: string, end: string, net: number): BillingPreviewLine => ({
  kind, plan, robots, period_start: start, period_end: end, net_cents: net,
})

/*
 * --- Buy ------------------------------------------------------------------
 */

export const checkoutSessionRequestPro: CheckoutSessionRequest = { plan: 'pro', cycle: 'monthly', robots: 4, operation_key: OPERATION_KEY }
export const checkoutSessionResponseOk: CheckoutSessionResponse = { client_secret: CLIENT_SECRET_CHECKOUT, publishable_key: PUBLISHABLE_KEY }

/** The terms consent Stripe's Checkout shows for `checkoutSessionRequestPro`; Stripe's button reads `Subscribe with obligation to pay`. */
export const checkoutConsentPro = c4Declaration('checkout', { org: ORG_NAME, plan: 'pro', robots: 4, cycle: 'monthly' })

export const vatStatusNone: VatStatusResponse = { status: 'none' }
export const vatStatusPending: VatStatusResponse = { status: 'pending' }
export const vatStatusVerified: VatStatusResponse = { status: 'verified', name: 'NORTHWIND ROBOTICS BV', checked_at: '2026-12-18T09:00:04Z' }
export const vatStatusUnverified: VatStatusResponse = { status: 'unverified', checked_at: '2026-12-18T09:00:04Z' }
export const vatStatusUnavailable: VatStatusResponse = { status: 'unavailable' }

/*
 * --- Robots ---------------------------------------------------------------
 */

export const robotsPreviewRequestAdd: RobotsPreviewRequest = { quantity: 5, operation_key: OPERATION_KEY }
export const robotsPreviewRequestRemove: RobotsPreviewRequest = { quantity: 3, operation_key: OPERATION_KEY }

/** 4 → 5 Pro robots: the fifth for the 15 days left, then 5 × 29 € a month. `vat` per tax case. */
function addOneRobot(tax: TaxLine, vat: { due: number; period: number }): RobotsPreviewResponse {
  const due = amounts(1403, vat.due)
  const monthly = amounts(14500, vat.period)
  return {
    plan: 'pro',
    cycle: 'monthly',
    current_quantity: 4,
    quantity: 5,
    proration_date: PRORATION_DATE,
    due_today: { ...due, lines: [line('charge', 'pro', 1, NOW, PERIOD_END, 1403)] },
    monthly,
    next_invoice: { ...monthly, at: PERIOD_END, lines: [line('period', 'pro', 5, PERIOD_END, '2027-02-02T00:00:00Z', 14500)] },
    tax,
    payment_method_label: PAYMENT_METHOD,
    display: fixtureDisplay('add_robots', {
      plan: 'pro', robots: 5, current_robots: 4, cycle: 'monthly', due_today_gross_cents: due.gross_cents, period_gross_cents: monthly.gross_cents,
      from: PERIOD_END_DATE,
    }),
  }
}

/** Germany, 19 %: `Add 1 robot and pay 16,70 €`. */
export const robotsPreviewAddDe = addOneRobot(DE, { due: 267, period: 2755 })
/** A Belgian company with a VAT ID: reverse charge, no VAT. */
export const robotsPreviewAddReverseCharge = addOneRobot(REVERSE_CHARGE, { due: 0, period: 0 })
/** A Swiss company: not taxable in Germany. */
export const robotsPreviewAddOutsideEu = addOneRobot(OUTSIDE_EU, { due: 0, period: 0 })

/** 4 → 3 Pro robots: nothing today, the credit for the 15 days on the next invoice. */
export const robotsPreviewRemove: RobotsPreviewResponse = {
  plan: 'pro',
  cycle: 'monthly',
  current_quantity: 4,
  quantity: 3,
  proration_date: PRORATION_DATE,
  due_today: { ...amounts(0, 0), lines: [] },
  monthly: amounts(8700, 1653),
  next_invoice: {
    ...amounts(7297, 1386),
    at: PERIOD_END,
    lines: [line('credit', 'pro', 1, NOW, PERIOD_END, -1403), line('period', 'pro', 3, PERIOD_END, '2027-02-02T00:00:00Z', 8700)],
  },
  tax: DE,
  payment_method_label: PAYMENT_METHOD,
  display: fixtureDisplay('remove_robots', {
    plan: 'pro', robots: 3, current_robots: 4, cycle: 'monthly', due_today_gross_cents: 0, period_gross_cents: 10353, from: PERIOD_END_DATE,
  }),
}

export const robotsChangeRequestAdd: RobotsChangeRequest = {
  quantity: 5, proration_date: PRORATION_DATE, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}

export const robotsChangeApplied: RobotsChangeResponse = { state: 'applied' }
export const robotsChangeActionRequired: RobotsChangeResponse = {
  state: 'action_required', client_secret: CLIENT_SECRET_PAYMENT, publishable_key: PUBLISHABLE_KEY, hosted_invoice_url: HOSTED_INVOICE_URL,
}
export const robotsChangeFailed: RobotsChangeResponse = {
  state: 'failed', hosted_invoice_url: HOSTED_INVOICE_URL, decline_message: 'The bank declined it.',
}

export const robotsRequestSent: RobotsRequestResponse = { state: 'sent', next_at: '2026-12-19T09:00:00Z' }
export const robotsRequestAlreadySent: RobotsRequestResponse = { state: 'already_sent', next_at: '2026-12-19T07:42:00Z' }

/*
 * --- Plan and cycle -------------------------------------------------------
 */

const keepPlus: PlanChangeKeep = {
  robots: [], apps: [], app_users: [],
  developers: ['2a3b4c5d-6e7f-4801-9a2b-3c4d5e6f7a80', '3b4c5d6e-7f80-4912-ab3c-4d5e6f7a8b91', '4c5d6e7f-8091-4a23-bc4d-5e6f7a8b9ca2'],
}

export const planPreviewRequestUpgrade: PlanPreviewRequest = { plan: 'pro', cycle: 'monthly', operation_key: OPERATION_KEY }
export const planPreviewRequestDowngrade: PlanPreviewRequest = { plan: 'plus', cycle: 'monthly', operation_key: OPERATION_KEY, keep: keepPlus }

const common = { robots: 4, tax: DE, payment_method_label: PAYMENT_METHOD } as const

/** Plus → Pro, 2 robots (the Plus world): the difference for 15 days now, `Switch to Pro and pay 11,51 €`. */
export const planPreviewUpgrade: PlanPreviewResponse = {
  ...common,
  robots: 2,
  current_plan: 'plus', current_cycle: 'monthly', plan: 'pro', cycle: 'monthly',
  effective: 'now', effective_at: NOW, proration_date: PRORATION_DATE,
  due_today: { ...amounts(967, 184), lines: [line('credit', 'plus', 2, NOW, PERIOD_END, -1839), line('charge', 'pro', 2, NOW, PERIOD_END, 2806)] },
  monthly: amounts(5800, 1102),
  next_invoice: { ...amounts(5800, 1102), at: PERIOD_END, lines: [line('period', 'pro', 2, PERIOD_END, '2027-02-02T00:00:00Z', 5800)] },
  yearly_saving_net_cents: null, turns_off: null, over_limit: [],
  display: fixtureDisplay('change_plan', {
    plan: 'pro', robots: 2, current_robots: 2, cycle: 'monthly', due_today_gross_cents: 1151, period_gross_cents: 6902, from: PERIOD_END_DATE,
  }),
}

/** Pro → Plus, 4 robots: nothing today, the credit on the next invoice; Pro's features go, 6 developers do not fit 5 seats. */
export const planPreviewDowngrade: PlanPreviewResponse = {
  ...common,
  current_plan: 'pro', current_cycle: 'monthly', plan: 'plus', cycle: 'monthly',
  effective: 'now', effective_at: NOW, proration_date: PRORATION_DATE,
  due_today: { ...amounts(0, 0), lines: [] },
  monthly: amounts(7600, 1444),
  next_invoice: {
    ...amounts(5664, 1076),
    at: PERIOD_END,
    lines: [
      line('credit', 'pro', 4, NOW, PERIOD_END, -5613), line('charge', 'plus', 4, NOW, PERIOD_END, 3677),
      line('period', 'plus', 4, PERIOD_END, '2027-02-02T00:00:00Z', 7600),
    ],
  },
  yearly_saving_net_cents: null,
  turns_off: { deploy_tokens: 2, oidc_apps: 1, logo_apps: 2, require_two_factor: true, audit_export: true, history_days_after: 30 },
  over_limit: ['seats'],
  display: fixtureDisplay('change_plan', {
    plan: 'plus', robots: 4, current_robots: 4, cycle: 'monthly', due_today_gross_cents: 0, period_gross_cents: 9044, from: PERIOD_END_DATE,
  }),
}

/** Pro monthly → yearly, 4 robots: the year now, less the credit for the 15 days; 208,80 € a year saved. */
export const planPreviewYearly: PlanPreviewResponse = {
  ...common,
  current_plan: 'pro', current_cycle: 'monthly', plan: 'pro', cycle: 'yearly',
  effective: 'now', effective_at: NOW, proration_date: PRORATION_DATE,
  due_today: { ...amounts(112707, 21414), lines: [line('credit', 'pro', 4, NOW, PERIOD_END, -5613), line('period', 'pro', 4, NOW, YEAR_END, 118320)] },
  monthly: amounts(118320, 22481),
  next_invoice: { ...amounts(118320, 22481), at: YEAR_END, lines: [line('period', 'pro', 4, YEAR_END, '2028-12-18T09:00:00Z', 118320)] },
  yearly_saving_net_cents: 4 * PRO_MONTH * 12 - 118320,
  turns_off: null, over_limit: [],
  display: fixtureDisplay('change_cycle', {
    plan: 'pro', robots: 4, current_robots: 4, cycle: 'yearly', due_today_gross_cents: 134121, period_gross_cents: 140801, from: YEAR_END_DATE,
  }),
}

const YEARLY_PERIOD_END = '2027-11-02T00:00:00Z'

/** Pro yearly → monthly, 4 robots: at the paid year's end, nothing today. */
export const planPreviewMonthly: PlanPreviewResponse = {
  ...common,
  current_plan: 'pro', current_cycle: 'yearly', plan: 'pro', cycle: 'monthly',
  effective: 'period_end', effective_at: YEARLY_PERIOD_END, proration_date: null,
  due_today: { ...amounts(0, 0), lines: [] },
  monthly: amounts(11600, 2204),
  next_invoice: { ...amounts(11600, 2204), at: YEARLY_PERIOD_END, lines: [line('period', 'pro', 4, YEARLY_PERIOD_END, '2027-12-02T00:00:00Z', 11600)] },
  yearly_saving_net_cents: null, turns_off: null, over_limit: [],
  display: fixtureDisplay('change_cycle', {
    plan: 'pro', robots: 4, current_robots: 4, cycle: 'monthly', due_today_gross_cents: 0, period_gross_cents: 13804, from: '2027-11-02',
  }),
}

export const planChangeConfirmRequestUpgrade: PlanChangeConfirmRequest = {
  plan: 'pro', cycle: 'monthly', proration_date: PRORATION_DATE, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}
export const planChangeConfirmRequestMonthly: PlanChangeConfirmRequest = {
  plan: 'pro', cycle: 'monthly', proration_date: null, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}

export const planChangeApplied: PlanChangeConfirmResponse = { state: 'applied' }
export const planChangeScheduled: PlanChangeConfirmResponse = { state: 'scheduled', effective_at: YEARLY_PERIOD_END }
export const planChangeActionRequired: PlanChangeConfirmResponse = {
  state: 'action_required', client_secret: CLIENT_SECRET_PAYMENT, publishable_key: PUBLISHABLE_KEY, hosted_invoice_url: HOSTED_INVOICE_URL,
}
export const planChangeFailed: PlanChangeConfirmResponse = { state: 'failed', hosted_invoice_url: null, decline_message: null }

/*
 * --- Cancel, resume, move to Basic ---------------------------------------
 */

const keepBasic: PlanChangeKeep = {
  robots: ['5c7e0a11-2b3c-4d5e-8f60-718293a4b5c6'], apps: ['6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d7'], app_users: [], developers: [],
}

export const cancelPreviewRequestPro: CancelPreviewRequest = { operation_key: OPERATION_KEY, keep: keepBasic }
/** An org that fits Basic cancels without a choice of what stays. */
export const cancelPreviewRequestWithinBasic: CancelPreviewRequest = { operation_key: OPERATION_KEY, keep: null }

/** Pro ends on Jan 2: Basic keeps 1 robot, 1 app, 10 app users and 7 days of history. */
export const cancelPreviewPro: CancelPreviewResponse = {
  plan: 'pro',
  ends_at: PERIOD_END,
  basic_limits: { ...PLANS.basic.limits },
  turns_off: { deploy_tokens: 2, oidc_apps: 1, logo_apps: 2, require_two_factor: true, audit_export: true, history_days_after: 7 },
  over_limit: ['seats', 'robots', 'apps', 'app_users'],
  display: fixtureDisplay('cancel', {
    plan: 'pro', robots: 4, current_robots: 4, cycle: 'monthly', due_today_gross_cents: 0, period_gross_cents: 0, from: PERIOD_END_DATE,
  }),
}

/** Pro ends on Jan 2 for an org within Basic's limits (1 robot, 1 developer, 1 app in use): nothing to choose. */
export const cancelPreviewWithinBasic: CancelPreviewResponse = {
  ...cancelPreviewPro,
  over_limit: [],
}

export const billingCancelRequestPro: BillingCancelRequest = { operation_key: OPERATION_KEY, keep: keepBasic, confirmation_proof: PROOF }
export const billingCancelResponsePro: BillingCancelResponse = { ends_at: PERIOD_END }
export const billingResumeRequestPro: BillingResumeRequest = { operation_key: OPERATION_KEY }
/** `Keep Pro`: the scheduled cancellation is released. */
export const billingResumeReleasedCancellation: BillingResumeResponse = { released: 'cancellation' }
/** `Keep yearly`: the scheduled switch to monthly is released. */
export const billingResumeReleasedSwitch: BillingResumeResponse = { released: 'switch_to_monthly' }

/** `POST /api/billing/change/discard`: the waiting change's invoice voided. */
export const changeDiscarded: ChangeDiscardResponse = { state: 'discarded' }

/** `POST /api/billing/change/discard`: no change waited (paid, discarded or lapsed meanwhile). */
export const changeNothingWaiting: ChangeDiscardResponse = { state: 'nothing_waiting' }

const CHANGE_ID = 'd1e2f3a4-1355-4b5c-8d6e-7f8091a2b3c4'

/** Locked, keeping Basic: `Delete the rest and stay on Basic`. */
export const planChangePrepareKeepBasic: PlanChangePrepareResponse = {
  change_id: CHANGE_ID,
  display: fixtureDisplay('keep_basic', {
    plan: 'basic', robots: 1, current_robots: 4, cycle: null, due_today_gross_cents: 0, period_gross_cents: 0, from: '2027-01-16',
  }, CHANGE_ID),
}

export const billingPortalResponseOk: BillingPortalResponse = { url: PORTAL_URL }

/*
 * --- Refusals --------------------------------------------------------------
 */

export const billingConflictBelowRobotsInUse: BillingConflictDetails = { field: 'quantity', rule: 'below_robots_in_use', robots_in_use: 4 }
export const billingConflictPreviewStale: BillingConflictDetails = { field: 'confirmation_proof', rule: 'preview_stale' }
/** Plus yearly → Pro monthly in one request: two changes, refused. */
export const billingConflictOneChangeAtATime: BillingConflictDetails = { field: 'cycle', rule: 'one_change_at_a_time' }
/** The portal before the first purchase: no Stripe Customer yet. */
export const billingConflictNoCustomer: BillingConflictDetails = { field: 'org', rule: 'no_customer' }
export const robotsAbovePlanMax: RobotsAbovePlanMaxDetails = { max: 100, requested: 101 }
export const planLimitRobots: PlanLimitDetails = { limit: 'robots', used: 4, max: 4, plan: 'pro', lifted_by: { plan: 'enterprise' }, way_out: 'add_robot' }
export const planLimitAppUsersPlus: PlanLimitDetails = { limit: 'app_users', used: 50, max: 50, plan: 'plus', lifted_by: { plan: 'pro' }, way_out: 'upgrade_pro' }
export const planLimitSeatsPro: PlanLimitDetails = { limit: 'seats', used: 25, max: 25, plan: 'pro', lifted_by: { plan: 'enterprise' }, way_out: 'enterprise' }
export const stripeUnavailable: PaymentProviderUnavailableDetails = { provider: 'stripe', status: null }
