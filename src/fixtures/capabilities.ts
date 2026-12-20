// SPDX-License-Identifier: Apache-2.0
/**
 * Fixtures of `GET /api/org/capabilities` and of the licence file:
 * one answer per edition and state, and one claim
 * set per kind of file. All self-hosted answers are about one installation,
 * and the licensed ones hold the two files below. Every limit is a made-up
 * number, not the limit of a tier. `CAPABILITIES_FIXTURE_CASES` pairs each
 * fixture with the schema it must parse with.
 */
import type { z } from 'zod'
import { orgCapabilities, type CapabilityLimits, type FeatureCapability, type OrgCapabilities } from '../capabilities.js'
import { planLimitDetails, planRequiredDetails, type PlanLimitDetails, type PlanRequiredDetails } from '../errors.js'
import {
  licenceClaims,
  licenceFileHeader,
  licenceRefusedDetails,
  type LicenceBaseClaims,
  type LicenceExtensionClaims,
  type LicenceFileHeader,
  type LicenceRefusedDetails,
} from '../licence.js'

const INSTANCE_ID = '3f9c1e7a-52d4-4c8b-9a61-7e20d4b8f15c'
const OTHER_INSTANCE_ID = '8a17c0d2-6b3e-4f95-8d24-19c5ea7b8f2c'
const BASE_ID = '5d0b7c34-91ae-4e6f-b2c8-60f3a1d94e27'
const ENDS_AT = '2028-01-14T23:00:00Z'

const base: LicenceBaseClaims = {
  kind: 'base', license_id: BASE_ID, instance_id: INSTANCE_ID, licensee: 'Northwind Robotics GmbH', tier: 'team', seats: 11, robots: 22,
  issued_at: '2027-01-12T09:30:00Z', starts_at: '2027-01-14T23:00:00Z', ends_at: ENDS_AT,
}
const extension: LicenceExtensionClaims = {
  kind: 'extension', license_id: 'c26e48f1-0a7d-4b53-9f1e-d8b35a6c7042', base_id: BASE_ID, instance_id: INSTANCE_ID,
  licensee: 'Northwind Robotics GmbH', seats: 4, robots: 11, issued_at: '2027-06-03T14:05:00Z',
}
const header: LicenceFileHeader = { alg: 'EdDSA', typ: 'fleetless-license+jwt', kid: 'example-2027' }

/** The licence file's claims and header, one refusal per reason, and the two refusals a licence decides. */
export const licenceFixtures = {
  base,
  extension,
  header,
  refusals: {
    otherInstallation: { reason: 'other_installation', file_instance_id: OTHER_INSTANCE_ID, instance_id: INSTANCE_ID },
    notALicence: { reason: 'not_a_licence' },
    badSignature: { reason: 'bad_signature' },
    unknownKey: { reason: 'unknown_key' },
    expired: { reason: 'expired', ended_at: '2027-01-14T23:00:00Z' },
    notYetValid: { reason: 'not_yet_valid', starts_at: '2028-01-14T23:00:00Z', server_time: '2027-03-03T08:12:00Z' },
    baseMissing: { reason: 'base_missing', base_id: BASE_ID },
  } satisfies Record<string, LicenceRefusedDetails>,
  /** `409 plan_limit` at the licensed seats, and `403 plan_required` without a licence: neither names a plan. */
  limitSeats: { limit: 'seats', used: 15, max: 15, lifted_by: {}, way_out: 'extension' } satisfies PlanLimitDetails,
  featureMissing: { feature: 'app_oidc', way_out: 'licence' } satisfies PlanRequiredDetails,
}

const ON: FeatureCapability = { on: true }
const off = (reason: 'tier' | 'licence_missing' | 'licence_ended'): FeatureCapability => ({ on: false, reason })
const coreFeatures = { app_mcp: ON, two_factor: ON, require_two_factor: ON, audit_export: ON }
const teamFeatures = (state: FeatureCapability) => ({ app_oidc: state, hosted_logo: state, deploy_tokens: state })

const MODULES = ['core', 'fleet', 'apps', 'video', 'mcp']
const running = (...names: string[]) => names.map((name) => ({ name, on: true }))

const HOUR_MS = 3_600_000
const GB = 1_000_000_000

/** An installation of one's own: nothing meters live video there, so `used` is `null`. */
const noLimits: CapabilityLimits = {
  seats: { used: 15, max: null, open_invitations: 2 }, robots: { used: 27, max: null }, apps: { used: 4, max: null }, app_users: { used: 63, max: null },
  live_video_ms_per_month: { used: null, max: null }, collection_bytes: { used: 620_000_000, max: null },
}
/** 15 of 15 seats, two of them open invitations, and 27 of 33 robots. */
const licensedLimits: CapabilityLimits = {
  ...noLimits,
  seats: { used: 15, max: base.seats + extension.seats, base: base.seats, extension: extension.seats, open_invitations: 2 },
  robots: { used: 27, max: base.robots + extension.robots, base: base.robots, extension: extension.robots },
}

