// SPDX-License-Identifier: Apache-2.0
/**
 * The states of the billing page as the console reads them: `GET /api/org/plan`,
 * `GET /api/billing` and `GET /api/limits` for the trial, Core, Team with
 * add-ons and Enterprise; overdue at each stage; locked after the tier
 * ended, after the trial and by Fleetless; VAT ID not confirmed, cancel
 * scheduled and cycle scheduled; the developer's view, tiers closed, and the
 * limits at 80 % and 100 %.
 */
import type { BillingInvoice, BillingView, BilledTo, PricedSubscriptionItem } from '../../billing.js'
import { subscriptionItemsOf } from '../../billing.js'
import {
  ADD_ONS,
  NO_ADD_ONS,
  PLANS,
  SELF_SERVICE_ROBOTS_MAX,
  limitState,
  limitWayOutFor,
  meteredLimitKey,
  planLimitsFor,
  type AddOnQuantities,
  type BillingCycle,
  type LimitMeter,
  type LimitsResponse,
  type MeteredLimitKey,
  type PaidPlanId,
  type PlanId,
} from '../../plans.js'
import type { OrgOverdue, OrgPlan, OrgPlanUsage, OverdueStage } from '../../org-plan.js'
import {
  ADD_ONS_NOW,
  HOSTED_INVOICE_URL,
  INVOICE_EMAIL,
  NEXT_PERIOD_END,
  NOW,
  ORG_NAME,
  OWNER_ID,
  OVERDUE_AMOUNT_CENTS,
  OVERDUE_CONSOLE_LOCK_AT,
  OVERDUE_INVOICE,
  OVERDUE_LOCK_AT,
  OVERDUE_SINCE,
  PAYMENT_METHOD,
  PAYMENT_METHOD_EXPIRY,
  PERIOD_END,
  PERIOD_START,
  PLAN_ENDED_KEPT_UNTIL,
  TRIAL_ENDS_AT,
  TRIAL_KEPT_UNTIL,
  VAT_ID_BE,
} from './world.js'

const GB = 1_000_000_000
const HOUR_MS = 3_600_000
/** The end of the current UTC calendar month: `period_ends_at` without a subscription. */
const MONTH_END = '2027-01-01T00:00:00Z'

/*
 * --- GET /api/org/plan -------------------------------------------------------
 */

const usage = (over: Partial<OrgPlanUsage>): OrgPlanUsage => ({
  seats: 2, robots: 3, apps: 1, app_users: 12, live_video_ms_this_month: 2 * HOUR_MS, asset_bytes: 900_000_000, ...over,
})

const teamUsage = usage({ seats: 3, robots: 6, apps: 4, app_users: 180, live_video_ms_this_month: 140 * HOUR_MS, asset_bytes: 9_000_000_000 })

function orgPlanOf(plan: PlanId, addOns: AddOnQuantities, over: Partial<OrgPlan> & { usage: OrgPlanUsage }): OrgPlan {
  const subscribed = plan !== 'enterprise'
  return {
    plan,
    currency: 'eur',
    cycle: subscribed ? 'monthly' : null,
    add_ons: { ...addOns },
    robots_in_use: over.usage.robots,
    billing_status: subscribed ? 'active' : 'none',
    period_ends_at: subscribed ? PERIOD_END : MONTH_END,
    limits: planLimitsFor(plan, addOns),
    features: { ...PLANS[plan].features },
    pending_change: null,
    lock: null,
    overdue: null,
    trial: null,
    paid_plans: 'open',
    ...over,
  }
}

