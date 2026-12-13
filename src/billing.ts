// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import {
  PLANS,
  PLAN_ROBOTS_MAX,
  billingCycle,
  paidPlanId,
  planChangeKeep,
  planId,
  planLimitKey,
  planLimits,
  planRobots,
} from './plans.js'
import { legalDocumentReference } from './legal.js'
import { purchaseOperationKey } from './purchase-operation-key.js'
import { confirmationProof } from './confirmation-proof.js'
import { waitingChangeInvoice } from './billing-change-discard.js'
export { purchaseOperationKey } from './purchase-operation-key.js'
export { confirmationProof } from './confirmation-proof.js'
export type { ConfirmationProof } from './confirmation-proof.js'
export { billingCycle, type BillingCycle } from './plans.js'

/**
 * Billing through Stripe (fleetless/fleetless#1355): one subscription per
 * organization, one item, `quantity` = robots paid for, its Price one of four
 * (Plus or Pro, monthly or yearly). Stripe computes every amount, period,
 * proration and tax (Stripe Tax); these shapes carry what Stripe answered.
 * The cloud computes no money of its own, so nothing here prices a period.
 *
 * Money is integer euro cents throughout; `formatEur` is the one way the
 * console and the C.4 sentences write it.
 */

/*
 * ---------------------------------------------------------------------------
 * Countries and VAT. Stripe Tax applies the tax from the billing
 * address and the tax ID, registered in Germany only; the cloud sets only the
 * invoice footer and checks Stripe's result against `expectedTax`.
 * ---------------------------------------------------------------------------
 */

/** ISO 3166-1 alpha-2, upper case. Greece is `GR` here; VIES calls it `EL`. */
export const countryCode = z.string().regex(/^[A-Z]{2}$/)

/** The 27 EU member states, as the billing country. Greece is `GR`. */
export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
] as const

/** The seller: Dehne Robotik GmbH. */
export const SELLER_COUNTRY = 'DE'

/** Germany's VAT rate, in whole percent. */
export const DE_VAT_RATE_PERCENT = 19

/** Whether `country` is one of the 27 EU member states. */
export function isEuCountry(country: string): boolean {
  return (EU_COUNTRIES as readonly string[]).includes(country)
}

/**
 * How an invoice is taxed: `de_standard` (19 % German VAT: Germany,
 * and an EU company without a VAT ID), `reverse_charge` (0 %, an EU company
 * outside Germany with a VAT ID) or `outside_eu` (0 %, not registered there).
 */
export const vatTreatment = z.enum(['de_standard', 'reverse_charge', 'outside_eu'])
export type VatTreatment = z.infer<typeof vatTreatment>

/**
 * Stripe's VIES check of an EU VAT ID (`tax_id.verification.status`):
 * `pending` until VIES answers, `verified`, `unverified` (VIES does not
 * confirm it) or `unavailable` (VIES did not answer; Stripe retries,
 * and after 24 h the operator checks by hand).
 */
export const vatIdStatus = z.enum(['pending', 'verified', 'unverified', 'unavailable'])
export type VatIdStatus = z.infer<typeof vatIdStatus>

/** The tax Stripe Tax is expected to apply. */
export interface ExpectedTax {
  treatment: VatTreatment
  rate_percent: number
}

/**
 * What this cloud expects Stripe Tax to apply for a billing country and
 * whether the Customer has a VAT ID. An EU company outside Germany with a
 * VAT ID gets the reverse charge whatever VIES says — Stripe Tax decides on
 * the format alone; an `unverified` ID is handled separately (the plan ends
 * at the period's end unless corrected), not by the tax.
 */
export function expectedTax(input: { country: string; has_vat_id: boolean }): ExpectedTax {
  const { country, has_vat_id } = input
  if (country === SELLER_COUNTRY) return { treatment: 'de_standard', rate_percent: DE_VAT_RATE_PERCENT }
  if (!isEuCountry(country)) return { treatment: 'outside_eu', rate_percent: 0 }
  return has_vat_id ? { treatment: 'reverse_charge', rate_percent: 0 } : { treatment: 'de_standard', rate_percent: DE_VAT_RATE_PERCENT }
}

/** The Customer's invoice footer for the reverse charge. */
export const REVERSE_CHARGE_FOOTER = 'Reverse charge: the recipient owes the VAT (Steuerschuldnerschaft des Leistungsempfängers).'

/**
 * The invoice footer the cloud sets on the Customer; `null` where
 * the account's default footer stands alone (`de_standard`). Outside the EU
 * the footer names the recipient's tax ID when it has one.
 */
export function invoiceFooterFor(treatment: VatTreatment, taxId: string | null): string | null {
  if (treatment === 'de_standard') return null
  if (treatment === 'reverse_charge') return REVERSE_CHARGE_FOOTER
  const base = 'Not taxable in Germany: the place of supply is outside Germany (§ 3a (2) UStG).'
  const id = taxId?.trim()
  return id ? `${base} Tax ID of the recipient: ${id}.` : base
}

/** The tax line of a preview: `VAT 19 % (Germany)` and its kind. */
export const taxLine = z.object({
  treatment: vatTreatment.meta({ description: 'How Stripe Tax taxes this org\'s invoices.' }),
  rate_percent: z.number().min(0).max(100).meta({ description: 'The rate Stripe Tax applied, in percent.' }),
}).strict()
export type TaxLine = z.infer<typeof taxLine>

/*
 * ---------------------------------------------------------------------------
 * Money and dates as the console writes them.
 * ---------------------------------------------------------------------------
 */

/**
 * Euro cents the way the console writes money: `de-DE` digits, whole euros
 * without `,00`, a plain space before the sign — `34,51 €`, `29 €`,
 * `1.234,56 €`. Throws for anything but a safe integer.
 */
