// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import * as formatsModule from 'ajv-formats'
import { describe, expect, it } from 'vitest'
import {
  BILLING_FIXTURE_CASES,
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
  billingFixtures,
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
  fixtureDisplay,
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
  planChangePrepareResponse,
  planPreviewResponse,
  robotsAbovePlanMaxDetails,
  robotsChangeRequest,
  robotsChangeResponse,
  robotsPreviewRequest,
  robotsPreviewResponse,
  stripePublishableKey,
  type C4Values,
} from '../src/index.js'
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
      'basic', 'plus', 'pro', 'proDeveloper', 'pastDue', 'pastDueDeveloper', 'locked', 'planEnded', 'vatUnconfirmed', 'cancelScheduled',
      'cycleScheduled', 'unavailable', 'vatUnconfirmedWithinBasic',
    ]) expect(names).toContain(`view.${state}`)
    for (const state of ['basic', 'plus', 'pro', 'pastDue', 'locked', 'planEnded', 'cancelScheduled', 'paidPlansClosed']) expect(names).toContain(`orgPlan.${state}`)
    expect(names).toEqual(expect.arrayContaining([
      'limits.near80', 'limits.proNear80', 'limits.plusAppsReached', 'limits.reached100', 'cancel.preview', 'cancel.previewWithinBasic',
      'cancel.resumeReleasedCancellation', 'cancel.resumeReleasedSwitch',
    ]))
    expect(names.some((n) => n.includes('checkoutProcessing'))).toBe(false)
    const schemas = new Set(BILLING_FIXTURE_CASES.map((c) => c.schema))
    for (const schema of [
      billingView, checkoutSessionResponse, robotsPreviewResponse, robotsChangeResponse, planPreviewResponse, cancelPreviewResponse,
      planChangePrepareResponse, robotsAbovePlanMaxDetails, billingConflictDetails, paymentProviderUnavailableDetails,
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
    org: ORG, plan: 'pro', robots: 5, current_robots: 4, cycle: 'monthly', due_today_gross_cents: 1670, period_gross_cents: 17255, from: '2027-01-02', ...over,
  })

  it('has one approved text id per action', () => {
    expect(C4_ACTIONS).toEqual(['checkout', 'add_robots', 'remove_robots', 'change_plan', 'change_cycle', 'cancel', 'keep_basic'])
    expect(new Set(C4_TEXT_IDS).size).toBe(C4_ACTIONS.length)
  })

  it('checkout: Stripe\'s terms consent, and its own button', () => {
    const checkout = { org: ORG, plan: 'pro', robots: 4, cycle: 'monthly' } as const
    expect(CHECKOUT_ACTION_LABEL).toBe('Subscribe with obligation to pay')
    expect(c4Declaration('checkout', checkout)).toEqual({
      text_id: 'C4-1355-checkout',
      text: `I order Pro with 4 robots for ${ORG} as a business and ${AGREE}.`,
      action_label: 'Subscribe with obligation to pay',
    })
    expect(f.checkout.consent.action_label).toBe('Subscribe with obligation to pay')
    expect(c4Declaration('checkout', { ...checkout, plan: 'plus', robots: 1 }).text).toBe(`I order Plus with 1 robot for ${ORG} as a business and ${AGREE}.`)
  })

  it('checkout is written from org, plan, robots and cycle only', () => {
    expect(c4CheckoutValues.safeParse({ org: ORG, plan: 'pro', robots: 4, cycle: 'yearly' }).success).toBe(true)
    expect(c4CheckoutValues.safeParse({ org: ORG, plan: 'pro', robots: 4, cycle: 'yearly', due_today_gross_cents: 0 }).success).toBe(false)
    expect(c4CheckoutValues.safeParse({ org: ORG, plan: 'pro', robots: 4, cycle: 'yearly', from: '2027-01-02' }).success).toBe(false)
    expect(c4CheckoutValues.safeParse({ org: ORG, plan: 'basic', robots: 1, cycle: 'monthly' }).success).toBe(false)
    expect(c4CheckoutValues.safeParse({ org: ORG, plan: 'pro', robots: 101, cycle: 'monthly' }).success).toBe(false)
  })

  it('add_robots, German VAT', () => {
    expect(c4Declaration('add_robots', values({}))).toEqual({
      text_id: 'C4-1355-add-robots',
      action_label: 'Add 1 robot and pay 16,70 €',
      text: `By selecting “Add 1 robot and pay 16,70 €”, you order Pro with 5 robots for ${ORG} as a business from today, ${AGREE}, and authorise ` +
        'Fleetless to charge 16,70 € now and 172,55 € every month from Jan 2, 2027 until you cancel or change the number of robots.',
    })
  })

  it.each([
    ['reverse charge', f.robots.previewAddReverseCharge, '14,03 €', '145 €'],
    ['outside the EU', f.robots.previewAddOutsideEu, '14,03 €', '145 €'],
    ['German VAT', f.robots.previewAddDe, '16,70 €', '172,55 €'],
  ] as const)('add_robots, %s: the sentence names the gross amounts', (_case, preview, due, monthly) => {
    expect(preview.display.declaration.action_label).toBe(`Add 1 robot and pay ${due}`)
    expect(preview.display.declaration.text).toContain(`to charge ${due} now and ${monthly} every month from Jan 2, 2027`)
  })

  it('add_robots counts the robots added, plural', () => {
    expect(c4Declaration('add_robots', values({ robots: 7 })).action_label).toBe('Add 3 robots and pay 16,70 €')
  })

  it('remove_robots: nothing today, the credit on the next invoice', () => {
    expect(c4Declaration('remove_robots', values({ robots: 3, due_today_gross_cents: 0, period_gross_cents: 10353 }))).toEqual({
      text_id: 'C4-1355-remove-robots',
      action_label: 'Remove 1 robot',
      text: `By selecting “Remove 1 robot”, you order Pro with 3 robots for ${ORG} as a business from today, ${AGREE}, and authorise Fleetless ` +
        'to charge 103,53 € every month from Jan 2, 2027, less the credit for this period, until you cancel or change the number of robots.',
    })
  })

  it('change_plan up pays now; down takes the credit', () => {
    expect(c4Declaration('change_plan', values({ robots: 4, due_today_gross_cents: 2304, period_gross_cents: 13804 }))).toEqual({
      text_id: 'C4-1355-change-plan',
      action_label: 'Switch to Pro and pay 23,04 €',
      text: `By selecting “Switch to Pro and pay 23,04 €”, you order Pro with 4 robots, billed every month, for ${ORG} as a business from today, ` +
        `${AGREE}, and authorise Fleetless to charge 23,04 € now and 138,04 € every month from Jan 2, 2027, until you cancel or change the plan or the number of robots.`,
    })
    expect(c4Declaration('change_plan', values({ plan: 'plus', robots: 4, due_today_gross_cents: 0, period_gross_cents: 9044 }))).toEqual({
      text_id: 'C4-1355-change-plan',
      action_label: 'Switch to Plus',
      text: `By selecting “Switch to Plus”, you order Plus with 4 robots, billed every month, for ${ORG} as a business from today, ${AGREE}, and ` +
        'authorise Fleetless to charge 90,44 € every month from Jan 2, 2027, less the credit for this period, until you cancel or change the plan or the number of robots.',
    })
  })

  it('change_cycle to yearly pays the year now; to monthly waits for the paid year\'s end', () => {
    expect(f.plan.previewYearly.display.declaration).toMatchObject({
      text_id: 'C4-1355-change-cycle',
      action_label: 'Switch to yearly and pay 1.341,21 €',
      text: `By selecting “Switch to yearly and pay 1.341,21 €”, you order Pro with 4 robots, billed every year, for ${ORG} as a business from ` +
        `today, ${AGREE}, and authorise Fleetless to charge 1.341,21 € now and 1.408,01 € every year from Dec 18, 2027, until you cancel or ` +
        'change the plan or the number of robots.',
    })
    expect(f.plan.previewMonthly.display.declaration).toMatchObject({
      text_id: 'C4-1355-change-cycle',
      action_label: 'Switch to monthly at period end',
      text: `By selecting “Switch to monthly at period end”, you order Pro with 4 robots, billed every month, for ${ORG} as a business from ` +
        `Nov 2, 2027, ${AGREE}, and authorise Fleetless to charge 138,04 € every month from Nov 2, 2027 until you cancel or change the plan or the number of robots.`,
    })
  })

  it('cancel and keep_basic keep their 20.0.0 sentences', () => {
    expect(f.cancel.preview.display.declaration).toMatchObject({
      text_id: 'C4-1355-cancel',
      action_label: 'Cancel at period end',
      text: `By selecting “Cancel at period end”, you cancel Pro for ${ORG} at the end of the current period; ${ORG} then stays on Basic under ` +
        'the Terms of Service and the Data Processing Agreement, and nothing more is charged.',
    })
    expect(f.plan.prepareKeepBasic.display.declaration).toMatchObject({
      text_id: 'C4-1355-keep-basic',
      action_label: 'Delete the rest and stay on Basic',
      text: `By selecting “Delete the rest and stay on Basic”, ${ORG} stays on Basic under the Terms of Service and the Data Processing ` +
        'Agreement; what you did not keep is deleted, and nothing is charged.',
    })
  })

  it('refuses values that cannot describe the action', () => {
    expect(() => c4Declaration('add_robots', values({ robots: 4 }))).toThrow()
    expect(() => c4Declaration('remove_robots', values({ robots: 5 }))).toThrow()
    expect(() => c4Declaration('keep_basic', values({ plan: 'basic' }))).toThrow()
    expect(() => c4Declaration('cancel', values({ cycle: null }))).toThrow()
    expect(() => c4Declaration('checkout', { org: ORG, plan: 'basic' as 'pro', robots: 1, cycle: 'monthly' })).toThrow()
  })

  it('a display whose words are not c4Declaration(action, values) does not parse', () => {
    const display = f.robots.previewAddDe.display
    expect(c4Display.safeParse(display).success).toBe(true)
    expect(c4Display.safeParse({ ...display, declaration: { ...display.declaration, action_label: 'Confirm' } }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, values: { ...display.values, due_today_gross_cents: 1 } }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, action: 'checkout' }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, confirmation_proof: 'short' }).success).toBe(false)
    expect(c4Display.safeParse({ ...display, declaration: { ...display.declaration, dpa: display.declaration.terms } }).success).toBe(false)
  })
})