/** On the trial, 16 days left: Core's limits, no subscription. */
export const orgPlanTrial = orgPlanOf('core', NO_ADD_ONS, {
  usage: usage({}), cycle: null, billing_status: 'none', period_ends_at: MONTH_END, trial: { ends_at: TRIAL_ENDS_AT, ended: false, days_left: 16 },
})
/** The trial ended on Jan 3 without a tier: locked, kept until Feb 3. */
export const orgPlanTrialEnded = orgPlanOf('core', NO_ADD_ONS, {
  usage: usage({}), cycle: null, billing_status: 'none', period_ends_at: '2027-02-01T00:00:00Z', trial: { ends_at: TRIAL_ENDS_AT, ended: true, days_left: 0 },
  lock: { reason: 'trial_ended', since: TRIAL_ENDS_AT, kept_until: TRIAL_KEPT_UNTIL },
})
/** On the trial while tiers are closed (`paid_plans: closed`): the tier dialog shows no purchase. */
export const orgPlanPaidPlansClosed: OrgPlan = { ...orgPlanTrial, paid_plans: 'closed' }
export const orgPlanCore = orgPlanOf('core', NO_ADD_ONS, { usage: usage({}) })
/** Core, monthly, with the same add-ons as Team's: 5 seats and 8 robots, and Core's other limits. */
export const orgPlanCoreAddOns = orgPlanOf('core', ADD_ONS_NOW, { usage: usage({ seats: 3, robots: 6 }) })
/** Team, monthly, 2 more seats and 3 more robots: 5 seats and 8 robots. */
export const orgPlanTeam = orgPlanOf('team', ADD_ONS_NOW, { usage: teamUsage })
/** Enterprise, by contract: the contract's numbers in the catalogue's place. */
export const orgPlanEnterprise = orgPlanOf('enterprise', NO_ADD_ONS, {
  usage: teamUsage,
  limits: { ...planLimitsFor('enterprise'), seats: 40, robots: 250, app_users: 5000, live_video_ms_per_month: 2000 * HOUR_MS, history_days: 365, collection_bytes: 200 * GB },
})
const overdueAt = (stage: OverdueStage): OrgOverdue => ({
  since: OVERDUE_SINCE, invoice_number: OVERDUE_INVOICE, amount_cents: OVERDUE_AMOUNT_CENTS, hosted_invoice_url: HOSTED_INVOICE_URL,
  locks: true, console_lock_at: OVERDUE_CONSOLE_LOCK_AT, lock_at: OVERDUE_LOCK_AT, stage,
})
const overdueTeam = { usage: teamUsage, billing_status: 'past_due', period_ends_at: NEXT_PERIOD_END } as const
/** The renewal of Jan 2 is not paid, days 0 to 9: Team runs; the console locks on Jan 12, everything on Feb 1. */
export const orgPlanOverdue = orgPlanOf('team', ADD_ONS_NOW, { ...overdueTeam, overdue: overdueAt('overdue') })
/** From day 10: the team's console and MCP are locked, owners pay or export; robots and apps run. */
export const orgPlanOverdueConsoleLocked = orgPlanOf('team', ADD_ONS_NOW, { ...overdueTeam, overdue: overdueAt('console_locked') })
/** From day 30: locked, and a person may delete it from the lock's start. */
export const orgPlanOverdueLocked = orgPlanOf('team', ADD_ONS_NOW, {
  ...overdueTeam, overdue: overdueAt('locked'), lock: { reason: 'overdue', since: OVERDUE_LOCK_AT, kept_until: OVERDUE_LOCK_AT },
})
/** A change's days owed after its debit was returned: overdue without stages, and never locked for it. */
export const orgPlanOverdueWithoutStages = orgPlanOf('team', ADD_ONS_NOW, {
  usage: teamUsage,
  overdue: {
    since: '2026-12-16T10:00:00Z', invoice_number: 'FL-2026-0019', amount_cents: 6334, hosted_invoice_url: HOSTED_INVOICE_URL,
    locks: false, console_lock_at: null, lock_at: null, stage: 'overdue',
  },
})
/** Team ended on Jan 2: no subscription left, locked, kept until Feb 1. */
export const orgPlanPlanEnded = orgPlanOf('team', NO_ADD_ONS, {
  usage: teamUsage, cycle: null, billing_status: 'none', period_ends_at: '2027-02-01T00:00:00Z',
  lock: { reason: 'plan_ended', since: PERIOD_END, kept_until: PLAN_ENDED_KEPT_UNTIL },
})
/** Locked by Fleetless itself: no day is named, nothing is deleted. */
export const orgPlanOperatorLocked = orgPlanOf('core', NO_ADD_ONS, {
  usage: usage({}), lock: { reason: 'operator', since: NOW, kept_until: null },
})
/** Team → Core with a choice of what stays, waiting for Stripe's move. */
export const orgPlanDowngradeScheduled = orgPlanOf('team', ADD_ONS_NOW, {
  usage: teamUsage,
  pending_change: {
    target_plan: 'core',
    cycle: 'monthly',
    reason: 'downgrade',
    effective_at: null,
    keep: {
      apps: ['6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d7', '6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d8'],
      app_users: [],
    },
    history_days_after: PLANS.core.limits.history_days!,
    chosen_by: OWNER_ID,
    chosen_at: NOW,
  },
})