export function formatEur(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error(`formatEur: ${cents} is not a whole number of cents`)
  const abs = Math.abs(cents)
  const euros = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const rest = abs % 100
  return `${cents < 0 ? '-' : ''}${euros}${rest === 0 ? '' : `,${String(rest).padStart(2, '0')}`} €`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

/** A calendar date (`2027-01-02`) the way the console writes it: `Jan 2, 2027`. Throws for anything else. */
export function formatBillingDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined
  if (!m || !month || Number(m[3]) < 1 || Number(m[3]) > 31) throw new Error(`formatBillingDate: ${isoDate} is not a calendar date`)
  return `${month} ${Number(m[3])}, ${m[1]}`
}

/** Net, VAT and gross in signed integer cents; `gross_cents` is always `net_cents + vat_cents`. */
export const billingAmounts = z.object({
  net_cents: z.number().int().meta({ description: 'Excluding VAT, in integer cents. Negative only for a credit.' }),
  vat_cents: z.number().int().meta({ description: 'VAT, in integer cents, as Stripe Tax computed it.' }),
  gross_cents: z.number().int().meta({ description: 'Net plus VAT, in integer cents.' }),
}).strict().superRefine((value, ctx) => {
  if (value.gross_cents !== value.net_cents + value.vat_cents) ctx.addIssue({ code: 'custom', path: ['gross_cents'], message: 'Gross must equal net plus VAT.' })
})
export type BillingAmounts = z.infer<typeof billingAmounts>

