// SPDX-License-Identifier: Apache-2.0
/**
 * The states of the billing page as the console reads them: `GET /api/org/plan`,
 * `GET /api/billing` and `GET /api/limits` for Basic, Plus, Pro, past due,
 * locked (for an unpaid invoice, and after a plan ended over Basic's limits),
 * VAT ID not confirmed, cancel scheduled and cycle scheduled, the developer's
 * view, paid plans closed, and the limits at 80 % and 100 %.
 */
import type { BillingInvoice, BillingView, BilledTo } from '../../billing.js'
import {
  PLANS,
  limitState,
  limitWayOutFor,
  meteredLimitKey,
  planLimitsFor,
  type LimitMeter,
  type LimitsResponse,
  type MeteredLimitKey,
  type OrgPlan,
  type OrgPlanUsage,
  type PlanId,
} from '../../plans.js'
import {
  HOSTED_INVOICE_URL,
  INVOICE_EMAIL,
  NEXT_PERIOD_END,
  NOW,
  ORG_NAME,
  OWNER_ID,
  PAYMENT_METHOD,
  PAYMENT_METHOD_EXPIRY,
  PERIOD_END,
  PERIOD_START,
  PLUS_MONTH,
  PRO_MONTH,
  VAT_ID_BE,
} from './world.js'

const GB = 1_000_000_000
const HOUR_MS = 3_600_000

/*
 * --- GET /api/org/plan -------------------------------------------------------
 */

const usage = (over: Partial<OrgPlanUsage>): OrgPlanUsage => ({
  seats: 1, robots: 1, apps: 1, app_users: 4, live_video_ms_this_month: 2 * HOUR_MS, asset_bytes: 300_000_000, ...over,
})

const proUsage = usage({ seats: 6, robots: 4, apps: 3, app_users: 120, live_video_ms_this_month: 140 * HOUR_MS, asset_bytes: 2_400_000_000 })

function orgPlanOf(plan: PlanId, robots: number, over: Partial<OrgPlan> & { usage: OrgPlanUsage }): OrgPlan {
  return {
    plan,
    currency: 'eur',
    cycle: plan === 'basic' ? null : 'monthly',
    robots_paid: plan === 'enterprise' ? null : robots,
    robots_in_use: over.usage.robots,
    billing_status: plan === 'basic' ? 'none' : 'active',
    period_ends_at: PERIOD_END,
    limits: planLimitsFor(plan, robots),
    features: { ...PLANS[plan].features },
    pending_change: null,
    lock: null,
    switch: null,
    academic: null,
    paid_plans: 'open',
    ...over,
  }
}

export const orgPlanBasic = orgPlanOf('basic', 1, { usage: usage({}) })
/** Basic while paid plans are closed (`paid_plans: closed`): the plan modal shows no purchase. */
export const orgPlanPaidPlansClosed = orgPlanOf('basic', 1, { usage: usage({}), paid_plans: 'closed' })
export const orgPlanPlus = orgPlanOf('plus', 2, { usage: usage({ seats: 3, robots: 2, apps: 2, app_users: 22, asset_bytes: 900_000_000 }) })
export const orgPlanPro = orgPlanOf('pro', 4, { usage: proUsage })
/** Fleetless Academic: Pro with `ACADEMIC_ROBOTS` robots, no subscription, from Oct 1 to Sep 30. */
export const orgPlanAcademic = orgPlanOf('pro', 3, {
  usage: usage({ seats: 2, robots: 3, apps: 2, app_users: 30 }), cycle: null, billing_status: 'none',
  academic: { starts_on: '2026-10-01', ends_on: '2027-09-30' },
})
/** Fleetless Academic ended on its end date over Basic's limits: Pro at its robots, locked `plan_ended`. */
export const orgPlanAcademicLocked = orgPlanOf('pro', 3, {
  usage: usage({ seats: 2, robots: 3, apps: 2, app_users: 30 }), cycle: null, billing_status: 'none',
  lock: { reason: 'plan_ended', since: '2027-10-01T00:00:00Z' },
})
export const orgPlanPastDue = orgPlanOf('pro', 4, { usage: proUsage, billing_status: 'past_due', period_ends_at: NEXT_PERIOD_END })
export const orgPlanLocked = orgPlanOf('pro', 4, {
  usage: proUsage, billing_status: 'unpaid', period_ends_at: NEXT_PERIOD_END, lock: { reason: 'payment', since: '2027-01-16T09:00:00Z' },
})
/** Pro ended on Jan 2 without a choice of what stays, over Basic's limits: Basic, locked until an owner chooses. */
export const orgPlanPlanEnded = orgPlanOf('basic', 1, {
  usage: proUsage, period_ends_at: '2027-02-01T00:00:00Z', lock: { reason: 'plan_ended', since: PERIOD_END },
})
export const orgPlanCancelScheduled = orgPlanOf('pro', 4, {
  usage: proUsage,
  pending_change: {
    target_plan: 'basic',
    reason: 'cancel',
    effective_at: PERIOD_END,
    keep: {
      robots: ['5c7e0a11-2b3c-4d5e-8f60-718293a4b5c6'],
      apps: ['6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d7'],
      app_users: [],
      developers: [],
    },
    history_days_after: 7,
    chosen_by: OWNER_ID,
    chosen_at: NOW,
  },
})