describe('the checkout session', () => {
  it('takes plan, cycle, robots and an operation key; answers the client secret and the publishable key', () => {
    expect(checkoutSessionRequest.safeParse(f.checkout.request).success).toBe(true)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.request, plan: 'basic' }).success).toBe(false)
    expect(checkoutSessionRequest.safeParse({ ...f.checkout.request, robots: 101 }).success).toBe(false)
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

describe('robots: preview and change', () => {
  it('requests 1 to 100 robots', () => {
    expect(robotsPreviewRequest.safeParse({ quantity: 100, operation_key: f.world.OPERATION_KEY }).success).toBe(true)
    expect(robotsPreviewRequest.safeParse({ quantity: 101, operation_key: f.world.OPERATION_KEY }).success).toBe(false)
    expect(robotsChangeRequest.safeParse({ ...f.robots.changeRequest, confirmation_proof: undefined }).success).toBe(false)
    expect(robotsChangeRequest.safeParse({ ...f.robots.changeRequest, proration_date: undefined }).success).toBe(false)
  })
  it('a preview names the action its direction is, and a decrease charges nothing today', () => {
    const add = f.robots.previewAddDe
    expect(robotsPreviewResponse.safeParse({ ...add, quantity: 4 }).success).toBe(false)
    expect(robotsPreviewResponse.safeParse({ ...add, display: f.robots.previewRemove.display }).success).toBe(false)
    expect(robotsPreviewResponse.safeParse({ ...f.robots.previewRemove, due_today: add.due_today }).success).toBe(false)
  })
  it('a credit line is negative and nothing else is', () => {
    const remove = f.robots.previewRemove
    const flipped = { ...remove, next_invoice: { ...remove.next_invoice, lines: remove.next_invoice.lines.map((l) => ({ ...l, net_cents: Math.abs(l.net_cents) })) } }
    expect(robotsPreviewResponse.safeParse(flipped).success).toBe(false)
  })
  it('answers applied, action_required with the key to load Stripe.js, or failed', () => {
    expect(robotsChangeResponse.safeParse({ state: 'action_required', client_secret: 'pi_x_secret_y', hosted_invoice_url: f.world.HOSTED_INVOICE_URL }).success).toBe(false)
    expect(robotsChangeResponse.safeParse({ state: 'applied', client_secret: 'x' }).success).toBe(false)
    expect(robotsChangeResponse.safeParse({ state: 'scheduled', effective_at: f.world.PERIOD_END }).success).toBe(false)
  })
})

describe('plan and cycle: preview and change', () => {
  it('only yearly → monthly waits for the period\'s end, without a proration date', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewMonthly, effective: 'now' }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewMonthly, proration_date: f.world.PRORATION_DATE }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewUpgrade, effective: 'period_end' }).success).toBe(false)
    expect(planChangeConfirmRequest.safeParse(f.plan.changeRequestMonthly).success).toBe(true)
  })
  it('names what Pro → Plus turns off, and only then', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewDowngrade, turns_off: null }).success).toBe(false)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewUpgrade, turns_off: f.plan.previewDowngrade.turns_off }).success).toBe(false)
  })
  it('names the yearly saving for monthly → yearly only', () => {
    expect(f.plan.previewYearly.yearly_saving_net_cents).toBe(20880)
    expect(planPreviewResponse.safeParse({ ...f.plan.previewUpgrade, yearly_saving_net_cents: 0 }).success).toBe(false)
  })
  it('lists over-limit keys but never live video', () => {
    expect(planPreviewResponse.safeParse({ ...f.plan.previewDowngrade, over_limit: ['live_video_ms_per_month'] }).success).toBe(false)
  })
  it('refuses a plan change together with yearly → monthly (one_change_at_a_time); Plus → Pro applies at once', () => {
    const monthly = f.plan.previewMonthly
    const combined = { ...monthly, current_plan: 'plus', display: fixtureDisplay('change_plan', { ...monthly.display.values }) }
    expect(planPreviewResponse.safeParse(combined).success).toBe(false)
    expect(billingConflictRule.options).toContain('one_change_at_a_time')
    expect(f.plan.previewUpgrade).toMatchObject({ current_plan: 'plus', plan: 'pro', effective: 'now', robots: 2 })
  })
  it('the upgrade preview is the Plus world: 2 robots, 11,51 € today', () => {
    expect(f.plan.previewUpgrade.display.declaration.action_label).toBe('Switch to Pro and pay 11,51 €')
    expect(f.plan.previewUpgrade.due_today.lines.reduce((sum, l) => sum + l.net_cents, 0)).toBe(f.plan.previewUpgrade.due_today.net_cents)
  })
})

