// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import * as formatsModule from 'ajv-formats'
import { describe, expect, it } from 'vitest'
import {
  CHECKOUT_ACTION_LABEL,
  C4_ACTIONS,
  C4_TEXT_IDS,
  DE_VAT_RATE_PERCENT,
  ERROR_CODES,
  EU_COUNTRIES,
  REVERSE_CHARGE_FOOTER,
  billingAmounts,
  billingConflictDetails,
  billingConflictRule,
  billingInvoice,
  billingResumeResponse,
  billingView,
  c4CheckoutValues,
  c4Declaration,
  c4Display,
  cancelPreviewResponse,
  checkoutSessionRequest,
  checkoutSessionResponse,
  expectedTax,
  formatBillingDate,
  formatEur,
  invoiceFooterFor,
  isEuCountry,
  limitsResponse,
  orgLock,
  orgLockedDetails,
  orgPlan,
  paymentProviderUnavailableDetails,
  planChangeConfirmRequest,
  planPreviewResponse,
  addOnsChangeRequest,
  addOnsChangeResponse,
  addOnsPreviewRequest,
  addOnsPreviewResponse,
  stripePublishableKey,
  subscriptionItem,
  subscriptionItemsOf,
  type C4Values,
} from '../src/index.js'
import { BILLING_FIXTURE_CASES, billingFixtures, fixtureDisplay } from '../src/fixtures/index.js'
import { exportedSchemas } from '../scripts/export-schemas.js'

const f = billingFixtures
const ORG = 'Northwind Robotics'
const AGREE = 'agree to the Terms of Service and the Data Processing Agreement'

describe('every billing fixture', () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false })
  const addFormats = formatsModule.default as unknown as (validator: Ajv2020) => void
  addFormats(ajv)
  const artifactName = (schema: unknown) => Object.entries(exportedSchemas).find(([, s]) => s === schema)?.[0]

  it('covers every billing response shape and every state of the billing page', () => {
    const names = BILLING_FIXTURE_CASES.map((c) => c.name)
    expect(new Set(names).size).toBe(names.length)
    for (const state of [
      'trial', 'core', 'team', 'teamDeveloper', 'enterprise', 'pastDue', 'pastDueDeveloper', 'locked', 'planEnded', 'trialEnded', 'vatUnconfirmed',
      'cancelScheduled', 'cycleScheduled', 'unavailable', 'changeWaiting', 'sepaChangeSettling',
    ]) expect(names).toContain(`view.${state}`)
    for (const state of [
      'trial', 'trialEnded', 'core', 'team', 'enterprise', 'pastDue', 'locked', 'planEnded', 'operatorLocked', 'downgradeScheduled', 'paidPlansClosed',
    ]) expect(names).toContain(`orgPlan.${state}`)
    expect(names).toEqual(expect.arrayContaining([
      'limits.trial', 'limits.near80', 'limits.coreReached', 'limits.teamNear80', 'limits.reached100', 'limits.enterprise', 'cancel.preview',
      'cancel.resumeReleasedCancellation', 'cancel.resumeReleasedSwitch',
    ]))
    expect(names.some((n) => /basic|plus|pro\b|robotsAtPlanMax|WithinBasic|prepareKeepBasic/i.test(n))).toBe(false)
    const schemas = new Set(BILLING_FIXTURE_CASES.map((c) => c.schema))
    for (const schema of [
      billingView, checkoutSessionResponse, addOnsPreviewResponse, addOnsChangeResponse, planPreviewResponse, cancelPreviewResponse,
      billingConflictDetails, paymentProviderUnavailableDetails,
    ]) expect(schemas.has(schema)).toBe(true)
  })

  it.each(BILLING_FIXTURE_CASES.map((c) => [c.name, c] as const))('%s parses with its schema', (_name, c) => {
    const result = c.schema.safeParse(c.value)
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true)
  })

  it.each(BILLING_FIXTURE_CASES.map((c) => [c.name, c] as const))('%s matches its published JSON Schema', (_name, c) => {
    const name = artifactName(c.schema)
    expect(name, 'the schema is registered').toBeDefined()
    const schema = JSON.parse(readFileSync(new URL(`../artifacts/schema/${name}.schema.json`, import.meta.url), 'utf8'))
    const validate = ajv.compile(schema)
    expect(validate(c.value), JSON.stringify(validate.errors)).toBe(true)
  })
})

