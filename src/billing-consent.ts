// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { formatBillingDate, formatEur } from './billing-tax.js'
import { isoDateTime } from './common.js'
import { confirmationProof } from './confirmation-proof.js'
import { legalDocumentReference } from './legal.js'
import { PLANS, addOnId, addOnQuantities, billingCycle, paidPlanId, type AddOnQuantities } from './plans.js'
import { purchaseOperationKey } from './purchase-operation-key.js'

/*
 * ---------------------------------------------------------------------------
 * The C.4 declaration: one consent sentence and one button label per action
 * (on Stripe's amounts; on tiers and add-ons since 25.0.0).
 *
 * A display names what the button below it does. The sentence and the label
 * are built here from the display's own values, so the cloud that issues a
 * display and every client that renders one write the same words, and a
 * display whose words do not match its action and values does not parse.
 * The words are the console's billing page's.
 *
 * The sentences are approved word for word. A changed word is a new text,
 * with an id of its own. `billing.ts` re-exports all of it.
 *
 * A record of a consent keeps the sentence and the id it was given under:
 * nothing here writes an older sentence again, and a record is never
 * rewritten in the words of a newer one.
 * ---------------------------------------------------------------------------
 */

/**
 * What the owner's one click does: `checkout` (buy Core or Team; Stripe's
 * Checkout shows the sentence as its terms consent and owns the button,
 * so a checkout has no `c4Display` of ours), `add_add_ons` and
 * `remove_add_ons` (developer seats and robots; more now, fewer at the
 * period's end), `change_plan` (Core → Team now, Team → Core at the period's
 * end), `change_cycle` (monthly → yearly now, yearly → monthly at the paid
 * year's end; a change of tier or cycle keeps the add-ons) or `cancel` (the tier ends at the period's end).
 */
export const C4_ACTIONS = ['checkout', 'add_add_ons', 'remove_add_ons', 'change_plan', 'change_cycle', 'cancel'] as const
export type C4Action = (typeof C4_ACTIONS)[number]
export const c4Action = z.enum(C4_ACTIONS)

/**
 * The sentence of each action, by id, in the order of `C4_ACTIONS`. The four
 * sentences that name an amount have new ids since 26.0.0, when the amounts
 * took the website's digits; the checkout and the cancellation name none and
 * keep theirs.
 */
export const C4_TEXT_IDS = [
  'C4-1494-checkout', 'C4-2027-01-add-add-ons', 'C4-2027-01-remove-add-ons', 'C4-2027-01-change-plan', 'C4-2027-01-change-cycle', 'C4-1494-cancel',
] as const
export type C4TextId = (typeof C4_TEXT_IDS)[number]

/**
 * The ids of sentences no longer shown, in the order they were retired. A
 * record of a consent given under one of them keeps it with its sentence;
 * `c4Declaration` never answers one. Up to 25.0.0 the add-ons change, the
 * change of tier and the change of cycle wrote their amounts with German
 * digits (`2.641,92 €`) under these ids.
 */
export const C4_RETIRED_TEXT_IDS = ['C4-1494-add-add-ons', 'C4-1494-remove-add-ons', 'C4-1494-change-plan', 'C4-1494-change-cycle'] as const
export type C4RetiredTextId = (typeof C4_RETIRED_TEXT_IDS)[number]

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
 * `from`: the calendar date the period amount is first charged; for a change
 * at the period's end also the date it takes effect. `over_limit`: whether a
 * move to Core deletes what the owner did not keep.
 */
export const c4Values = z.object({
  org: z.string().min(1).meta({ description: 'The organization\'s name, as the sentence writes it.' }),
  plan: paidPlanId.meta({ description: 'The tier ordered; the tier cancelled for `cancel`.' }),
  add_ons: addOnQuantities.meta({ description: 'Add-ons after the click.' }),
  current_add_ons: addOnQuantities.meta({ description: 'Add-ons before the click.' }),
  cycle: billingCycle.meta({ description: 'Monthly or yearly after the click.' }),
  due_today_gross_cents: z.number().int().nonnegative().meta({ description: 'Charged now, VAT included, in integer cents.' }),
  period_gross_cents: z.number().int().nonnegative().meta({ description: 'One full period after the change, VAT included, in integer cents.' }),
  from: z.iso.date().meta({ description: 'The calendar date the period amount is first charged, and a change at the period\'s end or a cancellation takes effect.' }),
  over_limit: z.boolean().meta({ description: 'Whether the org is above Core\'s limits on a move from Team to Core, so what the owner did not keep is deleted on `from`. `false` for every other action.' }),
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
  add_ons: addOnQuantities.meta({ description: 'Add-ons bought with it.' }),
  cycle: billingCycle.meta({ description: 'Monthly or yearly.' }),
}).strict()
export type C4CheckoutValues = z.infer<typeof c4CheckoutValues>