/*
 * --- GET /api/limits ---------------------------------------------------------
 */

const LIVE_VIDEO_RESETS_AT = '2027-01-01T00:00:00Z'

function limitsOf(plan: PlanId, addOns: AddOnQuantities, used: Record<MeteredLimitKey, number>, trial = false): LimitsResponse {
  const limits = planLimitsFor(plan, addOns)
  const meters: LimitMeter[] = meteredLimitKey.options.map((key) => ({
    key,
    used: used[key],
    limit: limits[key],
    ...limitState(used[key], limits[key]),
    way_out: limitWayOutFor(plan, key, { trial, max: limits[key] }),
    by_app: key === 'collection_bytes'
      ? [
        { app_id: '6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d7', name: 'Warehouse dashboard', used: Math.ceil(used[key] * 0.75) },
        { app_id: '7e902c33-4d5e-4f60-a182-93a4b5c6d7e8', name: 'Field service', used: used[key] - Math.ceil(used[key] * 0.75) },
      ]
      : null,
  }))
  return { plan, add_ons: { ...addOns }, history_days: limits.history_days, live_video_resets_at: LIVE_VIDEO_RESETS_AT, meters }
}

/** The trial: Core's limits, nothing amber; the way out is a tier. */
export const limitsTrial = limitsOf('core', NO_ADD_ONS, {
  robots: 3, app_users: 12, live_video_ms_per_month: 2 * HOUR_MS, collection_bytes: 120_000_000, seats: 2, apps: 1,
}, true)

/** Core at 80 %: app users at 40 of 50 and live video at 85 of 100 hours turn amber; their way out is Team. */
export const limitsNear80 = limitsOf('core', NO_ADD_ONS, {
  robots: 3, app_users: 40, live_video_ms_per_month: 85 * HOUR_MS, collection_bytes: 300_000_000, seats: 2, apps: 1,
})

/** Core with its 5 robots, 3 seats and 2 apps in use, all at 100 %: robots and seats are added, for another app the way out is Team. */
export const limitsCoreReached = limitsOf('core', NO_ADD_ONS, {
  robots: 5, app_users: 37, live_video_ms_per_month: 9 * HOUR_MS, collection_bytes: 600_000_000, seats: 3, apps: 2,
})

/** Team at 80 %: 850 of 1,000 app users turn amber; past Team the way out is Enterprise. */
export const limitsTeamNear80 = limitsOf('team', ADD_ONS_NOW, {
  robots: 6, app_users: 850, live_video_ms_per_month: 140 * HOUR_MS, collection_bytes: 6.2 * GB, seats: 3, apps: 4,
})

/** Team at 100 %: 8 of 8 robots and 5 of 5 seats (`add_on`), 10 of 10 apps (`enterprise`). */
export const limitsReached100 = limitsOf('team', ADD_ONS_NOW, {
  robots: 8, app_users: 180, live_video_ms_per_month: 140 * HOUR_MS, collection_bytes: 12 * GB, seats: 5, apps: 10,
})

/** Core with the most robots by self-service, all in use: the way out of that meter is Enterprise, of the seats still the add-on. */
export const limitsSelfServiceMax = limitsOf('core', { seats: 0, robots: SELF_SERVICE_ROBOTS_MAX - PLANS.core.limits.robots! }, {
  robots: SELF_SERVICE_ROBOTS_MAX, app_users: 37, live_video_ms_per_month: 9 * HOUR_MS, collection_bytes: 600_000_000, seats: 3, apps: 1,
})

/** Enterprise: no meter has a limit of the catalogue's, and no way out. */
export const limitsEnterprise = limitsOf('enterprise', NO_ADD_ONS, {
  robots: 6, app_users: 180, live_video_ms_per_month: 140 * HOUR_MS, collection_bytes: 12 * GB, seats: 3, apps: 4,
})

/*
 * --- GET /api/billing --------------------------------------------------------
 */

const amounts = (net: number, vat: number) => ({ net_cents: net, vat_cents: vat, gross_cents: net + vat })