describe('money and dates as the console writes them', () => {
  it.each([[3451, '34,51 €'], [2900, '29 €'], [123456, '1.234,56 €'], [0, '0 €'], [5, '0,05 €'], [-1403, '-14,03 €'], [13412100, '134.121 €']])('%i → %s', (cents, text) => {
    expect(formatEur(cents)).toBe(text)
  })
  it('refuses a fraction of a cent', () => expect(() => formatEur(1.5)).toThrow())
  it('writes a calendar date in English', () => {
    expect(formatBillingDate('2027-01-02')).toBe('Jan 2, 2027')
    expect(formatBillingDate('2026-12-18')).toBe('Dec 18, 2026')
    expect(() => formatBillingDate('2027-13-02')).toThrow()
    expect(() => formatBillingDate('2027-01-02T00:00:00Z')).toThrow()
  })
  it('gross is net plus VAT', () => {
    expect(billingAmounts.safeParse({ net_cents: 11600, vat_cents: 2204, gross_cents: 13804 }).success).toBe(true)
    expect(billingAmounts.safeParse({ net_cents: 11600, vat_cents: 2204, gross_cents: 13800 }).success).toBe(false)
  })
})

describe('tax', () => {
  it('names the 27 member states', () => {
    expect(EU_COUNTRIES).toHaveLength(27)
    expect(isEuCountry('GR')).toBe(true)
    expect(isEuCountry('CH')).toBe(false)
  })
  it.each([
    ['DE', true, 'de_standard', 19],
    ['DE', false, 'de_standard', 19],
    ['BE', true, 'reverse_charge', 0],
    ['BE', false, 'de_standard', 19],
    ['CH', true, 'outside_eu', 0],
    ['US', false, 'outside_eu', 0],
  ] as const)('%s, VAT ID %s → %s %i %%', (country, has_vat_id, treatment, rate_percent) => {
    expect(expectedTax({ country, has_vat_id })).toEqual({ treatment, rate_percent })
  })
  it('sets the reverse-charge and outside-EU footers, none for German VAT', () => {
    expect(DE_VAT_RATE_PERCENT).toBe(19)
    expect(invoiceFooterFor('de_standard', 'DE123456789')).toBeNull()
    expect(invoiceFooterFor('reverse_charge', 'BE0123456789')).toBe(REVERSE_CHARGE_FOOTER)
    expect(REVERSE_CHARGE_FOOTER).toBe('Reverse charge: the recipient owes the VAT (Steuerschuldnerschaft des Leistungsempfängers).')
    expect(invoiceFooterFor('outside_eu', 'CHE-123.456.789')).toBe(
      'Not taxable in Germany: the place of supply is outside Germany (§ 3a (2) UStG). Tax ID of the recipient: CHE-123.456.789.',
    )
    expect(invoiceFooterFor('outside_eu', null)).toBe('Not taxable in Germany: the place of supply is outside Germany (§ 3a (2) UStG).')
  })
})

