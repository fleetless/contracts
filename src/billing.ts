// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import {
  addOnId,
  addOnQuantities,
  NO_ADD_ONS,
  SELF_SERVICE_ROBOTS_MAX,
  billingCycle,
  paidPlanId,
  planId,
  planLimitKey,
  withinSelfService,
  type AddOnQuantities,
} from './plans.js'
import { planChangeKeep } from './org-plan.js'
import { berlinDayOf } from './instant-day.js'
import { purchaseOperationKey } from './purchase-operation-key.js'
import { confirmationProof } from './confirmation-proof.js'
import { waitingChangeInvoice } from './billing-change-discard.js'
import { countryCode, vatTreatment, vatIdStatus, taxLine, billingAmounts } from './billing-tax.js'
import { c4Display, type C4Display } from './billing-consent.js'
export { purchaseOperationKey } from './purchase-operation-key.js'
export { confirmationProof } from './confirmation-proof.js'
export type { ConfirmationProof } from './confirmation-proof.js'
export { billingCycle, type BillingCycle } from './plans.js'
export * from './billing-tax.js'
export * from './billing-consent.js'

/**
 * Billing through Stripe: one subscription per organization, made of a
 * base item (Core or Team, monthly or yearly) and add-on items with
 * quantities (developer seats, robots). Stripe computes
 * every amount, period, proration and tax (Stripe Tax); these shapes carry
 * what Stripe answered. The cloud computes no money of its own, so nothing
 * here prices a period.
 *
 * Money is integer euro cents throughout; `formatEur` is the one way the
 * console and the C.4 sentences write it.
 */

/*
 * ---------------------------------------------------------------------------
 * A subscription's items: one base item and its add-on items.
 * ---------------------------------------------------------------------------
 */

/**
 * One item of a subscription, an invoice or a preview line: the base item,
 * the tier's fee (always one), or an add-on with its quantity (one seat or
 * one robot each).
 */
export const subscriptionItem = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('base').meta({ description: 'The tier\'s base fee.' }),
    plan: paidPlanId.meta({ description: 'The tier: Core or Team.' }),
    quantity: z.literal(1).meta({ description: 'Always one.' }),
  }).strict(),
  z.object({
    kind: z.literal('add_on').meta({ description: 'An add-on.' }),
    add_on: addOnId.meta({ description: '`seats` (developer seats) or `robots`.' }),
    quantity: z.number().int().positive().meta({ description: 'How many seats or robots.' }),
  }).strict(),
])
export type SubscriptionItem = z.infer<typeof subscriptionItem>

/** The items of `plan` with `addOns`: the base item first, then each add-on above zero in the order of `addOnId`. */
export function subscriptionItemsOf(plan: z.infer<typeof paidPlanId>, addOns: AddOnQuantities): SubscriptionItem[] {
  const items: SubscriptionItem[] = [{ kind: 'base', plan, quantity: 1 }]
  for (const id of addOnId.options) if (addOns[id] > 0) items.push({ kind: 'add_on', add_on: id, quantity: addOns[id] })
  return items
}

/** One item of the subscription with what it costs per period. */
export const pricedSubscriptionItem = z.object({
  item: subscriptionItem.meta({ description: 'The item.' }),
  net_cents: z.number().int().nonnegative().meta({ description: 'The item per billing period of the subscription, net, in integer cents, as Stripe prices it.' }),
}).strict()
export type PricedSubscriptionItem = z.infer<typeof pricedSubscriptionItem>

const sameAddOns = (a: AddOnQuantities, b: AddOnQuantities) => addOnId.options.every((id) => a[id] === b[id])

/** One line of a Stripe invoice preview: `Team, Dec 18 to Jan 2`, `3 more robots, Dec 18 to Jan 2`, or a credit. */
export const billingPreviewLine = z.object({
  kind: z.enum(['charge', 'credit', 'period']).meta({
    description: '`charge`: a prorated charge for the rest of the period. `credit`: a prorated credit. `period`: a full period at the new price.',
  }),
  item: subscriptionItem.meta({
    description: 'The item the line bills, its quantity the units the line counts: the added or removed ones for a proration, all of them for a period.',
  }),
  period_start: isoDateTime().meta({ description: 'The start of the time the line covers.' }),
  period_end: isoDateTime().meta({ description: 'The end of the time the line covers.' }),
  net_cents: z.number().int().meta({ description: 'The line, excluding VAT, in integer cents; negative for a credit.' }),
}).strict().superRefine((value, ctx) => {
  if ((value.kind === 'credit') !== (value.net_cents < 0)) ctx.addIssue({ code: 'custom', path: ['net_cents'], message: 'A credit line is negative; every other line is not.' })
})
export type BillingPreviewLine = z.infer<typeof billingPreviewLine>

/** What is due at one moment, with the lines that make it up. */
export const billingDue = billingAmounts.safeExtend({
  lines: z.array(billingPreviewLine).meta({ description: 'The lines Stripe previewed, in Stripe\'s order. `[]` when nothing is due.' }),
}).meta({ description: 'Amounts with their lines.' })
export type BillingDue = z.infer<typeof billingDue>

/*
 * ---------------------------------------------------------------------------
 * Buy: `POST /api/billing/checkout/session`.
 * ---------------------------------------------------------------------------
 */

/**
 * Tier, cycle and add-ons: all the console asks (no country). Stripe's
 * embedded Checkout takes the rest. `operation_key` makes a retry after a
 * Stripe timeout reuse the idempotency key, so nothing is created twice.
 * Buying a tier ends the trial.
 */
export const checkoutSessionRequest = z.object({
  plan: paidPlanId.meta({ description: 'The tier to buy: Core or Team. Enterprise is sold by contract.' }),
  cycle: billingCycle.meta({ description: 'Monthly, or yearly at the yearly price.' }),
  add_ons: addOnQuantities.meta({ description: `The add-ons bought with it. With the included robots at most ${SELF_SERVICE_ROBOTS_MAX} robots (\`withinSelfService\`); more is rule \`not_sold\`. Fewer seats or robots than the organization uses is rule \`below_in_use\`.` }),
  operation_key: purchaseOperationKey,
}).strict()
export type CheckoutSessionRequest = z.infer<typeof checkoutSessionRequest>

/**
 * Stripe's publishable key, handed out by the cloud: the console carries no
 * Stripe configuration of its own. Public by design; never a secret key.
 */
export const stripePublishableKey = z.string().regex(/^pk_(test|live)_[A-Za-z0-9]+$/).meta({
  description: 'Stripe\'s publishable key of this cloud\'s environment, for loading Stripe.js. Public by design.',
})

/**
 * The embedded Checkout Session's client secret and the key to load Stripe.js
 * with: Stripe.js `createEmbeddedCheckoutPage({ fetchClientSecret })`, then
 * `mount()`.
 */
export const checkoutSessionResponse = z.object({
  client_secret: z.string().min(1).meta({ description: 'The Checkout Session\'s client secret. Mount it once; never store it.' }),
  publishable_key: stripePublishableKey,
}).strict()
export type CheckoutSessionResponse = z.infer<typeof checkoutSessionResponse>

