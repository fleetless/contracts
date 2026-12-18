// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import {
  ERROR_CODES,
  INSTALLATION_ROUTES,
  LICENCE_ERROR_CODES,
  LICENCE_ROUTES,
  LICENCE_UPLOAD_MAX_BYTES,
  ROUTES,
  instanceId,
  licenceAreaResponse,
  licenceFileView,
  licenceRefusedError,
  uploadLicenceRequest,
  uploadLicenceResponse,
} from '../src/index.js'
import { exportedSchemas } from '../scripts/export-schemas.js'

const ajv = new Ajv2020({ strict: false, validateFormats: false })
const artifact = (name: string) => JSON.parse(readFileSync(new URL(`../artifacts/schema/${name}.schema.json`, import.meta.url), 'utf8'))
const nameOf = (schema: unknown) => Object.entries(exportedSchemas).find(([, s]) => s === schema)?.[0]

const INSTANCE = '7c2d4e9a-51b3-4f60-8a2e-3d9b0c18f15c'
const BASE = 'b1f0c3a2-6d4e-4a8b-9c1d-2e3f4a5b6c7d'
const EXTENSION = 'e2a1b4c3-7d5f-4b9c-8d2e-3f4a5b6c7d8e'
const PERSON = { id: '3f0a7f1e-2c4b-4c35-9b7a-1d2e3f405162', display_name: 'Mira Haldenby', email: 'mira@northwind-robotics.example' }
const ENDS = '2028-01-14T23:00:00.000Z'

const baseFile = {
  license_id: BASE, kind: 'base', tier: 'team', seats: 10, robots: 25, issued_at: '2027-01-10T09:00:00.000Z', ends_at: ENDS,
  source: 'upload', uploaded_by: PERSON, state: 'in_effect',
} as const
const extensionFile = {
  license_id: EXTENSION, kind: 'extension', tier: null, seats: 5, robots: 10, issued_at: '2027-03-01T09:00:00.000Z', ends_at: ENDS,
  source: 'folder', uploaded_by: null, state: 'in_effect',
} as const
const installation = { instance_id: INSTANCE, edition: 'licensed', release: '2027.1.0', first_start_at: '2027-01-02T08:00:00.000Z' } as const
const licence = { licensee: 'Northwind Robotics GmbH', tier: 'team', starts_at: '2027-01-14T23:00:00.000Z', ends_at: ENDS, test: false } as const
const valid = {
  installation,
  license: {
    ...licence, state: 'valid',
    seats: { used: 12, max: 15, base: 10, extension: 5, open_invitations: 2 },
    robots: { used: 21, max: 35, base: 25, extension: 10 },
  },
  files: [baseFile, extensionFile],
} as const
const ended = {
  installation,
  license: { ...licence, state: 'ended' },
  files: [{ ...baseFile, state: 'ended' }, { ...extensionFile, state: 'ended_with_base' }],
} as const
const community = { installation: { ...installation, edition: 'community' }, license: null, files: [] } as const

const answers = [
  ['the Community Edition without a file', licenceAreaResponse, community],
  ['a licence in effect', licenceAreaResponse, valid],
  ['a licence that ended', licenceAreaResponse, ended],
  ['a file', licenceFileView, baseFile],
  ['an accepted upload', uploadLicenceResponse, { added: true, file: baseFile, area: valid }],
  ['a refused upload', licenceRefusedError, {
    code: 'license_refused', message: 'This license ended on Jan 14, 2027. Nothing was changed.',
    details: { reason: 'expired', ended_at: '2027-01-14T23:00:00.000Z' },
  }],
  ['an upload', uploadLicenceRequest, { text: 'eyJh.eyJr.c2ln' }],
] as const

describe('the License page', () => {
  it.each(answers.map(([name, schema, value]) => [name, schema, value] as const))('%s parses and matches its published JSON Schema', (_name, schema, value) => {
    expect(schema.parse(value)).toEqual(value)
    const name = nameOf(schema)
    expect(name, 'the schema is registered').toBeDefined()
    const validate = ajv.compile(artifact(`${name}`))
    expect(validate(value), JSON.stringify(validate.errors)).toBe(true)
  })

  it('shows meters for a valid licence only', () => {
    expect(licenceAreaResponse.safeParse({ ...ended, license: { ...ended.license, seats: valid.license.seats, robots: valid.license.robots } }).success).toBe(false)
    expect(licenceAreaResponse.safeParse({ ...valid, license: { ...licence, state: 'valid' } }).success).toBe(false)
  })

  it('adds a meter\'s base and extension up to its maximum', () => {
    const seats = { ...valid.license.seats, max: 16 }
    expect(licenceAreaResponse.safeParse({ ...valid, license: { ...valid.license, seats } }).success).toBe(false)
  })

  it('lists files only with the licence they belong to', () => {
    expect(licenceAreaResponse.safeParse({ ...community, files: [{ ...baseFile, state: 'valid' }] }).success).toBe(false)
  })

  it('writes the instance id in lower case', () => {
    expect(instanceId.safeParse(INSTANCE).success).toBe(true)
    expect(instanceId.safeParse(INSTANCE.toUpperCase()).success).toBe(false)
  })

  it('takes the file\'s text and nothing else', () => {
    expect(uploadLicenceRequest.safeParse({ text: 'x', name: 'license.txt' }).success).toBe(false)
  })

  it('reads one MiB of upload at most', () => {
    expect(LICENCE_UPLOAD_MAX_BYTES).toBe(1_048_576)
  })

  it('lists its refusal among ERROR_CODES', () => {
    for (const code of LICENCE_ERROR_CODES) expect(ERROR_CODES).toContain(code)
  })

  it('keeps its routes out of the public route list and apart from the rest of the area, each for admin', () => {
    const keys = LICENCE_ROUTES.map((r) => `${r.method} ${r.path}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(ROUTES.some((r) => keys.includes(`${r.method} ${r.path}`))).toBe(false)
    expect(INSTALLATION_ROUTES.some((r) => keys.includes(`${r.method} ${r.path}`))).toBe(false)
    for (const route of LICENCE_ROUTES) expect(route).toMatchObject({ auth: 'installation', roles: ['admin'] })
    expect(LICENCE_ROUTES.find((r) => r.method === 'POST')).toMatchObject({ change: true, status: 201 })
  })
})