/**
 * Stripe's own label of the Checkout button for this account (a German
 * account, § 312j BGB). The checkout's C.4 record names it.
 */
export const CHECKOUT_ACTION_LABEL = 'Subscribe with obligation to pay'

/** `2 developer seats and 1 robot`, or with `more` `2 more developer seats and 1 more robot`; empty without add-ons. */
function addOnsPhrase(a: AddOnQuantities, more: '' | 'more '): string {
  const parts: string[] = []
  if (a.seats > 0) parts.push(`${a.seats} ${more}developer ${a.seats === 1 ? 'seat' : 'seats'}`)
  if (a.robots > 0) parts.push(`${a.robots} ${more}${a.robots === 1 ? 'robot' : 'robots'}`)
  return parts.join(' and ')
}

/**
 * An order in words: `Team with 2 more developer seats and 3 more robots`, or
 * the tier's name alone without add-ons. The C.4 sentences name the order with
 * it; whatever else names the same order (the order confirmation) calls it
 * too, so both read alike.
 */
export function orderPhrase(plan: z.infer<typeof paidPlanId>, a: AddOnQuantities): string {
  const added = addOnsPhrase(a, 'more ')
  return added === '' ? PLANS[plan].name : `${PLANS[plan].name} with ${added}`
}

/** `after - before` per add-on when every one grows or stays, else `null`. */
function addOnsGrowth(before: AddOnQuantities, after: AddOnQuantities): AddOnQuantities | null {
  const d = { seats: after.seats - before.seats, robots: after.robots - before.robots }
  return d.seats >= 0 && d.robots >= 0 && d.seats + d.robots > 0 ? d : null
}

const LEGAL = 'agree to the Terms of Service and the Data Processing Agreement'
const UNTIL_CHANGED = 'until you cancel or change the tier or the add-ons.'

/** The label of the button, and the sentence after `By selecting “label”, `. */
type C4Words = [label: string, rest: string]

const c4Fail = (action: C4Action, why: string): never => { throw new Error(`c4Declaration(${action}): ${why}`) }

/** The values as the sentences write them. */
function c4Phrases(v: C4Values) {
  return {
    org: v.org,
    tier: PLANS[v.plan].name,
    ordered: orderPhrase(v.plan, v.add_ons),
    due: formatEur(v.due_today_gross_cents),
    gross: formatEur(v.period_gross_cents),
    from: formatBillingDate(v.from),
    every: v.cycle === 'yearly' ? 'year' : 'month',
  }
}

function addOnsWords(action: 'add_add_ons' | 'remove_add_ons', v: C4Values): C4Words {
  const { org, ordered, due, gross, from, every } = c4Phrases(v)
  if (action === 'add_add_ons') {
    const added = addOnsGrowth(v.current_add_ons, v.add_ons) ?? c4Fail(action, 'adds at least one add-on and removes none')
    return [
      `Add ${addOnsPhrase(added, '')} and pay ${due}`,
      `you order ${ordered} for ${org} as a business from today, ${LEGAL}, and authorise Fleetless to charge ${due} now and ${gross} every ${every} from ${from} ${UNTIL_CHANGED}`,
    ]
  }
  const removed = addOnsGrowth(v.add_ons, v.current_add_ons) ?? c4Fail(action, 'removes at least one add-on and adds none')
  return [
    `Remove ${addOnsPhrase(removed, '')} at period end`,
    `you order ${ordered} for ${org} as a business from ${from}, ${LEGAL}, and authorise Fleetless to charge ${gross} every ${every} from ${from} ${UNTIL_CHANGED}`,
  ]
}

function changePlanWords(v: C4Values): C4Words {
  const { org, ordered, due, gross, from, every } = c4Phrases(v)
  if (v.plan === 'team') {
    return [
      `Switch to Team and pay ${due}`,
      `you order ${ordered}, billed every ${every}, for ${org} as a business from today, ${LEGAL}, and authorise Fleetless to charge ${due} now and ${gross} every ${every} from ${from} ${UNTIL_CHANGED}`,
    ]
  }
  return [
    'Switch to Core at period end',
    `you order ${ordered}, billed every ${every}, for ${org} as a business from ${from}, ${LEGAL}, and authorise Fleetless to charge ${gross} every ${every} from ${from} ${UNTIL_CHANGED}${v.over_limit ? ` What you did not keep is deleted on ${from}.` : ''}`,
  ]
}