/*
 * ---------------------------------------------------------------------------
 * VAT ID status: `GET /api/billing/vat-status`.
 * ---------------------------------------------------------------------------
 */

/** Stripe's check of the Customer's EU VAT ID; `none` without one (Germany optional, outside the EU no check). */
export const vatStatusResponse = z.object({
  status: z.enum(['none', ...vatIdStatus.options]).meta({ description: '`none` without an EU VAT ID; otherwise Stripe\'s VIES status.' }),
  name: z.string().min(1).optional().meta({ description: 'The name VIES returned, when it returned one.' }),
  checked_at: isoDateTime().optional().meta({ description: 'When Stripe last had an answer from VIES.' }),
}).strict()
export type VatStatusResponse = z.infer<typeof vatStatusResponse>

/*
 * ---------------------------------------------------------------------------
 * Add-ons: preview and change.
 * ---------------------------------------------------------------------------
 */

/** `POST /api/billing/add-ons/preview`: the add-ons after the change. */
export const addOnsPreviewRequest = z.object({
  add_ons: addOnQuantities.meta({ description: `The add-ons after the change: more, or fewer, not both in one change; never below what is in use, and no robots added past ${SELF_SERVICE_ROBOTS_MAX} in the org.` }),
  operation_key: purchaseOperationKey,
}).strict()
export type AddOnsPreviewRequest = z.infer<typeof addOnsPreviewRequest>

/** Unix seconds, as Stripe takes `proration_date`. */
const prorationDate = z.number().int().positive().meta({
  description: 'Stripe\'s proration date, in Unix seconds. Send it back unchanged so the change charges what the preview showed.',
})

const effective = z.enum(['now', 'period_end'])

/** Whether at least one add-on grows and none shrinks. */
const onlyGrows = (before: AddOnQuantities, after: AddOnQuantities): boolean =>
  after.seats >= before.seats && after.robots >= before.robots && !sameAddOns(before, after)

/** The day a sentence names (`from`) is the calendar day of the instant its change takes effect, in Europe/Berlin. */
function checkDisplayDay(display: C4Display, at: string, ctx: z.RefinementCtx): void {
  if (Number.isFinite(Date.parse(at)) && display.values.from !== berlinDayOf(at, 'start')) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values', 'from'], message: 'The display names the day the change takes effect, in Europe/Berlin.' })
  }
}

/** A preview says when its change takes effect: at the period's end exactly for a change that waits (`later`), then without a proration date and on the day its sentence names. */
function checkPreviewTiming(
  value: { effective: z.infer<typeof effective>, effective_at: string, proration_date: number | null, display: C4Display }, later: boolean, message: string, ctx: z.RefinementCtx,
): void {
  if ((value.effective === 'period_end') !== later) ctx.addIssue({ code: 'custom', path: ['effective'], message })
  if ((value.proration_date === null) !== later) ctx.addIssue({ code: 'custom', path: ['proration_date'], message: 'A change at the period\'s end has no proration date.' })
  if (later) checkDisplayDay(value.display, value.effective_at, ctx)
}

const paymentMethodLabel = z.string().min(1).nullable().meta({
  description: 'The Customer\'s default payment method as the console names it (`Visa •••• 4242`, `SEPA •••• 3000`); `null` when Stripe has none.',
})

/**
 * What an add-ons change costs, from Stripe's invoice preview
 * (`invoices.createPreview`). More take effect now and charge `due_today`,
 * the prorated rest of the period (`always_invoice`); fewer take effect at
 * the period's end, with nothing due and nothing credited. One direction per
 * change. Carries the C.4 display of `add_add_ons` or `remove_add_ons`.
 */
export const addOnsPreviewResponse = z.object({
  plan: paidPlanId.meta({ description: 'The org\'s tier: Core or Team.' }),
  cycle: billingCycle.meta({ description: 'The org\'s billing period.' }),
  current_add_ons: addOnQuantities.meta({ description: 'Add-ons paid for now.' }),
  add_ons: addOnQuantities.meta({ description: 'Add-ons paid for after the change.' }),
  effective: effective.meta({ description: '`now` for more, `period_end` for fewer.' }),
  effective_at: isoDateTime().meta({ description: 'When the change takes effect.' }),
  proration_date: prorationDate.nullable().meta({ description: 'Stripe\'s proration date in Unix seconds; `null` for fewer add-ons, at the period\'s end.' }),
  due_today: billingDue.meta({ description: 'Charged at once: the prorated rest of the period for what is added. Zero for fewer.' }),
  monthly: billingAmounts.meta({
    description: 'The recurring amount after the change, per billing period: a month, or a year on a yearly subscription (`cycle`).',
  }),
  next_invoice: billingDue.safeExtend({
    at: isoDateTime().meta({ description: 'When Stripe issues the next invoice: the current period\'s end.' }),
  }).meta({ description: 'The next invoice: the full period with the add-ons after the change.' }),
  tax: taxLine,
  payment_method_label: paymentMethodLabel,
  display: c4Display.meta({ description: 'The C.4 display of `add_add_ons` or `remove_add_ons`.' }),
}).strict().superRefine((value, ctx) => {
  const adding = onlyGrows(value.current_add_ons, value.add_ons)
  const removing = onlyGrows(value.add_ons, value.current_add_ons)
  if (!adding && !removing) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'A preview adds add-ons or removes them, one direction at a time.' })
  const expected = adding ? 'add_add_ons' : 'remove_add_ons'
  if (value.display.action !== expected) ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: `This change is ${expected}.` })
  if (removing && value.due_today.gross_cents !== 0) {
    ctx.addIssue({ code: 'custom', path: ['due_today'], message: 'Fewer add-ons charge nothing today.' })
  }
  checkPreviewTiming(value, removing, 'More add-ons take effect now, fewer at the period\'s end.', ctx)
  const v = value.display.values
  if (!sameAddOns(v.add_ons, value.add_ons) || !sameAddOns(v.current_add_ons, value.current_add_ons)
    || v.due_today_gross_cents !== value.due_today.gross_cents || v.period_gross_cents !== value.monthly.gross_cents
    || v.cycle !== value.cycle || v.plan !== value.plan) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values'], message: 'The display names the amounts and add-ons of this preview.' })
  }
})
export type AddOnsPreviewResponse = z.infer<typeof addOnsPreviewResponse>

/** `POST /api/billing/add-ons`: the previewed change, confirmed with the display's proof. */
export const addOnsChangeRequest = z.object({
  add_ons: addOnQuantities.meta({ description: 'Add-ons after the change: the previewed `add_ons`.' }),
  proration_date: prorationDate.nullable().meta({ description: 'The preview\'s `proration_date`; `null` for fewer add-ons.' }),
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
}).strict()
export type AddOnsChangeRequest = z.infer<typeof addOnsChangeRequest>

