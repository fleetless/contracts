// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import {
  ADD_ONS,
  PLANS,
  addOnId,
  addOnQuantities,
  addOnsAllowed,
  billingCycle,
  paidPlanId,
  planId,
  planLimitKey,
  type AddOnQuantities,
} from './plans.js'
import { planChangeKeep } from './org-plan.js'
import { legalDocumentReference } from './legal.js'
import { purchaseOperationKey } from './purchase-operation-key.js'
import { confirmationProof } from './confirmation-proof.js'
import { waitingChangeInvoice } from './billing-change-discard.js'
import { countryCode, vatTreatment, vatIdStatus, taxLine, formatEur, formatBillingDate, billingAmounts } from './billing-tax.js'
export { purchaseOperationKey } from './purchase-operation-key.js'
export { confirmationProof } from './confirmation-proof.js'
export type { ConfirmationProof } from './confirmation-proof.js'
export { billingCycle, type BillingCycle } from './plans.js'
export * from './billing-tax.js'

/**
 * Billing through Stripe (fleetless/fleetless#1355; tiers since
 * fleetless/fleetless#1494): one subscription per organization, made of a
 * base item (Core or Team, monthly or yearly) and, on Team, add-on items
 * with quantities (developer seats, robot packs of ten). Stripe computes
 * every amount, period, proration and tax (Stripe Tax); these shapes carry
 * what Stripe answered. The cloud computes no money of its own, so nothing
 * here prices a period.
 *
 * Money is integer euro cents throughout; `formatEur` is the one way the
 * console and the C.4 sentences write it.
 */

/*
 * ---------------------------------------------------------------------------
 * A subscription's items: one base item and, on Team, add-on items.
 * ---------------------------------------------------------------------------
 */

/**
 * One item of a subscription, an invoice or a preview line: the base item,
 * the tier's fee (always one), or an add-on with its quantity (seats one
 * each, robot packs ten robots each).
 */