/** One line of a Stripe invoice preview: `1 robot, Dec 18 to Jan 2`, or a credit. */
export const billingPreviewLine = z.object({
  kind: z.enum(['charge', 'credit', 'period']).meta({
    description: '`charge`: a prorated charge for the rest of the period. `credit`: a prorated credit. `period`: a full period at the new price.',
  }),
  plan: paidPlanId.meta({ description: 'The plan the line bills.' }),
  robots: planRobots.meta({ description: 'The robots the line counts: the added or removed ones for a proration, all of them for a period.' }),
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
 * fleetless/fleetless#1355).
 *
 * A display names what the button below it does. The sentence and the label
 * are built here from the display's own values, so the cloud that issues a
 * display and every client that renders one write the same words, and a
 * display whose words do not match its action and values does not parse.
 * The words are the console's billing page's.
 * ---------------------------------------------------------------------------
 */

/**
 * What the owner's one click does: `checkout` (buy Plus or Pro; Stripe's
 * Checkout shows the sentence as its terms consent and owns the button,
 * so a checkout has no `c4Display` of ours),
 * `add_robots`, `remove_robots`, `change_plan` (Plus ↔ Pro), `change_cycle`
 * (monthly → yearly now, yearly → monthly at the paid year's end), `cancel`
 * (to Basic at the period's end) or `keep_basic` (Basic now, deleting what
 * was not kept: a locked org, or the beta switch).
 */
export const C4_ACTIONS = ['checkout', 'add_robots', 'remove_robots', 'change_plan', 'change_cycle', 'cancel', 'keep_basic'] as const
export type C4Action = (typeof C4_ACTIONS)[number]
export const c4Action = z.enum(C4_ACTIONS)

/** The approved sentence of each action, by id, in the order of `C4_ACTIONS`. */
export const C4_TEXT_IDS = [
  'C4-1355-checkout', 'C4-1355-add-robots', 'C4-1355-remove-robots', 'C4-1355-change-plan', 'C4-1355-change-cycle', 'C4-1355-cancel',
  'C4-1355-keep-basic',
] as const
export type C4TextId = (typeof C4_TEXT_IDS)[number]

/** The words of one decision display. */
export interface C4DeclarationText {
  text_id: C4TextId
  text: string
  action_label: string
}

/**
 * What a sentence is written from. `plan`: the plan ordered, or for `cancel`
 * the plan cancelled, `basic` for `keep_basic`. `robots`: the robots after
 * the click; `current_robots` before it (the label of a robots change counts
 * the difference). `cycle`: the billing period after the click, `null` only
 * for `keep_basic`. `due_today_gross_cents`: charged now; `period_gross_cents`:
 * one full period after the change, VAT included. `from`: the calendar date
 * the period amount is first charged, or the cancellation takes effect.
 */
export const c4Values = z.object({
  org: z.string().min(1).meta({ description: 'The organization\'s name, as the sentence writes it.' }),
  plan: planId.meta({ description: 'The plan ordered; the plan cancelled for `cancel`; `basic` for `keep_basic`.' }),
  robots: planRobots.meta({ description: 'Robots after the click.' }),
  current_robots: planRobots.meta({ description: 'Robots before the click.' }),
  cycle: billingCycle.nullable().meta({ description: 'Monthly or yearly after the click; `null` only for `keep_basic`.' }),
  due_today_gross_cents: z.number().int().nonnegative().meta({ description: 'Charged now, VAT included, in integer cents.' }),
  period_gross_cents: z.number().int().nonnegative().meta({ description: 'One full period after the change, VAT included, in integer cents.' }),
  from: z.iso.date().meta({ description: 'The calendar date the period amount is first charged, or the cancellation takes effect.' }),
}).strict()
export type C4Values = z.infer<typeof c4Values>

/**
 * What the checkout's sentence is written from: org, plan, robots and cycle
 * only. Stripe Tax computes the VAT from the address typed into Checkout, so
 * the cloud knows no gross amount when it creates the session.
 */
export const c4CheckoutValues = z.object({
  org: z.string().min(1).meta({ description: 'The organization\'s name, as the sentence writes it.' }),
  plan: paidPlanId.meta({ description: 'The plan bought: Plus or Pro.' }),
  robots: planRobots.meta({ description: 'Robots bought.' }),
  cycle: billingCycle.meta({ description: 'Monthly or yearly.' }),
}).strict()
export type C4CheckoutValues = z.infer<typeof c4CheckoutValues>

/**
 * Stripe's own label of the Checkout button for this account (a German
 * account, § 312j BGB). The checkout's C.4 record names it.
 */
export const CHECKOUT_ACTION_LABEL = 'Subscribe with obligation to pay'

const robotsPhrase = (n: number) => (n === 1 ? '1 robot' : `${n} robots`)

/**
 * The consent sentence, the button label and the text id of `action`. Money
 * is `formatEur`, dates `formatBillingDate`. For `checkout` the sentence is
 * the terms consent Stripe's Checkout shows (`custom_text`), written from
 * `C4CheckoutValues`, and the label is Stripe's own button,
 * `CHECKOUT_ACTION_LABEL`; the amount stands above it on Stripe's page.
 * `change_cycle` is `Switch to yearly and pay …` (at once) or
 * `Switch to monthly at period end` (at the paid year's end). Throws when the
 * values cannot describe the action (a robots change that changes nothing, a
 * `keep_basic` with a cycle).
 */
export function c4Declaration(action: 'checkout', v: C4CheckoutValues): C4DeclarationText
export function c4Declaration(action: Exclude<C4Action, 'checkout'>, v: C4Values): C4DeclarationText
export function c4Declaration(action: C4Action, values: C4Values | C4CheckoutValues): C4DeclarationText {
  const text_id = C4_TEXT_IDS[C4_ACTIONS.indexOf(action)]!
  const legal = 'agree to the Terms of Service and the Data Processing Agreement'
  if (action === 'checkout') {
    const c = c4CheckoutValues.parse(values)
    return {
      text_id,
      text: `I order ${PLANS[c.plan].name} with ${robotsPhrase(c.robots)} for ${c.org} as a business and ${legal}.`,
      action_label: CHECKOUT_ACTION_LABEL,
    }
  }
  const v = values as C4Values
  const plan = PLANS[v.plan].name
  const org = v.org
  const due = formatEur(v.due_today_gross_cents)
  const gross = formatEur(v.period_gross_cents)
  const from = formatBillingDate(v.from)
  const every = v.cycle === 'yearly' ? 'year' : 'month'
  const fail = (why: string): never => { throw new Error(`c4Declaration(${action}): ${why}`) }
  const needsCycle = () => (v.cycle === null ? fail('needs a cycle') : v.cycle)
  const [label, rest] = ((): [string, string] => {
    switch (action) {
      case 'add_robots': {
        needsCycle()
        const added = v.robots - v.current_robots
        if (added <= 0) fail('adds at least one robot')
        return [
          `Add ${robotsPhrase(added)} and pay ${due}`,
          `you order ${plan} with ${robotsPhrase(v.robots)} for ${org} as a business from today, ${legal}, and authorise Fleetless to charge ${due} now and ${gross} every ${every} from ${from} until you cancel or change the number of robots.`,
        ]
      }
      case 'remove_robots': {
        needsCycle()
        const removed = v.current_robots - v.robots
        if (removed <= 0) fail('removes at least one robot')
        return [
          `Remove ${robotsPhrase(removed)}`,
          `you order ${plan} with ${robotsPhrase(v.robots)} for ${org} as a business from today, ${legal}, and authorise Fleetless to charge ${gross} every ${every} from ${from}, less the credit for this period, until you cancel or change the number of robots.`,
        ]
      }
      case 'change_plan':
      case 'change_cycle': {
        const cycle = needsCycle()
        if (action === 'change_cycle' && cycle === 'monthly') {
          return [
            'Switch to monthly at period end',
            `you order ${plan} with ${robotsPhrase(v.robots)}, billed every month, for ${org} as a business from ${from}, ${legal}, and authorise Fleetless to charge ${gross} every month from ${from} until you cancel or change the plan or the number of robots.`,
          ]
        }
        const paying = v.due_today_gross_cents > 0
        const label = action === 'change_cycle'
          ? (paying ? `Switch to yearly and pay ${due}` : 'Switch to yearly')
          : (paying ? `Switch to ${plan} and pay ${due}` : `Switch to ${plan}`)
        return [
          label,
          `you order ${plan} with ${robotsPhrase(v.robots)}, billed every ${every}, for ${org} as a business from today, ${legal}, and authorise Fleetless to charge ${paying ? `${due} now and ` : ''}${gross} every ${every} from ${from}${paying ? '' : ', less the credit for this period'}, until you cancel or change the plan or the number of robots.`,
        ]
      }
      case 'cancel':
        needsCycle()
        return [
          'Cancel at period end',
          `you cancel ${plan} for ${org} at the end of the current period; ${org} then stays on Basic under the Terms of Service and the Data Processing Agreement, and nothing more is charged.`,
        ]
      case 'keep_basic':
        if (v.cycle !== null) fail('has no cycle')
        return [
          'Delete the rest and stay on Basic',
          `${org} stays on Basic under the Terms of Service and the Data Processing Agreement; what you did not keep is deleted, and nothing is charged.`,
        ]
    }
  })()
  return { text_id, text: `By selecting “${label}”, ${rest}`, action_label: label }
}

const utcInstant = isoDateTime().regex(/Z$/)

/** The sentence, its button and the legal texts it names, as a display shows them. */
export const c4DeclarationShape = z.object({
  text_id: z.enum(C4_TEXT_IDS).meta({ description: 'The approved sentence this display shows, one per action.' }),
  text: z.string().min(1).meta({ description: 'The consent sentence shown directly above the button, naming the button.' }),
  action_label: z.string().min(1).meta({ description: 'The label of the one button that confirms this decision.' }),
  terms: legalDocumentReference.meta({ description: 'The Terms of Service version the sentence names.' }),
  dpa: legalDocumentReference.meta({ description: 'The Data Processing Agreement version the sentence names.' }),
}).strict().superRefine((value, ctx) => {
  if (value.terms.url === value.dpa.url) ctx.addIssue({ code: 'custom', path: ['dpa'], message: 'Terms and DPA require separate version URLs.' })
})

/**
 * **A C.4 display**: what the owner sees above the one button
 * of a robots change, a plan or cycle change, a cancellation or a move to
 * Basic, and the proof that the click confirms it. Show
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
 * Plan, cycle and robots: all the console asks (no country). Stripe's
 * embedded Checkout takes the rest. `operation_key` makes a retry after a
 * Stripe timeout reuse the idempotency key, so nothing is created twice.
 */
export const checkoutSessionRequest = z.object({
  plan: paidPlanId.meta({ description: 'The plan to buy: Plus or Pro. Basic needs no checkout.' }),
  cycle: billingCycle.meta({ description: 'Monthly, or yearly at 15 % off.' }),
  robots: planRobots,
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
 * Robots: preview and change.
 * ---------------------------------------------------------------------------
 */

/** `POST /api/billing/robots/preview`: the number of robots after the change. */
export const robotsPreviewRequest = z.object({
  quantity: planRobots.meta({ description: `Robots after the change, 1 to ${PLAN_ROBOTS_MAX}; at least the robots in use.` }),
  operation_key: purchaseOperationKey,
}).strict()
export type RobotsPreviewRequest = z.infer<typeof robotsPreviewRequest>

/** Unix seconds, as Stripe takes `proration_date`. */
const prorationDate = z.number().int().positive().meta({
  description: 'Stripe\'s proration date, in Unix seconds. Send it back unchanged so the change charges what the preview showed.',
})

const paymentMethodLabel = z.string().min(1).nullable().meta({
  description: 'The Customer\'s default payment method as the console names it (`Visa •••• 4242`, `SEPA •••• 3000`); `null` when Stripe has none.',
})

/**
 * What a robots change costs, from Stripe's invoice preview
 * (`invoices.createPreview` with the new quantity and `proration_date`):
 * `due_today` for an increase (`always_invoice`), nothing today for a
 * decrease (`create_prorations`, the credit is on `next_invoice`), and the
 * recurring amount after it. Carries the C.4 display of `add_robots` or
 * `remove_robots`.
 */
export const robotsPreviewResponse = z.object({
  plan: paidPlanId.meta({ description: 'The org\'s plan.' }),
  cycle: billingCycle.meta({ description: 'The org\'s billing period.' }),
  current_quantity: planRobots.meta({ description: 'Robots paid for now.' }),
  quantity: planRobots.meta({ description: 'Robots paid for after the change.' }),
  proration_date: prorationDate,
  due_today: billingDue.meta({ description: 'Charged at once: the prorated rest of the period for the added robots. Zero for a decrease.' }),
  monthly: billingAmounts.meta({
    description: 'The recurring amount after the change, per billing period: a month, or a year on a yearly plan (`cycle`).',
  }),
  next_invoice: billingDue.safeExtend({
    at: isoDateTime().meta({ description: 'When Stripe issues the next invoice: the current period\'s end.' }),
  }).meta({ description: 'The next invoice after the change, with the credit of a decrease on it.' }),
  tax: taxLine,
  payment_method_label: paymentMethodLabel,
  display: c4Display.meta({ description: 'The C.4 display of `add_robots` or `remove_robots`.' }),
}).strict().superRefine((value, ctx) => {
  if (value.quantity === value.current_quantity) ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'A preview changes the number of robots.' })
  const expected = value.quantity > value.current_quantity ? 'add_robots' : 'remove_robots'
  if (value.display.action !== expected) ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: `This change is ${expected}.` })
  if (value.quantity < value.current_quantity && value.due_today.gross_cents !== 0) {
    ctx.addIssue({ code: 'custom', path: ['due_today'], message: 'A decrease charges nothing today.' })
  }
  if (value.display.values.robots !== value.quantity || value.display.values.current_robots !== value.current_quantity
    || value.display.values.due_today_gross_cents !== value.due_today.gross_cents || value.display.values.period_gross_cents !== value.monthly.gross_cents
    || value.display.values.cycle !== value.cycle || value.display.values.plan !== value.plan) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values'], message: 'The display names the amounts and robots of this preview.' })
  }
})
export type RobotsPreviewResponse = z.infer<typeof robotsPreviewResponse>

