// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { C4_ACTIONS, C4_TEXT_IDS, CHECKOUT_ACTION_LABEL, c4Declaration, orderPhrase, type C4Action, type C4Values } from '../src/index.js'
import { billingFixtures as f } from '../src/fixtures/index.js'

/**
 * The sentences above the buttons, letter for letter. They are legal texts,
 * approved word for word: when one of these fails, the code is wrong. Each
 * stands here whole, so that nothing is put together the way the code does it.
 */
const NONE = { seats: 0, robot_packs: 0 }
const values = (over: Partial<C4Values>): C4Values => ({
  org: 'Northwind Robotics', plan: 'team', add_ons: { seats: 2, robot_packs: 1 }, current_add_ons: { seats: 2, robot_packs: 1 }, cycle: 'monthly',
  due_today_gross_cents: 0, period_gross_cents: 94962, from: '2027-01-02', over_limit: false, ...over,
})

interface Case { name: string, action: Exclude<C4Action, 'checkout'>, values: C4Values, text_id: string, label: string, text: string }

const CASES: Case[] = [
  {
    name: 'adding robots',
    action: 'add_add_ons', values: values({ add_ons: { seats: 2, robot_packs: 2 }, due_today_gross_cents: 5758, period_gross_cents: 106862 }),
    text_id: 'C4-1494-add-add-ons', label: 'Add 10 robots and pay 57,58 €',
    text: 'By selecting “Add 10 robots and pay 57,58 €”, you order Team with 2 more developer seats and 20 more robots for Northwind Robotics as a business from today, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 57,58 € now and 1.068,62 € every month from Jan 2, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'adding a seat, billed yearly',
    action: 'add_add_ons',
    values: values({ add_ons: { seats: 1, robot_packs: 0 }, current_add_ons: NONE, cycle: 'yearly', due_today_gross_cents: 35700, period_gross_cents: 768264, from: '2027-11-02' }),
    text_id: 'C4-1494-add-add-ons', label: 'Add 1 developer seat and pay 357 €',
    text: 'By selecting “Add 1 developer seat and pay 357 €”, you order Team with 1 more developer seat for Northwind Robotics as a business from today, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 357 € now and 7.682,64 € every year from Nov 2, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'removing a seat',
    action: 'remove_add_ons', values: values({ add_ons: { seats: 1, robot_packs: 1 }, period_gross_cents: 89012 }),
    text_id: 'C4-1494-remove-add-ons', label: 'Remove 1 developer seat at period end',
    text: 'By selecting “Remove 1 developer seat at period end”, you order Team with 1 more developer seat and 10 more robots for Northwind Robotics as a business from Jan 2, 2027, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 890,12 € every month from Jan 2, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'removing every add-on, billed yearly',
    action: 'remove_add_ons', values: values({ add_ons: NONE, cycle: 'yearly', period_gross_cents: 696864, from: '2027-11-02' }),
    text_id: 'C4-1494-remove-add-ons', label: 'Remove 2 developer seats and 10 robots at period end',
    text: 'By selecting “Remove 2 developer seats and 10 robots at period end”, you order Team for Northwind Robotics as a business from Nov 2, 2027, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 6.968,64 € every year from Nov 2, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'Core to Team with add-ons',
    action: 'change_plan', values: values({ current_add_ons: NONE, due_today_gross_cents: 40249 }),
    text_id: 'C4-1494-change-plan', label: 'Switch to Team and pay 402,49 €',
    text: 'By selecting “Switch to Team and pay 402,49 €”, you order Team with 2 more developer seats and 10 more robots, billed every month, for Northwind Robotics as a business from today, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 402,49 € now and 949,62 € every month from Jan 2, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'Core to Team without add-ons, billed yearly',
    action: 'change_plan',
    values: values({ add_ons: NONE, current_add_ons: NONE, cycle: 'yearly', due_today_gross_cents: 691164, period_gross_cents: 696864, from: '2027-12-18' }),
    text_id: 'C4-1494-change-plan', label: 'Switch to Team and pay 6.911,64 €',
    text: 'By selecting “Switch to Team and pay 6.911,64 €”, you order Team, billed every year, for Northwind Robotics as a business from today, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 6.911,64 € now and 6.968,64 € every year from Dec 18, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'Team to Core, within Core\'s limits',
    action: 'change_plan', values: values({ plan: 'core', add_ons: NONE, period_gross_cents: 11781 }),
    text_id: 'C4-1494-change-plan', label: 'Switch to Core at period end',
    text: 'By selecting “Switch to Core at period end”, you order Core, billed every month, for Northwind Robotics as a business from Jan 2, 2027, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 117,81 € every month from Jan 2, 2027 until you cancel or change the tier. Team\'s add-ons end on Jan 2, 2027.',
  },
  {
    name: 'Team to Core, above Core\'s limits',
    action: 'change_plan', values: values({ plan: 'core', add_ons: NONE, period_gross_cents: 11781, over_limit: true }),
    text_id: 'C4-1494-change-plan', label: 'Switch to Core at period end',
    text: 'By selecting “Switch to Core at period end”, you order Core, billed every month, for Northwind Robotics as a business from Jan 2, 2027, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 117,81 € every month from Jan 2, 2027 until you cancel or change the tier. Team\'s add-ons end on Jan 2, 2027. What you did not keep is deleted on Jan 2, 2027.',
  },
  {
    name: 'Team to Core, billed yearly',
    action: 'change_plan', values: values({ plan: 'core', add_ons: NONE, cycle: 'yearly', period_gross_cents: 127092, from: '2027-11-02' }),
    text_id: 'C4-1494-change-plan', label: 'Switch to Core at period end',
    text: 'By selecting “Switch to Core at period end”, you order Core, billed every year, for Northwind Robotics as a business from Nov 2, 2027, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 1.270,92 € every year from Nov 2, 2027 until you cancel or change the tier. Team\'s add-ons end on Nov 2, 2027.',
  },
  {
    name: 'monthly to yearly',
    action: 'change_cycle', values: values({ cycle: 'yearly', due_today_gross_cents: 936515, period_gross_cents: 982464, from: '2027-12-18' }),
    text_id: 'C4-1494-change-cycle', label: 'Switch to yearly and pay 9.365,15 €',
    text: 'By selecting “Switch to yearly and pay 9.365,15 €”, you order Team with 2 more developer seats and 10 more robots, billed every year, for Northwind Robotics as a business from today, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 9.365,15 € now and 9.824,64 € every year from Dec 18, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'monthly to yearly with nothing due, on Core',
    action: 'change_cycle', values: values({ plan: 'core', add_ons: NONE, current_add_ons: NONE, cycle: 'yearly', period_gross_cents: 127092, from: '2027-12-18' }),
    text_id: 'C4-1494-change-cycle', label: 'Switch to yearly',
    text: 'By selecting “Switch to yearly”, you order Core, billed every year, for Northwind Robotics as a business from today, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 1.270,92 € every year from Dec 18, 2027, less the credit for this period, until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'yearly to monthly',
    action: 'change_cycle', values: values({ from: '2027-11-02' }),
    text_id: 'C4-1494-change-cycle', label: 'Switch to monthly at period end',
    text: 'By selecting “Switch to monthly at period end”, you order Team with 2 more developer seats and 10 more robots, billed every month, for Northwind Robotics as a business from Nov 2, 2027, agree to the Terms of Service and the Data Processing Agreement, and authorise Fleetless to charge 949,62 € every month from Nov 2, 2027 until you cancel or change the tier or the add-ons.',
  },
  {
    name: 'a cancellation',
    action: 'cancel', values: values({ period_gross_cents: 0 }),
    text_id: 'C4-1494-cancel', label: 'Cancel at period end',
    text: 'By selecting “Cancel at period end”, you cancel Team for Northwind Robotics at the end of the current period, under the Terms of Service and the Data Processing Agreement. Northwind Robotics is then locked and kept for at least 30 days for export or a new tier; we tell the owners before we delete it. Nothing more is charged.',
  },
  {
    name: 'a cancellation of Core',
    action: 'cancel', values: values({ plan: 'core', add_ons: NONE, current_add_ons: NONE, period_gross_cents: 0 }),
    text_id: 'C4-1494-cancel', label: 'Cancel at period end',
    text: 'By selecting “Cancel at period end”, you cancel Core for Northwind Robotics at the end of the current period, under the Terms of Service and the Data Processing Agreement. Northwind Robotics is then locked and kept for at least 30 days for export or a new tier; we tell the owners before we delete it. Nothing more is charged.',
  },
]