describe('cancel and the move to Basic', () => {
  it('a cancel preview shows the cancel display, and Pro\'s features when Pro ends', () => {
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, display: f.robots.previewRemove.display }).success).toBe(false)
    expect(cancelPreviewResponse.safeParse({ ...f.cancel.preview, turns_off: null }).success).toBe(false)
  })
  it('a cancel within Basic\'s limits has nothing to choose', () => {
    expect(f.cancel.previewRequestWithinBasic.keep).toBeNull()
    expect(f.cancel.previewWithinBasic.over_limit).toEqual([])
  })
  it('resume says which scheduled change it released', () => {
    expect(billingResumeResponse.safeParse({ released: 'cancellation' }).success).toBe(true)
    expect(billingResumeResponse.safeParse({ released: 'switch_to_monthly' }).success).toBe(true)
    expect(billingResumeResponse.safeParse({ released: 'plan' }).success).toBe(false)
    expect(billingResumeResponse.safeParse({}).success).toBe(false)
  })
  it('a prepared move to Basic shows keep_basic for the same change', () => {
    expect(planChangePrepareResponse.safeParse({ ...f.plan.prepareKeepBasic, change_id: f.world.DECISION_ID }).success).toBe(false)
    const cancel = fixtureDisplay('cancel', { ...f.cancel.preview.display.values }, f.plan.prepareKeepBasic.change_id)
    expect(planChangePrepareResponse.safeParse({ ...f.plan.prepareKeepBasic, display: cancel }).success).toBe(false)
  })
})