const appliedResult = z.object({
  state: z.literal('applied').meta({ description: 'Stripe applied the change and, where one was due, the charge succeeded. The webhook moves the org.' }),
}).strict()
const scheduledResult = z.object({
  state: z.literal('scheduled').meta({ description: 'The change is ordered for `effective_at`. Nothing is charged now.' }),
  effective_at: isoDateTime().meta({ description: 'When the change takes effect: the current period\'s end.' }),
}).strict()
const actionRequiredResult = z.object({
  state: z.literal('action_required').meta({ description: 'The bank wants a confirmation (3-D Secure), or Stripe.js shows a decline. Nothing is applied until it succeeds; when it does not, the console discards the change.' }),
  client_secret: z.string().min(1).meta({ description: 'The payment\'s client secret, for Stripe.js `handleNextAction`.' }),
  publishable_key: stripePublishableKey,
  hosted_invoice_url: z.url().meta({ description: 'Stripe\'s hosted page of the open invoice, where the payment can be finished as well.' }),
}).strict()
const failedResult = z.object({
  state: z.literal('failed').meta({ description: 'The charge failed (`pending_if_incomplete`): nothing changed. The change waits until the console discards it, a new change replaces it, or the cloud discards it after an hour.' }),
  hosted_invoice_url: z.url().nullable().meta({ description: 'Stripe\'s hosted page of the invoice, to pay it another way; `null` when Stripe voided it.' }),
  decline_message: z.string().min(1).nullable().meta({ description: 'Stripe\'s reason, for the dialog (`The bank declined it.`); `null` when Stripe gave none.' }),
}).strict()

/**
 * What Stripe answered to a change that may charge (`payment_behavior:
 * pending_if_incomplete`). Requests write no plan state themselves: the
 * webhook does, so `applied` carries no plan. `scheduled` is the answer to
 * fewer add-ons, which apply at the period's end.
 */
export const addOnsChangeResponse = z.discriminatedUnion('state', [appliedResult, scheduledResult, actionRequiredResult, failedResult])
export type AddOnsChangeResponse = z.infer<typeof addOnsChangeResponse>

/*
 * ---------------------------------------------------------------------------
 * Tier and cycle: preview and change.
 * ---------------------------------------------------------------------------
 */

/**
 * `POST /api/billing/plan/preview`: the tier, cycle and add-ons after the
 * change. A change of tier or cycle keeps the add-ons. `keep` is
 * choose-what-stays for Team → Core over Core's limits.
 */
export const planPreviewRequest = z.object({
  plan: paidPlanId.meta({ description: 'The tier after the change.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons after the change: the ones the org has, which a change of tier or cycle keeps. A change of add-ons is its own preview.' }),
  operation_key: purchaseOperationKey,
  keep: planChangeKeep.nullable().optional().meta({
    description: 'What stays when the org is over the target tier\'s limits (`over_limit`). Omitted or `null` when it fits.',
  }),
}).strict()
export type PlanPreviewRequest = z.infer<typeof planPreviewRequest>

/** What a move from Team to Core turns off when it takes effect, with counts for the dialog. */
export const planTurnsOff = z.object({
  deploy_tokens: z.number().int().nonnegative().meta({ description: 'Deploy tokens revoked. They do not come back with a later move to Team.' }),
  oidc_apps: z.number().int().nonnegative().meta({ description: 'Apps whose sign-in with an identity provider stops.' }),
  logo_apps: z.number().int().nonnegative().meta({ description: 'Apps whose logo on hosted pages stops.' }),
  history_days_after: z.number().int().positive().meta({ description: 'Days of history and audit log kept after it; older history is deleted.' }),
  app_user_invitations: z.number().int().nonnegative().meta({
    description: 'Open app user invitations withdrawn: all of them when a choice is needed (`over_limit`), `0` when everything fits.',
  }),
}).strict()
export type PlanTurnsOff = z.infer<typeof planTurnsOff>

const overLimit = z.array(planLimitKey.extract(['apps', 'app_users', 'collection_bytes'])).meta({
  description:
    'The limits of the target tier the org uses more of now: choose what stays (`keep`) before the change. `[]` when it fits. Robots and ' +
    'developer seats always fit, since the add-ons stay; live video only warns. Neither is ever listed.',
})

const planPreviewShape = z.object({
  current_plan: paidPlanId.meta({ description: 'The tier now.' }),
  current_cycle: billingCycle.meta({ description: 'The billing period now.' }),
  current_add_ons: addOnQuantities.meta({ description: 'The add-ons now.' }),
  plan: paidPlanId.meta({ description: 'The tier after the change.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons after the change: the same as `current_add_ons`.' }),
  effective: effective.meta({ description: '`now`, or `period_end` for Team → Core and yearly → monthly.' }),
  effective_at: isoDateTime().meta({ description: 'When the change takes effect.' }),
  proration_date: prorationDate.nullable().meta({ description: 'Stripe\'s proration date in Unix seconds; `null` for a change at the period\'s end.' }),
  due_today: billingDue.meta({ description: 'Charged at once: the prorated difference of a move up. Zero for a change at the period\'s end.' }),
  monthly: billingAmounts.meta({ description: 'The recurring amount after the change, per billing period of `cycle`.' }),
  next_invoice: billingDue.safeExtend({
    at: isoDateTime().meta({ description: 'When Stripe issues the next invoice.' }),
  }).meta({ description: 'The next invoice: the full period after the change, less what a move to yearly still credits.' }),
  tax: taxLine,
  payment_method_label: paymentMethodLabel,
  yearly_saving_net_cents: z.number().int().nonnegative().nullable().meta({
    description: 'For monthly → yearly: twelve months less the yearly price, net, with these add-ons. `null` otherwise.',
  }),
  turns_off: planTurnsOff.nullable().meta({ description: 'What a move from Team to Core turns off when it takes effect; `null` for every other change.' }),
  over_limit: overLimit,
  display: c4Display.meta({ description: 'The C.4 display of `change_plan` or `change_cycle`.' }),
}).strict()
type PlanPreviewShape = z.infer<typeof planPreviewShape>

/** What changes and when: one change per preview, Team → Core and yearly → monthly at the period's end. */
function checkPlanPreviewChange(value: PlanPreviewShape, ctx: z.RefinementCtx): void {
  const samePlan = value.plan === value.current_plan
  if (samePlan && value.cycle === value.current_cycle) ctx.addIssue({ code: 'custom', path: ['plan'], message: 'A preview changes the tier or the cycle.' })
  if (!sameAddOns(value.add_ons, value.current_add_ons)) {
    ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'A change of tier or cycle keeps the add-ons: a change of add-ons is its own preview.' })
  }
  const action = samePlan ? 'change_cycle' : 'change_plan'
  if (value.display.action !== action) ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: `This change is ${action}.` })
  const toMonthly = value.cycle === 'monthly' && value.current_cycle === 'yearly'
  const later = toMonthly || (value.current_plan === 'team' && value.plan === 'core')
  if (toMonthly && value.current_plan === 'core' && !samePlan) {
    ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'Core → Team and yearly → monthly are two changes: one_change_at_a_time.' })
  }
  checkPreviewTiming(value, later, 'Team → Core and yearly → monthly wait for the period\'s end, and nothing else does.', ctx)
  if (later && value.due_today.gross_cents !== 0) ctx.addIssue({ code: 'custom', path: ['due_today'], message: 'A change at the period\'s end charges nothing today.' })
}