describe('the C.4 sentences, letter for letter', () => {
  it.each(CASES)('$name', ({ action, values: v, text_id, label, text }) => {
    expect(c4Declaration(action, v)).toEqual({ text_id, action_label: label, text })
  })

  it.each([
    ['Team with add-ons', 'team', { seats: 2, robot_packs: 1 }, 'I order Team with 2 more developer seats and 10 more robots for Northwind Robotics as a business and agree to the Terms of Service and the Data Processing Agreement.'],
    ['Team with one seat', 'team', { seats: 1, robot_packs: 0 }, 'I order Team with 1 more developer seat for Northwind Robotics as a business and agree to the Terms of Service and the Data Processing Agreement.'],
    ['Core', 'core', NONE, 'I order Core for Northwind Robotics as a business and agree to the Terms of Service and the Data Processing Agreement.'],
  ] as const)('the first order, %s: Stripe\'s terms consent, and its own button', (_name, plan, add_ons, text) => {
    expect(c4Declaration('checkout', { org: 'Northwind Robotics', plan, add_ons, cycle: 'monthly' })).toEqual({
      text_id: 'C4-1494-checkout', action_label: 'Subscribe with obligation to pay', text,
    })
    expect(CHECKOUT_ACTION_LABEL).toBe('Subscribe with obligation to pay')
  })

  it('every action has a sentence here and one text id', () => {
    expect(C4_ACTIONS).toEqual(['checkout', 'add_add_ons', 'remove_add_ons', 'change_plan', 'change_cycle', 'cancel'])
    expect(C4_TEXT_IDS).toEqual([
      'C4-1494-checkout', 'C4-1494-add-add-ons', 'C4-1494-remove-add-ons', 'C4-1494-change-plan', 'C4-1494-change-cycle', 'C4-1494-cancel',
    ])
    expect(new Set(['checkout', ...CASES.map((c) => c.action)])).toEqual(new Set(C4_ACTIONS))
  })
})