export const subscriptionItem = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('base').meta({ description: 'The tier\'s base fee.' }),
    plan: paidPlanId.meta({ description: 'The tier: Core or Team.' }),
    quantity: z.literal(1).meta({ description: 'Always one.' }),
  }).strict(),
  z.object({
    kind: z.literal('add_on').meta({ description: 'An add-on, on Team only.' }),
    add_on: addOnId.meta({ description: '`seats` (one developer seat each) or `robot_packs` (ten robots each).' }),
    quantity: z.number().int().positive().meta({ description: 'How many: seats, or packs of ten robots.' }),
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

/** One line of a Stripe invoice preview: `Team, Dec 18 to Jan 2`, `10 more robots, Dec 18 to Jan 2`, or a credit. */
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
 * The C.4 declaration: one consent sentence and one button label per action
 * (fleetless/fleetless#1168, rebuilt on Stripe's amounts in
 * fleetless/fleetless#1355, on tiers and add-ons in fleetless/fleetless#1494).
 *
 * A display names what the button below it does. The sentence and the label
 * are built here from the display's own values, so the cloud that issues a
 * display and every client that renders one write the same words, and a
 * display whose words do not match its action and values does not parse.
 * The words are the console's billing page's.
 *
 * Provisional until 25.0.0: the sentences of the `C4-1494-*` ids follow the
 * tiers and add-ons and are replaced by their final words before the release.
 * ---------------------------------------------------------------------------
 */

/**
 * What the owner's one click does: `checkout` (buy Core or Team; Stripe's
 * Checkout shows the sentence as its terms consent and owns the button,
 * so a checkout has no `c4Display` of ours), `add_add_ons` and
 * `remove_add_ons` (Team's seats and robot packs), `change_plan` (Core ↔
 * Team), `change_cycle` (monthly → yearly now, yearly → monthly at the paid
 * year's end) or `cancel` (the tier ends at the period's end).
 */
export const C4_ACTIONS = ['checkout', 'add_add_ons', 'remove_add_ons', 'change_plan', 'change_cycle', 'cancel'] as const
export type C4Action = (typeof C4_ACTIONS)[number]
export const c4Action = z.enum(C4_ACTIONS)

/** The sentence of each action, by id, in the order of `C4_ACTIONS`. */
export const C4_TEXT_IDS = [
  'C4-1494-checkout', 'C4-1494-add-add-ons', 'C4-1494-remove-add-ons', 'C4-1494-change-plan', 'C4-1494-change-cycle', 'C4-1494-cancel',
] as const
export type C4TextId = (typeof C4_TEXT_IDS)[number]

/** The words of one decision display. */
export interface C4DeclarationText {
  text_id: C4TextId
  text: string
  action_label: string
}

/**
 * What a sentence is written from. `plan`: the tier ordered, or for `cancel`
 * the tier cancelled. `add_ons`: the add-ons after the click; `current_add_ons`
 * before it (the label of an add-ons change counts the difference). `cycle`:
 * the billing period after the click. `due_today_gross_cents`: charged now;
 * `period_gross_cents`: one full period after the change, VAT included.
 * `from`: the calendar date the period amount is first charged, or the
 * cancellation takes effect.
 */
export const c4Values = z.object({
  org: z.string().min(1).meta({ description: 'The organization\'s name, as the sentence writes it.' }),
  plan: paidPlanId.meta({ description: 'The tier ordered; the tier cancelled for `cancel`.' }),
  add_ons: addOnQuantities.meta({ description: 'Add-ons after the click.' }),
  current_add_ons: addOnQuantities.meta({ description: 'Add-ons before the click.' }),
  cycle: billingCycle.meta({ description: 'Monthly or yearly after the click.' }),
  due_today_gross_cents: z.number().int().nonnegative().meta({ description: 'Charged now, VAT included, in integer cents.' }),
  period_gross_cents: z.number().int().nonnegative().meta({ description: 'One full period after the change, VAT included, in integer cents.' }),
  from: z.iso.date().meta({ description: 'The calendar date the period amount is first charged, or the cancellation takes effect.' }),
}).strict()
export type C4Values = z.infer<typeof c4Values>

/**
 * What the checkout's sentence is written from: org, tier, add-ons and cycle
 * only. Stripe Tax computes the VAT from the address typed into Checkout, so
 * the cloud knows no gross amount when it creates the session.
 */
export const c4CheckoutValues = z.object({
  org: z.string().min(1).meta({ description: 'The organization\'s name, as the sentence writes it.' }),
  plan: paidPlanId.meta({ description: 'The tier bought: Core or Team.' }),
  add_ons: addOnQuantities.meta({ description: 'Add-ons bought with it; both `0` on Core.' }),
  cycle: billingCycle.meta({ description: 'Monthly or yearly.' }),
}).strict()
export type C4CheckoutValues = z.infer<typeof c4CheckoutValues>

/**
 * Stripe's own label of the Checkout button for this account (a German
 * account, § 312j BGB). The checkout's C.4 record names it.
 */
export const CHECKOUT_ACTION_LABEL = 'Subscribe with obligation to pay'

const robotsOf = (packs: number) => packs * ADD_ONS.robot_packs.per_unit

/** `2 developer seats and 10 robots`: what an add-ons change adds or removes. */
function addOnsCountPhrase(a: AddOnQuantities): string {
  const parts: string[] = []
  if (a.seats > 0) parts.push(a.seats === 1 ? '1 developer seat' : `${a.seats} developer seats`)
  if (a.robot_packs > 0) parts.push(`${robotsOf(a.robot_packs)} robots`)
  return parts.join(' and ')
}

/** `Team with 2 more developer seats and 10 more robots`, or the tier's name alone without add-ons. */
function orderPhrase(plan: z.infer<typeof paidPlanId>, a: AddOnQuantities): string {
  const parts: string[] = []
  if (a.seats > 0) parts.push(a.seats === 1 ? '1 more developer seat' : `${a.seats} more developer seats`)
  if (a.robot_packs > 0) parts.push(`${robotsOf(a.robot_packs)} more robots`)
  return parts.length === 0 ? PLANS[plan].name : `${PLANS[plan].name} with ${parts.join(' and ')}`
}

/** `after - before` per add-on when every one grows or stays, else `null`. */
function addOnsGrowth(before: AddOnQuantities, after: AddOnQuantities): AddOnQuantities | null {
  const d = { seats: after.seats - before.seats, robot_packs: after.robot_packs - before.robot_packs }
  return d.seats >= 0 && d.robot_packs >= 0 && d.seats + d.robot_packs > 0 ? d : null
}

/**
 * The consent sentence, the button label and the text id of `action`. Money
 * is `formatEur`, dates `formatBillingDate`. For `checkout` the sentence is
 * the terms consent Stripe's Checkout shows (`custom_text`), written from
 * `C4CheckoutValues`, and the label is Stripe's own button,
 * `CHECKOUT_ACTION_LABEL`; the amount stands above it on Stripe's page.
 * `change_cycle` is `Switch to yearly and pay …` (at once) or
 * `Switch to monthly at period end` (at the paid year's end). Throws when the
 * values cannot describe the action (an add-ons change that changes nothing,
 * or adds one add-on and removes another; add-ons on a tier that sells none).
 */
export function c4Declaration(action: 'checkout', v: C4CheckoutValues): C4DeclarationText
export function c4Declaration(action: Exclude<C4Action, 'checkout'>, v: C4Values): C4DeclarationText
export function c4Declaration(action: C4Action, values: C4Values | C4CheckoutValues): C4DeclarationText {
  const text_id = C4_TEXT_IDS[C4_ACTIONS.indexOf(action)]!
  const legal = 'agree to the Terms of Service and the Data Processing Agreement'
  const fail = (why: string): never => { throw new Error(`c4Declaration(${action}): ${why}`) }
  if (action === 'checkout') {
    const c = c4CheckoutValues.parse(values)
    if (!addOnsAllowed(c.plan, c.add_ons)) fail(`${c.plan} takes no add-ons`)
    return {
      text_id,
      text: `I order ${orderPhrase(c.plan, c.add_ons)} for ${c.org} as a business and ${legal}.`,
      action_label: CHECKOUT_ACTION_LABEL,
    }
  }
  const v = values as C4Values
  if (!addOnsAllowed(v.plan, v.add_ons)) fail(`${v.plan} takes no add-ons`)
  const plan = PLANS[v.plan].name
  const ordered = orderPhrase(v.plan, v.add_ons)
  const org = v.org
  const due = formatEur(v.due_today_gross_cents)
  const gross = formatEur(v.period_gross_cents)
  const from = formatBillingDate(v.from)
  const every = v.cycle === 'yearly' ? 'year' : 'month'
  const [label, rest] = ((): [string, string] => {
    switch (action) {
      case 'add_add_ons': {
        const added = addOnsGrowth(v.current_add_ons, v.add_ons) ?? fail('adds at least one add-on and removes none')
        return [
          `Add ${addOnsCountPhrase(added)} and pay ${due}`,
          `you order ${ordered} for ${org} as a business from today, ${legal}, and authorise Fleetless to charge ${due} now and ${gross} every ${every} from ${from} until you cancel or change the add-ons.`,
        ]
      }
      case 'remove_add_ons': {
        const removed = addOnsGrowth(v.add_ons, v.current_add_ons) ?? fail('removes at least one add-on and adds none')
        return [
          `Remove ${addOnsCountPhrase(removed)}`,
          `you order ${ordered} for ${org} as a business from today, ${legal}, and authorise Fleetless to charge ${gross} every ${every} from ${from}, less the credit for this period, until you cancel or change the add-ons.`,
        ]
      }
      case 'change_plan':
      case 'change_cycle': {
        if (action === 'change_cycle' && v.cycle === 'monthly') {
          return [
            'Switch to monthly at period end',
            `you order ${ordered}, billed every month, for ${org} as a business from ${from}, ${legal}, and authorise Fleetless to charge ${gross} every month from ${from} until you cancel or change the plan or the add-ons.`,
          ]
        }
        const paying = v.due_today_gross_cents > 0
        const label = action === 'change_cycle'
          ? (paying ? `Switch to yearly and pay ${due}` : 'Switch to yearly')
          : (paying ? `Switch to ${plan} and pay ${due}` : `Switch to ${plan}`)
        return [
          label,
          `you order ${ordered}, billed every ${every}, for ${org} as a business from today, ${legal}, and authorise Fleetless to charge ${paying ? `${due} now and ` : ''}${gross} every ${every} from ${from}${paying ? '' : ', less the credit for this period'}, until you cancel or change the plan or the add-ons.`,
        ]
      }
      case 'cancel':
        return [
          'Cancel at period end',
          `you cancel ${plan} for ${org} at the end of the current period, and nothing more is charged.`,
        ]
    }
  })()
  return { text_id, text: `By selecting “${label}”, ${rest}`, action_label: label }
}

const utcInstant = isoDateTime().regex(/Z$/)

/** The sentence, its button and the legal texts it names, as a display shows them. */
export const c4DeclarationShape = z.object({
  text_id: z.enum(C4_TEXT_IDS).meta({ description: 'The sentence this display shows, one per action.' }),
  text: z.string().min(1).meta({ description: 'The consent sentence shown directly above the button, naming the button.' }),
  action_label: z.string().min(1).meta({ description: 'The label of the one button that confirms this decision.' }),
  terms: legalDocumentReference.meta({ description: 'The Terms of Service version the sentence names.' }),
  dpa: legalDocumentReference.meta({ description: 'The Data Processing Agreement version the sentence names.' }),
}).strict().superRefine((value, ctx) => {
  if (value.terms.url === value.dpa.url) ctx.addIssue({ code: 'custom', path: ['dpa'], message: 'Terms and DPA require separate version URLs.' })
})

/**
 * **A C.4 display**: what the owner sees above the one button
 * of an add-ons change, a tier or cycle change, or a cancellation, and the
 * proof that the click confirms it. Show
 * `declaration.text` directly above one button labelled
 * `declaration.action_label`; that click sends `confirmation_proof` with the
 * same `operation_key`. The declaration must be `c4Declaration(action,
 * values)`, word for word, or the display does not parse.
 */
export const c4Display = z.object({
  decision_id: z.uuid().meta({ description: 'The decision this display belongs to.' }),
  operation_key: purchaseOperationKey,
  action: c4Action.meta({ description: 'What the button does.' }),
  values: c4Values.meta({ description: 'What the sentence is written from.' }),
  declaration: c4DeclarationShape.meta({ description: 'The sentence, the button label and the legal texts.' }),
  confirmation_proof: confirmationProof,
  expires_at: utcInstant.meta({ description: 'After this instant the proof is refused; preview again.' }),
}).strict().superRefine((value, ctx) => {
  if (value.action === 'checkout') {
    ctx.addIssue({ code: 'custom', path: ['action'], message: 'A checkout has no display of ours: Stripe\'s Checkout shows its consent.' })
    return
  }
  let expected: C4DeclarationText
  try {
    expected = c4Declaration(value.action, c4Values.parse(value.values))
  } catch (error) {
    ctx.addIssue({ code: 'custom', path: ['values'], message: (error as Error).message })
    return
  }
  const d = value.declaration
  if (d.text_id !== expected.text_id || d.text !== expected.text || d.action_label !== expected.action_label) {
    ctx.addIssue({ code: 'custom', path: ['declaration'], message: 'The declaration must be c4Declaration(action, values), word for word.' })
  }
})
export type C4Display = z.infer<typeof c4Display>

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
  add_ons: addOnQuantities.meta({ description: 'The add-ons bought with it: Team only, both `0` on Core.' }),
  operation_key: purchaseOperationKey,
}).strict().superRefine((value, ctx) => {
  if (!addOnsAllowed(value.plan, value.add_ons)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only Team takes add-ons.' })
})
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
  add_ons: addOnQuantities.meta({ description: 'The add-ons after the change: more, or fewer, not both in one change; never below what is in use.' }),
  operation_key: purchaseOperationKey,
}).strict()
export type AddOnsPreviewRequest = z.infer<typeof addOnsPreviewRequest>

