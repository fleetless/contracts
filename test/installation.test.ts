// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import {
  ERROR_CODES,
  INSTALLATION_ERROR_CODES,
  INSTALLATION_ROUTES,
  ROUTES,
  installationAccountsResponse,
  installationAdministratorsResponse,
  installationModulesResponse,
  installationSession,
  openInstallationSessionRequest,
  passkeyAssertionRequired,
} from '../src/index.js'
import { exportedSchemas } from '../scripts/export-schemas.js'

const ajv = new Ajv2020({ strict: false, validateFormats: false })
const artifact = (name: string) => JSON.parse(readFileSync(new URL(`../artifacts/schema/${name}.schema.json`, import.meta.url), 'utf8'))
const nameOf = (schema: unknown) => Object.entries(exportedSchemas).find(([, s]) => s === schema)?.[0]

const ACCOUNT = { id: '3f0a7f1e-2c4b-4c35-9b7a-1d2e3f405162', email: 'mira@example.com', display_name: 'Mira Haldenby' }
const AT = '2027-01-15T09:41:00.000Z'

const answers = [
  ['installationModulesResponse, Community', installationModulesResponse, {
    modules: [{ name: 'core', scope: 'instance', state: 'on' }, { name: 'video', scope: 'organisation', state: 'off' }],
    edition: 'community', tier: null, license: null,
  }],
  ['installationModulesResponse, a license in effect', installationModulesResponse, {
    modules: [{ name: 'core', scope: 'instance', state: 'on' }, { name: 'team', scope: 'organisation', state: 'on' }],
    edition: 'licensed', tier: { id: 'team', name: 'Team' }, license: { ends_at: '2028-01-14T23:00:00.000Z', test: false },
  }],
  ['installationAccountsResponse', installationAccountsResponse, { accounts: [{ ...ACCOUNT, has_passkey: true }] }],
  ['installationAdministratorsResponse', installationAdministratorsResponse, {
    administrators: [{
      account: ACCOUNT, role: 'admin', has_passkey: true, granted_at: AT, granted_via: 'browser', granted_by: ACCOUNT, last_use_at: null,
    }],
    grants_from_host_only: false,
  }],
  ['installationSession', installationSession, {
    account: ACCOUNT, roles: ['admin'], opened_at: AT, expires_at: AT, idle_expires_at: AT, last_proof_at: AT, proof_valid_until: AT,
    grants_from_host_only: true,
  }],
  ['passkeyAssertionRequired', passkeyAssertionRequired, {
    code: 'passkey_assertion_required', message: 'Sign with a passkey you have.', details: { challenge_id: ACCOUNT.id, options: { challenge: 'abc' } },
  }],
] as const

describe('the Installation area', () => {
  it.each(answers.map(([name, schema, value]) => [name, schema, value] as const))('%s parses and matches its published JSON Schema', (_name, schema, value) => {
    expect(schema.parse(value)).toEqual(value)
    const name = nameOf(schema)
    expect(name, 'the schema is registered').toBeDefined()
    const validate = ajv.compile(artifact(`${name}`))
    expect(validate(value), JSON.stringify(validate.errors)).toBe(true)
  })

  it('names the license in the modules answer `license`, and needs edition, tier and license', () => {
    const shape = installationModulesResponse.shape
    expect(Object.keys(shape).sort()).toEqual(['edition', 'license', 'modules', 'tier'])
    expect(installationModulesResponse.safeParse({ modules: [] }).success).toBe(false)
  })

  it('refuses an opening with a field it does not know', () => {
    expect(openInstallationSessionRequest.safeParse({ challenge_id: ACCOUNT.id, credential: {}, extra: 1 }).success).toBe(false)
  })

  it('lists its refusals among ERROR_CODES', () => {
    for (const code of INSTALLATION_ERROR_CODES) expect(ERROR_CODES).toContain(code)
  })

  it('keeps its routes out of the public route list, each once', () => {
    const keys = INSTALLATION_ROUTES.map((r) => `${r.method} ${r.path}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(ROUTES.some((r) => r.path.startsWith('/api/installation/'))).toBe(false)
    expect(INSTALLATION_ROUTES.find((r) => r.path === '/api/installation/accounts')).toMatchObject({ method: 'GET', roles: ['admin'], change: false })
  })
})