/** `POST /api/billing/robots`: the previewed change, confirmed with the display's proof. */
export const robotsChangeRequest = z.object({
  quantity: planRobots.meta({ description: 'Robots after the change: the previewed `quantity`.' }),
  proration_date: prorationDate,
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
}).strict()
export type RobotsChangeRequest = z.infer<typeof robotsChangeRequest>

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
export const robotsChangeResponse = z.discriminatedUnion('state', [appliedResult, actionRequiredResult, failedResult])
export type RobotsChangeResponse = z.infer<typeof robotsChangeResponse>

/*
 * ---------------------------------------------------------------------------
 * Plan and cycle: preview and change.
 * ---------------------------------------------------------------------------
 */

/**
 * `POST /api/billing/plan/preview`: the plan and cycle after the change; the
 * robots stay. `keep` is choose-what-stays for Pro → Plus over Plus's limits.
 */
export const planPreviewRequest = z.object({
  plan: paidPlanId.meta({ description: 'The plan after the change.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change.' }),
  operation_key: purchaseOperationKey,
  keep: planChangeKeep.nullable().optional().meta({
    description: 'What stays when the org is over the target plan\'s limits (`over_limit`). Omitted or `null` when it fits.',
  }),
}).strict()
export type PlanPreviewRequest = z.infer<typeof planPreviewRequest>