/** Open app user invitations are withdrawn only with a choice of what stays. */
function checkWithdrawnInvitations(value: PlanPreviewShape, ctx: z.RefinementCtx): void {
  if (value.over_limit.length === 0 && (value.turns_off?.app_user_invitations ?? 0) > 0) {
    ctx.addIssue({ code: 'custom', path: ['turns_off', 'app_user_invitations'], message: 'A move that needs no choice withdraws no invitation.' })
  }
}

/** What the preview names: what Team → Core turns off, the yearly saving, and the display's values. */
function checkPlanPreviewNames(value: PlanPreviewShape, ctx: z.RefinementCtx): void {
  if ((value.turns_off !== null) !== (value.current_plan === 'team' && value.plan === 'core')) {
    ctx.addIssue({ code: 'custom', path: ['turns_off'], message: 'turns_off is set exactly for Team → Core.' })
  }
  checkWithdrawnInvitations(value, ctx)
  if ((value.yearly_saving_net_cents !== null) !== (value.current_cycle === 'monthly' && value.cycle === 'yearly')) {
    ctx.addIssue({ code: 'custom', path: ['yearly_saving_net_cents'], message: 'The yearly saving is set exactly for monthly → yearly.' })
  }
  const v = value.display.values
  if (v.plan !== value.plan || v.cycle !== value.cycle || !sameAddOns(v.add_ons, value.add_ons) || !sameAddOns(v.current_add_ons, value.current_add_ons)
    || v.due_today_gross_cents !== value.due_today.gross_cents || v.period_gross_cents !== value.monthly.gross_cents) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values'], message: 'The display names the tier, cycle, add-ons and amounts of this preview.' })
  }
  if (v.over_limit !== (value.turns_off !== null && value.over_limit.length > 0)) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values', 'over_limit'], message: 'The display says that something is deleted exactly for Team → Core over Core\'s limits.' })
  }
}

/**
 * What a tier or cycle change costs and turns off. `effective: now` for
 * Core → Team and monthly → yearly on the same tier (charged now with
 * `always_invoice`); `period_end` for Team → Core and yearly → monthly, which
 * wait for the paid period's end, charge and credit
 * nothing and have no `proration_date`. Team yearly → Core monthly is one such
 * change. Core yearly → Team monthly is two, one now and one later, and is
 * refused (`one_change_at_a_time`), so Core → Team always applies at once; a change
 * of add-ons alone is `POST /api/billing/add-ons/preview`. Carries the C.4
 * display of `change_plan` or `change_cycle`.
 */
export const planPreviewResponse = planPreviewShape.superRefine((value, ctx) => {
  checkPlanPreviewChange(value, ctx)
  checkPlanPreviewNames(value, ctx)
})
export type PlanPreviewResponse = z.infer<typeof planPreviewResponse>

/** `POST /api/billing/plan`: the previewed change, confirmed with the display's proof. */
export const planChangeConfirmRequest = z.object({
  plan: paidPlanId.meta({ description: 'The tier after the change: the previewed `plan`.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change: the previewed `cycle`.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons after the change: the previewed `add_ons`.' }),
  proration_date: prorationDate.nullable().meta({ description: 'The preview\'s `proration_date`; `null` for Team → Core and yearly → monthly.' }),
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
  keep: planChangeKeep.nullable().optional().meta({ description: 'The previewed `keep`; required when the preview listed `over_limit`.' }),
}).strict()
export type PlanChangeConfirmRequest = z.infer<typeof planChangeConfirmRequest>

/**
 * What Stripe answered to a tier or cycle change, as to an add-ons change:
 * `scheduled` for Team → Core and yearly → monthly, which apply at the paid
 * period's end.
 */
export const planChangeConfirmResponse = z.discriminatedUnion('state', [
  appliedResult,
  scheduledResult,
  actionRequiredResult,
  failedResult,
])
export type PlanChangeConfirmResponse = z.infer<typeof planChangeConfirmResponse>

/*
 * ---------------------------------------------------------------------------
 * Cancel and resume.
 * ---------------------------------------------------------------------------
 */

const keptUntil = isoDateTime().meta({
  description:
    'Until when everything is kept once the org is locked; then, without a tier bought, it is deleted. Exclusive: the last day is the ' +
    'calendar day of the instant just before it, in Europe/Berlin.',
})

/** `POST /api/billing/cancel/preview`. */
export const cancelPreviewRequest = z.object({
  operation_key: purchaseOperationKey,
}).strict()
export type CancelPreviewRequest = z.infer<typeof cancelPreviewRequest>

/**
 * What a cancellation ends, and when: the tier stays until `ends_at`; then
 * the org is locked, nothing is deleted before `kept_until`, and buying a
 * tier lifts the lock. Carries the C.4 display of `cancel`.
 */
export const cancelPreviewResponse = z.object({
  plan: paidPlanId.meta({ description: 'The tier that ends.' }),
  ends_at: isoDateTime().meta({ description: 'When it ends and the org is locked: the current period\'s end. Nothing is charged today, nothing refunded.' }),
  kept_until: keptUntil,
  display: c4Display.meta({ description: 'The C.4 display of `cancel`.' }),
}).strict().superRefine((value, ctx) => {
  if (value.display.action !== 'cancel') ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: 'This display is cancel.' })
  if (value.display.values.plan !== value.plan) ctx.addIssue({ code: 'custom', path: ['display', 'values', 'plan'], message: 'The display names the tier that ends.' })
  checkDisplayDay(value.display, value.ends_at, ctx)
  if (Date.parse(value.kept_until) <= Date.parse(value.ends_at)) ctx.addIssue({ code: 'custom', path: ['kept_until'], message: 'kept_until lies after ends_at.' })
})
export type CancelPreviewResponse = z.infer<typeof cancelPreviewResponse>

/** `POST /api/billing/cancel`: the previewed cancellation, confirmed with the display's proof. */
export const billingCancelRequest = z.object({
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
  reason: z.string().trim().max(500).optional().meta({ description: 'An optional free-text reason. Shown to nobody but Fleetless.' }),
}).strict()
export type BillingCancelRequest = z.infer<typeof billingCancelRequest>

/** Stripe set `cancel_at_period_end`; the org is locked at `ends_at` and kept until `kept_until`. */
export const billingCancelResponse = z.object({
  ends_at: isoDateTime().meta({ description: 'When the tier ends and the org is locked.' }),
  kept_until: keptUntil,
}).strict()
export type BillingCancelResponse = z.infer<typeof billingCancelResponse>