/** Unix seconds, as Stripe takes `proration_date`. */
const prorationDate = z.number().int().positive().meta({
  description: 'Stripe\'s proration date, in Unix seconds. Send it back unchanged so the change charges what the preview showed.',
})

const paymentMethodLabel = z.string().min(1).nullable().meta({
  description: 'The Customer\'s default payment method as the console names it (`Visa •••• 4242`, `SEPA •••• 3000`); `null` when Stripe has none.',
})

/**
 * What an add-ons change costs, from Stripe's invoice preview
 * (`invoices.createPreview` with the new quantities and `proration_date`):
 * `due_today` for more (`always_invoice`), nothing today for fewer
 * (`create_prorations`, the credit is on `next_invoice`), and the recurring
 * amount after it. One direction per change. Carries the C.4 display of
 * `add_add_ons` or `remove_add_ons`.
 */
export const addOnsPreviewResponse = z.object({
  plan: paidPlanId.meta({ description: 'The org\'s tier: Team, the one that takes add-ons.' }),
  cycle: billingCycle.meta({ description: 'The org\'s billing period.' }),
  current_add_ons: addOnQuantities.meta({ description: 'Add-ons paid for now.' }),
  add_ons: addOnQuantities.meta({ description: 'Add-ons paid for after the change.' }),
  proration_date: prorationDate,
  due_today: billingDue.meta({ description: 'Charged at once: the prorated rest of the period for what is added. Zero for fewer.' }),
  monthly: billingAmounts.meta({
    description: 'The recurring amount after the change, per billing period: a month, or a year on a yearly subscription (`cycle`).',
  }),
  next_invoice: billingDue.safeExtend({
    at: isoDateTime().meta({ description: 'When Stripe issues the next invoice: the current period\'s end.' }),
  }).meta({ description: 'The next invoice after the change, with the credit of fewer add-ons on it.' }),
  tax: taxLine,
  payment_method_label: paymentMethodLabel,
  display: c4Display.meta({ description: 'The C.4 display of `add_add_ons` or `remove_add_ons`.' }),
}).strict().superRefine((value, ctx) => {
  if (!addOnsAllowed(value.plan, value.add_ons) || !addOnsAllowed(value.plan, value.current_add_ons)) {
    ctx.addIssue({ code: 'custom', path: ['plan'], message: 'Only Team takes add-ons.' })
  }
  const adding = addOnsGrowth(value.current_add_ons, value.add_ons) !== null
  const removing = addOnsGrowth(value.add_ons, value.current_add_ons) !== null
  if (!adding && !removing) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'A preview adds add-ons or removes them, one direction at a time.' })
  const expected = adding ? 'add_add_ons' : 'remove_add_ons'
  if (value.display.action !== expected) ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: `This change is ${expected}.` })
  if (removing && value.due_today.gross_cents !== 0) {
    ctx.addIssue({ code: 'custom', path: ['due_today'], message: 'Fewer add-ons charge nothing today.' })
  }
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
  proration_date: prorationDate,
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
}).strict()
export type AddOnsChangeRequest = z.infer<typeof addOnsChangeRequest>