describe('the C.4 sentences (fleetless/fleetless#1168, #1355)', () => {
  const values = (over: Partial<C4Values>): C4Values => ({
    org: ORG, plan: 'team', add_ons: { seats: 2, robot_packs: 2 }, current_add_ons: { seats: 2, robot_packs: 1 }, cycle: 'monthly',
    due_today_gross_cents: 5758, period_gross_cents: 106862, from: '2027-01-02', ...over,
  })

  it('has one text id per action, provisional until 25.0.0, and no move to a free plan', () => {
    expect(C4_ACTIONS).toEqual(['checkout', 'add_add_ons', 'remove_add_ons', 'change_plan', 'change_cycle', 'cancel'])
    expect(C4_TEXT_IDS).toHaveLength(C4_ACTIONS.length)
    expect(new Set(C4_TEXT_IDS).size).toBe(C4_ACTIONS.length)
    expect(C4_TEXT_IDS.every((id) => id.startsWith('C4-1494-'))).toBe(true)
  })

  it('checkout: Stripe\'s terms consent, and its own button', () => {
    const checkout = { org: ORG, plan: 'team', add_ons: { seats: 2, robot_packs: 1 }, cycle: 'monthly' } as const
    expect(CHECKOUT_ACTION_LABEL).toBe('Subscribe with obligation to pay')
    expect(c4Declaration('checkout', checkout)).toEqual({
      text_id: 'C4-1494-checkout',
      text: `I order Team with 2 more developer seats and 10 more robots for ${ORG} as a business and ${AGREE}.`,
      action_label: 'Subscribe with obligation to pay',
    })
    expect(f.checkout.consent).toEqual(c4Declaration('checkout', checkout))
    expect(c4Declaration('checkout', { ...checkout, plan: 'core', add_ons: { seats: 0, robot_packs: 0 } }).text).toBe(`I order Core for ${ORG} as a business and ${AGREE}.`)
    expect(c4Declaration('checkout', { ...checkout, add_ons: { seats: 1, robot_packs: 0 } }).text).toBe(`I order Team with 1 more developer seat for ${ORG} as a business and ${AGREE}.`)
  })

  it('add_add_ons, German VAT', () => {
    expect(c4Declaration('add_add_ons', values({}))).toEqual({
      text_id: 'C4-1494-add-add-ons',
      action_label: 'Add 10 robots and pay 57,58 €',
      text: `By selecting “Add 10 robots and pay 57,58 €”, you order Team with 2 more developer seats and 20 more robots for ${ORG} as a business ` +
        `from today, ${AGREE}, and authorise Fleetless to charge 57,58 € now and 1.068,62 € every month from Jan 2, 2027 until you cancel or ` +
        'change the add-ons.',
    })
  })

  it.each([
    ['reverse charge', f.addOns.previewAddReverseCharge, '48,39 €', '898 €'],
    ['outside the EU', f.addOns.previewAddOutsideEu, '48,39 €', '898 €'],
    ['German VAT', f.addOns.previewAddDe, '57,58 €', '1.068,62 €'],
  ] as const)('add_add_ons, %s: the sentence names the gross amounts', (_case, preview, due, monthly) => {
    expect(preview.display.declaration.action_label).toBe(`Add 10 robots and pay ${due}`)
    expect(preview.display.declaration.text).toContain(`to charge ${due} now and ${monthly} every month from Jan 2, 2027`)
  })

  it('add_add_ons counts what is added, seats one by one, robots by ten', () => {
    expect(c4Declaration('add_add_ons', values({ add_ons: { seats: 3, robot_packs: 1 } })).action_label).toBe('Add 1 developer seat and pay 57,58 €')
    expect(c4Declaration('add_add_ons', values({ add_ons: { seats: 4, robot_packs: 3 } })).action_label).toBe('Add 2 developer seats and 20 robots and pay 57,58 €')
  })

  it('remove_add_ons: nothing today, the credit on the next invoice', () => {
    expect(f.addOns.previewRemove.display.declaration).toMatchObject({
      text_id: 'C4-1494-remove-add-ons',
      action_label: 'Remove 1 developer seat',
      text: `By selecting “Remove 1 developer seat”, you order Team with 1 more developer seat and 10 more robots for ${ORG} as a business from ` +
        `today, ${AGREE}, and authorise Fleetless to charge 890,12 € every month from Jan 2, 2027, less the credit for this period, until you ` +
        'cancel or change the add-ons.',
    })
  })

  it('change_plan up pays now; down takes the credit', () => {
    expect(f.plan.previewUpgrade.display.declaration).toMatchObject({
      text_id: 'C4-1494-change-plan',
      action_label: 'Switch to Team and pay 402,49 €',
      text: `By selecting “Switch to Team and pay 402,49 €”, you order Team with 2 more developer seats and 10 more robots, billed every month, ` +
        `for ${ORG} as a business from today, ${AGREE}, and authorise Fleetless to charge 402,49 € now and 949,62 € every month from Jan 2, 2027, ` +
        'until you cancel or change the plan or the add-ons.',
    })
    expect(f.plan.previewDowngrade.display.declaration).toMatchObject({
      text_id: 'C4-1494-change-plan',
      action_label: 'Switch to Core',
      text: `By selecting “Switch to Core”, you order Core, billed every month, for ${ORG} as a business from today, ${AGREE}, and authorise ` +
        'Fleetless to charge 117,81 € every month from Jan 2, 2027, less the credit for this period, until you cancel or change the plan or the add-ons.',
    })
  })

  it('change_cycle to yearly pays the year now; to monthly waits for the paid year\'s end', () => {
    expect(f.plan.previewYearly.display.declaration).toMatchObject({
      text_id: 'C4-1494-change-cycle',
      action_label: 'Switch to yearly and pay 9.365,15 €',
      text: `By selecting “Switch to yearly and pay 9.365,15 €”, you order Team with 2 more developer seats and 10 more robots, billed every ` +
        `year, for ${ORG} as a business from today, ${AGREE}, and authorise Fleetless to charge 9.365,15 € now and 9.824,64 € every year from ` +
        'Dec 18, 2027, until you cancel or change the plan or the add-ons.',
    })
    expect(f.plan.previewMonthly.display.declaration).toMatchObject({
      text_id: 'C4-1494-change-cycle',
      action_label: 'Switch to monthly at period end',
      text: `By selecting “Switch to monthly at period end”, you order Team with 2 more developer seats and 10 more robots, billed every month, ` +
        `for ${ORG} as a business from Nov 2, 2027, ${AGREE}, and authorise Fleetless to charge 949,62 € every month from Nov 2, 2027 until you ` +
        'cancel or change the plan or the add-ons.',
    })
  })

  it('cancel ends the tier and names no tier after it', () => {
    expect(f.cancel.preview.display.declaration).toMatchObject({
      text_id: 'C4-1494-cancel',
      action_label: 'Cancel at period end',
      text: `By selecting “Cancel at period end”, you cancel Team for ${ORG} at the end of the current period, and nothing more is charged.`,
    })
  })

  it('refuses values that cannot describe the action', () => {
    expect(() => c4Declaration('add_add_ons', values({ add_ons: { seats: 2, robot_packs: 1 } }))).toThrow()
    expect(() => c4Declaration('add_add_ons', values({ add_ons: { seats: 1, robot_packs: 2 } }))).toThrow()
    expect(() => c4Declaration('remove_add_ons', values({}))).toThrow()
    expect(() => c4Declaration('change_plan', values({ plan: 'core' }))).toThrow()
    expect(() => c4Declaration('checkout', { org: ORG, plan: 'core', add_ons: { seats: 1, robot_packs: 0 }, cycle: 'monthly' })).toThrow()
    expect(() => c4Declaration('checkout', { org: ORG, plan: 'basic' as 'core', add_ons: { seats: 0, robot_packs: 0 }, cycle: 'monthly' })).toThrow()
  })

  it('a display whose words are not c4Declaration(action, values) does not parse', () => {
    const display = f.addOns.previewAddDe.display
    expect(c4Display.safeParse(display).success).toBe(true)
    expect(c4Display.safeParse({ ...display, declaration: { ...display.declaration, action_label: 'Confirm' } }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, values: { ...display.values, due_today_gross_cents: 1 } }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, action: 'checkout' }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, confirmation_proof: 'short' }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, declaration: { ...display.declaration, dpa: display.declaration.terms } }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, declaration: { ...display.declaration, text_id: 'C4-1355-add-robots' } }).success).toBe(false)
  })
})