/**
 * `POST /api/billing/resume`: releases the change that is scheduled: a
 * cancellation (`Keep Team`), the switch to monthly (`Keep yearly`), the move
 * to Core or the removal of add-ons. One change is scheduled at a time. No
 * consent sentence: nothing new is ordered.
 */
export const billingResumeRequest = z.object({
  operation_key: purchaseOperationKey,
}).strict()
export type BillingResumeRequest = z.infer<typeof billingResumeRequest>

/** A change that waits for the period's end: a cancellation, the switch from yearly to monthly, the move from Team to Core, or fewer add-ons. */
export const scheduledChange = z.enum(['cancellation', 'switch_to_monthly', 'switch_to_core', 'add_ons_removal'])
export type ScheduledChange = z.infer<typeof scheduledChange>

/** What `POST /api/billing/resume` released; the tier, cycle and add-ons continue as they are. */
export const billingResumeResponse = z.object({
  released: scheduledChange.meta({
    description:
      '`cancellation`: the tier continues past the period\'s end. `switch_to_monthly`: the subscription stays yearly. `switch_to_core`: ' +
      'Team continues, and nothing is deleted. `add_ons_removal`: the add-ons stay.',
  }),
}).strict()
export type BillingResumeResponse = z.infer<typeof billingResumeResponse>

/*
 * ---------------------------------------------------------------------------
 * The Customer Portal and the developer's request.
 * ---------------------------------------------------------------------------
 */

/** `POST /api/billing/portal`: a portal session for payment method, billing details and invoices. */
export const billingPortalResponse = z.object({
  url: z.url().meta({ description: 'The portal session\'s URL. Open it once; it returns to the billing page.' }),
}).strict()
export type BillingPortalResponse = z.infer<typeof billingPortalResponse>

/** `POST /api/billing/robots/request`: which limit the developer is at. No body, or none named, means robots. */
export const robotsRequestRequest = z.object({
  limit: planLimitKey.extract(['robots', 'seats', 'apps', 'app_users']).optional().meta({
    description: 'The limit the mail to the owners names; `robots` when it is absent.',
  }),
}).strict()
export type RobotsRequestRequest = z.infer<typeof robotsRequestRequest>

/** `POST /api/billing/robots/request`: a developer at a limit asks the owners, by mail, once a day per org and limit. */
export const robotsRequestResponse = z.object({
  state: z.enum(['sent', 'already_sent']).meta({ description: '`sent`: the owners got a mail. `already_sent`: one went out today; nothing was sent.' }),
  next_at: isoDateTime().meta({ description: 'From when asking again sends another mail.' }),
}).strict()
export type RobotsRequestResponse = z.infer<typeof robotsRequestResponse>

/*
 * ---------------------------------------------------------------------------
 * The billing view: `GET /api/billing`.
 * ---------------------------------------------------------------------------
 */

/** A Stripe invoice's status, mirrored. */
export const invoiceStatus = z.enum(['draft', 'open', 'paid', 'uncollectible', 'void'])
export type InvoiceStatus = z.infer<typeof invoiceStatus>

/**
 * Why Stripe issued an invoice, from its `billing_reason`: the purchase
 * (`subscription_create`), a renewal (`subscription_cycle`), a change of
 * add-ons, tier or cycle (`subscription_update`), by hand in the dashboard
 * (`manual`), and `other` for every other value Stripe sends
 * (`subscription_threshold`, `subscription`,
 * `automatic_pending_invoice_item_invoice`, `quote_accept` and any added
 * later).
 */
export const invoiceReason = z.enum(['subscription_create', 'subscription_cycle', 'subscription_update', 'manual', 'other'])
export type InvoiceReason = z.infer<typeof invoiceReason>

/** One invoice Stripe issued, mirrored in `stripe_invoices`; Stripe stays the record. */
export const billingInvoice = z.object({
  id: z.string().regex(/^in_[A-Za-z0-9]+$/).meta({ description: 'Stripe\'s invoice id.' }),
  number: z.string().min(1).nullable().meta({ description: 'The invoice number (`FL-…`), assigned when Stripe finalizes it; `null` on a draft.' }),
  status: invoiceStatus.meta({ description: 'Stripe\'s status of the invoice.' }),
  payment_state: z.enum(['processing', 'overdue']).nullable().meta({
    description:
      'How the payment stands where `status` does not say it: `processing` while a debit is on its way, `overdue` while an amount is owed, ' +
      'which can stand beside `paid` after a debit was returned. `null`: `status` says it all.',
  }),
  overdue_from: isoDateTime().nullable().meta({
    description:
      'With `processing`, from when the amount counts as overdue if the debit fails; `null` where a failure makes nothing overdue, as for ' +
      'the debit of a change, and always `null` without `processing`.',
  }),
  created_at: isoDateTime().meta({ description: 'When Stripe created the invoice.' }),
  period_start: isoDateTime().meta({ description: 'The start of the time the invoice bills.' }),
  period_end: isoDateTime().meta({ description: 'The end of the time the invoice bills.' }),
  reason: invoiceReason.meta({ description: 'Why Stripe issued it, from its `billing_reason`; `other` for any value not named here.' }),
  description: z.string().min(1).meta({
    description:
      'What the invoice is for, as the invoice list shows it: the tier and its add-ons for a purchase or renewal, what changed for a ' +
      'change, the first line\'s text for a manual or other invoice.',
  }),
  plan: paidPlanId.nullable().meta({ description: 'The tier the invoice bills; `null` for a manual invoice.' }),
  add_ons: addOnQuantities.nullable().meta({ description: 'The add-ons on the subscription it bills; `null` for a manual invoice.' }),
  total_cents: z.number().int().meta({ description: 'The total, VAT included, in integer cents.' }),
  tax_cents: z.number().int().meta({ description: 'The VAT in it, in integer cents.' }),
  invoice_pdf: z.url().nullable().meta({ description: 'Stripe\'s invoice PDF; `null` on a draft.' }),
  hosted_invoice_url: z.url().nullable().meta({
    description: 'Stripe\'s hosted invoice page, where an open invoice is paid without a sign-in; `null` on a draft and for developers.',
  }),
}).strict().superRefine((value, ctx) => {
  if ((value.plan === null) !== (value.add_ons === null)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'A tier and its add-ons come together.' })
  if (value.payment_state === 'processing' && value.status !== 'open') ctx.addIssue({ code: 'custom', path: ['payment_state'], message: 'Only an open invoice has a debit on its way.' })
  if (value.overdue_from !== null && value.payment_state !== 'processing') ctx.addIssue({ code: 'custom', path: ['overdue_from'], message: 'overdue_from comes only with processing.' })
})
export type BillingInvoice = z.infer<typeof billingInvoice>