/** The subscription's items with their net price per period of `cycle`. */
function pricedItems(plan: PaidPlanId, cycle: BillingCycle, addOns: AddOnQuantities): PricedSubscriptionItem[] {
  const of = (p: { eur_month: number; eur_year: number }) => (cycle === 'monthly' ? p.eur_month : p.eur_year)
  return subscriptionItemsOf(plan, addOns).map((item) => ({
    item,
    net_cents: item.kind === 'base' ? of(PLANS[item.plan].prices!) : of(ADD_ONS[item.add_on].prices) * item.quantity,
  }))
}

/** Team with 2 more seats and 3 more robots: 341 € a month net, 405,79 € with 19 % VAT. */
const TEAM_MONTH_NET = 34100
const TEAM_MONTH_VAT = 6479
/** The same items billed yearly: 3.708 € a year, so 384 € a year saved. */
const TEAM_YEAR_NET = 370800
/** Core with the same add-ons: 231 € a month net, 274,89 € with 19 % VAT; 2.508 € billed yearly. */
const CORE_ADD_ONS_MONTH_NET = 23100
const CORE_ADD_ONS_MONTH_VAT = 4389
const CORE_ADD_ONS_YEAR_NET = 250800

const billedToDe: BilledTo = {
  name: ORG_NAME, city: 'Hamburg', country: 'DE', email: INVOICE_EMAIL, vat_id: 'DE123456789', vat_status: 'verified', tax_treatment: 'de_standard',
}

const invoicesTeam: BillingInvoice[] = [
  {
    id: 'in_fixture0012', number: 'FL-2026-0012', status: 'paid', payment_state: null, overdue_from: null, created_at: '2026-12-02T09:00:00Z', period_start: PERIOD_START,
    period_end: PERIOD_END, reason: 'subscription_cycle', description: 'Team, 2 more developer seats and 3 more robots', plan: 'team',
    add_ons: { ...ADD_ONS_NOW }, total_cents: TEAM_MONTH_NET + TEAM_MONTH_VAT, tax_cents: TEAM_MONTH_VAT,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0012/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0012',
  },
  {
    id: 'in_fixture0007', number: 'FL-2026-0007', status: 'paid', payment_state: null, overdue_from: null, created_at: '2026-11-17T14:20:00Z', period_start: '2026-11-17T14:20:00Z',
    period_end: PERIOD_START, reason: 'subscription_update', description: '3 robots added', plan: 'team', add_ons: { ...ADD_ONS_NOW },
    total_cents: 3927, tax_cents: 627,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0007/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0007',
  },
  {
    id: 'in_fixture0001', number: 'FL-2026-0001', status: 'paid', payment_state: null, overdue_from: null, created_at: '2026-11-02T10:05:00Z', period_start: '2026-11-02T10:05:00Z',
    period_end: PERIOD_START, reason: 'subscription_create', description: 'Team, 2 more developer seats', plan: 'team',
    add_ons: { seats: 2, robots: 0 }, total_cents: 32725, tax_cents: 5225,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0001/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0001',
  },
]

const openInvoice: BillingInvoice = {
  id: 'in_fixture0003', number: 'FL-2027-0003', status: 'open', payment_state: 'overdue', overdue_from: null, created_at: '2027-01-02T09:00:00Z', period_start: PERIOD_END,
  period_end: NEXT_PERIOD_END, reason: 'subscription_cycle', description: 'Team, 2 more developer seats and 3 more robots', plan: 'team',
  add_ons: { ...ADD_ONS_NOW }, total_cents: TEAM_MONTH_NET + TEAM_MONTH_VAT, tax_cents: TEAM_MONTH_VAT,
  invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0003/pdf', hosted_invoice_url: HOSTED_INVOICE_URL,
}

/** 3 seats and 6 robots in use: one robot more than a tier includes. */
const IN_USE_OF_SIX: AddOnQuantities = { seats: 0, robots: 1 }

/** On the trial, nothing bought: nothing to show but the tiers. */
export const billingViewTrial: BillingView = {
  available: true, plan: 'core', cycle: null, add_ons: { ...NO_ADD_ONS }, robots_in_use: 3, add_ons_in_use: { ...NO_ADD_ONS },
  first_purchase: { smallest_plan: 'core' }, items: [], status: 'none',
  cancel_at_period_end: false, period_end: null, next_invoice: null, next_invoice_if_kept: null, yearly_saving_net_cents: null,
  payment_method_label: null, payment_method_expiry: null, billed_to: null, invoices: [], waiting_change_invoice: null, open_invoice: null, banners: [],
}