describe('the billing view', () => {
  it('a cycle and a period end exist exactly while a subscription does', () => {
    expect(billingView.safeParse({ ...f.view.basic, cycle: 'monthly' }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.pro, period_end: null }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.basic, cancel_at_period_end: true }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.cancelScheduled, next_invoice: f.view.pro.next_invoice }).success).toBe(false)
  })
  it('has no checkout_processing status: a SEPA mandate makes the subscription active', () => {
    expect(billingView.safeParse({ ...f.view.basic, status: 'checkout_processing' }).success).toBe(false)
  })
  it('names the invoice Keep Pro would bring, exactly while a cancellation is scheduled', () => {
    expect(f.view.cancelScheduled.next_invoice_if_kept).toEqual({ at: f.world.PERIOD_END, amounts: { net_cents: 11600, vat_cents: 2204, gross_cents: 13804 } })
    expect(billingView.safeParse({ ...f.view.pro, next_invoice_if_kept: f.view.pro.next_invoice }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.cancelScheduled, next_invoice_if_kept: null }).success).toBe(true)
  })
  it('one change is scheduled at a time', () => {
    expect(billingView.safeParse({ ...f.view.cancelScheduled, banners: [...f.view.cancelScheduled.banners, ...f.view.cycleScheduled.banners] }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.cancelScheduled, banners: [] }).success).toBe(false)
  })
  it('shows the card\'s expiry next to its label', () => {
    expect(f.view.pro).toMatchObject({ payment_method_label: 'Visa •••• 4242', payment_method_expiry: { month: 8, year: 2028 } })
    expect(billingView.safeParse({ ...f.view.basic, payment_method_expiry: { month: 8, year: 2028 } }).success).toBe(false)
    expect(billingView.safeParse({ ...f.view.pro, payment_method_expiry: { month: 13, year: 2028 } }).success).toBe(false)
  })
  it('counts robots paid from 1 to 100 on every read', () => {
    expect(billingView.safeParse({ ...f.view.pro, robots_paid: 101 }).success).toBe(false)
    expect(limitsResponse.safeParse({ ...f.limits.robotsAtPlanMax, robots_paid: 101 }).success).toBe(false)
    expect(orgPlan.safeParse({ ...f.orgPlan.pro, robots_paid: 0 }).success).toBe(false)
  })
  it('describes each invoice line, and maps any other billing reason to other', () => {
    expect(f.view.pro.invoices.map((i) => i.description)).toEqual(['Pro, 4 robots', '1 robot added', 'Pro, 3 robots'])
    const invoice = f.view.pro.invoices[0]!
    expect(billingInvoice.safeParse({ ...invoice, reason: 'other' }).success).toBe(true)
    expect(billingInvoice.safeParse({ ...invoice, reason: 'subscription_threshold' }).success).toBe(false)
    expect(billingInvoice.safeParse({ ...invoice, description: '' }).success).toBe(false)
  })
  it('the banners of each state', () => {
    expect(f.view.pastDue.banners.map((b) => b.kind)).toEqual(['past_due'])
    expect(f.view.locked.banners.map((b) => b.kind)).toEqual(['locked'])
    expect(f.view.locked.banners[0]).toMatchObject({ retried_from: '2027-01-05T09:00:00Z', locked_at: '2027-01-16T09:00:00Z' })
    expect(f.view.planEnded.banners.map((b) => b.kind)).toEqual(['locked_plan_ended'])
    expect(f.view.vatUnconfirmed.banners[0]).toMatchObject({ kind: 'vat_unconfirmed', then: 'locked' })
    expect(f.view.vatUnconfirmed.banners.map((b) => b.kind)).toEqual(['vat_unconfirmed'])
    expect(f.view.cancelScheduled.banners.map((b) => b.kind)).toEqual(['cancel_scheduled'])
    expect(f.view.pro.banners).toEqual([])
  })
  it('a developer gets no hosted invoice page', () => {
    for (const dev of [f.view.pastDueDeveloper, f.view.proDeveloper]) {
      expect(dev.invoices.every((i) => i.hosted_invoice_url === null)).toBe(true)
      expect(dev.banners.every((b) => !('hosted_invoice_url' in b) || b.hosted_invoice_url === null)).toBe(true)
    }
  })
})