/** Who is billed, as Stripe's Checkout and portal stored it; read-only in the console (`Billed to`). */
export const billedTo = z.object({
  name: z.string().min(1).meta({ description: 'The company name.' }),
  city: z.string().min(1).nullable().meta({ description: 'The billing address\'s city.' }),
  country: countryCode.meta({ description: 'The billing address\'s country.' }),
  email: z.email().meta({ description: 'The invoice email: where Stripe sends invoices and receipts.' }),
  vat_id: z.string().min(1).nullable().meta({ description: 'The VAT ID or tax ID, as Stripe stored it; `null` without one.' }),
  vat_status: vatIdStatus.nullable().meta({ description: 'Stripe\'s VIES status of an EU VAT ID; `null` without one, or outside the EU.' }),
  tax_treatment: vatTreatment.meta({ description: 'How Stripe Tax taxes the invoices.' }),
}).strict()
export type BilledTo = z.infer<typeof billedTo>

/** A card's expiry, as Stripe stores it: `expires 08/28` in the console. */
export const cardExpiry = z.object({
  month: z.number().int().min(1).max(12).meta({ description: 'The month, 1 to 12.' }),
  year: z.number().int().min(2000).max(2100).meta({ description: 'The year, four digits.' }),
}).strict()
export type CardExpiry = z.infer<typeof cardExpiry>

/**
 * A banner of the billing page, with what its words need. Owners see the
 * actions (`Pay now`, `Change payment method`, `Correct the VAT ID`,
 * `Choose a tier`); developers one line without them. Every lock after an
 * end, and every end that leads to one, names `kept_until`, worked out by
 * the server. An overdue org has none here: what is owed and its stages are
 * `orgPlan.overdue`.
 */
export const billingBanner = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('locked_plan_ended').meta({
      description:
        'The org is locked because its tier ended (`lock.reason: plan_ended`): a cancellation, the VAT ID deadline or a contract\'s end. ' +
        'No invoice is open. Buying a tier lifts it.',
    }),
    plan: planId.meta({ description: 'The tier that ended.' }),
    ended_at: isoDateTime().meta({ description: 'When it ended and the org was locked.' }),
    kept_until: keptUntil.meta({ description: 'Until when everything is kept; exclusive, as `orgLock.kept_until`.' }),
  }).strict(),
  z.object({
    kind: z.literal('locked_trial_ended').meta({
      description: 'The org is locked because its trial ended without a tier (`lock.reason: trial_ended`). Buying a tier lifts it.',
    }),
    ended_at: isoDateTime().meta({ description: 'When the trial ended and the org was locked.' }),
    kept_until: keptUntil.meta({ description: 'Until when everything is kept; exclusive, as `orgLock.kept_until`.' }),
  }).strict(),
  z.object({
    kind: z.literal('vat_unconfirmed').meta({
      description:
        'VIES does not confirm the VAT ID, and the VAT check set the tier\'s end. This banner alone shows that end: it is not the ' +
        'owner\'s cancellation, so no `cancel_scheduled` and no `Keep Team`. A corrected and verified ID lifts it, not a click.',
    }),
    vat_id: z.string().min(1).meta({ description: 'The VAT ID VIES does not confirm.' }),
    plan: paidPlanId.meta({ description: 'The tier that ends unless the ID is corrected.' }),
    ends_at: isoDateTime().meta({ description: 'Correct it before this instant, or the tier ends then and the org is locked.' }),
    kept_until: keptUntil,
  }).strict(),
  z.object({
    kind: z.literal('cancel_scheduled').meta({
      description: 'The owner cancelled; the tier ends at the period\'s end and the org is locked (`Keep Team`). Never for an end the VAT check set.',
    }),
    plan: paidPlanId.meta({ description: 'The tier that ends.' }),
    ends_at: isoDateTime().meta({ description: 'When it ends.' }),
    kept_until: keptUntil,
  }).strict(),
  z.object({
    kind: z.literal('cycle_scheduled').meta({ description: 'Monthly from the paid year\'s end (`Keep yearly`).' }),
    cycle: z.literal('monthly').meta({ description: 'The billing period from then.' }),
    from: isoDateTime().meta({ description: 'When monthly billing starts.' }),
  }).strict(),
  z.object({
    kind: z.literal('plan_scheduled').meta({ description: 'Core from the paid period\'s end, with the add-ons the org has; Team runs until then.' }),
    plan: z.literal('core').meta({ description: 'The tier from then.' }),
    cycle: billingCycle.meta({ description: 'How Core is billed from then: monthly or yearly.' }),
    from: isoDateTime().meta({ description: 'When Core starts.' }),
  }).strict(),
  z.object({
    kind: z.literal('add_ons_scheduled').meta({ description: 'Fewer add-ons from the paid period\'s end; the ones paid for stay until then.' }),
    add_ons: addOnQuantities.meta({ description: 'The add-ons from then.' }),
    from: isoDateTime().meta({ description: 'When they change.' }),
  }).strict(),
  z.object({
    kind: z.literal('change_taken_back').meta({
      description:
        'A change applied when its SEPA debit was submitted, and the debit failed or was returned: the org runs again as before it, with the ' +
        'view\'s `plan`, `cycle` and `add_ons`. Nothing that runs is stopped, and nothing is deleted. Shows until the next change is paid, at most 30 days.',
    }),
    reason: z.enum(['debit_failed', 'debit_returned']).meta({
      description:
        '`debit_failed`: the debit never succeeded, and nothing is owed. `debit_returned`: it succeeded and was returned later; the days the ' +
        'change was in effect are owed (`orgPlan.overdue`, `locks: false`).',
    }),
    amount_cents: z.number().int().positive().meta({ description: 'The debit\'s amount, gross.' }),
    changed_at: isoDateTime().meta({ description: 'When the change was made.' }),
  }).strict(),
])
export type BillingBanner = z.infer<typeof billingBanner>

const invoicePreview = z.object({
  at: isoDateTime().meta({ description: 'When Stripe issues it.' }),
  amounts: billingAmounts.meta({ description: 'What it bills, from Stripe\'s preview of the next invoice.' }),
}).strict()

/** What an org owes, whether its tier runs or has ended: the invoice `orgPlan.overdue` names while it runs. */
export const billingOpenInvoice = z.object({
  amounts: billingAmounts.meta({ description: 'What is owed, with its VAT: the invoice, or after a debit was returned the part of it that is owed.' }),
  tax: taxLine.meta({ description: 'How it is taxed, and the rate.' }),
  hosted_invoice_url: z.url().nullable().meta({
    description: 'Stripe\'s page for the invoice, where it is paid without a sign-in (`Pay now`); `null` for developers, and where Stripe has none.',
  }),
}).strict()
export type BillingOpenInvoice = z.infer<typeof billingOpenInvoice>

/** A first purchase, on the trial or after a tier ended: the tier to offer. Advice, no refusal: the checkout refuses for seats and robots only. */
export const firstPurchase = z.object({
  smallest_plan: paidPlanId.nullable().meta({
    description:
      'The smallest tier that holds the apps, app users, app data and features in use. `null` where neither does, and with more than ' +
      `${SELF_SERVICE_ROBOTS_MAX} robots in use, which only Enterprise takes, by contract.`,
  }),
}).strict()
export type FirstPurchase = z.infer<typeof firstPurchase>