/** Core, monthly, paid by SEPA Direct Debit: 99 € a month net. */
export const billingViewCore: BillingView = {
  available: true, plan: 'core', cycle: 'monthly', add_ons: { ...NO_ADD_ONS }, robots_in_use: 3,
  add_ons_in_use: { ...NO_ADD_ONS }, first_purchase: null, items: pricedItems('core', 'monthly', NO_ADD_ONS),
  status: 'active', cancel_at_period_end: false, period_end: PERIOD_END, next_invoice: { at: PERIOD_END, amounts: amounts(9900, 1881) },
  next_invoice_if_kept: null, yearly_saving_net_cents: 12 * 9900 - 106800,
  payment_method_label: 'SEPA •••• 3000', payment_method_expiry: null, billed_to: billedToDe,
  invoices: [{
    id: 'in_fixture0010', number: 'FL-2026-0010', status: 'paid', payment_state: null, overdue_from: null, created_at: '2026-12-02T09:00:00Z', period_start: PERIOD_START,
    period_end: PERIOD_END, reason: 'subscription_cycle', description: 'Core', plan: 'core', add_ons: { ...NO_ADD_ONS }, total_cents: 11781, tax_cents: 1881,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0010/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0010',
  }],
  waiting_change_invoice: null,
  open_invoice: null,
  banners: [],
}

/** Core, monthly, with 2 more seats and 3 more robots: 231 € a month net. */
export const billingViewCoreAddOns: BillingView = {
  ...billingViewCore,
  add_ons: { ...ADD_ONS_NOW },
  robots_in_use: 6,
  add_ons_in_use: IN_USE_OF_SIX,
  items: pricedItems('core', 'monthly', ADD_ONS_NOW),
  next_invoice: { at: PERIOD_END, amounts: amounts(CORE_ADD_ONS_MONTH_NET, CORE_ADD_ONS_MONTH_VAT) },
  yearly_saving_net_cents: 12 * CORE_ADD_ONS_MONTH_NET - CORE_ADD_ONS_YEAR_NET,
  invoices: billingViewCore.invoices.map((invoice) => ({
    ...invoice, description: 'Core, 2 more developer seats and 3 more robots', add_ons: { ...ADD_ONS_NOW },
    total_cents: CORE_ADD_ONS_MONTH_NET + CORE_ADD_ONS_MONTH_VAT, tax_cents: CORE_ADD_ONS_MONTH_VAT,
  })),
}

/** Team, monthly, 2 more seats and 3 more robots: the home state. */
export const billingViewTeam: BillingView = {
  available: true, plan: 'team', cycle: 'monthly', add_ons: { ...ADD_ONS_NOW }, robots_in_use: 6,
  add_ons_in_use: IN_USE_OF_SIX, first_purchase: null, items: pricedItems('team', 'monthly', ADD_ONS_NOW),
  status: 'active', cancel_at_period_end: false, period_end: PERIOD_END,
  next_invoice: { at: PERIOD_END, amounts: amounts(TEAM_MONTH_NET, TEAM_MONTH_VAT) }, next_invoice_if_kept: null,
  yearly_saving_net_cents: 12 * TEAM_MONTH_NET - TEAM_YEAR_NET,
  payment_method_label: PAYMENT_METHOD, payment_method_expiry: PAYMENT_METHOD_EXPIRY, billed_to: billedToDe, invoices: invoicesTeam, waiting_change_invoice: null,
  open_invoice: null,
  banners: [],
}

/** Team as a developer reads it: the same tiles and invoices, without `Pay` or hosted invoice pages. */
export const billingViewTeamDeveloper: BillingView = {
  ...billingViewTeam,
  invoices: invoicesTeam.map((invoice) => ({ ...invoice, hosted_invoice_url: null })),
}

/** Enterprise, billed by contract outside Stripe: no subscription, nothing to buy here. */
export const billingViewEnterprise: BillingView = {
  ...billingViewTrial,
  plan: 'enterprise',
  robots_in_use: 6,
  add_ons_in_use: IN_USE_OF_SIX,
  first_purchase: null,
}