/*
 * --- GET /api/limits ---------------------------------------------------------
 */

const LIVE_VIDEO_RESETS_AT = '2027-01-01T00:00:00Z'

function limitsOf(plan: PlanId, robotsPaid: number, used: Record<MeteredLimitKey, number>): LimitsResponse {
  const limits = planLimitsFor(plan, robotsPaid)
  const meters: LimitMeter[] = meteredLimitKey.options.map((key) => ({
    key,
    used: used[key],
    limit: limits[key],
    ...limitState(used[key], limits[key]),
    way_out: limitWayOutFor(plan, key, robotsPaid),
    by_app: key === 'collection_bytes'
      ? [
        { app_id: '6d8f1b22-3c4d-4e5f-9071-8293a4b5c6d7', name: 'Warehouse dashboard', used: Math.ceil(used[key] * 0.75) },
        { app_id: '7e902c33-4d5e-4f60-a182-93a4b5c6d7e8', name: 'Field service', used: used[key] - Math.ceil(used[key] * 0.75) },
      ]
      : null,
  }))
  return { plan, robots_paid: robotsPaid, history_days: limits.history_days, live_video_resets_at: LIVE_VIDEO_RESETS_AT, meters }
}

/** Basic with its one robot: the robots are at the limit (`upgrade_pro`); nothing else is amber. */
export const limitsBasic = limitsOf('basic', 1, {
  robots: 1, app_users: 4, live_video_ms_per_month: 2 * HOUR_MS, collection_bytes: 120_000_000, seats: 1, apps: 1,
})

/** Plus at 80 %: app users at 40 of 50 and live video at 85 of 100 hours turn amber; the way out is Pro. */
export const limitsNear80 = limitsOf('plus', 2, {
  robots: 1, app_users: 40, live_video_ms_per_month: 85 * HOUR_MS, collection_bytes: 3 * GB, seats: 3, apps: 2,
})

/** Pro at 80 %: 415 of 500 app users turn amber; past Pro the way out is Enterprise. */
export const limitsProNear80 = limitsOf('pro', 4, {
  robots: 3, app_users: 415, live_video_ms_per_month: 1.2 * HOUR_MS, collection_bytes: 6.2 * GB, seats: 6, apps: 3,
})

/** Plus with its 5 apps in use: apps at 100 %, the way out is Pro; app users at 37 of 50. */
export const limitsPlusAppsReached = limitsOf('plus', 2, {
  robots: 2, app_users: 37, live_video_ms_per_month: 9 * HOUR_MS, collection_bytes: 2.1 * GB, seats: 3, apps: 5,
})

/** Pro at 100 %: 4 of 4 robots registered (`add_robot`), developer seats at 25 of 25 (`enterprise`). */
export const limitsReached100 = limitsOf('pro', 4, {
  robots: 4, app_users: 120, live_video_ms_per_month: 140 * HOUR_MS, collection_bytes: 12 * GB, seats: 25, apps: 3,
})

/** Pro at 100 of 100 robots: the robots' way out is Enterprise. */
export const limitsRobotsAtPlanMax = limitsOf('pro', 100, {
  robots: 100, app_users: 380, live_video_ms_per_month: 410 * HOUR_MS, collection_bytes: 64 * GB, seats: 18, apps: 9,
})