const billingViewShape = z.object({
  available: z.boolean().meta({ description: 'Whether this cloud sells through Stripe at all: `false` without a Stripe key.' }),
  plan: planId.meta({ description: 'The org\'s tier; `core` on the trial.' }),
  cycle: billingCycle.nullable().meta({ description: 'Monthly or yearly; `null` without a subscription.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons paid for: both `0` without a subscription.' }),
  robots_in_use: z.number().int().nonnegative().meta({ description: 'Robots registered.' }),
  add_ons_in_use: addOnQuantities.meta({
    description:
      'The seats and robots in use beyond the included ones, open invitations counted, on the trial, on a tier and after a lock: the fewest ' +
      'add-ons an order can have. Above what is sold too: then the order is Enterprise.',
  }),
  first_purchase: firstPurchase.nullable().meta({
    description:
      'The tier to offer where the org can buy one, for the first time or after a tier ended; `null` while a subscription runs, and where ' +
      'the org cannot buy at all (Enterprise, a tier by contract, or a lock that buying does not lift).',
  }),
  items: z.array(pricedSubscriptionItem).meta({
    description: 'The subscription\'s items, the base item first, each with its net price per billing period; `[]` without a subscription.',
  }),
  status: z.enum(['none', 'active', 'past_due', 'unpaid']).meta({
    description: '`none` without a subscription; otherwise Stripe\'s status as the plan sees it (`orgPlan.billing_status`).',
  }),
  cancel_at_period_end: z.boolean().meta({
    description:
      'Whether the owner cancelled, so the tier ends at `period_end` (`Keep Team`). An end the VAT check set is not this: it is `false` ' +
      'then, and the end shows only through the `vat_unconfirmed` banner.',
  }),
  period_end: isoDateTime().nullable().meta({ description: 'The current period\'s end; `null` without a subscription.' }),
  next_invoice: invoicePreview.nullable().meta({
    description:
      '`null` without a subscription, while the owner\'s cancellation is scheduled, and when Stripe\'s preview failed. While only the ' +
      'VAT check set the end, Stripe\'s preview as if kept: the invoice that comes if the VAT ID is corrected.',
  }),
  next_invoice_if_kept: invoicePreview.nullable().meta({
    description:
      'The invoice `Keep Team` would bring, for the resume dialog: Stripe\'s preview with `cancel_at_period_end: false`. Set only while ' +
      'the owner\'s cancellation is scheduled; `null` otherwise (an end the VAT check set included), and when Stripe\'s preview failed.',
  }),
  yearly_saving_net_cents: z.number().int().nonnegative().nullable().meta({
    description:
      'On a monthly subscription: what twelve months cost net less the same items billed yearly. `null` on a yearly one, without a ' +
      'subscription, and when Stripe\'s prices could not be read.',
  }),
  payment_method_label: paymentMethodLabel,
  payment_method_expiry: cardExpiry.nullable().meta({ description: 'The card\'s expiry, shown next to the label; `null` for a method without one.' }),
  billed_to: billedTo.nullable().meta({ description: 'Who is billed; `null` before the first purchase.' }),
  invoices: z.array(billingInvoice).max(24).meta({ description: 'Newest first, at most 24.' }),
  waiting_change_invoice: waitingChangeInvoice,
  open_invoice: billingOpenInvoice.nullable().meta({
    description: 'The invoice that is owed, also after the tier ended, when it has to be paid before another is bought; `null` when nothing is owed.',
  }),
  banners: z.array(billingBanner).meta({ description: 'What the page says above everything, most urgent first.' }),
}).strict()
type BillingViewShape = z.infer<typeof billingViewShape>