/** Team, overdue since Jan 2: the renewal's invoice is open, with its page to pay it. How far it has gone is `orgPlan.overdue`. */
export const billingViewOverdue: BillingView = {
  ...billingViewTeam,
  status: 'past_due',
  period_end: NEXT_PERIOD_END,
  next_invoice: { at: NEXT_PERIOD_END, amounts: amounts(TEAM_MONTH_NET, TEAM_MONTH_VAT) },
  invoices: [openInvoice, ...invoicesTeam],
  open_invoice: { amounts: amounts(TEAM_MONTH_NET, TEAM_MONTH_VAT), tax: { treatment: 'de_standard', rate_percent: 19 }, hosted_invoice_url: HOSTED_INVOICE_URL },
}

/** The same, as a developer reads it: what is owed, without Stripe's pages. */
export const billingViewOverdueDeveloper: BillingView = {
  ...billingViewOverdue,
  invoices: billingViewOverdue.invoices.map((invoice) => ({ ...invoice, hosted_invoice_url: null })),
  open_invoice: { ...billingViewOverdue.open_invoice!, hosted_invoice_url: null },
}

/** Team ended on Jan 2 (a cancellation, or the VAT ID deadline): locked, no invoice open, kept until Feb 1. Buying a tier lifts it. */
export const billingViewPlanEnded: BillingView = {
  ...billingViewTrial,
  plan: 'team',
  robots_in_use: 6,
  add_ons_in_use: IN_USE_OF_SIX,
  first_purchase: { smallest_plan: 'team' },
  payment_method_label: PAYMENT_METHOD,
  payment_method_expiry: PAYMENT_METHOD_EXPIRY,
  billed_to: billedToDe,
  invoices: invoicesTeam,
  banners: [{ kind: 'locked_plan_ended', plan: 'team', ended_at: PERIOD_END, kept_until: PLAN_ENDED_KEPT_UNTIL }],
}

/** The same, with the last renewal still owed: it is paid before a tier is bought. */
export const billingViewPlanEndedOwed: BillingView = {
  ...billingViewPlanEnded,
  invoices: [openInvoice, ...invoicesTeam],
  open_invoice: billingViewOverdue.open_invoice,
}

/** The trial ended on Jan 3 without a tier: locked, kept until Feb 3. */
export const billingViewTrialEnded: BillingView = {
  ...billingViewTrial,
  banners: [{ kind: 'locked_trial_ended', ended_at: TRIAL_ENDS_AT, kept_until: TRIAL_KEPT_UNTIL }],
}

/**
 * A Belgian VAT ID VIES does not confirm: reverse charge for now, Team ends
 * on Jan 2 unless it is corrected, and the org is locked then. The VAT check
 * set that end, not the owner: `cancel_at_period_end` is `false`, no
 * `cancel_scheduled` banner, and `next_invoice` is the Jan 2 invoice that
 * comes if the ID is corrected.
 */
export const billingViewVatUnconfirmed: BillingView = {
  ...billingViewTeam,
  cancel_at_period_end: false,
  next_invoice_if_kept: null,
  next_invoice: { at: PERIOD_END, amounts: amounts(TEAM_MONTH_NET, 0) },
  billed_to: {
    name: ORG_NAME, city: 'Antwerpen', country: 'BE', email: INVOICE_EMAIL, vat_id: VAT_ID_BE, vat_status: 'unverified', tax_treatment: 'reverse_charge',
  },
  invoices: invoicesTeam.map((invoice) => ({ ...invoice, total_cents: invoice.total_cents - invoice.tax_cents, tax_cents: 0 })),
  banners: [{ kind: 'vat_unconfirmed', vat_id: VAT_ID_BE, plan: 'team', ends_at: PERIOD_END, kept_until: PLAN_ENDED_KEPT_UNTIL }],
}

/** Team cancelled at the period's end: `Keep Team` until Jan 2, which would bring the Jan 2 invoice over 405,79 €. */
export const billingViewCancelScheduled: BillingView = {
  ...billingViewTeam,
  cancel_at_period_end: true,
  next_invoice: null,
  next_invoice_if_kept: { at: PERIOD_END, amounts: amounts(TEAM_MONTH_NET, TEAM_MONTH_VAT) },
  banners: [{ kind: 'cancel_scheduled', plan: 'team', ends_at: PERIOD_END, kept_until: PLAN_ENDED_KEPT_UNTIL }],
}