/*
 * --- GET /api/billing --------------------------------------------------------
 */

const amounts = (net: number, vat: number) => ({ net_cents: net, vat_cents: vat, gross_cents: net + vat })

const billedToDe: BilledTo = {
  name: ORG_NAME, city: 'Hamburg', country: 'DE', email: INVOICE_EMAIL, vat_id: 'DE123456789', vat_status: 'verified', tax_treatment: 'de_standard',
}

const invoicesPro: BillingInvoice[] = [
  {
    id: 'in_fixture0012', number: 'FL-2026-0012', status: 'paid', created_at: '2026-12-02T09:00:00Z', period_start: PERIOD_START,
    period_end: PERIOD_END, reason: 'subscription_cycle', description: 'Pro, 4 robots', plan: 'pro', robots: 4, total_cents: 13804, tax_cents: 2204,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0012/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0012',
  },
  {
    id: 'in_fixture0007', number: 'FL-2026-0007', status: 'paid', created_at: '2026-11-17T14:20:00Z', period_start: '2026-11-17T14:20:00Z',
    period_end: PERIOD_START, reason: 'subscription_update', description: '1 robot added', plan: 'pro', robots: 4, total_cents: 2561, tax_cents: 409,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0007/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0007',
  },
  {
    id: 'in_fixture0001', number: 'FL-2026-0001', status: 'paid', created_at: '2026-11-02T10:05:00Z', period_start: '2026-11-02T10:05:00Z',
    period_end: PERIOD_START, reason: 'subscription_create', description: 'Pro, 3 robots', plan: 'pro', robots: 3, total_cents: 10353, tax_cents: 1653,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0001/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0001',
  },
]

const openInvoice: BillingInvoice = {
  id: 'in_fixture0003', number: 'FL-2027-0003', status: 'open', created_at: '2027-01-02T09:00:00Z', period_start: PERIOD_END,
  period_end: NEXT_PERIOD_END, reason: 'subscription_cycle', description: 'Pro, 4 robots', plan: 'pro', robots: 4, total_cents: 13804, tax_cents: 2204,
  invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0003/pdf', hosted_invoice_url: HOSTED_INVOICE_URL,
}

/** Basic, never bought: nothing to show but the plans. */
export const billingViewBasic: BillingView = {
  available: true, plan: 'basic', cycle: null, robots_paid: 1, robots_in_use: 1, price_per_robot_cents: null, status: 'none',
  cancel_at_period_end: false, period_end: null, next_invoice: null, next_invoice_if_kept: null, payment_method_label: null,
  payment_method_expiry: null, billed_to: null, invoices: [], waiting_change_invoice: null, banners: [],
}

/** Plus, 2 robots, monthly, paid by SEPA Direct Debit. */
export const billingViewPlus: BillingView = {
  available: true, plan: 'plus', cycle: 'monthly', robots_paid: 2, robots_in_use: 2, price_per_robot_cents: PLUS_MONTH, status: 'active',
  cancel_at_period_end: false, period_end: PERIOD_END, next_invoice: { at: PERIOD_END, amounts: amounts(3800, 722) }, next_invoice_if_kept: null,
  payment_method_label: 'SEPA •••• 3000', payment_method_expiry: null, billed_to: billedToDe,
  invoices: [{
    id: 'in_fixture0010', number: 'FL-2026-0010', status: 'paid', created_at: '2026-12-02T09:00:00Z', period_start: PERIOD_START,
    period_end: PERIOD_END, reason: 'subscription_cycle', description: 'Plus, 2 robots', plan: 'plus', robots: 2, total_cents: 4522, tax_cents: 722,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0010/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0010',
  }],
  waiting_change_invoice: null,
  banners: [],
}

/** Pro, 4 robots, monthly: the home state. */
export const billingViewPro: BillingView = {
  available: true, plan: 'pro', cycle: 'monthly', robots_paid: 4, robots_in_use: 4, price_per_robot_cents: PRO_MONTH, status: 'active',
  cancel_at_period_end: false, period_end: PERIOD_END, next_invoice: { at: PERIOD_END, amounts: amounts(11600, 2204) }, next_invoice_if_kept: null,
  payment_method_label: PAYMENT_METHOD, payment_method_expiry: PAYMENT_METHOD_EXPIRY, billed_to: billedToDe, invoices: invoicesPro, waiting_change_invoice: null,
  banners: [],
}

