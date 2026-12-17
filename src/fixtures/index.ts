// SPDX-License-Identifier: Apache-2.0
/**
 * `@fleetless/contracts/fixtures`: example answers and requests for tests, one
 * per state a client renders, each paired with the schema it parses with.
 * A subpath of its own since 25.0.0, so a client's bundle carries none of it
 * unless its tests import it.
 */
export { billingFixtures, BILLING_FIXTURE_CASES, fixtureDisplay, type BillingFixtureCase } from './billing/index.js'
export { capabilitiesFixtures, licenceFixtures, CAPABILITIES_FIXTURE_CASES, type CapabilitiesFixtureCase } from './capabilities.js'