/** Team yearly, monthly from the paid year's end: `Keep yearly`. */
export const billingViewCycleScheduled: BillingView = {
  ...billingViewTeam,
  cycle: 'yearly',
  items: pricedItems('team', 'yearly', ADD_ONS_NOW),
  yearly_saving_net_cents: null,
  period_end: '2027-11-02T00:00:00Z',
  next_invoice: { at: '2027-11-02T00:00:00Z', amounts: amounts(TEAM_MONTH_NET, TEAM_MONTH_VAT) },
  banners: [{ kind: 'cycle_scheduled', cycle: 'monthly', from: '2027-11-02T00:00:00Z' }],
}

/** Team until Jan 2, Core with the same add-ons from then: the next invoice is 274,89 €. */
export const billingViewPlanScheduled: BillingView = {
  ...billingViewTeam,
  next_invoice: { at: PERIOD_END, amounts: amounts(CORE_ADD_ONS_MONTH_NET, CORE_ADD_ONS_MONTH_VAT) },
  banners: [{ kind: 'plan_scheduled', plan: 'core', cycle: 'monthly', from: PERIOD_END }],
}

/** Team with one seat fewer from Jan 2: until then the two seats paid for stay. */
export const billingViewAddOnsScheduled: BillingView = {
  ...billingViewTeam,
  next_invoice: { at: PERIOD_END, amounts: amounts(30800, 5852) },
  banners: [{ kind: 'add_ons_scheduled', add_ons: { seats: 1, robots: 3 }, from: PERIOD_END }],
}

/** A cloud without a Stripe key: the page says billing is off. */
export const billingViewUnavailable: BillingView = {
  ...billingViewTrial,
  available: false,
}

/** A robot added to Team whose card was declined: the change waits for its payment, not applied. */
const waitingChangeInvoice: BillingInvoice = {
  id: 'in_fixture0020', number: 'FL-2026-0020', status: 'open', payment_state: null, overdue_from: null, created_at: '2026-12-15T10:00:00Z', period_start: '2026-12-15T10:00:00Z',
  period_end: PERIOD_END, reason: 'subscription_update', description: '1 robot added', plan: 'team', add_ons: { seats: 2, robots: 4 },
  total_cents: 1435, tax_cents: 229,
  invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0020/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0020',
}
export const billingViewChangeWaiting: BillingView = {
  ...billingViewTeam,
  invoices: [waitingChangeInvoice, ...invoicesTeam],
  waiting_change_invoice: waitingChangeInvoice.id,
}

/** Team by SEPA Direct Debit, a seat added and applied while its debit still runs: an ordinary open invoice, nothing waits. */
export const billingViewSepaChangeSettling: BillingView = {
  ...billingViewTeam,
  add_ons: { seats: 3, robots: 3 },
  items: pricedItems('team', 'monthly', { seats: 3, robots: 3 }),
  next_invoice: { at: PERIOD_END, amounts: amounts(37400, 7106) },
  yearly_saving_net_cents: 12 * 37400 - (226800 + 3 * 36000 + 3 * 24000),
  payment_method_label: 'SEPA •••• 3000',
  payment_method_expiry: null,
  invoices: [{
    id: 'in_fixture0021', number: 'FL-2026-0021', status: 'open', payment_state: 'processing', overdue_from: null, created_at: '2026-12-15T10:00:00Z', period_start: '2026-12-15T10:00:00Z',
    period_end: PERIOD_END, reason: 'subscription_update', description: '1 developer seat added', plan: 'team', add_ons: { seats: 3, robots: 3 },
    total_cents: 2154, tax_cents: 344,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0021/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0021',
  }, ...invoicesTeam],
  waiting_change_invoice: null,
}

/** The debit of that seat failed: the change was taken back, Team runs with its two seats again, and nothing is owed. */
export const billingViewChangeTakenBack: BillingView = {
  ...billingViewTeam,
  payment_method_label: 'SEPA •••• 3000',
  payment_method_expiry: null,
  invoices: billingViewSepaChangeSettling.invoices.map((invoice, i) => (i === 0 ? { ...invoice, status: 'void', payment_state: null, hosted_invoice_url: null } : invoice)),
  banners: [{ kind: 'change_taken_back', reason: 'debit_failed', amount_cents: 2154, changed_at: '2026-12-15T10:00:00Z' }],
}