/** Pro as a developer reads it: the same tiles and invoices, without `Pay` or hosted invoice pages. */
export const billingViewProDeveloper: BillingView = {
  ...billingViewPro,
  invoices: invoicesPro.map((invoice) => ({ ...invoice, hosted_invoice_url: null })),
}

/** Pro after a failed payment on Jan 2: Stripe tries again on Jan 5, the org locks on Jan 16. */
export const billingViewPastDue: BillingView = {
  ...billingViewPro,
  status: 'past_due',
  period_end: NEXT_PERIOD_END,
  next_invoice: { at: NEXT_PERIOD_END, amounts: amounts(11600, 2204) },
  invoices: [openInvoice, ...invoicesPro],
  banners: [{
    kind: 'past_due', invoice_number: 'FL-2027-0003', amount_cents: 13804, failed_at: '2027-01-02T09:00:00Z',
    next_retry_at: '2027-01-05T09:00:00Z', lock_at: '2027-01-16T09:00:00Z', hosted_invoice_url: HOSTED_INVOICE_URL,
  }],
}

/** The same, as a developer reads it: no `Pay`, no hosted invoice pages. */
export const billingViewPastDueDeveloper: BillingView = {
  ...billingViewPastDue,
  invoices: billingViewPastDue.invoices.map((invoice) => ({ ...invoice, hosted_invoice_url: null })),
  banners: billingViewPastDue.banners.map((banner) => (banner.kind === 'past_due' ? { ...banner, hosted_invoice_url: null } : banner)),
}

/**
 * Locked on Jan 16 for the invoice still open, after Stripe's retries from
 * Jan 5: `Pay` lifts it, `Choose what stays on Basic` is the way down.
 */
export const billingViewLocked: BillingView = {
  ...billingViewPastDue,
  status: 'unpaid',
  banners: [{
    kind: 'locked', invoice_number: 'FL-2027-0003', amount_cents: 13804, open_since: '2027-01-02T09:00:00Z', retried_from: '2027-01-05T09:00:00Z',
    locked_at: '2027-01-16T09:00:00Z', hosted_invoice_url: HOSTED_INVOICE_URL,
  }],
}

/**
 * Pro ended on Jan 2 (the VAT ID deadline) without a choice of what stays,
 * over Basic's limits: Basic, locked, no invoice open. Owners choose what
 * stays.
 */
export const billingViewPlanEnded: BillingView = {
  ...billingViewBasic,
  robots_in_use: 4,
  payment_method_label: PAYMENT_METHOD,
  payment_method_expiry: PAYMENT_METHOD_EXPIRY,
  billed_to: billedToDe,
  invoices: invoicesPro,
  banners: [{ kind: 'locked_plan_ended', plan: 'pro', ended_at: PERIOD_END, over_limit: ['robots', 'app_users', 'seats', 'apps'] }],
}

/**
 * Fleetless Academic ended on Sep 30 without an extension or a choice, over
 * Basic's limits: Pro at its 3 robots, no subscription, locked. Applying
 * again comes first, then choosing what stays or buying Plus or Pro.
 */
export const billingViewAcademicLocked: BillingView = {
  ...billingViewBasic,
  plan: 'pro',
  robots_paid: 3,
  robots_in_use: 3,
  banners: [{ kind: 'locked_academic_ended', ended_on: '2027-09-30', over_limit: ['robots', 'seats', 'apps'] }],
}

/**
 * A Belgian VAT ID VIES does not confirm: reverse charge for now, Pro ends on
 * Jan 2 unless it is corrected. The VAT check set that end, not the owner:
 * `cancel_at_period_end` is `false`, no `cancel_scheduled` banner, and
 * `next_invoice` is the Jan 2 invoice that comes if the ID is corrected. Over
 * Basic's limits, so the org is locked then.
 */
export const billingViewVatUnconfirmed: BillingView = {
  ...billingViewPro,
  cancel_at_period_end: false,
  next_invoice_if_kept: null,
  next_invoice: { at: PERIOD_END, amounts: amounts(11600, 0) },
  billed_to: {
    name: ORG_NAME, city: 'Antwerpen', country: 'BE', email: INVOICE_EMAIL, vat_id: VAT_ID_BE, vat_status: 'unverified', tax_treatment: 'reverse_charge',
  },
  invoices: invoicesPro.map((invoice) => ({ ...invoice, total_cents: invoice.total_cents - invoice.tax_cents, tax_cents: 0 })),
  banners: [{ kind: 'vat_unconfirmed', vat_id: VAT_ID_BE, plan: 'pro', ends_at: PERIOD_END, then: 'locked' }],
}