describe('the checkout\'s C.4 values', () => {
  it('checkout is written from org, tier, add-ons and cycle only', () => {
    const checkout = { org: ORG, plan: 'team', add_ons: { seats: 0, robot_packs: 3 }, cycle: 'yearly' }
    expect(c4CheckoutValues.safeParse(checkout).success).toBe(true)
    expect(c4CheckoutValues.safeParse({ ...checkout, due_today_gross_cents: 0 }).success).toBe(false)
    expect(c4CheckoutValues.safeParse({ ...checkout, from: '2027-01-02' }).success).toBe(false)
    expect(c4CheckoutValues.safeParse({ ...checkout, plan: 'enterprise' }).success).toBe(false)
    expect(c4CheckoutValues.safeParse({ ...checkout, robots: 4 }).success).toBe(false)
  })
})

describe('a subscription is a base item and add-on items', () => {
  it('lists the base item first, then each add-on above zero', () => {
    expect(subscriptionItemsOf('team', { seats: 2, robot_packs: 1 })).toEqual([
      { kind: 'base', plan: 'team', quantity: 1 }, { kind: 'add_on', add_on: 'seats', quantity: 2 }, { kind: 'add_on', add_on: 'robot_packs', quantity: 1 },
    ])
    expect(subscriptionItemsOf('team', { seats: 0, robot_packs: 3 })).toEqual([{ kind: 'base', plan: 'team', quantity: 1 }, { kind: 'add_on', add_on: 'robot_packs', quantity: 3 }])
    expect(subscriptionItemsOf('core', { seats: 0, robot_packs: 0 })).toEqual([{ kind: 'base', plan: 'core', quantity: 1 }])
  })
  it('a base item is one of a sold tier; an add-on counts at least one unit', () => {
    expect(subscriptionItem.safeParse({ kind: 'base', plan: 'team', quantity: 2 }).success).toBe(false)
    expect(subscriptionItem.safeParse({ kind: 'base', plan: 'enterprise', quantity: 1 }).success).toBe(false)
    expect(subscriptionItem.safeParse({ kind: 'add_on', add_on: 'seats', quantity: 0 }).success).toBe(false)
    expect(subscriptionItem.safeParse({ kind: 'add_on', add_on: 'robots', quantity: 1 }).success).toBe(false)
  })
  it('the billing view lists the items and what each costs a period', () => {
    expect(f.view.team.items).toEqual([
      { item: { kind: 'base', plan: 'team', quantity: 1 }, net_cents: 59800 },
      { item: { kind: 'add_on', add_on: 'seats', quantity: 2 }, net_cents: 10000 },
      { item: { kind: 'add_on', add_on: 'robot_packs', quantity: 1 }, net_cents: 10000 },
    ])
    expect(billingView.safeParse({ ...f.view.team, items: [...f.view.team.items].reverse() }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.team, items: f.view.team.items.slice(0, 2) }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.trial, items: f.view.core.items }).success).toBe(false)
  })
})

