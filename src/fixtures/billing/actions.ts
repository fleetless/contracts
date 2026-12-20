// SPDX-License-Identifier: Apache-2.0
/**
 * Every billing request and answer, on tiers and add-ons, in the fixtures' world, with
 * amounts as Stripe would preview them: Team at 209 € a month, Core at 99 €,
 * 33 € a seat and 22 € a robot, 15 of 31 days left, 19 % German VAT
 * unless the fixture says otherwise. Each C.4 display is built with
 * `c4Declaration`, so the words are the ones the console shows.
 */
import {
  c4Declaration,
  type AddOnsChangeRequest,
  type AddOnsChangeResponse,
  type AddOnsPreviewRequest,
  type AddOnsPreviewResponse,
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
  type PlanPreviewRequest,
  type PlanPreviewResponse,
  type RobotsRequestResponse,
  type SubscriptionItem,
  type TaxLine,
  type VatStatusResponse,
} from '../../billing.js'
import type { PaymentProviderUnavailableDetails, PlanLimitDetails } from '../../errors.js'
import type { ChangeDiscardResponse } from '../../billing-change-discard.js'
import { NO_ADD_ONS, SELF_SERVICE_ROBOTS_MAX } from '../../plans.js'
import type { PlanChangeKeep } from '../../org-plan.js'
import {
  ADD_ONS_NOW,
  CLIENT_SECRET_CHECKOUT,
  CLIENT_SECRET_PAYMENT,
  DECISION_ID,
  DPA,
  HOSTED_INVOICE_URL,
  NEXT_PERIOD_END,
  NOW,
  OPERATION_KEY,
  ORG_NAME,
  PAYMENT_METHOD,
  PERIOD_END,
  PERIOD_END_DATE,
  PLAN_ENDED_KEPT_UNTIL,
  PORTAL_URL,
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

/** A C.4 display of `action`, its words from `c4Declaration`. `over_limit` is `false` unless the fixture says otherwise. */
export function fixtureDisplay(
  action: Exclude<C4Action, 'checkout'>, values: Omit<C4Values, 'org' | 'over_limit'> & { over_limit?: boolean }, decisionId = DECISION_ID,
): C4Display {
  const full: C4Values = { org: ORG_NAME, over_limit: false, ...values }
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

const BASE_TEAM: SubscriptionItem = { kind: 'base', plan: 'team', quantity: 1 }
const BASE_CORE: SubscriptionItem = { kind: 'base', plan: 'core', quantity: 1 }
const seats = (quantity: number): SubscriptionItem => ({ kind: 'add_on', add_on: 'seats', quantity })
const robots = (quantity: number): SubscriptionItem => ({ kind: 'add_on', add_on: 'robots', quantity })

const line = (kind: BillingPreviewLine['kind'], item: SubscriptionItem, start: string, end: string, net: number): BillingPreviewLine => ({
  kind, item, period_start: start, period_end: end, net_cents: net,
})

/** Each item for the 15 days left, as Stripe prorates it: Team 101,13 €, two seats 31,94 €, three robots 31,94 €, one robot 10,65 €, Core 47,90 €. */
const TEAM_REST = 10113
const SEATS_2_REST = 3194
const ROBOTS_3_REST = 3194
const ROBOT_REST = 1065
const CORE_REST = 4790

/*
 * --- Buy ------------------------------------------------------------------
 */

export const checkoutSessionRequestTeam: CheckoutSessionRequest = { plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, operation_key: OPERATION_KEY }
export const checkoutSessionRequestCore: CheckoutSessionRequest = { plan: 'core', cycle: 'yearly', add_ons: { ...NO_ADD_ONS }, operation_key: OPERATION_KEY }
export const checkoutSessionResponseOk: CheckoutSessionResponse = { client_secret: CLIENT_SECRET_CHECKOUT, publishable_key: PUBLISHABLE_KEY }

/** The terms consent Stripe's Checkout shows for `checkoutSessionRequestTeam`; Stripe's button reads `Subscribe with obligation to pay`. */
export const checkoutConsentTeam = c4Declaration('checkout', { org: ORG_NAME, plan: 'team', add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly' })

export const vatStatusNone: VatStatusResponse = { status: 'none' }
export const vatStatusPending: VatStatusResponse = { status: 'pending' }
export const vatStatusVerified: VatStatusResponse = { status: 'verified', name: 'NORTHWIND ROBOTICS BV', checked_at: '2026-12-18T09:00:04Z' }
export const vatStatusUnverified: VatStatusResponse = { status: 'unverified', checked_at: '2026-12-18T09:00:04Z' }
export const vatStatusUnavailable: VatStatusResponse = { status: 'unavailable' }

/*
 * --- Add-ons --------------------------------------------------------------
 */

export const addOnsPreviewRequestAdd: AddOnsPreviewRequest = { add_ons: { seats: 2, robots: 4 }, operation_key: OPERATION_KEY }
export const addOnsPreviewRequestRemove: AddOnsPreviewRequest = { add_ons: { seats: 1, robots: 3 }, operation_key: OPERATION_KEY }

/** One more robot for the 15 days left, then 363 € a month. `vat` per tax case. */
function addOneRobot(tax: TaxLine, vat: { due: number; period: number }): AddOnsPreviewResponse {
  const due = amounts(ROBOT_REST, vat.due)
  const monthly = amounts(36300, vat.period)
  return {
    plan: 'team',
    cycle: 'monthly',
    current_add_ons: { ...ADD_ONS_NOW },
    add_ons: { seats: 2, robots: 4 },
    effective: 'now',
    effective_at: NOW,
    proration_date: PRORATION_DATE,
    due_today: { ...due, lines: [line('charge', robots(1), NOW, PERIOD_END, ROBOT_REST)] },
    monthly,
    next_invoice: {
      ...monthly,
      at: PERIOD_END,
      lines: [
        line('period', BASE_TEAM, PERIOD_END, NEXT_PERIOD_END, 20900), line('period', seats(2), PERIOD_END, NEXT_PERIOD_END, 6600),
        line('period', robots(4), PERIOD_END, NEXT_PERIOD_END, 8800),
      ],
    },
    tax,
    payment_method_label: PAYMENT_METHOD,
    display: fixtureDisplay('add_add_ons', {
      plan: 'team', add_ons: { seats: 2, robots: 4 }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
      due_today_gross_cents: due.gross_cents, period_gross_cents: monthly.gross_cents, from: PERIOD_END_DATE,
    }),
  }
}

/** Germany, 19 %: `Add 1 robot and pay 12,67 €`. */
export const addOnsPreviewAddDe = addOneRobot(DE, { due: 202, period: 6897 })
/** A Belgian company with a VAT ID: reverse charge, no VAT. */
export const addOnsPreviewAddReverseCharge = addOneRobot(REVERSE_CHARGE, { due: 0, period: 0 })
/** A Swiss company: not taxable in Germany. */
export const addOnsPreviewAddOutsideEu = addOneRobot(OUTSIDE_EU, { due: 0, period: 0 })

/** One seat fewer: from the period's end, nothing today and no credit. */
export const addOnsPreviewRemove: AddOnsPreviewResponse = {
  plan: 'team',
  cycle: 'monthly',
  current_add_ons: { ...ADD_ONS_NOW },
  add_ons: { seats: 1, robots: 3 },
  effective: 'period_end',
  effective_at: PERIOD_END,
  proration_date: null,
  due_today: { ...amounts(0, 0), lines: [] },
  monthly: amounts(30800, 5852),
  next_invoice: {
    ...amounts(30800, 5852),
    at: PERIOD_END,
    lines: [
      line('period', BASE_TEAM, PERIOD_END, NEXT_PERIOD_END, 20900), line('period', seats(1), PERIOD_END, NEXT_PERIOD_END, 3300),
      line('period', robots(3), PERIOD_END, NEXT_PERIOD_END, 6600),
    ],
  },
  tax: DE,
  payment_method_label: PAYMENT_METHOD,
  display: fixtureDisplay('remove_add_ons', {
    plan: 'team', add_ons: { seats: 1, robots: 3 }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
    due_today_gross_cents: 0, period_gross_cents: 36652, from: PERIOD_END_DATE,
  }),
}

export const addOnsChangeRequestAdd: AddOnsChangeRequest = {
  add_ons: { seats: 2, robots: 4 }, proration_date: PRORATION_DATE, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}

export const addOnsChangeRequestRemove: AddOnsChangeRequest = {
  add_ons: { seats: 1, robots: 3 }, proration_date: null, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}

export const addOnsChangeApplied: AddOnsChangeResponse = { state: 'applied' }
/** Fewer add-ons: from the period's end. */
export const addOnsChangeScheduled: AddOnsChangeResponse = { state: 'scheduled', effective_at: PERIOD_END }
export const addOnsChangeActionRequired: AddOnsChangeResponse = {
  state: 'action_required', client_secret: CLIENT_SECRET_PAYMENT, publishable_key: PUBLISHABLE_KEY, hosted_invoice_url: HOSTED_INVOICE_URL,
}
export const addOnsChangeFailed: AddOnsChangeResponse = {
  state: 'failed', hosted_invoice_url: HOSTED_INVOICE_URL, decline_message: 'The bank declined it.',
}

export const robotsRequestSent: RobotsRequestResponse = { state: 'sent', next_at: '2026-12-19T09:00:00Z' }
export const robotsRequestAlreadySent: RobotsRequestResponse = { state: 'already_sent', next_at: '2026-12-19T07:42:00Z' }

/*
 * --- Tier and cycle -------------------------------------------------------
 */

const keepCore: PlanChangeKeep = {
  robots: ['5c7e0a11-2b3c-4d5e-8f60-718293a4b5c6', '5c7e0a11-2b3c-4d5e-8f60-718293a4b5c7'],
  apps: ['6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d7', '6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d8'],
  app_users: [],
  developers: ['2a3b4c5d-6e7f-4801-9a2b-3c4d5e6f7a80'],
}

export const planPreviewRequestUpgrade: PlanPreviewRequest = { plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, operation_key: OPERATION_KEY }
export const planPreviewRequestDowngrade: PlanPreviewRequest = {
  plan: 'core', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, operation_key: OPERATION_KEY, keep: keepCore,
}

const common = { tax: DE, payment_method_label: PAYMENT_METHOD } as const
const teamMonthLines = (start: string, end: string): BillingPreviewLine[] => [
  line('period', BASE_TEAM, start, end, 20900), line('period', seats(2), start, end, 6600), line('period', robots(3), start, end, 6600),
]
const coreMonthLines = (start: string, end: string): BillingPreviewLine[] => [
  line('period', BASE_CORE, start, end, 9900), line('period', seats(2), start, end, 6600), line('period', robots(3), start, end, 6600),
]

/** Core → Team, the 2 more seats and 3 more robots kept (the world of `view.coreAddOns`): the difference of the two base fees for 15 days now, `Switch to Team and pay 63,34 €`. */
export const planPreviewUpgrade: PlanPreviewResponse = {
  ...common,
  current_plan: 'core', current_cycle: 'monthly', current_add_ons: { ...ADD_ONS_NOW }, plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW },
  effective: 'now', effective_at: NOW, proration_date: PRORATION_DATE,
  due_today: {
    ...amounts(5323, 1011),
    lines: [line('credit', BASE_CORE, NOW, PERIOD_END, -CORE_REST), line('charge', BASE_TEAM, NOW, PERIOD_END, TEAM_REST)],
  },
  monthly: amounts(34100, 6479),
  next_invoice: { ...amounts(34100, 6479), at: PERIOD_END, lines: teamMonthLines(PERIOD_END, NEXT_PERIOD_END) },
  yearly_saving_net_cents: null, turns_off: null, over_limit: [],
  display: fixtureDisplay('change_plan', {
    plan: 'team', add_ons: { ...ADD_ONS_NOW }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
    due_today_gross_cents: 6334, period_gross_cents: 40579, from: PERIOD_END_DATE,
  }),
}

/** Team → Core at the period's end: nothing today, no credit; Team's features go then, the add-ons stay, and 4 apps and 180 app users do not fit. */
export const planPreviewDowngrade: PlanPreviewResponse = {
  ...common,
  current_plan: 'team', current_cycle: 'monthly', current_add_ons: { ...ADD_ONS_NOW }, plan: 'core', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW },
  effective: 'period_end', effective_at: PERIOD_END, proration_date: null,
  due_today: { ...amounts(0, 0), lines: [] },
  monthly: amounts(23100, 4389),
  next_invoice: { ...amounts(23100, 4389), at: PERIOD_END, lines: coreMonthLines(PERIOD_END, NEXT_PERIOD_END) },
  yearly_saving_net_cents: null,
  turns_off: { deploy_tokens: 2, oidc_apps: 1, logo_apps: 2, history_days_after: 30 },
  over_limit: ['apps', 'app_users'],
  display: fixtureDisplay('change_plan', {
    plan: 'core', add_ons: { ...ADD_ONS_NOW }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
    due_today_gross_cents: 0, period_gross_cents: 27489, from: PERIOD_END_DATE, over_limit: true,
  }),
}

/** Team monthly → yearly, add-ons kept: the year now, less the credit for the 15 days; 384 € a year saved. */
export const planPreviewYearly: PlanPreviewResponse = {
  ...common,
  current_plan: 'team', current_cycle: 'monthly', current_add_ons: { ...ADD_ONS_NOW }, plan: 'team', cycle: 'yearly', add_ons: { ...ADD_ONS_NOW },
  effective: 'now', effective_at: NOW, proration_date: PRORATION_DATE,
  due_today: {
    ...amounts(354299, 67317),
    lines: [
      line('credit', BASE_TEAM, NOW, PERIOD_END, -TEAM_REST), line('credit', seats(2), NOW, PERIOD_END, -SEATS_2_REST),
      line('credit', robots(3), NOW, PERIOD_END, -ROBOTS_3_REST), line('period', BASE_TEAM, NOW, YEAR_END, 226800),
      line('period', seats(2), NOW, YEAR_END, 72000), line('period', robots(3), NOW, YEAR_END, 72000),
    ],
  },
  monthly: amounts(370800, 70452),
  next_invoice: {
    ...amounts(370800, 70452),
    at: YEAR_END,
    lines: [
      line('period', BASE_TEAM, YEAR_END, '2028-12-18T09:00:00Z', 226800), line('period', seats(2), YEAR_END, '2028-12-18T09:00:00Z', 72000),
      line('period', robots(3), YEAR_END, '2028-12-18T09:00:00Z', 72000),
    ],
  },
  yearly_saving_net_cents: 12 * 34100 - 370800,
  turns_off: null, over_limit: [],
  display: fixtureDisplay('change_cycle', {
    plan: 'team', add_ons: { ...ADD_ONS_NOW }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'yearly',
    due_today_gross_cents: 421616, period_gross_cents: 441252, from: YEAR_END_DATE,
  }),
}

const YEARLY_PERIOD_END = '2027-11-02T00:00:00Z'

/** Team yearly → monthly, add-ons kept: at the paid year's end, nothing today. */
export const planPreviewMonthly: PlanPreviewResponse = {
  ...common,
  current_plan: 'team', current_cycle: 'yearly', current_add_ons: { ...ADD_ONS_NOW }, plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW },
  effective: 'period_end', effective_at: YEARLY_PERIOD_END, proration_date: null,
  due_today: { ...amounts(0, 0), lines: [] },
  monthly: amounts(34100, 6479),
  next_invoice: { ...amounts(34100, 6479), at: YEARLY_PERIOD_END, lines: teamMonthLines(YEARLY_PERIOD_END, '2027-12-02T00:00:00Z') },
  yearly_saving_net_cents: null, turns_off: null, over_limit: [],
  display: fixtureDisplay('change_cycle', {
    plan: 'team', add_ons: { ...ADD_ONS_NOW }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
    due_today_gross_cents: 0, period_gross_cents: 40579, from: '2027-11-02',
  }),
}

/** Team yearly → Core monthly: one change, at the paid year's end, nothing today. */
export const planPreviewYearlyToCore: PlanPreviewResponse = {
  ...planPreviewDowngrade,
  current_cycle: 'yearly', effective_at: YEARLY_PERIOD_END,
  next_invoice: { ...amounts(23100, 4389), at: YEARLY_PERIOD_END, lines: coreMonthLines(YEARLY_PERIOD_END, '2027-12-02T00:00:00Z') },
  display: fixtureDisplay('change_plan', {
    plan: 'core', add_ons: { ...ADD_ONS_NOW }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
    due_today_gross_cents: 0, period_gross_cents: 27489, from: '2027-11-02', over_limit: true,
  }),
}

export const planChangeConfirmRequestUpgrade: PlanChangeConfirmRequest = {
  plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, proration_date: PRORATION_DATE, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}
export const planChangeConfirmRequestDowngrade: PlanChangeConfirmRequest = {
  plan: 'core', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, proration_date: null, operation_key: OPERATION_KEY, confirmation_proof: PROOF, keep: keepCore,
}
export const planChangeConfirmRequestMonthly: PlanChangeConfirmRequest = {
  plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, proration_date: null, operation_key: OPERATION_KEY, confirmation_proof: PROOF,
}

export const planChangeApplied: PlanChangeConfirmResponse = { state: 'applied' }
export const planChangeScheduled: PlanChangeConfirmResponse = { state: 'scheduled', effective_at: YEARLY_PERIOD_END }
export const planChangeActionRequired: PlanChangeConfirmResponse = {
  state: 'action_required', client_secret: CLIENT_SECRET_PAYMENT, publishable_key: PUBLISHABLE_KEY, hosted_invoice_url: HOSTED_INVOICE_URL,
}
export const planChangeFailed: PlanChangeConfirmResponse = { state: 'failed', hosted_invoice_url: null, decline_message: null }

/*
 * --- Cancel and resume ----------------------------------------------------
 */

export const cancelPreviewRequestTeam: CancelPreviewRequest = { operation_key: OPERATION_KEY }

/** Team ends on Jan 2: the org is locked then and kept until Feb 1. */
export const cancelPreviewTeam: CancelPreviewResponse = {
  plan: 'team',
  ends_at: PERIOD_END,
  kept_until: PLAN_ENDED_KEPT_UNTIL,
  display: fixtureDisplay('cancel', {
    plan: 'team', add_ons: { ...ADD_ONS_NOW }, current_add_ons: { ...ADD_ONS_NOW }, cycle: 'monthly',
    due_today_gross_cents: 0, period_gross_cents: 0, from: PERIOD_END_DATE,
  }),
}

export const billingCancelRequestTeam: BillingCancelRequest = { operation_key: OPERATION_KEY, confirmation_proof: PROOF }
export const billingCancelResponseTeam: BillingCancelResponse = { ends_at: PERIOD_END, kept_until: PLAN_ENDED_KEPT_UNTIL }
export const billingResumeRequestTeam: BillingResumeRequest = { operation_key: OPERATION_KEY }
/** `Keep Team`: the scheduled cancellation is released. */
export const billingResumeReleasedCancellation: BillingResumeResponse = { released: 'cancellation' }
/** `Keep yearly`: the scheduled switch to monthly is released. */
export const billingResumeReleasedSwitch: BillingResumeResponse = { released: 'switch_to_monthly' }
/** The scheduled move to Core is released: Team continues, nothing is deleted. */
export const billingResumeReleasedSwitchToCore: BillingResumeResponse = { released: 'switch_to_core' }
/** The scheduled removal of add-ons is released: they stay. */
export const billingResumeReleasedAddOnsRemoval: BillingResumeResponse = { released: 'add_ons_removal' }

/** `POST /api/billing/change/discard`: the waiting change's invoice voided. */
export const changeDiscarded: ChangeDiscardResponse = { state: 'discarded' }

/** `POST /api/billing/change/discard`: no change waited (paid, discarded or lapsed meanwhile). */
export const changeNothingWaiting: ChangeDiscardResponse = { state: 'nothing_waiting' }

export const billingPortalResponseOk: BillingPortalResponse = { url: PORTAL_URL }

/*
 * --- Refusals --------------------------------------------------------------
 */

/** Three robots fewer would leave 5 for the 6 in use. */
export const billingConflictBelowInUse: BillingConflictDetails = { field: 'add_ons', rule: 'below_in_use', limit: 'robots', used: 6 }
export const billingConflictPreviewStale: BillingConflictDetails = { field: 'confirmation_proof', rule: 'preview_stale' }
/** Core yearly → Team monthly in one request: two changes, refused. */
export const billingConflictOneChangeAtATime: BillingConflictDetails = { field: 'cycle', rule: 'one_change_at_a_time' }
/** More seats while a switch to yearly whose debit failed or was returned is being undone: possible again from the old billing date. */
export const billingConflictOpenFrom: BillingConflictDetails = { field: 'add_ons', rule: 'one_change_at_a_time', open_from: PERIOD_END }
/** More seats while the renewal's invoice is unpaid: pay it first. */
export const billingConflictPaymentOpen: BillingConflictDetails = { field: 'add_ons', rule: 'payment_open' }
/** The portal before the first purchase: no Stripe Customer yet. */
export const billingConflictNoCustomer: BillingConflictDetails = { field: 'org', rule: 'no_customer' }
/** Robots past the most an organization has by self-service: from there on it is Enterprise. */
export const billingConflictNotSold: BillingConflictDetails = { field: 'add_ons', rule: 'not_sold' }
export const planLimitRobotsTeam: PlanLimitDetails = { limit: 'robots', used: 8, max: 8, plan: 'team', lifted_by: { plan: 'enterprise' }, way_out: 'add_on' }
/** Core's 5 robots: the way out is one more robot, not Team, which includes as many. */
export const planLimitRobotsCore: PlanLimitDetails = { limit: 'robots', used: 5, max: 5, plan: 'core', lifted_by: { plan: 'enterprise' }, way_out: 'add_on' }
/** The most robots by self-service, on Core as on Team: the way out is Enterprise. */
export const planLimitRobotsSelfServiceMax: PlanLimitDetails = {
  limit: 'robots', used: SELF_SERVICE_ROBOTS_MAX, max: SELF_SERVICE_ROBOTS_MAX, plan: 'team', lifted_by: { plan: 'enterprise' }, way_out: 'enterprise',
}
export const planLimitAppUsersCore: PlanLimitDetails = { limit: 'app_users', used: 50, max: 50, plan: 'core', lifted_by: { plan: 'team' }, way_out: 'tier' }
export const planLimitAppsTeam: PlanLimitDetails = { limit: 'apps', used: 10, max: 10, plan: 'team', lifted_by: { plan: 'enterprise' }, way_out: 'enterprise' }
/** One seat fewer from Jan 2: the 5 seats paid for already count as 4, so release the removal first. */
export const planLimitSeatsRemovalScheduled: PlanLimitDetails = {
  limit: 'seats', used: 4, max: 4, max_from: PERIOD_END, plan: 'team', lifted_by: { plan: 'enterprise' }, way_out: 'release_change',
}
/** Core from Jan 2: its 2 apps are the limit already. Not `enterprise`, though Team's apps are. */
export const planLimitAppsCoreScheduled: PlanLimitDetails = {
  limit: 'apps', used: 2, max: 2, max_from: PERIOD_END, plan: 'core', lifted_by: { plan: 'team' }, way_out: 'release_change',
}
/** At Team's 8 robots while the switch to monthly is scheduled: the limit holds now, and one more robot is refused until the switch is released. */
export const planLimitRobotsChangeScheduled: PlanLimitDetails = { ...planLimitRobotsTeam, way_out: 'release_change' }
export const stripeUnavailable: PaymentProviderUnavailableDetails = { provider: 'stripe', status: null }
