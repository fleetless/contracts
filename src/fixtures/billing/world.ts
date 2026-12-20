// SPDX-License-Identifier: Apache-2.0
/**
 * The world every billing fixture is set in. Northwind Robotics is on Team, monthly,
 * with 2 more developer seats and one robot pack (10 more robots): 798 € a
 * month net. The period runs from Dec 2, 2026 to Jan 2, 2027; today is
 * Dec 18, 2026, 15 of 31 days left. Every id, key and URL is made up and
 * obviously so: none of them names a real Stripe object.
 */
import { DPA_VERSION, DPA_VERSION_DATE, DPA_VERSION_URL, TERMS_VERSION, TERMS_VERSION_DATE, TERMS_VERSION_URL } from '../../legal.js'

export const ORG_NAME = 'Northwind Robotics'
export const ORG_ID = '7d0f3c1e-6a52-4c11-9a8e-2f5b0c9e4a10'
export const OWNER_ID = '1b9e5a77-0c3d-4f2e-8b61-5d4a3c2b1a00'

/** Today in the fixtures: Dec 18, 2026, 09:00 UTC. */
export const NOW = '2026-12-18T09:00:00Z'
/** `NOW` in Unix seconds, the `proration_date` of every preview. */
export const PRORATION_DATE = 1797584400
export const PERIOD_START = '2026-12-02T00:00:00Z'
export const PERIOD_END = '2027-01-02T00:00:00Z'
export const NEXT_PERIOD_END = '2027-02-02T00:00:00Z'
/** The first charge after the current period, as a calendar date. */
export const PERIOD_END_DATE = '2027-01-02'
/** A yearly period started today ends a year from now. */
export const YEAR_END = '2027-12-18T09:00:00Z'
export const YEAR_END_DATE = '2027-12-18'

/** The proof and display ends every fixture uses: syntax only, never a real proof. */
export const PROOF = 'fixtureProof_fixtureProof_fixtureProof_0001'
export const PROOF_EXPIRES_AT = '2026-12-18T09:15:00Z'
export const OPERATION_KEY = '4e3a2b10-9c8d-4e7f-a6b5-c4d3e2f1a0b9'
export const DECISION_ID = 'c0ffee00-1355-4d2a-9b1c-0a1b2c3d4e5f'

export const TERMS = { version: TERMS_VERSION, version_date: TERMS_VERSION_DATE, url: TERMS_VERSION_URL }
export const DPA = { version: DPA_VERSION, version_date: DPA_VERSION_DATE, url: DPA_VERSION_URL }

/** An obviously fake publishable key: Stripe.js loads nothing with it. */
export const PUBLISHABLE_KEY = 'pk_test_fleetlessFixtureNotARealKey'
export const CLIENT_SECRET_CHECKOUT = 'cs_test_fixture_secret_fixture'
export const CLIENT_SECRET_PAYMENT = 'pi_fixture_secret_fixture'

export const HOSTED_INVOICE_URL = 'https://invoice.stripe.com/i/acct_fixture/test_fixture_open'
export const PORTAL_URL = 'https://billing.stripe.com/p/session/test_fixture'

export const PAYMENT_METHOD = 'Visa •••• 4242'
/** Its expiry: `expires 08/28`. */
export const PAYMENT_METHOD_EXPIRY = { month: 8, year: 2028 }
export const INVOICE_EMAIL = 'billing@northwind-robotics.example'
export const VAT_ID_BE = 'BE0123456789'

/** Northwind Robotics' add-ons: 2 more developer seats and one pack of 10 robots. */
export const ADD_ONS_NOW = { seats: 2, robot_packs: 1 } as const

/** Northwind Robotics' trial ends at midnight in Berlin on Jan 4, 2027: its last day is Jan 3. */
export const TRIAL_ENDS_AT = '2027-01-03T23:00:00Z'

/**
 * The renewal due on Jan 2 is not paid: overdue from then. Day 10 begins at
 * midnight in Berlin on Jan 12, day 30 on Feb 1.
 */
export const OVERDUE_SINCE = PERIOD_END
export const OVERDUE_INVOICE = 'FL-2027-0003'
/** 798 € net and 19 % VAT: 949,62 €. */
export const OVERDUE_AMOUNT_CENTS = 94962
export const OVERDUE_CONSOLE_LOCK_AT = '2027-01-11T23:00:00Z'
export const OVERDUE_LOCK_AT = '2027-01-31T23:00:00Z'
/** Team ends at the period's end (a cancellation, or the VAT ID deadline), on Jan 2: kept until then, the end of Feb 1 in Berlin. */
export const PLAN_ENDED_KEPT_UNTIL = '2027-02-01T23:00:00Z'
/** The trial's end locks the org as Jan 4 begins in Berlin: kept until then, Feb 3 being the 30th day after it. */
export const TRIAL_KEPT_UNTIL = '2027-02-03T23:00:00Z'