describe('the checkout session', () => {
  it('takes tier, cycle, add-ons and an operation key; answers the client secret and the publishable key', () => {
    expect(checkoutSessionRequest.safeParse(f.checkout.request).success).toBe(true)
    expect(checkoutSessionRequest.safeParse(f.checkout.requestCore).success).toBe(true)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.request, plan: 'enterprise' }).success).toBe(false)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.requestCore, add_ons: { seats: 1, robot_packs: 0 } }).success).toBe(false)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.request, robots: 4 }).success).toBe(false)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.request, operation_key: undefined }).success).toBe(false)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.request, country: 'DE' }).success).toBe(false)
    expect(checkoutSessionResponse.safeParse({ client_secret: 'cs_test_x' }).success).toBe(false)
  })
  it('hands out a publishable key, never a secret one', () => {
    expect(stripePublishableKey.safeParse('pk_test_fleetlessFixtureNotARealKey').success).toBe(true)
    expect(stripePublishableKey.safeParse('pk_live_abc123').success).toBe(true)
    expect(stripePublishableKey.safeParse('sk_test_abc123').success).toBe(false)
    expect(stripePublishableKey.safeParse('rk_live_abc123').success).toBe(false)
  })
})

describe('add-ons: preview and change', () => {
  it('requests the add-ons after the change', () => {
    expect(addOnsPreviewRequest.safeParse({ add_ons: { seats: 4, robot_packs: 0 }, operation_key: f.world.OPERATION_KEY }).success).toBe(true)
    expect(addOnsPreviewRequest.safeParse({ add_ons: { seats: -1, robot_packs: 0 }, operation_key: f.world.OPERATION_KEY }).success).toBe(false)
    expect(addOnsPreviewRequest.safeParse({ quantity: 4, operation_key: f.world.OPERATION_KEY }).success).toBe(false)
    expect(addOnsChangeRequest.safeParse({ ...f.addOns.changeRequest, confirmation_proof: undefined }).success).toBe(false)
    expect(addOnsChangeRequest.safeParse({ ...f.addOns.changeRequest, proration_date: undefined }).success).toBe(false)
  })
  it('a preview names the action its direction is, one direction at a time, and fewer charge nothing today', () => {
    const add = f.addOns.previewAddDe
    expect(addOnsPreviewResponse.safeParse({ ...add, add_ons: add.current_add_ons }).success).toBe(false)
    expect(addOnsPreviewResponse.safeParse({ ...add, add_ons: { seats: 1, robot_packs: 2 } }).success).toBe(false)
    expect(addOnsPreviewResponse.safeParse({ ...add, display: f.addOns.previewRemove.display }).success).toBe(false)
    expect(addOnsPreviewResponse.safeParse({ ...f.addOns.previewRemove, due_today: add.due_today }).success).toBe(false)
    expect(addOnsPreviewResponse.safeParse({ ...add, plan: 'core' }).success).toBe(false)
  })
  it('a credit line is negative and nothing else is', () => {
    const remove = f.addOns.previewRemove
    const flipped = { ...remove, next_invoice: { ...remove.next_invoice, lines: remove.next_invoice.lines.map((l) => ({ ...l, net_cents: Math.abs(l.net_cents) })) } }
    expect(addOnsPreviewResponse.safeParse(flipped).success).toBe(false)
  })
  it('the amounts add up: one pack for 15 of 31 days, then 898 € a month', () => {
    const add = f.addOns.previewAddDe
    expect(add.due_today.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(add.due_today.net_cents)
    expect(add.next_invoice.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(add.monthly.net_cents)
    const remove = f.addOns.previewRemove
    expect(remove.next_invoice.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(remove.next_invoice.net_cents)
  })
  it('answers applied, action_required with the key to load Stripe.js, or failed', () => {
    expect(addOnsChangeResponse.safeParse({ state: 'action_required', client_secret: 'pi_x_secret_y', hosted_invoice_url: f.world.HOSTED_INVOICE_URL }).success).toBe(false)
    expect(addOnsChangeResponse.safeParse({ state: 'applied', client_secret: 'x' }).success).toBe(false)
    expect(addOnsChangeResponse.safeParse({ state: 'scheduled', effective_at: f.world.PERIOD_END }).success).toBe(false)
  })
})

describe('tier and cycle: preview and change', () => {
  it('only yearly → monthly waits for the period\'s end, without a proration date', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewMonthly, effective: 'now' }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewMonthly, proration_date: f.world.PRORATION_DATE }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewUpgrade, effective: 'period_end' }).success).toBe(false)
    expect(planChangeConfirmRequest.safeParse(f.plan.changeRequestMonthly).success).toBe(true)
  })
  it('names what Team → Core turns off, and only then', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewDowngrade, turns_off: null }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewUpgrade, turns_off: f.plan.previewDowngrade.turns_off }).success).toBe(false)
  })
  it('names the yearly saving for monthly → yearly only', () => {
    expect(f.plan.previewYearly.yearly_saving_net_cents).toBe(132000)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewUpgrade, yearly_saving_net_cents: 0 }).success).toBe(false)
  })
  it('lists over-limit keys but never live video', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewDowngrade, over_limit: ['live_video_ms_per_month'] }).success).toBe(false)
  })
  it('a cycle change keeps the add-ons; Core takes none', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewYearly, add_ons: { seats: 0, robot_packs: 1 } }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewDowngrade, add_ons: { seats: 1, robot_packs: 0 } }).success).toBe(false)
  })
  it('refuses a tier change together with yearly → monthly (one_change_at_a_time); Core → Team applies at once', () => {
    const monthly = f.plan.previewMonthly
    const combined = {
      ...monthly, current_plan: 'core', current_add_ons: { seats: 0, robot_packs: 0 },
      display: fixtureDisplay('change_plan', { ...monthly.display.values, current_add_ons: { seats: 0, robot_packs: 0 } }),
    }
    expect(planPreviewResponse.safeParse(combined).success).toBe(false)
    expect(billingConflictRule.options).toContain('one_change_at_a_time')
    expect(f.plan.previewUpgrade).toMatchObject({ current_plan: 'core', plan: 'team', effective: 'now', add_ons: { seats: 2, robot_packs: 1 } })
  })
  it('the upgrade preview is the Core world: the difference for 15 days, 402,49 € today', () => {
    expect(f.plan.previewUpgrade.due_today.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(f.plan.previewUpgrade.due_today.net_cents)
    expect(f.plan.previewYearly.due_today.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(f.plan.previewYearly.due_today.net_cents)
    expect(f.plan.previewDowngrade.next_invoice.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(f.plan.previewDowngrade.next_invoice.net_cents)
  })
})

describe('cancel and resume', () => {
  it('a cancel preview shows the cancel display and says until when the org is kept', () => {
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, display: f.addOns.previewRemove.display }).success).toBe(false)
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, kept_until: f.cancel.preview.ends_at }).success).toBe(false)
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, kept_until: null }).success).toBe(false)
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, keep: null }).success).toBe(false)
    expect(f.cancel.response).toEqual({ ends_at: f.cancel.preview.ends_at, kept_until: f.cancel.preview.kept_until })
  })
  it('resume says which scheduled change it released', () => {
    expect(billingResumeResponse.safeParse({ released: 'cancellation' }).success).toBe(true)
    expect(billingResumeResponse.safeParse({ released: 'switch_to_monthly' }).success).toBe(true)
    expect(billingResumeResponse.safeParse({ released: 'plan' }).success).toBe(false)
    expect(billingResumeResponse.safeParse({}).success).toBe(false)
  })
})

