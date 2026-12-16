// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import { CAPABILITIES_FIXTURE_CASES, ROUTES, capabilitiesFixtures as f, featureOffReason, orgCapabilities, planFeature } from '../src/index.js'
import { exportedSchemas } from '../scripts/export-schemas.js'

// Every format in these schemas carries its own pattern, which is checked.
const ajv = new Ajv2020({ strict: false, validateFormats: false })
const refuses = (value: unknown) => orgCapabilities.safeParse(value).success === false

describe('the capabilities and licence fixtures', () => {
  it.each(CAPABILITIES_FIXTURE_CASES.map((c) => [c.name, c] as const))('%s parses unchanged and matches its published JSON Schema', (_name, c) => {
    expect(c.schema.parse(c.value)).toEqual(c.value)
    const name = Object.entries(exportedSchemas).find(([, schema]) => schema === c.schema)?.[0]
    expect(name, 'the schema is registered').toBeDefined()
    const validate = ajv.compile(JSON.parse(readFileSync(new URL(`../artifacts/schema/${name}.schema.json`, import.meta.url), 'utf8')))
    expect(validate(c.value), JSON.stringify(validate.errors)).toBe(true)
  })

  it('hold each edition, the trial and the licence in every state', () => {
    expect(new Set(Object.values(f).map((c) => c.edition))).toEqual(new Set(['community', 'licensed', 'cloud']))
    expect([f.cloudTrial.trial.ended, f.cloudTrialEnded.trial.ended]).toEqual([false, true])
    expect([f.licensed, f.licensedTest, f.unlicensed].map((c) => c.licence?.test)).toEqual([false, true, undefined])
    const reasons = Object.values(f).flatMap((c) => Object.values(c.features).map((state) => (state.on ? null : state.reason)))
    expect(new Set(reasons)).toEqual(new Set([null, ...featureOffReason.options]))
  })
})

describe('GET /api/org/capabilities', () => {
  it('is open to every signed-in member and changes nothing', () => {
    const route = ROUTES.find((r) => r.path === '/api/org/capabilities')
    expect(route).toMatchObject({ method: 'GET', audience: 'developer', auth: 'developer', ownerTier: false, request: null, status: 200 })
    expect(route?.response).toBe(orgCapabilities)
  })

  it('does not list a feature the installation cannot have', () => {
    expect(Object.keys(f.community.features)).not.toContain('app_oidc')
    expect(orgCapabilities.safeParse({ ...f.community, features: {} }).success).toBe(true)
    expect(Object.keys(f.unlicensed.features).sort()).toEqual([...planFeature.options].sort())
  })

  it('names a reason exactly for a feature that is off', () => {
    expect(refuses({ ...f.cloudTeam, features: { app_oidc: { on: false } } })).toBe(true)
    expect(refuses({ ...f.cloudTeam, features: { app_oidc: { on: true, reason: 'tier' } } })).toBe(true)
    expect(refuses({ ...f.cloudTeam, features: { app_oidc: { on: false, reason: 'plan' } } })).toBe(true)
  })

  it('blames a tier in the cloud only, and a licence outside it only', () => {
    const off = (reason: string) => ({ app_oidc: { on: false, reason } })
    expect(refuses({ ...f.cloudTeam, features: off('licence_missing') })).toBe(true)
    expect(refuses({ ...f.unlicensed, features: off('tier') })).toBe(true)
    expect(refuses({ ...f.licenceEnded, licence: null })).toBe(true)
  })

  it('holds no licence and no Installation entry in the cloud, and no trial outside it', () => {
    expect(refuses({ ...f.cloudTeam, licence: f.licensed.licence })).toBe(true)
    expect(refuses({ ...f.cloudTeam, installation_entry: true })).toBe(true)
    expect(refuses({ ...f.community, trial: f.cloudTrial.trial })).toBe(true)
  })

  it('adds base and extension up to the limit, both or neither', () => {
    const seats = (over: object) => ({ ...f.licensed, limits: { ...f.licensed.limits, seats: { ...f.licensed.limits.seats, ...over } } })
    expect(orgCapabilities.safeParse(seats({ used: 18 })).success, 'more in use than licensed is no error').toBe(true)
    for (const over of [{ max: 10 }, { max: null }, { extension: undefined }, { base: undefined }, { open_invitations: 16 }]) {
      expect(refuses(seats(over)), JSON.stringify(over)).toBe(true)
    }
    expect(refuses({ ...f.licensed, limits: { ...f.licensed.limits, robots: { ...f.licensed.limits.robots, max: 25 } } })).toBe(true)
  })

  it('takes a tier, a module, a feature and a field of a later version', () => {
    const later = {
      ...f.cloudTeam, tier: { id: 'galaxy', name: 'Galaxy' }, modules: [{ name: 'automations', on: true, since: 1 }],
      features: { ...f.cloudTeam.features, dashboards: { on: true } }, region: 'eu',
    }
    const read = orgCapabilities.parse(later)
    expect(read.tier).toEqual({ id: 'galaxy', name: 'Galaxy' })
    expect(read.modules).toEqual([{ name: 'automations', on: true }])
    expect(read.features).toEqual(f.cloudTeam.features)
    expect(read).not.toHaveProperty('region')
  })
})