describe('the lock after a plan ended', () => {
  it('names plan_ended in the lock and in org_locked', () => {
    expect(orgLock.safeParse({ reason: 'plan_ended', since: f.world.PERIOD_END }).success).toBe(true)
    expect(orgLockedDetails.safeParse({ reason: 'plan_ended' }).success).toBe(true)
    expect(f.orgPlan.planEnded).toMatchObject({ plan: 'basic', lock: { reason: 'plan_ended' } })
  })
  it('its banner has no invoice and names what Basic cannot hold', () => {
    const banner = f.view.planEnded.banners[0]!
    expect(banner).toMatchObject({ kind: 'locked_plan_ended', plan: 'pro', over_limit: ['robots', 'app_users', 'seats', 'apps'] })
    expect('invoice_number' in banner).toBe(false)
    expect(billingView.safeParse({ ...f.view.planEnded, banners: [{ ...banner, over_limit: [] }] }).success).toBe(false)
  })
  it('an end the VAT check set is not the owner\'s cancellation', () => {
    const vat = f.view.vatUnconfirmed
    expect(vat).toMatchObject({ cancel_at_period_end: false, next_invoice_if_kept: null })
    expect(vat.next_invoice).toEqual({ at: f.world.PERIOD_END, amounts: { net_cents: 11600, vat_cents: 0, gross_cents: 11600 } })
    expect(vat.banners.map((b) => b.kind)).toEqual(['vat_unconfirmed'])
    const asCancelled = { ...vat, cancel_at_period_end: true, next_invoice: null }
    expect(billingView.safeParse(asCancelled).success).toBe(false)
    expect(f.view.vatUnconfirmedWithinBasic.banners[0]).toMatchObject({ kind: 'vat_unconfirmed', then: 'basic' })
  })
  it('the VAT ID banner says what follows its deadline', () => {
    const banner = f.view.vatUnconfirmed.banners[0]!
    expect(billingView.safeParse({ ...f.view.vatUnconfirmed, banners: [{ ...banner, then: 'basic' }] }).success).toBe(true)
    expect(billingView.safeParse({ ...f.view.vatUnconfirmed, banners: [{ ...banner, then: 'enterprise' }] }).success).toBe(false)
  })
})