const appliedResult = z.object({
  state: z.literal('applied').meta({ description: 'Stripe applied the change and, where one was due, the charge succeeded. The webhook moves the org.' }),
}).strict()
const actionRequiredResult = z.object({
  state: z.literal('action_required').meta({ description: 'The bank wants a confirmation (3-D Secure), or Stripe.js shows a decline. Nothing is applied until it succeeds; when it does not, the console discards the change (`POST /api/billing/change/discard`).' }),
  client_secret: z.string().min(1).meta({ description: 'The payment\'s client secret, for Stripe.js `handleNextAction`.' }),
  publishable_key: stripePublishableKey,
  hosted_invoice_url: z.url().meta({ description: 'Stripe\'s hosted page of the open invoice, where the payment can be finished as well.' }),
}).strict()
const failedResult = z.object({
  state: z.literal('failed').meta({ description: 'The charge failed (`pending_if_incomplete`): nothing changed. The change waits until the console discards it (`POST /api/billing/change/discard`), a new change replaces it, or the cloud discards it after an hour.' }),
  hosted_invoice_url: z.url().nullable().meta({ description: 'Stripe\'s hosted page of the invoice, to pay it another way; `null` when Stripe voided it.' }),
  decline_message: z.string().min(1).nullable().meta({ description: 'Stripe\'s reason, for the dialog (`The bank declined it.`); `null` when Stripe gave none.' }),
}).strict()