/** What a move below Pro turns off at once, with counts for the dialog. */
export const planTurnsOff = z.object({
  deploy_tokens: z.number().int().nonnegative().meta({ description: 'Deploy tokens revoked. They do not come back with a later upgrade.' }),
  oidc_apps: z.number().int().nonnegative().meta({ description: 'Apps whose sign-in with an identity provider stops.' }),
  logo_apps: z.number().int().nonnegative().meta({ description: 'Apps whose logo on hosted pages stops.' }),
  require_two_factor: z.boolean().meta({ description: 'Whether the team-wide two-factor rule ends.' }),
  audit_export: z.boolean().meta({ description: 'Whether the audit export ends (it is on now).' }),
  history_days_after: z.number().int().positive().meta({ description: 'Days of history and audit log kept after it; older history is deleted.' }),
}).strict()
export type PlanTurnsOff = z.infer<typeof planTurnsOff>

const overLimit = z.array(planLimitKey.exclude(['history_days', 'asset_bytes_per_robot', 'live_video_ms_per_month'])).meta({
  description:
    'The limits of the target plan the org uses more of now: choose what stays (`keep`) before the change. `[]` when it fits. Live video ' +
    'only warns and is never listed.',
})

/**
 * What a plan or cycle change costs and turns off. `effective: now` for
 * Plus ↔ Pro and monthly → yearly (charged now with `always_invoice`, or
 * credited on the next invoice with `create_prorations`); `period_end` for
 * yearly → monthly, which waits for the paid year's end (a subscription
 * schedule), charges nothing and has no `proration_date`. One change per
 * request: a plan change together with yearly → monthly is refused
 * (`one_change_at_a_time`), so Plus → Pro always applies at once. Carries the
 * C.4 display of `change_plan` or `change_cycle`.
 */
export const planPreviewResponse = z.object({
  current_plan: paidPlanId.meta({ description: 'The plan now.' }),
  current_cycle: billingCycle.meta({ description: 'The billing period now.' }),
  plan: paidPlanId.meta({ description: 'The plan after the change.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change.' }),
  robots: planRobots.meta({ description: 'Robots paid for; a plan change keeps them.' }),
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
    description: 'For monthly → yearly: twelve months less the yearly price, net, at these robots. `null` otherwise.',
  }),
  turns_off: planTurnsOff.nullable().meta({ description: 'What a move from Pro to Plus turns off at once; `null` for every other change.' }),
  over_limit: overLimit,
  display: c4Display.meta({ description: 'The C.4 display of `change_plan` or `change_cycle`.' }),
}).strict().superRefine((value, ctx) => {
  const samePlan = value.plan === value.current_plan
  if (samePlan && value.cycle === value.current_cycle) ctx.addIssue({ code: 'custom', path: ['plan'], message: 'A preview changes the plan or the cycle.' })
  const action = samePlan ? 'change_cycle' : 'change_plan'
  if (value.display.action !== action) ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: `This change is ${action}.` })
  const later = value.cycle === 'monthly' && value.current_cycle === 'yearly'
  if (later && !samePlan) ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A plan change and yearly → monthly are two changes: one_change_at_a_time.' })
  if ((value.effective === 'period_end') !== later) ctx.addIssue({ code: 'custom', path: ['effective'], message: 'Only yearly → monthly waits for the period\'s end.' })
  if ((value.proration_date === null) !== later) ctx.addIssue({ code: 'custom', path: ['proration_date'], message: 'A change at the period\'s end has no proration date.' })
  if (later && value.due_today.gross_cents !== 0) ctx.addIssue({ code: 'custom', path: ['due_today'], message: 'A change at the period\'s end charges nothing today.' })
  if ((value.turns_off !== null) !== (value.current_plan === 'pro' && value.plan === 'plus')) {
    ctx.addIssue({ code: 'custom', path: ['turns_off'], message: 'turns_off is set exactly for Pro → Plus.' })
  }
  if ((value.yearly_saving_net_cents !== null) !== (value.current_cycle === 'monthly' && value.cycle === 'yearly')) {
    ctx.addIssue({ code: 'custom', path: ['yearly_saving_net_cents'], message: 'The yearly saving is set exactly for monthly → yearly.' })
  }
  const v = value.display.values
  if (v.plan !== value.plan || v.cycle !== value.cycle || v.robots !== value.robots || v.current_robots !== value.robots
    || v.due_today_gross_cents !== value.due_today.gross_cents || v.period_gross_cents !== value.monthly.gross_cents) {
    ctx.addIssue({ code: 'custom', path: ['display', 'values'], message: 'The display names the plan, cycle, robots and amounts of this preview.' })
  }
})
export type PlanPreviewResponse = z.infer<typeof planPreviewResponse>

/** `POST /api/billing/plan`: the previewed change, confirmed with the display's proof. */
export const planChangeConfirmRequest = z.object({
  plan: paidPlanId.meta({ description: 'The plan after the change: the previewed `plan`.' }),
  cycle: billingCycle.meta({ description: 'The billing period after the change: the previewed `cycle`.' }),
  proration_date: prorationDate.nullable().meta({ description: 'The preview\'s `proration_date`; `null` for yearly → monthly.' }),
  operation_key: purchaseOperationKey,
  confirmation_proof: confirmationProof,
  keep: planChangeKeep.nullable().optional().meta({ description: 'The previewed `keep`; required when the preview listed `over_limit`.' }),
}).strict()
export type PlanChangeConfirmRequest = z.infer<typeof planChangeConfirmRequest>

/**
 * What Stripe answered to a plan or cycle change: as a robots change, plus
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

/** `POST /api/billing/cancel/preview`: `keep` is choose-what-stays when the org uses more than Basic allows. */
export const cancelPreviewRequest = z.object({
  operation_key: purchaseOperationKey,
  keep: planChangeKeep.nullable().meta({ description: 'What stays on Basic. `null` when the org fits Basic.' }),
}).strict()
export type CancelPreviewRequest = z.infer<typeof cancelPreviewRequest>