describe('the billing view', () => {
  it('a cycle and a period end exist exactly while a subscription does', () => {
    expect(billingView.safeParse({ ...f.view.trial, cycle: 'monthly' }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.team, period_end: null }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.trial, cancel_at_period_end: true }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.cancelScheduled, next_invoice: f.view.team.next_invoice }).success).toBe(false)
  })
  it('has no checkout_processing status: a SEPA mandate makes the subscription active', () => {
    expect(billingView.safeParse({ ...f.view.trial, status: 'checkout_processing' }).success).toBe(false)
  })
  it('names the invoice Keep Team would bring, exactly while a cancellation is scheduled', () => {
    expect(f.view.cancelScheduled.next_invoice_if_kept).toEqual({ at: f.world.PERIOD_END, amounts: { net_cents: 79800, vat_cents: 15162, gross_cents: 94962 } })
    expect(billingView.safeParse({ ...f.view.team, next_invoice_if_kept: f.view.team.next_invoice }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.cancelScheduled, next_invoice_if_kept: null }).success).toBe(true)
  })
  it('names the yearly saving while billed monthly', () => {
    expect(f.view.team.yearly_saving_net_cents).toBe(132000)
    expect(billingView.safeParse({ ...f.view.cycleScheduled, yearly_saving_net_cents: 1 }).success).toBe(false)
  })
  it('one change is scheduled at a time', () => {
    expect(billingView.safeParse({ ...f.view.cancelScheduled, banners: [...f.view.cancelScheduled.banners, ...f.view.cycleScheduled.banners] }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.cancelScheduled, banners: [] }).success).toBe(false)
  })
  it('shows the card\'s expiry next to its label', () => {
    expect(f.view.team).toMatchObject({ payment_method_label: 'Visa •••• 4242', payment_method_expiry: { month: 8, year: 2028 } })
    expect(billingView.safeParse({ ...f.view.trial, payment_method_expiry: { month: 8, year: 2028 } }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.team, payment_method_expiry: { month: 13, year: 2028 } }).success).toBe(false)
  })
  it('carries add-ons, never robots paid; Core takes none', () => {
    expect(billingView.safeParse({ ...f.view.team, robots_paid: 4 }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.core, add_ons: { seats: 1, robot_packs: 0 } }).success).toBe(false)
    expect(limitsResponse.safeParse({ ...f.limits.reached100, robots_paid: 4 }).success).toBe(false)
  })
  it('describes each invoice line, and maps any other billing reason to other', () => {
    expect(f.view.team.invoices.map((i) => i.description)).toEqual(['Team, 2 more developer seats and 10 more robots', '10 robots added', 'Team, 2 more developer seats'])
    const invoice = f.view.team.invoices[0]!
    expect(billingInvoice.safeParse({ ...invoice, reason: 'other' }).success).toBe(true)
    expect(billingInvoice.safeParse({ ...invoice, reason: 'subscription_threshold' }).success).toBe(false)
    expect(billingInvoice.safeParse({ ...invoice, description: '' }).success).toBe(false)
    expect(billingInvoice.safeParse({ ...invoice, add_ons: null }).success).toBe(false)
    expect(billingInvoice.safeParse({ ...invoice, plan: 'core' }).success).toBe(false)
    expect(billingInvoice.safeParse({ ...invoice, plan: null, add_ons: null }).success).toBe(true)
  })
  it('the banners of each state', () => {
    expect(f.view.pastDue.banners.map((b) => b.kind)).toEqual(['past_due'])
    expect(f.view.locked.banners.map((b) => b.kind)).toEqual(['locked'])
    expect(f.view.locked.banners[0]).toMatchObject({ retried_from: '2027-01-05T09:00:00Z', locked_at: '2027-01-16T09:00:00Z', kept_until: '2027-02-15T09:00:00Z' })
    expect(f.view.planEnded.banners.map((b) => b.kind)).toEqual(['locked_plan_ended'])
    expect(f.view.trialEnded.banners.map((b) => b.kind)).toEqual(['locked_trial_ended'])
    expect(f.view.vatUnconfirmed.banners.map((b) => b.kind)).toEqual(['vat_unconfirmed'])
    expect(f.view.cancelScheduled.banners.map((b) => b.kind)).toEqual(['cancel_scheduled'])
    expect(f.view.team.banners).toEqual([])
  })
  it('a developer gets no hosted invoice page', () => {
    for (const dev of [f.view.pastDueDeveloper, f.view.teamDeveloper]) {
      expect(dev.invoices.every((i) => i.hosted_invoice_url === null)).toBe(true)
      expect(dev.banners.every((b) => !('hosted_invoice_url' in b) || b.hosted_invoice_url === null)).toBe(true)
    }
  })
})