/** The Community Edition: no limit, and no Team feature to list. */
const community: OrgCapabilities = {
  edition: 'community', tier: null, trial: null, modules: running(...MODULES), features: coreFeatures, limits: noLimits, licence: null, mail: true,
  installation_entry: true,
}
const licensed: OrgCapabilities = {
  ...community, edition: 'licensed', tier: { id: 'team', name: 'Team' }, modules: running(...MODULES, 'team'),
  features: { ...coreFeatures, ...teamFeatures(ON) }, limits: licensedLimits, licence: { ends_at: ENDS_AT, test: false },
}
const cloud: OrgCapabilities = {
  edition: 'cloud', tier: { id: 'team', name: 'Team' }, trial: null, modules: running(...MODULES, 'team', 'billing', 'cloud-administration'),
  features: { ...coreFeatures, ...teamFeatures(ON) },
  limits: {
    seats: { used: 60, max: 111, open_invitations: 1 }, robots: { used: 120, max: 222 }, apps: { used: 30, max: 333 }, app_users: { used: 120, max: 4444 },
    live_video_ms_per_month: { used: 140 * HOUR_MS, max: 555 * HOUR_MS }, collection_bytes: { used: 30 * GB, max: 777 * GB },
  },
  licence: null, mail: true, installation_entry: false,
}
const cloudCore: OrgCapabilities = {
  ...cloud, tier: { id: 'core', name: 'Core' }, features: { ...coreFeatures, ...teamFeatures(off('tier')) },
  limits: {
    seats: { used: 11, max: 11, open_invitations: 1 }, robots: { used: 9, max: 22 }, apps: { used: 4, max: 33 }, app_users: { used: 140, max: 444 },
    live_video_ms_per_month: { used: 9 * HOUR_MS, max: 55 * HOUR_MS }, collection_bytes: { used: 5 * GB, max: 77 * GB },
  },
}

/** What `GET /api/org/capabilities` answers, by edition and state. */
export const capabilitiesFixtures = {
  community,
  /** No mail server and Video switched off; the caller holds no role on the installation. */
  communityNoMail: {
    ...community, modules: community.modules.map((m) => (m.name === 'video' ? { ...m, on: false } : m)), mail: false, installation_entry: false,
  },
  licensed,
  /** The same, signed with a key for testing. */
  licensedTest: { ...licensed, licence: { ends_at: ENDS_AT, test: true } },
  /** The licensed build without a licence file: no limit, and the Team features off. */
  unlicensed: {
    ...licensed, tier: null, modules: [...community.modules, { name: 'team', on: false }], features: { ...coreFeatures, ...teamFeatures(off('licence_missing')) },
    limits: noLimits, licence: null,
  },
  /** The licence ended: the limits are gone with it, and `licence` still names the end. */
  licenceEnded: {
    ...licensed, tier: null, modules: [...community.modules, { name: 'team', on: false }], features: { ...coreFeatures, ...teamFeatures(off('licence_ended')) },
    limits: noLimits, licence: { ends_at: ENDS_AT, test: false },
  },
  cloudTeam: cloud,
  cloudCore,
  cloudTrial: { ...cloudCore, trial: { ends_at: '2028-02-12T10:00:00Z', ended: false } },
  cloudTrialEnded: { ...cloudCore, trial: { ends_at: '2028-01-13T10:00:00Z', ended: true } },
} satisfies Record<string, OrgCapabilities>

export interface CapabilitiesFixtureCase { name: string; schema: z.ZodType; value: unknown }

const cases = (prefix: string, schema: z.ZodType, values: Record<string, unknown>): CapabilitiesFixtureCase[] =>
  Object.entries(values).map(([name, value]) => ({ name: `${prefix}.${name}`, schema, value }))

/** Every fixture with the schema it must parse with. */
export const CAPABILITIES_FIXTURE_CASES: readonly CapabilitiesFixtureCase[] = [
  ...cases('capabilities', orgCapabilities, capabilitiesFixtures),
  ...cases('licence', licenceClaims, { base, extension }),
  { name: 'licence.header', schema: licenceFileHeader, value: header },
  ...cases('licence.refusals', licenceRefusedDetails, licenceFixtures.refusals),
  { name: 'licence.limitSeats', schema: planLimitDetails, value: licenceFixtures.limitSeats },
  { name: 'licence.featureMissing', schema: planRequiredDetails, value: licenceFixtures.featureMissing },
]
