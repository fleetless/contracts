// SPDX-License-Identifier: Apache-2.0
import { generateKeyPairSync, sign, verify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  LICENCE_FILE_MAX_CHARS,
  licenceClaims,
  licenceFileHeader,
  licenceFileText,
  licenceRefusalReason,
  licenceRefusedDetails,
  type LicenceClaims,
} from '../src/index.js'
import { licenceFixtures as f } from '../src/fixtures/index.js'

const refuses = (value: unknown) => licenceClaims.safeParse(value).success === false
const without = (value: object, key: string) => Object.fromEntries(Object.entries(value).filter(([k]) => k !== key))

describe('what a licence file says', () => {
  it('fails with a field it does not know, in either kind', () => {
    for (const claims of [f.base, f.extension]) {
      expect(licenceClaims.safeParse(claims).success).toBe(true)
      expect(refuses({ ...claims, features: ['app_oidc'] }), claims.kind).toBe(true)
    }
  })

  it('fails without any of its fields', () => {
    for (const claims of [f.base, f.extension]) {
      for (const key of Object.keys(claims)) expect(refuses(without(claims, key)), `${claims.kind} without ${key}`).toBe(true)
    }
  })

  it('names the base in an extension, and only there', () => {
    expect(refuses(without(f.extension, 'base_id'))).toBe(true)
    expect(refuses({ ...f.extension, base_id: 'the-base' })).toBe(true)
    expect(refuses({ ...f.extension, base_id: f.extension.license_id })).toBe(true)
    expect(refuses({ ...f.base, base_id: f.base.license_id })).toBe(true)
  })

  it('gives an extension no tier and no term', () => {
    for (const key of ['tier', 'starts_at', 'ends_at'] as const) expect(refuses({ ...f.extension, [key]: f.base[key] }), key).toBe(true)
  })

  it('adds seats, robots or both in an extension, never nothing or less', () => {
    for (const [seats, robots] of [[5, 0], [0, 10], [5, 10]]) expect(refuses({ ...f.extension, seats, robots }), `${seats}, ${robots}`).toBe(false)
    for (const [seats, robots] of [[0, 0], [-1, 10], [5, -10], [1.5, 0]]) expect(refuses({ ...f.extension, seats, robots }), `${seats}, ${robots}`).toBe(true)
  })

  it('gives a base whole, positive numbers and a tier that is sold', () => {
    for (const over of [{ seats: 0 }, { robots: 0 }, { seats: null }, { robots: 2.5 }, { tier: 'core' }, { tier: 'community' }]) {
      expect(refuses({ ...f.base, ...over }), JSON.stringify(over)).toBe(true)
    }
    expect(refuses({ ...f.base, tier: 'enterprise' })).toBe(false)
  })

  it('ends after it starts, whatever its length', () => {
    expect(refuses({ ...f.base, ends_at: f.base.starts_at })).toBe(true)
    expect(refuses({ ...f.base, ends_at: '2026-01-14T23:00:00Z' })).toBe(true)
    expect(refuses({ ...f.base, ends_at: '2032-01-14T23:00:00Z' }), 'no longest term').toBe(false)
  })

  it('may be issued before it starts, as a renewal is, or after', () => {
    expect(refuses({ ...f.base, issued_at: '2026-12-01T08:00:00Z' })).toBe(false)
    expect(refuses({ ...f.base, issued_at: '2027-02-01T08:00:00Z' })).toBe(false)
  })
})

describe('the day a message names', () => {
  const berlin = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms)

  it('is the last valid day for an end and the first for a start, so a renewal follows without a gap', () => {
    expect(berlin(Date.parse(f.base.ends_at) - 1)).toBe('2028-01-14')
    expect(berlin(Date.parse(f.base.starts_at))).toBe('2027-01-15')
    expect(berlin(Date.parse(f.refusals.expired.ended_at) - 1)).toBe('2027-01-14')
    expect(berlin(Date.parse(f.refusals.notYetValid.starts_at))).toBe('2028-01-15')
  })
})

describe('the signed text', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const file = (claims: LicenceClaims) => {
    const input = `${part(f.header)}.${part(claims)}`
    return `${input}.${sign(null, Buffer.from(input), privateKey).toString('base64url')}`
  }

  it('carries header and claims that read back as they were signed', () => {
    for (const claims of [f.base, f.extension]) {
      const [header, payload, signature] = licenceFileText.parse(file(claims)).split('.')
      expect(licenceFileHeader.parse(JSON.parse(Buffer.from(header, 'base64url').toString()))).toEqual(f.header)
      expect(licenceClaims.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()))).toEqual(claims)
      expect(verify(null, Buffer.from(`${header}.${payload}`), publicKey, Buffer.from(signature, 'base64url'))).toBe(true)
    }
  })

  it('survives the line break an editor adds, and nothing inside it', () => {
    const text = file(f.base)
    expect(licenceFileText.parse(`${text}\r\n`)).toBe(text)
    for (const broken of ['', 'hello', text.replace('.', '.\n'), text.slice(0, text.lastIndexOf('.')), `${text}.x`, `${text}=`]) {
      expect(licenceFileText.safeParse(broken).success, JSON.stringify(broken.slice(0, 20))).toBe(false)
    }
    expect(licenceFileText.safeParse(`${'a'.repeat(LICENCE_FILE_MAX_CHARS)}.b.c`).success).toBe(false)
  })

  it('takes one algorithm, one type, a key id and nothing more in its header', () => {
    for (const over of [{ alg: 'none' }, { alg: 'HS256' }, { typ: 'JWT' }, { kid: '' }, { kid: undefined }, { jwk: {} }, { crit: [] }]) {
      expect(licenceFileHeader.safeParse({ ...f.header, ...over }).success, JSON.stringify(over)).toBe(false)
    }
  })
})

describe('a refused licence file', () => {
  it('has the seven reasons, each with a fixture', () => {
    expect(licenceRefusalReason.options).toEqual([
      'other_installation', 'not_a_licence', 'bad_signature', 'unknown_key', 'expired', 'not_yet_valid', 'base_missing',
    ])
    expect(Object.values(f.refusals).map((r) => r.reason)).toEqual(licenceRefusalReason.options)
  })

  it.each(Object.values(f.refusals).map((r) => [r.reason, r] as const))('%s carries what its sentence names, and nothing else', (_reason, details) => {
    expect(licenceRefusedDetails.parse(details)).toEqual(details)
    expect(licenceRefusedDetails.safeParse({ ...details, licensee: f.base.licensee }).success).toBe(false)
    for (const key of Object.keys(details)) expect(licenceRefusedDetails.safeParse(without(details, key)).success, `without ${key}`).toBe(false)
  })

  it('knows no eighth reason', () => expect(licenceRefusedDetails.safeParse({ reason: 'revoked' }).success).toBe(false))
})
