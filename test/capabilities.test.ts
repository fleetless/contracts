// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import {
  ROUTES,
  capabilityLimits,
  featureOffReason,
  meteredLimitKey,
  orgCapabilities,
  planFeature,
} from '../src/index.js'
import { CAPABILITIES_FIXTURE_CASES, capabilitiesFixtures as f, licenceFixtures } from '../src/fixtures/index.js'
import { exportedSchemas } from '../scripts/export-schemas.js'

// Every format in these schemas carries its own pattern, which is checked.
const ajv = new Ajv2020({ strict: false, validateFormats: false })
const artifact = (name: string) => JSON.parse(readFileSync(new URL(`../artifacts/schema/${name}.schema.json`, import.meta.url), 'utf8'))
const refuses = (value: unknown) => orgCapabilities.safeParse(value).success === false

describe('the capabilities and licence fixtures', () => {
  it.each(CAPABILITIES_FIXTURE_CASES.map((c) => [c.name, c] as const))('%s parses unchanged and matches its published JSON Schema', (_name, c) => {
    expect(c.schema.parse(c.value)).toEqual(c.value)
    const name = Object.entries(exportedSchemas).find(([, schema]) => schema === c.schema)?.[0]
    expect(name, 'the schema is registered').toBeDefined()
    const validate = ajv.compile(artifact(`${name}`))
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

  it('names one of three reasons for a feature that is off', () => {
    expect(refuses({ ...f.cloudTeam, features: { app_oidc: { on: false } } })).toBe(true)
    expect(refuses({ ...f.cloudTeam, features: { app_oidc: { on: false, reason: 'plan' } } })).toBe(true)
  })

  it('blames a tier in the cloud only, and a licence outside it only', () => {
    const off = (reason: string) => ({ app_oidc: { on: false, reason } })
    expect(refuses({ ...f.cloudTeam, features: off('licence_missing') })).toBe(true)
    expect(refuses({ ...f.unlicensed, features: off('tier') })).toBe(true)
    expect(refuses({ ...f.licenceEnded, licence: null })).toBe(true)
  })

})

describe('what one answer has to say together', () => {
  it('lists only features that are on in the Community Edition, and no tier', () => {
    for (const reason of ['licence_missing', 'licence_ended']) {
      expect(refuses({ ...f.community, licence: f.licensed.licence, features: { app_oidc: { on: false, reason } } }), reason).toBe(true)
    }
    expect(refuses({ ...f.community, tier: f.licensed.tier })).toBe(true)
    expect(refuses({ ...f.community, licence: f.licensed.licence }), 'a licence may be there, without effect').toBe(false)
  })

  it('has no tier once the licence has ended', () => {
    expect(refuses({ ...f.licenceEnded, tier: f.licensed.tier })).toBe(true)
  })

  it('names the licence a tier outside the cloud comes from', () => {
    expect(refuses({ ...f.licensed, licence: null })).toBe(true)
    expect(refuses({ ...f.unlicensed, tier: f.licensed.tier })).toBe(true)
    expect(refuses({ ...f.cloudTeam, licence: null }), 'the cloud gives a tier without one').toBe(false)
  })

  it('may miss a licence for one feature while another licence is in effect', () => {
    expect(refuses({ ...f.licensed, features: { ...f.licensed.features, app_oidc: { on: false, reason: 'licence_missing' } } })).toBe(false)
  })

  it('splits a limit into base and extension only while a licence is in effect', () => {
    const { seats, robots } = f.licensed.limits
    for (const name of ['community', 'unlicensed', 'licenceEnded', 'cloudTeam'] as const) {
      for (const split of [{ seats }, { robots }]) {
        expect(refuses({ ...f[name], limits: { ...f[name].limits, ...split } }), `${name}, ${Object.keys(split)[0]}`).toBe(true)
      }
    }
    expect(refuses({ ...f.licensed, tier: null })).toBe(true)
  })

  it('holds no licence and no Installation entry in the cloud, and no trial outside it', () => {
    expect(refuses({ ...f.cloudTeam, licence: f.licensed.licence })).toBe(true)
    expect(refuses({ ...f.cloudTeam, installation_entry: true })).toBe(true)
    expect(refuses({ ...f.community, trial: f.cloudTrial.trial })).toBe(true)
  })

  it('counts the six meters of GET /api/limits under their names, and limits only seats and robots by licence', () => {
    expect(Object.keys(capabilityLimits.shape).sort()).toEqual([...meteredLimitKey.options].sort())
    for (const key of meteredLimitKey.options) {
      expect(refuses({ ...f.community, limits: { ...f.community.limits, [key]: undefined } }), `without ${key}`).toBe(true)
      for (const name of ['community', 'unlicensed', 'licenceEnded'] as const) expect(f[name].limits[key].max, `${name}, ${key}`).toBeNull()
    }
    for (const key of ['apps', 'app_users', 'live_video_ms_per_month', 'collection_bytes'] as const) expect(f.licensed.limits[key].max, key).toBeNull()
  })

  it('adds base and extension up to the limit, both or neither', () => {
    const licensed = f.licensed.limits
    const seats = (over: object) => ({ ...f.licensed, limits: { ...f.licensed.limits, seats: { ...f.licensed.limits.seats, ...over } } })
    expect(orgCapabilities.safeParse(seats({ used: licenceFixtures.limitSeats.max + 3 })).success, 'more in use than licensed is no error').toBe(true)
    for (const over of [{ max: licensed.seats.base }, { max: null }, { extension: undefined }, { base: undefined }, { open_invitations: licensed.seats.used + 1 }]) {
      expect(refuses(seats(over)), JSON.stringify(over)).toBe(true)
    }
    expect(refuses({ ...f.licensed, limits: { ...licensed, robots: { ...licensed.robots, max: licensed.robots.base } } })).toBe(true)
  })

  it('takes a tier, a module, a feature and a field of a later version', () => {
    const later = {
      ...f.cloudTeam, tier: { id: 'galaxy', name: 'Galaxy' }, modules: [{ name: 'automations', on: true, since: 1 }],
      features: {
        ...f.cloudTeam.features, app_mcp: { on: true, since: 1 }, app_oidc: { on: false, reason: 'tier', tier: { id: 'team', name: 'Team' } },
        dashboards: { on: true },
      },
      region: 'eu',
    }
    const read = orgCapabilities.parse(later)
    expect(read.tier).toEqual({ id: 'galaxy', name: 'Galaxy' })
    expect(read.modules).toEqual([{ name: 'automations', on: true }])
    expect(read.features).toEqual({ ...f.cloudTeam.features, app_oidc: { on: false, reason: 'tier' } })
    expect(read).not.toHaveProperty('region')
    const validate = ajv.compile(artifact('org-capabilities'))
    expect(validate(later), JSON.stringify(validate.errors)).toBe(true)
  })
})

describe('the trial in the capabilities', () => {
  it('counts the days left of a trial, and none once it has ended', () => {
    expect(refuses({ ...f.cloudTrial, trial: { ...f.cloudTrial.trial, days_left: 0 } })).toBe(false)
    expect(refuses({ ...f.cloudTrial, trial: { ...f.cloudTrial.trial, days_left: 1.5 } })).toBe(true)
    expect(refuses({ ...f.cloudTrialEnded, trial: { ...f.cloudTrialEnded.trial, days_left: 1 } })).toBe(true)
    expect(refuses({ ...f.cloudTrial, trial: { ends_at: f.cloudTrial.trial.ends_at, ended: false } })).toBe(true)
  })
})