function changeCycleWords(v: C4Values): C4Words {
  const { org, ordered, due, gross, from } = c4Phrases(v)
  if (v.cycle === 'monthly') {
    return [
      'Switch to monthly at period end',
      `you order ${ordered}, billed every month, for ${org} as a business from ${from}, ${LEGAL}, and authorise Fleetless to charge ${gross} every month from ${from} ${UNTIL_CHANGED}`,
    ]
  }
  const order = `you order ${ordered}, billed every year, for ${org} as a business from today, ${LEGAL}, and authorise Fleetless to charge`
  return v.due_today_gross_cents > 0
    ? [`Switch to yearly and pay ${due}`, `${order} ${due} now and ${gross} every year from ${from} ${UNTIL_CHANGED}`]
    : ['Switch to yearly', `${order} ${gross} every year from ${from}, less the credit for this period, ${UNTIL_CHANGED}`]
}

function cancelWords(v: C4Values): C4Words {
  const { org, tier } = c4Phrases(v)
  return [
    'Cancel at period end',
    `you cancel ${tier} for ${org} at the end of the current period, under the Terms of Service and the Data Processing Agreement. ${org} is then locked and kept for at least 30 days for export or a new tier; we tell the owners before we delete it. Nothing more is charged.`,
  ]
}

const C4_WORDS: Record<Exclude<C4Action, 'checkout'>, (v: C4Values) => C4Words> = {
  add_add_ons: (v) => addOnsWords('add_add_ons', v),
  remove_add_ons: (v) => addOnsWords('remove_add_ons', v),
  change_plan: changePlanWords,
  change_cycle: changeCycleWords,
  cancel: cancelWords,
}

/** Whether the action waits for the period's end, so that its sentence charges nothing now. */
const c4AtPeriodEnd = (action: C4Action, v: C4Values): boolean =>
  action === 'remove_add_ons' || action === 'cancel' || (action === 'change_plan' && v.plan === 'core') || (action === 'change_cycle' && v.cycle === 'monthly')

/**
 * The consent sentence, the button label and the text id of `action`. Money
 * is `formatEur`, dates `formatBillingDate`. For `checkout` the sentence is
 * the terms consent Stripe's Checkout shows (`custom_text`), written from
 * `C4CheckoutValues`, and the label is Stripe's own button,
 * `CHECKOUT_ACTION_LABEL`; the amount stands above it on Stripe's page.
 * Fewer add-ons, Team → Core and yearly → monthly are ordered from `from`,
 * the period's end; everything else from today. Throws when the values
 * cannot describe the action: an add-ons change that changes nothing, or adds
 * one add-on and removes another; a change of tier or cycle that changes the
 * add-ons too; an amount due now for a change at the period's end; `over_limit` on anything
 * but Team → Core.
 */
export function c4Declaration(action: 'checkout', v: C4CheckoutValues): C4DeclarationText
export function c4Declaration(action: Exclude<C4Action, 'checkout'>, v: C4Values): C4DeclarationText
export function c4Declaration(action: C4Action, values: C4Values | C4CheckoutValues): C4DeclarationText {
  const text_id = C4_TEXT_IDS[C4_ACTIONS.indexOf(action)]!
  if (action === 'checkout') {
    const c = c4CheckoutValues.parse(values)
    return { text_id, text: `I order ${orderPhrase(c.plan, c.add_ons)} for ${c.org} as a business and ${LEGAL}.`, action_label: CHECKOUT_ACTION_LABEL }
  }
  const v = values as C4Values
  if ((action === 'change_plan' || action === 'change_cycle') && addOnId.options.some((id) => v.add_ons[id] !== v.current_add_ons[id])) {
    c4Fail(action, 'a change of tier or cycle keeps the add-ons')
  }
  if (c4AtPeriodEnd(action, v) && v.due_today_gross_cents !== 0) c4Fail(action, 'a change at the period\'s end charges nothing now')
  if (v.over_limit && !(action === 'change_plan' && v.plan === 'core')) c4Fail(action, 'only a move to Core deletes what was not kept')
  const [label, rest] = C4_WORDS[action](v)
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