/**
 * What Stripe answered to a change that may charge (`payment_behavior:
 * pending_if_incomplete`). Requests write no plan state themselves: the
 * webhook does, so `applied` carries no plan.
 */
export const addOnsChangeResponse = z.discriminatedUnion('state', [appliedResult, actionRequiredResult, failedResult])
export type AddOnsChangeResponse = z.infer<typeof addOnsChangeResponse>

/*
 * ---------------------------------------------------------------------------
 * Tier and cycle: preview and change.
 * ---------------------------------------------------------------------------
 */

/**
 * `POST /api/billing/plan/preview`: the tier, cycle and add-ons after the
 * change. A cycle change keeps the add-ons; a move to Core drops them. `keep`
 * is choose-what-stays for Team → Core over Core's limits.
 */
export const planPreviewRequest = z.object({
  plan: paidPlanId.meta({ description: 'The tier after the change.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons after the change: both `0` on Core; on a cycle change, the ones the org has.' }),
  operation_key: purchaseOperationKey,
  keep: planChangeKeep.nullable().optional().meta({
    description: 'What stays when the org is over the target tier\'s limits (`over_limit`). Omitted or `null` when it fits.',
  }),
}).strict().superRefine((value, ctx) => {
  if (!addOnsAllowed(value.plan, value.add_ons)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only Team takes add-ons.' })
})
export type PlanPreviewRequest = z.infer<typeof planPreviewRequest>

/** What a move from Team to Core turns off at once, with counts for the dialog. */
export const planTurnsOff = z.object({
  deploy_tokens: z.number().int().nonnegative().meta({ description: 'Deploy tokens revoked. They do not come back with a later move to Team.' }),
  oidc_apps: z.number().int().nonnegative().meta({ description: 'Apps whose sign-in with an identity provider stops.' }),
  logo_apps: z.number().int().nonnegative().meta({ description: 'Apps whose logo on hosted pages stops.' }),
  history_days_after: z.number().int().positive().meta({ description: 'Days of history and audit log kept after it; older history is deleted.' }),
}).strict()
export type PlanTurnsOff = z.infer<typeof planTurnsOff>

const overLimit = z.array(planLimitKey.exclude(['history_days', 'asset_bytes_per_robot', 'live_video_ms_per_month'])).meta({
  description:
    'The limits of the target tier the org uses more of now: choose what stays (`keep`) before the change. `[]` when it fits. Live video ' +
    'only warns and is never listed.',
})

const planPreviewShape = z.object({
  current_plan: paidPlanId.meta({ description: 'The tier now.' }),
  current_cycle: billingCycle.meta({ description: 'The billing period now.' }),
  current_add_ons: addOnQuantities.meta({ description: 'The add-ons now.' }),
  plan: paidPlanId.meta({ description: 'The tier after the change.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons after the change.' }),
  effective: z.enum(['now', 'period_end']).meta({ description: '`now`, or `period_end` for yearly → monthly.' }),
  effective_at: isoDateTime().meta({ description: 'When the change takes effect.' }),
  proration_date: prorationDate.nullable().meta({ description: 'Stripe\'s proration date in Unix seconds; `null` for a change at the period\'s end.' }),
  due_today: billingDue.meta({ description: 'Charged at once: the prorated difference of a move up. Zero for a move down or a change at the period\'s end.' }),
  monthly: billingAmounts.meta({ description: 'The recurring amount after the change, per billing period of `cycle`.' }),
  next_invoice: billingDue.safeExtend({
    at: isoDateTime().meta({ description: 'When Stripe issues the next invoice.' }),
  }).meta({ description: 'The next invoice after the change, with the credit of a move down on it.' }),
  tax: taxLine,
  payment_method_label: paymentMethodLabel,
  yearly_saving_net_cents: z.number().int().nonnegative().nullable().meta({
    description: 'For monthly → yearly: twelve months less the yearly price, net, with these add-ons. `null` otherwise.',
  }),
  turns_off: planTurnsOff.nullable().meta({ description: 'What a move from Team to Core turns off at once; `null` for every other change.' }),
  over_limit: overLimit,
  display: c4Display.meta({ description: 'The C.4 display of `change_plan` or `change_cycle`.' }),
}).strict()
type PlanPreviewShape = z.infer<typeof planPreviewShape>

/** What changes and when: one change per preview, and yearly → monthly at the period's end. */
function checkPlanPreviewChange(value: PlanPreviewShape, ctx: z.RefinementCtx): void {
  const samePlan = value.plan === value.current_plan
  if (samePlan && value.cycle === value.current_cycle) ctx.addIssue({ code: 'custom', path: ['plan'], message: 'A preview changes the tier or the cycle.' })
  if (samePlan && !sameAddOns(value.add_ons, value.current_add_ons)) {
    ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'A cycle change keeps the add-ons: a change of add-ons is its own preview.' })
  }
  const action = samePlan ? 'change_cycle' : 'change_plan'
  if (value.display.action !== action) ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: `This change is ${action}.` })
  const later = value.cycle === 'monthly' && value.current_cycle === 'yearly'
  if (later && !samePlan) ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A tier change and yearly → monthly are two changes: one_change_at_a_time.' })
  if ((value.effective === 'period_end') !== later) ctx.addIssue({ code: 'custom', path: ['effective'], message: 'Only yearly → monthly waits for the period\'s end.' })
  if ((value.proration_date === null) !== later) ctx.addIssue({ code: 'custom', path: ['proration_date'], message: 'A change at the period\'s end has no proration date.' })
  if (later && value.due_today.gross_cents !== 0) ctx.addIssue({ code: 'custom', path: ['due_today'], message: 'A change at the period\'s end charges nothing today.' })
}