describe('the limit fixtures of the billing page', () => {
  it('Pro at 80 % of app users points to Enterprise', () => {
    const users = f.limits.proNear80.meters.find((m) => m.key === 'app_users')!
    expect(users).toMatchObject({ used: 415, limit: 500, near: true, reached: false, way_out: 'enterprise' })
  })
  it('Plus with its 5 apps points to Pro', () => {
    const apps = f.limits.plusAppsReached.meters.find((m) => m.key === 'apps')!
    expect(apps).toMatchObject({ used: 5, limit: 5, reached: true, way_out: 'upgrade_pro' })
  })
  it('paid plans closed', () => {
    expect(f.orgPlan.paidPlansClosed.paid_plans).toBe('closed')
  })
})

describe('the billing refusals', () => {
  it('registers robots_above_plan_max before the collections, and drops the Lexware code', () => {
    const codes: readonly string[] = ERROR_CODES
    expect(codes).toContain('robots_above_plan_max')
    expect(codes.indexOf('robots_above_plan_max')).toBeLessThan(codes.indexOf('record_referenced'))
    expect(codes).not.toContain('billing_documents_unavailable')
    expect(robotsAbovePlanMaxDetails.safeParse({ max: 100, requested: 101 }).success).toBe(true)
    expect(robotsAbovePlanMaxDetails.safeParse({ max: 50, requested: 51 }).success).toBe(false)
  })
  it('names Stripe as the payment provider', () => {
    expect(paymentProviderUnavailableDetails.safeParse({ provider: 'stripe', status: 503 }).success).toBe(true)
    expect(paymentProviderUnavailableDetails.safeParse({ provider: 'mollie', status: 503 }).success).toBe(false)
  })
  it('names no_customer, one_change_at_a_time and billed', () => {
    for (const rule of ['no_customer', 'one_change_at_a_time', 'billed', 'not_scheduled', 'downgrade_scheduled']) expect(billingConflictRule.options).toContain(rule)
    expect(billingConflictDetails.safeParse({ field: 'plan', rule: 'billed' }).success).toBe(true)
  })
  it('names robots_in_use exactly with below_robots_in_use', () => {
    expect(billingConflictDetails.safeParse({ field: 'quantity', rule: 'below_robots_in_use' }).success).toBe(false)
    expect(billingConflictDetails.safeParse({ field: 'quantity', rule: 'unchanged', robots_in_use: 4 }).success).toBe(false)
  })
})