/** The same for Plus with 1 robot, within Basic's limits: the org moves to Basic on Jan 2 unless the ID is corrected. */
export const billingViewVatUnconfirmedWithinBasic: BillingView = {
  ...billingViewPlus,
  robots_paid: 1,
  robots_in_use: 1,
  next_invoice: { at: PERIOD_END, amounts: amounts(PLUS_MONTH, 0) },
  billed_to: billingViewVatUnconfirmed.billed_to,
  invoices: [{
    id: 'in_fixture0011', number: 'FL-2026-0011', status: 'paid', created_at: '2026-12-02T09:00:00Z', period_start: PERIOD_START,
    period_end: PERIOD_END, reason: 'subscription_cycle', description: 'Plus, 1 robot', plan: 'plus', robots: 1, total_cents: PLUS_MONTH,
    tax_cents: 0, invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0011/pdf',
    hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0011',
  }],
  banners: [{ kind: 'vat_unconfirmed', vat_id: VAT_ID_BE, plan: 'plus', ends_at: PERIOD_END, then: 'basic' }],
}

/** Pro cancelled at the period's end: `Keep Pro` until Jan 2, which would bring the Jan 2 invoice over 138,04 €. */
export const billingViewCancelScheduled: BillingView = {
  ...billingViewPro,
  cancel_at_period_end: true,
  next_invoice: null,
  next_invoice_if_kept: { at: PERIOD_END, amounts: amounts(11600, 2204) },
  banners: [{ kind: 'cancel_scheduled', plan: 'pro', ends_at: PERIOD_END }],
}

/** Pro yearly, monthly from the paid year's end: `Keep yearly`. */
export const billingViewCycleScheduled: BillingView = {
  ...billingViewPro,
  cycle: 'yearly',
  price_per_robot_cents: 29580,
  period_end: '2027-11-02T00:00:00Z',
  next_invoice: { at: '2027-11-02T00:00:00Z', amounts: amounts(11600, 2204) },
  banners: [{ kind: 'cycle_scheduled', cycle: 'monthly', from: '2027-11-02T00:00:00Z' }],
}

/** A cloud without a Stripe key: the page says billing is off. */
export const billingViewUnavailable: BillingView = {
  ...billingViewBasic,
  available: false,
}

/** A robot added to Pro whose card was declined: the change waits for its payment, not applied (#1355). */
const waitingChangeInvoice: BillingInvoice = {
  id: 'in_fixture0020', number: 'FL-2026-0020', status: 'open', created_at: '2026-12-15T10:00:00Z', period_start: '2026-12-15T10:00:00Z',
  period_end: PERIOD_END, reason: 'subscription_update', description: '1 robot added', plan: 'pro', robots: 5, total_cents: 2038, tax_cents: 325,
  invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0020/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0020',
}
export const billingViewChangeWaiting: BillingView = {
  ...billingViewPro,
  invoices: [waitingChangeInvoice, ...invoicesPro],
  waiting_change_invoice: waitingChangeInvoice.id,
}

/** Plus by SEPA Direct Debit, a robot added and applied while its debit still runs: an ordinary open invoice, nothing waits. */
export const billingViewSepaChangeSettling: BillingView = {
  ...billingViewPlus,
  robots_paid: 3,
  invoices: [{
    id: 'in_fixture0021', number: 'FL-2026-0021', status: 'open', created_at: '2026-12-15T10:00:00Z', period_start: '2026-12-15T10:00:00Z',
    period_end: PERIOD_END, reason: 'subscription_update', description: '1 robot added', plan: 'plus', robots: 3, total_cents: 1131, tax_cents: 181,
    invoice_pdf: 'https://pay.stripe.com/invoice/acct_fixture/test_fixture0021/pdf', hosted_invoice_url: 'https://invoice.stripe.com/i/acct_fixture/test_fixture0021',
  }, ...billingViewPlus.invoices],
  waiting_change_invoice: null,
}