/** What the preview names: add-ons only on Team, what Team → Core turns off, the yearly saving, and the display's values. */
function checkPlanPreviewNames(value: PlanPreviewShape, ctx: z.RefinementCtx): void {
  if (!addOnsAllowed(value.plan, value.add_ons) || !addOnsAllowed(value.current_plan, value.current_add_ons)) {
    ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only Team takes add-ons.' })
  }
  if ((value.turns_off !== null) !== (value.current_plan === 'team' && value.plan === 'core')) {
    ctx.addIssue({ code: 'custom', path: ['turns_off'], message: 'turns_off is set exactly for Team → Core.' })
  }
  if ((value.yearly_saving_net_cents !== null) !== (value.current_cycle === 'monthly' && value.cycle === 'yearly')) {
    ctx.addIssue({ code: 'custom', path: ['yearly_saving_net_cents'], message: 'The yearly saving is set exactly for monthly → yearly.' })
  }
  const v = value.display.values
  if (v.plan !== value.plan || v.cycle !== value.cycle || !sameAddOns(v.add_ons, value.add_ons) || !sameAddOns(v.current_add_ons, value.current_add_ons)
    || v.due_today_gross_cents !== value.due_today.gross_cents || v.period_gross_cents !== value.monthly.gross_cents) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values'], message: 'The display names the tier, cycle, add-ons and amounts of this preview.' })
  }
}