/** The subscription's side: cycle, period end, add-ons and items exist exactly while a subscription does. */
function checkBillingViewSubscription(value: BillingViewShape, ctx: z.RefinementCtx): void {
  const subscribed = value.status !== 'none'
  if (subscribed !== (value.cycle !== null)) ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A cycle exists exactly while a subscription does.' })
  if (subscribed !== (value.period_end !== null)) ctx.addIssue({ code: 'custom', path: ['period_end'], message: 'A period end exists exactly while a subscription does.' })
  if (!subscribed && !sameAddOns(value.add_ons, NO_ADD_ONS)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Add-ons exist only while a subscription does.' })
  if (!subscribed && value.items.length > 0) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Items exist only while a subscription does.' })
  if (subscribed) {
    const plan = paidPlanId.safeParse(value.plan)
    const expected = plan.success ? JSON.stringify(subscriptionItemsOf(plan.data, value.add_ons)) : null
    if (expected === null || JSON.stringify(value.items.map((i) => i.item)) !== expected) {
      ctx.addIssue({ code: 'custom', path: ['items'], message: 'The items are the tier\'s base item and its add-ons, in the order of subscriptionItemsOf.' })
    }
  }
  if (value.yearly_saving_net_cents !== null && value.cycle !== 'monthly') {
    ctx.addIssue({ code: 'custom', path: ['yearly_saving_net_cents'], message: 'The yearly saving belongs to a monthly subscription.' })
  }
  if (value.payment_method_expiry !== null && value.payment_method_label === null) {
    ctx.addIssue({ code: 'custom', path: ['payment_method_expiry'], message: 'An expiry belongs to a payment method.' })
  }
}

/** A first purchase exists only without a subscription, and no tier is offered for more robots than self-service sells. */
function checkFirstPurchase(value: BillingViewShape, ctx: z.RefinementCtx): void {
  if (value.first_purchase === null) return
  if (value.status !== 'none') ctx.addIssue({ code: 'custom', path: ['first_purchase'], message: 'A first purchase exists only without a subscription.' })
  const { smallest_plan: plan } = value.first_purchase
  if (plan !== null && !withinSelfService(plan, value.add_ons_in_use)) {
    ctx.addIssue({ code: 'custom', path: ['first_purchase', 'smallest_plan'], message: 'No tier holds more robots than self-service sells.' })
  }
}

const SCHEDULED_BANNERS: readonly BillingBanner['kind'][] = ['cancel_scheduled', 'cycle_scheduled', 'plan_scheduled', 'add_ons_scheduled']

/** What is scheduled, one change at most: a cancellation, with its banner and the invoice `Keep` would bring, or a change of tier, cycle or add-ons. */
function checkBillingViewSchedule(value: BillingViewShape, ctx: z.RefinementCtx): void {
  if (value.cancel_at_period_end && value.status === 'none') ctx.addIssue({ code: 'custom', path: ['cancel_at_period_end'], message: 'Only a subscription ends at its period\'s end.' })
  if (value.cancel_at_period_end && value.next_invoice !== null) ctx.addIssue({ code: 'custom', path: ['next_invoice'], message: 'An ending tier has no next invoice.' })
  if (!value.cancel_at_period_end && value.next_invoice_if_kept !== null) {
    ctx.addIssue({ code: 'custom', path: ['next_invoice_if_kept'], message: 'next_invoice_if_kept is set only while a cancellation is scheduled.' })
  }
  const kinds = value.banners.map((b) => b.kind)
  if (value.cancel_at_period_end !== kinds.includes('cancel_scheduled')) {
    ctx.addIssue({ code: 'custom', path: ['banners'], message: 'The cancel_scheduled banner shows exactly while a cancellation is scheduled.' })
  }
  if (kinds.filter((kind) => SCHEDULED_BANNERS.includes(kind)).length > 1) {
    ctx.addIssue({ code: 'custom', path: ['banners'], message: 'One change is scheduled at a time.' })
  }
  if (value.plan !== 'team' && kinds.includes('plan_scheduled')) {
    ctx.addIssue({ code: 'custom', path: ['banners'], message: 'Only Team moves to Core.' })
  }
}

/**
 * The banner of a smaller change: a subscription's, from its period's end, and
 * smaller than what runs now. An end the VAT check set can lie after the
 * period's end, so an order kept beside it may name an end that has passed:
 * the date is not checked then.
 */
function checkScheduledBanners(value: BillingViewShape, ctx: z.RefinementCtx): void {
  const refuse = (message: string) => ctx.addIssue({ code: 'custom', path: ['banners'], message })
  const vatEnd = value.banners.some((b) => b.kind === 'vat_unconfirmed')
  for (const b of value.banners) {
    if (b.kind !== 'cycle_scheduled' && b.kind !== 'plan_scheduled' && b.kind !== 'add_ons_scheduled') continue
    if (value.period_end === null) refuse('Only a subscription has a scheduled change.')
    else if (!vatEnd && Date.parse(b.from) !== Date.parse(value.period_end)) refuse('A scheduled change starts at the period\'s end.')
    if (b.kind === 'cycle_scheduled' && value.cycle !== 'yearly') refuse('Only a yearly subscription switches to monthly.')
    if (b.kind === 'add_ons_scheduled' && !onlyGrows(b.add_ons, value.add_ons)) refuse('Scheduled add-ons are fewer than the ones now.')
  }
}

/**
 * `GET /api/billing`: the Usage & billing page's tiles, invoices and banners.
 * Read by owners and developers; a developer gets no `hosted_invoice_url`
 * anywhere (invoices without `Pay`). Limits and usage come from
 * `GET /api/limits`, the tier's features and the trial from
 * `GET /api/org/plan`. When Stripe's invoice preview fails, the view still
 * answers, with `next_invoice`, `next_invoice_if_kept` and
 * `yearly_saving_net_cents` `null`.
 */
export const billingView = billingViewShape.superRefine((value, ctx) => {
  checkBillingViewSubscription(value, ctx)
  checkBillingViewSchedule(value, ctx)
  checkScheduledBanners(value, ctx)
  checkFirstPurchase(value, ctx)
})
export type BillingView = z.infer<typeof billingView>

/*
 * ---------------------------------------------------------------------------
 * Refusals the billing routes name in `409 target_state_conflict`.
 * ---------------------------------------------------------------------------
 */

/**
 * Why a billing request does not fit the org's state, nothing changed:
 * `subscription_exists` (a checkout while subscribed), `no_subscription` (a
 * change or cancel without one), `no_customer` (the portal before the first
 * purchase), `below_in_use` (fewer seats or robots than are in use: order
 * them or remove some first; after a lock only the order is left), `not_sold` (robots added past `SELF_SERVICE_ROBOTS_MAX` in the
 * organization: from there on it is Enterprise, by contract),
 * `unchanged` (the same add-ons, tier and cycle),
 * `preview_stale` (the proof expired, or the subscription changed since the
 * preview: preview again), `keep_required` (over the target tier's limits
 * without `keep`), `locked` (while the org is locked from day 30 of an
 * overdue payment or by Fleetless, or an operator's contract end is the end in force),
 * `payment_open` (a checkout, or a change that charges at once, while an invoice of
 * this organization is open and must be paid first; a change that waits for its
 * payment is no such invoice, nor is a first debit on its way),
 * `payment_in_progress` (a switch to yearly while the payment of the running
 * month is not in yet: its invoice is still a draft, or its debit is on its
 * way; there is nothing to pay, and the switch passes once the payment is in),
 * `cancel_scheduled` (an add-ons change or a second cancellation while the
 * owner's cancellation stands; resume first), `one_change_at_a_time` (Core
 * yearly → Team monthly; adding one add-on and removing
 * another; a change of tier or cycle with other add-ons than the organization
 * has; a change of tier, cycle or add-ons, adding some included, while
 * another change is scheduled: resume first. Only a cancellation always
 * passes: it takes the place of the scheduled change; and, with `open_from`,
 * whatever charges at once while a switch to yearly whose debit failed or was
 * returned is being undone), `not_scheduled` (resume with neither an
 * order for the period's end nor an end of the owner's own; an end the VAT
 * check set is neither) and `billed` (the operator's
 * `PATCH /api/admin/orgs/:id/plan` names `plan`, `currency` or
 * `period_ends_at` on an org with a Stripe subscription, which owns them).
 */
export const billingConflictRule = z.enum([
  'subscription_exists', 'no_subscription', 'no_customer', 'below_in_use', 'not_sold', 'unchanged', 'preview_stale', 'keep_required', 'locked',
  'payment_open', 'payment_in_progress', 'cancel_scheduled', 'one_change_at_a_time', 'not_scheduled', 'billed',
])
export type BillingConflictRule = z.infer<typeof billingConflictRule>

/** The `details` of a billing route's `409 target_state_conflict`. `limit` and `used` only with `below_in_use`, `open_from` only with `one_change_at_a_time`. */
export const billingConflictDetails = z.object({
  field: z.string().min(1).meta({ description: 'The request field the refusal is about (`add_ons`, `plan`, `keep`, `confirmation_proof`, …).' }),
  rule: billingConflictRule.meta({ description: 'Why.' }),
  limit: planLimitKey.extract(['seats', 'robots']).optional().meta({ description: 'The limit the change would put below what is in use, with `below_in_use`.' }),
  used: z.number().int().nonnegative().optional().meta({ description: 'What is in use of `limit`, with `below_in_use`.' }),
  open_from: z.iso.datetime().optional().meta({
    description: 'From when the change is possible again, where nothing the owner releases makes room for it: a switch to yearly whose debit failed or was returned is being undone, and until this billing date nothing that charges at once is taken.',
  }),
}).strict().superRefine((value, ctx) => {
  const below = value.rule === 'below_in_use'
  if (below !== (value.limit !== undefined) || below !== (value.used !== undefined)) {
    ctx.addIssue({ code: 'custom', path: ['limit'], message: 'limit and used come exactly with below_in_use.' })
  }
  if (value.open_from !== undefined && value.rule !== 'one_change_at_a_time') {
    ctx.addIssue({ code: 'custom', path: ['open_from'], message: 'open_from comes only with one_change_at_a_time.' })
  }
})
export type BillingConflictDetails = z.infer<typeof billingConflictDetails>