describe('orderPhrase', () => {
  it.each([
    ['Team with add-ons', 'team', { seats: 2, robot_packs: 1 }, 'Team with 2 more developer seats and 10 more robots'],
    ['Team with one seat', 'team', { seats: 1, robot_packs: 0 }, 'Team with 1 more developer seat'],
    ['Team with two robot packs', 'team', { seats: 0, robot_packs: 2 }, 'Team with 20 more robots'],
    ['Team', 'team', NONE, 'Team'],
    ['Core', 'core', NONE, 'Core'],
  ] as const)('%s: the words of the checkout\'s sentence', (_name, plan, add_ons, phrase) => {
    expect(orderPhrase(plan, add_ons)).toBe(phrase)
    expect(c4Declaration('checkout', { org: 'Northwind Robotics', plan, add_ons, cycle: 'yearly' }).text)
      .toContain(`I order ${phrase} for Northwind Robotics as a business`)
  })

  it.each(CASES.filter((c) => c.action !== 'cancel'))('$name: the words of its sentence', ({ action, values: v }) => {
    expect(c4Declaration(action, v).text).toMatch(new RegExp(`you order ${orderPhrase(v.plan, v.add_ons)}(?:,| for )`))
  })

  it('refuses add-ons on Core', () => {
    expect(() => orderPhrase('core', { seats: 1, robot_packs: 0 })).toThrow()
  })
})

describe('the sentences in the fixtures', () => {
  it.each([
    ['reverse charge', f.addOns.previewAddReverseCharge, '48,39 €', '898 €'],
    ['outside the EU', f.addOns.previewAddOutsideEu, '48,39 €', '898 €'],
    ['German VAT', f.addOns.previewAddDe, '57,58 €', '1.068,62 €'],
  ] as const)('name the gross amounts: %s', (_case, preview, due, monthly) => {
    expect(preview.display.declaration.action_label).toBe(`Add 10 robots and pay ${due}`)
    expect(preview.display.declaration.text).toContain(`to charge ${due} now and ${monthly} every month from Jan 2, 2027`)
  })

  it('are the approved ones', () => {
    const texts = CASES.map((c) => c.text)
    const shown = [f.addOns.previewAddDe, f.addOns.previewRemove, f.plan.previewUpgrade, f.plan.previewDowngrade, f.plan.previewYearly, f.plan.previewMonthly, f.cancel.preview]
    for (const { display } of shown) expect(texts, display.action).toContain(display.declaration.text)
  })
})

describe('c4Declaration refuses values that cannot describe the action', () => {
  it.each([
    ['an add-ons change that changes nothing', 'add_add_ons', {}],
    ['a removal that changes nothing', 'remove_add_ons', {}],
    ['one add-on more and another fewer', 'add_add_ons', { add_ons: { seats: 1, robot_packs: 2 } }],
    ['add-ons on Core', 'change_plan', { plan: 'core' }],
    ['an amount due now for fewer add-ons', 'remove_add_ons', { add_ons: NONE, due_today_gross_cents: 1 }],
    ['an amount due now for Team to Core', 'change_plan', { plan: 'core', add_ons: NONE, due_today_gross_cents: 1 }],
    ['an amount due now for yearly to monthly', 'change_cycle', { due_today_gross_cents: 1 }],
    ['a deletion on a move to Team', 'change_plan', { current_add_ons: NONE, over_limit: true }],
    ['a deletion on a cancellation', 'cancel', { over_limit: true }],
  ] as const)('%s', (_name, action, over) => {
    expect(() => c4Declaration(action, values(over))).toThrow()
  })
  it('a checkout of add-ons on Core, or of a tier that is not sold', () => {
    expect(() => c4Declaration('checkout', { org: 'Northwind Robotics', plan: 'core', add_ons: { seats: 1, robot_packs: 0 }, cycle: 'monthly' })).toThrow()
    expect(() => c4Declaration('checkout', { org: 'Northwind Robotics', plan: 'basic' as 'core', add_ons: NONE, cycle: 'monthly' })).toThrow()
  })
})