/**
 * What a cancellation ends, and when: the plan stays until `ends_at`, then
 * the org is on Basic with `basic_limits`; `over_limit` names what Basic
 * cannot hold (choose what stays first). Carries the C.4 display of `cancel`.
 */
export const cancelPreviewResponse = z.object({
  plan: paidPlanId.meta({ description: 'The plan that ends.' }),
  ends_at: isoDateTime().meta({ description: 'When it ends: the current period\'s end. Nothing is charged today, nothing refunded.' }),
  basic_limits: planLimits.meta({ description: 'What Basic keeps.' }),
  turns_off: planTurnsOff.nullable().meta({ description: 'What ends with Pro\'s features; `null` when cancelling Plus.' }),
  over_limit: overLimit,
  display: c4Display.meta({ description: 'The C.4 display of `cancel`.' }),
}).strict().superRefine((value, ctx) => {
  if (value.display.action !== 'cancel') ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: 'This display is cancel.' })
  if (value.display.values.plan !== value.plan) ctx.addIssue({ code: 'custom', path: ['display', 'values', 'plan'], message: 'The display names the plan that ends.' })
  if ((value.turns_off !== null) !== (value.plan === 'pro')) ctx.addIssue({ code: 'custom', path: ['turns_off'], message: 'turns_off is set exactly when Pro ends.' })
})
export type CancelPreviewResponse = z.infer<typeof cancelPreviewResponse>

/** `POST /api/billing/cancel`: the previewed cancellation, confirmed with the display's proof. */
export const billingCancelRequest = z.object({
  operation_key: purchaseOperationKey,
  keep: planChangeKeep.nullable().meta({ description: 'The previewed `keep`.' }),
  confirmation_proof: confirmationProof,
  reason: z.string().trim().max(500).optional().meta({ description: 'An optional free-text reason. Shown to nobody but Fleetless.' }),
}).strict()
export type BillingCancelRequest = z.infer<typeof billingCancelRequest>

/** Stripe set `cancel_at_period_end`; the org moves to Basic with the kept choice at `ends_at`. */
export const billingCancelResponse = z.object({
  ends_at: isoDateTime().meta({ description: 'When the plan ends.' }),
}).strict()
export type BillingCancelResponse = z.infer<typeof billingCancelResponse>

/**
 * `POST /api/org/plan/change/prepare`'s answer: a prepared move to Basic and
 * its C.4 display of `keep_basic` — a locked org that keeps Basic, or a beta
 * org's choice before the switch. Confirm it with `PUT /api/org/plan/change`.
 */
export const planChangePrepareResponse = z.object({
  change_id: z.uuid().meta({ description: 'The prepared change; the display\'s `decision_id`.' }),
  display: c4Display.meta({ description: 'The C.4 display of `keep_basic`.' }),
}).strict().superRefine((value, ctx) => {
  if (value.display.action !== 'keep_basic') ctx.addIssue({ code: 'custom', path: ['display', 'action'], message: 'A move to Basic shows keep_basic.' })
  if (value.display.decision_id !== value.change_id) ctx.addIssue({ code: 'custom', path: ['display', 'decision_id'], message: 'The display refers to the prepared change.' })
})
export type PlanChangePrepareResponse = z.infer<typeof planChangePrepareResponse>

/**
 * `POST /api/billing/resume`: releases the change that is scheduled, a
 * cancellation (`Keep Pro`) or the switch to monthly (`Keep yearly`). One
 * change is scheduled at a time. No consent sentence: nothing new is ordered.
 */
export const billingResumeRequest = z.object({
  operation_key: purchaseOperationKey,
}).strict()
export type BillingResumeRequest = z.infer<typeof billingResumeRequest>

/** A change that waits for the period's end: a cancellation, or the switch from yearly to monthly. */
export const scheduledChange = z.enum(['cancellation', 'switch_to_monthly'])
export type ScheduledChange = z.infer<typeof scheduledChange>

/** What `POST /api/billing/resume` released; the plan and cycle continue as they are. */
export const billingResumeResponse = z.object({
  released: scheduledChange.meta({
    description: '`cancellation`: the plan continues past the period\'s end. `switch_to_monthly`: the subscription stays yearly.',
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

/** `POST /api/billing/robots/request`: a developer at the robot limit asks the owners, by mail, once a day per org. */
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
 * robots, plan or cycle (`subscription_update`), by hand in the dashboard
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
      'What the invoice is for, as the invoice list shows it after the period: `Pro, 3 robots` for a purchase or renewal, `1 robot added`, ' +
      '`2 robots removed`, `Plus to Pro` or `Monthly to yearly` for a change, the first line\'s text for a manual or other invoice.',
  }),
  plan: paidPlanId.nullable().meta({ description: 'The plan the invoice bills; `null` for a manual invoice.' }),
  robots: planRobots.nullable().meta({ description: 'Robots on the subscription it bills; `null` for a manual invoice.' }),
  total_cents: z.number().int().meta({ description: 'The total, VAT included, in integer cents.' }),
  tax_cents: z.number().int().meta({ description: 'The VAT in it, in integer cents.' }),
  invoice_pdf: z.url().nullable().meta({ description: 'Stripe\'s invoice PDF; `null` on a draft.' }),
  hosted_invoice_url: z.url().nullable().meta({
    description: 'Stripe\'s hosted invoice page, where an open invoice is paid without a sign-in; `null` on a draft and for developers.',
  }),
}).strict()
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

const overLimitKeys = z.array(planLimitKey.exclude(['history_days', 'asset_bytes_per_robot', 'live_video_ms_per_month'])).min(1)