/**
 * What a tier or cycle change costs and turns off. `effective: now` for
 * Core ↔ Team and monthly → yearly (charged now with `always_invoice`, or
 * credited on the next invoice with `create_prorations`); `period_end` for
 * yearly → monthly, which waits for the paid year's end (a subscription
 * schedule), charges nothing and has no `proration_date`. One change per
 * request: a tier change together with yearly → monthly is refused
 * (`one_change_at_a_time`), so Core → Team always applies at once; a change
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
  proration_date: prorationDate.nullable().meta({ description: 'The preview\'s `proration_date`; `null` for yearly → monthly.' }),
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
  keep: planChangeKeep.nullable().optional().meta({ description: 'The previewed `keep`; required when the preview listed `over_limit`.' }),
}).strict()
export type PlanChangeConfirmRequest = z.infer<typeof planChangeConfirmRequest>

/**
 * What Stripe answered to a tier or cycle change: as an add-ons change, plus
 * `scheduled` for yearly → monthly, which a subscription schedule applies at
 * the paid year's end.
 */
export const planChangeConfirmResponse = z.discriminatedUnion('state', [
  appliedResult,
  z.object({
    state: z.literal('scheduled').meta({ description: 'Stripe scheduled the change for `effective_at`. Nothing is charged now.' }),
    effective_at: isoDateTime().meta({ description: 'When the change takes effect: the paid year\'s end.' }),
  }).strict(),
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
 * `POST /api/billing/resume`: releases the change that is scheduled, a
 * cancellation (`Keep Team`) or the switch to monthly (`Keep yearly`). One
 * change is scheduled at a time. No consent sentence: nothing new is ordered.
 */
export const billingResumeRequest = z.object({
  operation_key: purchaseOperationKey,
}).strict()
export type BillingResumeRequest = z.infer<typeof billingResumeRequest>

/** A change that waits for the period's end: a cancellation, or the switch from yearly to monthly. */
export const scheduledChange = z.enum(['cancellation', 'switch_to_monthly'])
export type ScheduledChange = z.infer<typeof scheduledChange>

/** What `POST /api/billing/resume` released; the tier and cycle continue as they are. */
export const billingResumeResponse = z.object({
  released: scheduledChange.meta({
    description: '`cancellation`: the tier continues past the period\'s end. `switch_to_monthly`: the subscription stays yearly.',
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

/** `POST /api/billing/robots/request`: a developer at a limit asks the owners, by mail, once a day per org. */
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
  if (value.plan !== null && value.add_ons !== null && !addOnsAllowed(value.plan, value.add_ons)) {
    ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only Team takes add-ons.' })
  }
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
 * `Choose a tier`); developers one line without them. The past-due strip
 * shows on every console page for owners. Every lock and every end that
 * leads to one names `kept_until`, worked out by the server.
 */
export const billingBanner = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('past_due').meta({ description: 'A payment failed; Stripe retries.' }),
    invoice_number: z.string().min(1).meta({ description: 'The open invoice.' }),
    amount_cents: z.number().int().positive().meta({ description: 'What is open, VAT included.' }),
    failed_at: isoDateTime().meta({ description: 'When the payment failed.' }),
    next_retry_at: isoDateTime().nullable().meta({ description: 'Stripe\'s next try; `null` when it tries no more.' }),
    lock_at: isoDateTime().meta({ description: 'When the org is locked if the invoice is still open.' }),
    kept_until: keptUntil.meta({ description: 'Until when everything is kept if the org is locked at `lock_at`; exclusive, as `orgLock.kept_until`.' }),
    hosted_invoice_url: z.url().nullable().meta({ description: '`Pay now`; `null` for developers.' }),
  }).strict(),
  z.object({
    kind: z.literal('locked').meta({ description: 'The org is locked for an unpaid invoice (`lock.reason: payment`). Paying lifts it.' }),
    invoice_number: z.string().min(1).meta({ description: 'The open invoice.' }),
    amount_cents: z.number().int().positive().meta({ description: 'What is open, VAT included.' }),
    open_since: isoDateTime().meta({ description: 'Since when it is open: when the payment failed.' }),
    retried_from: isoDateTime().nullable().meta({ description: 'Stripe\'s first retry; `null` when it did not retry.' }),
    locked_at: isoDateTime().meta({ description: 'When the org was locked; Stripe\'s retries ended then.' }),
    kept_until: keptUntil.meta({ description: 'Until when everything is kept; exclusive, as `orgLock.kept_until`.' }),
    hosted_invoice_url: z.url().nullable().meta({ description: '`Pay`; `null` for developers.' }),
  }).strict(),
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
])
export type BillingBanner = z.infer<typeof billingBanner>

const invoicePreview = z.object({
  at: isoDateTime().meta({ description: 'When Stripe issues it.' }),
  amounts: billingAmounts.meta({ description: 'What it bills, from Stripe\'s preview of the next invoice.' }),
}).strict()

const billingViewShape = z.object({
  available: z.boolean().meta({ description: 'Whether this cloud sells through Stripe at all: `false` without a Stripe key.' }),
  plan: planId.meta({ description: 'The org\'s tier; `core` on the trial.' }),
  cycle: billingCycle.nullable().meta({ description: 'Monthly or yearly; `null` without a subscription.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons paid for: both `0` on every tier but Team.' }),
  robots_in_use: z.number().int().nonnegative().meta({ description: 'Robots registered.' }),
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
  banners: z.array(billingBanner).meta({ description: 'What the page says above everything, most urgent first.' }),
}).strict()
type BillingViewShape = z.infer<typeof billingViewShape>

/** The subscription's side: cycle, period end, add-ons and items exist exactly while a subscription does. */
function checkBillingViewSubscription(value: BillingViewShape, ctx: z.RefinementCtx): void {
  const subscribed = value.status !== 'none'
  if (subscribed !== (value.cycle !== null)) ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A cycle exists exactly while a subscription does.' })
  if (subscribed !== (value.period_end !== null)) ctx.addIssue({ code: 'custom', path: ['period_end'], message: 'A period end exists exactly while a subscription does.' })
  if (!addOnsAllowed(value.plan, value.add_ons)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only Team takes add-ons.' })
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

/** What is scheduled: a cancellation, with its banner and the invoice `Keep` would bring, or the switch to monthly. */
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
  if (value.cancel_at_period_end && kinds.includes('cycle_scheduled')) {
    ctx.addIssue({ code: 'custom', path: ['banners'], message: 'One change is scheduled at a time: a cancellation or the switch to monthly.' })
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
 * purchase), `below_in_use` (fewer seats or robots than are in use; remove
 * some first), `not_sold` (add-ons on a tier that takes none),
 * `unchanged` (the same add-ons, tier and cycle),
 * `preview_stale` (the proof expired, or the subscription changed since the
 * preview: preview again), `keep_required` (over the target tier's limits
 * without `keep`), `locked` (while the org is locked for an unpaid invoice
 * or by Fleetless, or an operator's contract end is the end in force),
 * `cancel_scheduled` (an add-ons change or a second cancellation while the
 * owner's cancellation stands; resume first), `one_change_at_a_time` (a tier
 * change together with yearly → monthly; adding one add-on and removing
 * another; a tier or cycle change while the owner's cancellation, the switch
 * to monthly or a choice of what stays is scheduled; a cancellation while the
 * switch to monthly is scheduled; resume first. Add-ons may change while the
 * switch is scheduled), `not_scheduled` (resume with nothing of the owner's
 * scheduled, an end the VAT check set included) and `billed` (the operator's
 * `PATCH /api/admin/orgs/:id/plan` names `plan`, `currency` or
 * `period_ends_at` on an org with a Stripe subscription, which owns them).
 */
export const billingConflictRule = z.enum([
  'subscription_exists', 'no_subscription', 'no_customer', 'below_in_use', 'not_sold', 'unchanged', 'preview_stale', 'keep_required', 'locked',
  'cancel_scheduled', 'one_change_at_a_time', 'not_scheduled', 'billed',
])
export type BillingConflictRule = z.infer<typeof billingConflictRule>

/** The `details` of a billing route's `409 target_state_conflict`. `limit` and `used` only with `below_in_use`. */
export const billingConflictDetails = z.object({
  field: z.string().min(1).meta({ description: 'The request field the refusal is about (`add_ons`, `plan`, `keep`, `confirmation_proof`, …).' }),
  rule: billingConflictRule.meta({ description: 'Why.' }),
  limit: planLimitKey.extract(['seats', 'robots']).optional().meta({ description: 'The limit the change would put below what is in use, with `below_in_use`.' }),
  used: z.number().int().nonnegative().optional().meta({ description: 'What is in use of `limit`, with `below_in_use`.' }),
}).strict().superRefine((value, ctx) => {
  const below = value.rule === 'below_in_use'
  if (below !== (value.limit !== undefined) || below !== (value.used !== undefined)) {
    ctx.addIssue({ code: 'custom', path: ['limit'], message: 'limit and used come exactly with below_in_use.' })
  }
})
export type BillingConflictDetails = z.infer<typeof billingConflictDetails>