describe('the lock and how long the org is kept (P-27)', () => {
  it('every banner that ends in a lock says until when everything is kept, after the lock', () => {
    const cases = [
      [f.view.pastDue, 'lock_at'], [f.view.locked, 'locked_at'], [f.view.planEnded, 'ended_at'], [f.view.trialEnded, 'ended_at'],
      [f.view.vatUnconfirmed, 'ends_at'], [f.view.cancelScheduled, 'ends_at'],
    ] as const
    for (const [view, at] of cases) {
      const banner = view.banners[0] as Record<string, unknown>
      expect(typeof banner.kept_until, banner.kind as string).toBe('string')
      expect(Date.parse(banner.kept_until as string), banner.kind as string).toBeGreaterThan(Date.parse(banner[at] as string))
      const withoutDay = { ...banner, kept_until: null }
      expect(billingView.safeParse({ ...view, banners: [withoutDay] }).success, `${banner.kind as string} without a day`).toBe(false)
    }
  })
  it('names plan_ended in the lock, with the tier that ended', () => {
    expect(f.orgPlan.planEnded).toMatchObject({ plan: 'team', lock: { reason: 'plan_ended', since: f.world.PERIOD_END, kept_until: f.world.PLAN_ENDED_KEPT_UNTIL } })
    const banner = f.view.planEnded.banners[0]!
    expect(banner).toEqual({ kind: 'locked_plan_ended', plan: 'team', ended_at: f.world.PERIOD_END, kept_until: f.world.PLAN_ENDED_KEPT_UNTIL })
  })
  it('names trial_ended in the lock, and the org stays on the trial\'s Core', () => {
    expect(f.orgPlan.trialEnded).toMatchObject({ plan: 'core', trial: { ended: true }, lock: { reason: 'trial_ended', kept_until: f.world.TRIAL_KEPT_UNTIL } })
    expect(orgLock.safeParse(f.orgPlan.trialEnded.lock).success).toBe(true)
    expect(orgLockedDetails.safeParse(f.orgPlan.trialEnded.lock).success).toBe(true)
  })
  it('an end the VAT check set is not the owner\'s cancellation', () => {
    const vat = f.view.vatUnconfirmed
    expect(vat).toMatchObject({ cancel_at_period_end: false, next_invoice_if_kept: null })
    expect(vat.next_invoice).toEqual({ at: f.world.PERIOD_END, amounts: { net_cents: 79800, vat_cents: 0, gross_cents: 79800 } })
    const asCancelled = { ...vat, cancel_at_period_end: true, next_invoice: null }
    expect(billingView.safeParse(asCancelled).success).toBe(false)
    const banner = vat.banners[0]!
    expect(billingView.safeParse({ ...vat, banners: [{ ...banner, then: 'basic' }] }).success).toBe(false)
  })
})