/**
 * A banner of the billing page, with what its words need. Owners see the
 * actions (`Pay now`, `Change payment method`, `Correct the VAT ID`,
 * `Choose what stays on Basic`); developers one line without them. The
 * past-due strip shows on every console page for owners.
 */
export const billingBanner = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('past_due').meta({ description: 'A payment failed; Stripe retries.' }),
    invoice_number: z.string().min(1).meta({ description: 'The open invoice.' }),
    amount_cents: z.number().int().positive().meta({ description: 'What is open, VAT included.' }),
    failed_at: isoDateTime().meta({ description: 'When the payment failed.' }),
    next_retry_at: isoDateTime().nullable().meta({ description: 'Stripe\'s next try; `null` when it tries no more.' }),
    lock_at: isoDateTime().meta({ description: 'When the org is locked if the invoice is still open.' }),
    hosted_invoice_url: z.url().nullable().meta({ description: '`Pay now`; `null` for developers.' }),
  }).strict(),
  z.object({
    kind: z.literal('locked').meta({ description: 'The org is locked for an unpaid invoice (`lock.reason: payment`). Paying lifts it.' }),
    invoice_number: z.string().min(1).meta({ description: 'The open invoice.' }),
    amount_cents: z.number().int().positive().meta({ description: 'What is open, VAT included.' }),
    open_since: isoDateTime().meta({ description: 'Since when it is open: when the payment failed.' }),
    retried_from: isoDateTime().nullable().meta({ description: 'Stripe\'s first retry; `null` when it did not retry.' }),
    locked_at: isoDateTime().meta({ description: 'When the org was locked; Stripe\'s retries ended then.' }),
    hosted_invoice_url: z.url().nullable().meta({ description: '`Pay`; `null` for developers.' }),
  }).strict(),
  z.object({
    kind: z.literal('locked_plan_ended').meta({
      description:
        'The org is locked because its plan ended without a stored choice of what stays while it uses more than Basic allows ' +
        '(`lock.reason: plan_ended`), the VAT ID deadline among the causes. No invoice is open. Owners choose what stays on Basic ' +
        '(`POST /api/org/plan/change/prepare`), which lifts the lock.',
    }),
    plan: paidPlanId.meta({ description: 'The plan that ended.' }),
    ended_at: isoDateTime().meta({ description: 'When it ended and the org was locked.' }),
    over_limit: overLimitKeys.meta({ description: 'Basic\'s limits the org uses more of: what the owners choose from.' }),
  }).strict(),
  z.object({
    kind: z.literal('locked_academic_ended').meta({ description: 'Fleetless Academic ended over Basic\'s limits (`lock.reason: plan_ended`), the ' +
      'org on Pro at its robots, nothing deleted. Owners apply again (`/academic`) first, choose what stays on Basic, or buy Plus or Pro.' }),
    ended_on: z.iso.date().meta({ description: 'The day Fleetless Academic ended: its end date, or an earlier day if the ' +
      'account that activated it was no longer an owner.' }),
    over_limit: overLimitKeys.meta({ description: 'Basic\'s limits the org uses more of: what the owners choose from.' }),
  }).strict(),
  z.object({
    kind: z.literal('vat_unconfirmed').meta({
      description:
        'VIES does not confirm the VAT ID, and the VAT check set the plan\'s end. This banner alone shows that end: it is not the ' +
        'owner\'s cancellation, so no `cancel_scheduled` and no `Keep Pro`. A corrected and verified ID lifts it, not a click.',
    }),
    vat_id: z.string().min(1).meta({ description: 'The VAT ID VIES does not confirm.' }),
    plan: paidPlanId.meta({ description: 'The plan that ends unless the ID is corrected.' }),
    ends_at: isoDateTime().meta({ description: 'Correct it before this instant, or the plan ends then.' }),
    then: z.enum(['basic', 'locked']).meta({
      description:
        'What follows at `ends_at` as the org stands now: `basic` within Basic\'s limits, `locked` over them until an owner chooses what ' +
        'stays.',
    }),
  }).strict(),
  z.object({
    kind: z.literal('cancel_scheduled').meta({
      description: 'The owner cancelled; the plan ends at the period\'s end (`Keep Pro`). Never for an end the VAT check set.',
    }),
    plan: paidPlanId.meta({ description: 'The plan that ends.' }),
    ends_at: isoDateTime().meta({ description: 'When it ends.' }),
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

/**
 * `GET /api/billing`: the Usage & billing page's tiles, invoices and banners.
 * Read by owners and developers; a developer gets no `hosted_invoice_url`
 * anywhere (invoices without `Pay`). Limits and usage come from
 * `GET /api/limits`, the plan's features from `GET /api/org/plan`. When
 * Stripe's invoice preview fails, the view still answers, with
 * `next_invoice` and `next_invoice_if_kept` `null`.
 */
export const billingView = z.object({
  available: z.boolean().meta({ description: 'Whether this cloud sells through Stripe at all: `false` without a Stripe key.' }),
  plan: planId.meta({ description: 'The org\'s plan.' }),
  cycle: billingCycle.nullable().meta({ description: 'Monthly or yearly; `null` without a subscription.' }),
  robots_paid: planRobots.nullable().meta({ description: 'Robots paid for: 1 on Basic, `null` on Enterprise.' }),
  robots_in_use: z.number().int().nonnegative().meta({ description: 'Robots registered.' }),
  price_per_robot_cents: z.number().int().nonnegative().nullable().meta({
    description: 'Net per robot and billing period of the subscription\'s Price; `null` without a subscription.',
  }),
  status: z.enum(['none', 'active', 'past_due', 'unpaid']).meta({
    description: '`none` without a subscription; otherwise Stripe\'s status as the plan sees it (`orgPlan.billing_status`).',
  }),
  cancel_at_period_end: z.boolean().meta({
    description:
      'Whether the owner cancelled, so the plan ends at `period_end` (`Keep Pro`). An end the VAT check set is not this: it is `false` ' +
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
      'The invoice `Keep Pro` would bring, for the resume dialog: Stripe\'s preview with `cancel_at_period_end: false`. Set only while ' +
      'the owner\'s cancellation is scheduled; `null` otherwise (an end the VAT check set included), and when Stripe\'s preview failed.',
  }),
  payment_method_label: paymentMethodLabel,
  payment_method_expiry: cardExpiry.nullable().meta({ description: 'The card\'s expiry, shown next to the label; `null` for a method without one.' }),
  billed_to: billedTo.nullable().meta({ description: 'Who is billed; `null` before the first purchase.' }),
  invoices: z.array(billingInvoice).max(24).meta({ description: 'Newest first, at most 24.' }),
  waiting_change_invoice: waitingChangeInvoice,
  banners: z.array(billingBanner).meta({ description: 'What the page says above everything, most urgent first.' }),
}).strict().superRefine((value, ctx) => {
  const subscribed = value.status !== 'none'
  if (subscribed !== (value.cycle !== null)) ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A cycle exists exactly while a subscription does.' })
  if (subscribed !== (value.period_end !== null)) ctx.addIssue({ code: 'custom', path: ['period_end'], message: 'A period end exists exactly while a subscription does.' })
  if (value.cancel_at_period_end && !subscribed) ctx.addIssue({ code: 'custom', path: ['cancel_at_period_end'], message: 'Only a subscription ends at its period\'s end.' })
  if (value.cancel_at_period_end && value.next_invoice !== null) ctx.addIssue({ code: 'custom', path: ['next_invoice'], message: 'An ending plan has no next invoice.' })
  if (!value.cancel_at_period_end && value.next_invoice_if_kept !== null) {
    ctx.addIssue({ code: 'custom', path: ['next_invoice_if_kept'], message: 'next_invoice_if_kept is set only while a cancellation is scheduled.' })
  }
  if (value.payment_method_expiry !== null && value.payment_method_label === null) {
    ctx.addIssue({ code: 'custom', path: ['payment_method_expiry'], message: 'An expiry belongs to a payment method.' })
  }
  const kinds = value.banners.map((b) => b.kind)
  if (value.cancel_at_period_end !== kinds.includes('cancel_scheduled')) {
    ctx.addIssue({ code: 'custom', path: ['banners'], message: 'The cancel_scheduled banner shows exactly while a cancellation is scheduled.' })
  }
  if (value.cancel_at_period_end && kinds.includes('cycle_scheduled')) {
    ctx.addIssue({ code: 'custom', path: ['banners'], message: 'One change is scheduled at a time: a cancellation or the switch to monthly.' })
  }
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
 * purchase), `below_robots_in_use` (fewer robots than are registered; delete
 * one first), `unchanged` (the same quantity, plan and cycle),
 * `preview_stale` (the proof expired, or the subscription changed since the
 * preview: preview again), `keep_required` (over the target plan's limits
 * without `keep`), `locked` (only a move to Basic while locked),
 * `cancel_scheduled` (a robots change or a second cancellation while the
 * owner's cancellation stands, or `DELETE /api/org/plan/change` on it;
 * resume first), `one_change_at_a_time` (a plan
 * change together with yearly → monthly; a plan or cycle change while the
 * owner's cancellation or the switch to monthly is scheduled; a cancellation
 * while the switch to monthly is scheduled; resume first. Robots may change
 * while the switch is scheduled), `not_scheduled` (resume with nothing of
 * the owner's scheduled, an end the VAT check set included),
 * `not_locked` (`POST /api/org/plan/change/prepare` for a paying org that is
 * neither locked nor on the beta: cancel through the billing routes),
 * `billed` (the operator's `PATCH /api/admin/orgs/:id/plan` names `plan`,
 * `robots`, `currency` or `period_ends_at` on an org with a Stripe
 * subscription, which owns them) and `downgrade_scheduled`
 * (`DELETE /api/org/plan/change` on the choice of what stays that a move
 * from Pro to Plus stored, `effective_at` `null`, or on a `downgrade` being
 * applied: due, or partly applied; the way back to Pro is
 * `POST /api/billing/plan` once the move to Plus has landed, and while the
 * choice is pending the plan routes answer `one_change_at_a_time`) and
 * `academic_active` (Fleetless Academic runs: no plan change until it ends).
 */
export const billingConflictRule = z.enum([
  'subscription_exists', 'no_subscription', 'no_customer', 'below_robots_in_use', 'unchanged', 'preview_stale', 'keep_required', 'locked',
  'cancel_scheduled', 'one_change_at_a_time', 'not_scheduled', 'not_locked', 'billed', 'downgrade_scheduled', 'academic_active',
])
export type BillingConflictRule = z.infer<typeof billingConflictRule>

/** The `details` of a billing route's `409 target_state_conflict`. `robots_in_use` only with `below_robots_in_use`. */
export const billingConflictDetails = z.object({
  field: z.string().min(1).meta({ description: 'The request field the refusal is about (`quantity`, `plan`, `keep`, `confirmation_proof`, …).' }),
  rule: billingConflictRule.meta({ description: 'Why.' }),
  robots_in_use: z.number().int().nonnegative().optional().meta({ description: 'Robots registered, with `below_robots_in_use`.' }),
}).strict().superRefine((value, ctx) => {
  if ((value.rule === 'below_robots_in_use') !== (value.robots_in_use !== undefined)) {
    ctx.addIssue({ code: 'custom', path: ['robots_in_use'], message: 'robots_in_use comes exactly with below_robots_in_use.' })
  }
})
export type BillingConflictDetails = z.infer<typeof billingConflictDetails>