describe('the limit fixtures of the billing page', () => {
  it('Team at 80 % of app users points to Enterprise', () => {
    const users = f.limits.teamNear80.meters.find((m) => m.key === 'app_users')!
    expect(users).toMatchObject({ used: 850, limit: 1000, near: true, reached: false, way_out: 'enterprise' })
  })
  it('Core with its 2 apps points to the tiers', () => {
    const apps = f.limits.coreReached.meters.find((m) => m.key === 'apps')!
    expect(apps).toMatchObject({ used: 2, limit: 2, reached: true, way_out: 'tier' })
  })
  it('Enterprise has no way out', () => {
    expect(f.limits.enterprise.meters.every((m) => m.way_out === null)).toBe(true)
  })
  it('tiers closed', () => {
    expect(f.orgPlan.paidPlansClosed.paid_plans).toBe('closed')
  })
})

describe('the billing refusals', () => {
  it('drops robots_above_plan_max and the Lexware code', () => {
    const codes: readonly string[] = ERROR_CODES
    expect(codes).not.toContain('robots_above_plan_max')
    expect(codes).not.toContain('billing_documents_unavailable')
  })
  it('names Stripe as the payment provider', () => {
    expect(paymentProviderUnavailableDetails.safeParse({ provider: 'stripe', status: 503 }).success).toBe(true)
    expect(paymentProviderUnavailableDetails.safeParse({ provider: 'mollie', status: 503 }).success).toBe(false)
  })
  it('names no_customer, one_change_at_a_time, not_sold and billed; nothing of the switch', () => {
    for (const rule of ['no_customer', 'one_change_at_a_time', 'billed', 'not_scheduled', 'not_sold', 'below_in_use']) expect(billingConflictRule.options).toContain(rule)
    for (const rule of ['not_locked', 'downgrade_scheduled', 'below_robots_in_use']) expect(billingConflictRule.options).not.toContain(rule)
    expect(billingConflictDetails.safeParse({ field: 'plan', rule: 'billed' }).success).toBe(true)
  })
  it('names the limit and what is in use exactly with below_in_use', () => {
    expect(billingConflictDetails.safeParse({ field: 'add_ons', rule: 'below_in_use', limit: 'seats', used: 11 }).success).toBe(true)
    expect(billingConflictDetails.safeParse({ field: 'add_ons', rule: 'below_in_use' }).success).toBe(false)
    expect(billingConflictDetails.safeParse({ field: 'add_ons', rule: 'below_in_use', limit: 'apps', used: 3 }).success).toBe(false)
    expect(billingConflictDetails.safeParse({ field: 'add_ons', rule: 'unchanged', limit: 'robots', used: 4 }).success).toBe(false)
  })
})
