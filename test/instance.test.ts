// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  ERROR_CODES, ROUTES, orgAdminTier,
  INSTANCE_MODES, INSTANCE_TIERS, REGISTRATION_REQUEST_STATES, REGISTRATION_REQUESTS_MAX_PENDING,
  INSTANCE_ROUTES, INSTANCE_PATH_PREFIXES, isInstancePath,
  instanceCounters, instanceUsage, instanceResponse, putInstanceRegistrationRequest, registrationRequest, registrationRequestListResponse,
  approveRegistrationRequestRequest, approveRegistrationRequestResponse,
} from '../src/index.js'
const ORG = '6f9619ff-8b86-4d01-b42d-00cf4fc964ff'
const REQUEST = '0b9c7e3e-6c1a-4a8e-9a4f-2d8f1f3c5b7a'
const OWNER = '3d5c2b1a-7e6f-4a9b-8c0d-1e2f3a4b5c6d'
const USER = '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d'

const instance = { mode: 'single_org', org_id: ORG, registration_open: true, version: '0.51.0' }
const pending = {
  id: REQUEST, email: 'jonna.reiter@example.com', state: 'pending', created_at: '2026-10-21T09:00:00.000Z',
  decided_at: null, decided_by: null, tier: null, user_id: null,
}
const approved = {
  ...pending, state: 'approved', decided_at: '2026-10-21T09:30:00.000Z', decided_by: OWNER, tier: 'owner', user_id: USER,
}

describe('the instance', () => {
  it('names the two modes', () => {
    expect([...INSTANCE_MODES]).toEqual(['multi_tenant', 'single_org'])
  })
  it('parses what GET /api/instance answers, with a release version or without one', () => {
    expect(instanceResponse.parse(instance)).toEqual(instance)
    expect(instanceResponse.parse({ ...instance, version: null })).toEqual({ ...instance, version: null })
  })
  it.each([
    ['without the organization', { org_id: null }],
    ['whose organization is not a uuid', { org_id: 'x' }],
    ['with an empty version: a local build says null', { version: '' }],
  ])('refuses an answer %s', (_label, patch) => {
    expect(instanceResponse.safeParse({ ...instance, ...patch }).success).toBe(false)
  })
  it('reads past future top-level extensions', () => {
    expect(instanceResponse.safeParse({ ...instance, future_extension: {} }).success).toBe(true)
  })
  it('takes { open } to switch public registration', () => {
    expect(putInstanceRegistrationRequest.parse({ open: false })).toEqual({ open: false })
  })
  it.each([
    ['no open', {}],
    ['open as a string', { open: 'yes' }],
    ['an unknown key', { open: true, x: 1 }],
  ])('refuses a switch with %s', (_label, body) => {
    expect(putInstanceRegistrationRequest.safeParse(body).success).toBe(false)
  })
})

describe('registration requests', () => {
  it('names the three states and lets at most 50 wait', () => {
    expect([...REGISTRATION_REQUEST_STATES]).toEqual(['pending', 'approved', 'rejected'])
    expect(REGISTRATION_REQUESTS_MAX_PENDING).toBe(50)
  })
  it('grants exactly the tiers of the public orgAdminTier', () => {
    expect([...INSTANCE_TIERS]).toEqual(orgAdminTier.options)
  })
  it('parses a pending request, every decision field null, and an approved one', () => {
    expect(registrationRequest.parse(pending)).toEqual(pending)
    expect(registrationRequest.parse(approved)).toEqual(approved)
    expect(registrationRequestListResponse.parse({ requests: [pending] })).toEqual({ requests: [pending] })
  })
  it.each([
    ['an unknown state', { state: 'expired' }],
    ['a date without a time', { created_at: '2026-10-21' }],
    ['an empty address', { email: '' }],
    ['a decider that is not a uuid', { decided_by: 'x' }],
  ])('refuses a request with %s', (_label, patch) => {
    expect(registrationRequest.safeParse({ ...pending, ...patch }).success).toBe(false)
  })
  it('reads past a key it does not know, in a request, the list and an approval', () => {
    // Responses are not strict, at any depth: an older console must read
    // what a later server adds.
    expect(registrationRequest.safeParse({ ...pending, extra: 1 }).success).toBe(true)
    expect(registrationRequestListResponse.safeParse({ requests: [{ ...pending, extra: 1 }], extra: 1 }).success).toBe(true)
    const user = { id: USER, email: approved.email, tier: 'owner', extra: 1 }
    expect(approveRegistrationRequestResponse.safeParse({ request: { ...approved, extra: 1 }, user, extra: 1 }).success).toBe(true)
  })
  it('approves with a tier', () => {
    expect(approveRegistrationRequestRequest.parse({ tier: 'developer' })).toEqual({ tier: 'developer' })
  })
  it.each([
    ['no tier', {}],
    ['an unknown tier', { tier: 'admin' }],
    ['an unknown key', { tier: 'developer', x: 1 }],
  ])('refuses an approval with %s', (_label, body) => {
    expect(approveRegistrationRequestRequest.safeParse(body).success).toBe(false)
  })
  it('answers an approval with the request and the account it created', () => {
    const body = { request: approved, user: { id: USER, email: approved.email, tier: 'owner' } }
    expect(approveRegistrationRequestResponse.parse(body)).toEqual(body)
  })
  it('refuses an approval answer whose account has a tier no approval grants', () => {
    const body = { request: approved, user: { id: USER, email: approved.email, tier: 'admin' } }
    expect(approveRegistrationRequestResponse.safeParse(body).success).toBe(false)
  })
})

describe('the counts', () => {
  const values = { robots: 2, seats: 3, apps: 1, app_users: 0, live_video_ms_per_month: 0, asset_bytes_per_robot: 1024 }
  it('takes the six counts and nothing else', () => {
    expect(instanceCounters.parse(values)).toEqual(values)
    expect(instanceCounters.safeParse({ ...values, retention_days: 30 }).success).toBe(false)
    expect(instanceCounters.safeParse({ ...values, robots: -1 }).success).toBe(false)
  })
  it('takes a sample whose period starts on the first of its UTC month, or unavailable with every field null', () => {
    const sample = { status: 'ok', values, sampled_at: '2026-12-18T10:00:00.000Z', period_start: '2026-12-01' }
    expect(instanceUsage.parse(sample)).toEqual(sample)
    expect(instanceUsage.safeParse({ ...sample, period_start: '2026-11-01' }).success).toBe(false)
    const none = { status: 'unavailable', values: null, sampled_at: null, period_start: null }
    expect(instanceUsage.parse(none)).toEqual(none)
    expect(instanceUsage.safeParse({ ...none, values }).success).toBe(false)
  })
  it('lets the instance read carry the sample', () => {
    const read = { mode: 'single_org', org_id: '6f9619ff-8b86-4d01-b42d-00cf4fc964ff', registration_open: false, version: null,
      usage: { status: 'unavailable', values: null, sampled_at: null, period_start: null } }
    expect(instanceResponse.parse(read)).toEqual(read)
  })
})

const key = (r: { method: string; path: string }) => `${r.method} ${r.path}`

// The refusals of the public developer guard, read from the public directory
// rather than copied: an instance route behind the same guard answers them
// first, and a copy here would agree with the package instead of with them.
const developerGuard = ROUTES.find((r) => r.method === 'GET' && r.path === '/api/org/users')!.errors

const requestId = {
  name: 'id', description: "The registration request's uuid, as listed by `GET /api/instance/registration-requests`.",
}

describe('the instance routes', () => {
  it('are the instance and its registration', () => {
    expect(INSTANCE_ROUTES.map(key)).toEqual([
      'GET /api/instance',
      'PUT /api/instance/registration',
      'GET /api/instance/registration-requests',
      'POST /api/instance/registration-requests/:id/approve',
      'DELETE /api/instance/registration-requests/:id',
    ])
  })
  it('lists every route once', () => {
    const keys = INSTANCE_ROUTES.map(key)
    expect(keys.length, 'duplicate entries').toBe(new Set(keys).size)
  })
  it('keeps every route under an instance prefix', () => {
    for (const r of INSTANCE_ROUTES) expect(isInstancePath(r.path), key(r)).toBe(true)
  })
  it('lists no route the public directory lists, which lists no instance path', () => {
    const publicKeys = new Set(ROUTES.map(key))
    for (const r of INSTANCE_ROUTES) expect(publicKeys.has(key(r)), key(r)).toBe(false)
    for (const r of ROUTES) expect(isInstancePath(r.path), key(r)).toBe(false)
  })
  it('declares every :param of its path, in order, and nothing else', () => {
    for (const r of INSTANCE_ROUTES) {
      const inPath = [...r.path.matchAll(/:([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1])
      expect(r.params.map((p) => p.name), key(r)).toEqual(inPath)
      for (const p of r.params) expect(p.description.length, `${key(r)} :${p.name} has no description`).toBeGreaterThan(10)
    }
  })
  it('lists only codes of ERROR_CODES', () => {
    const known: readonly string[] = ERROR_CODES
    for (const r of INSTANCE_ROUTES) for (const code of r.errors) expect(known, `${key(r)} lists ${code}`).toContain(code)
  })
  it("starts the errors of every developer route with the public developer guard's", () => {
    expect(developerGuard.length).toBeGreaterThan(0)
    const guarded = INSTANCE_ROUTES.filter((r) => r.auth === 'developer')
    expect(guarded.length).toBeGreaterThan(0)
    for (const r of guarded) expect(r.errors.slice(0, developerGuard.length), key(r)).toEqual([...developerGuard])
  })
  it('lists tier_required on exactly the Owner-only routes', () => {
    for (const r of INSTANCE_ROUTES) expect(r.errors.includes('tier_required'), key(r)).toBe(r.ownerTier)
  })
  it('lists not_found on every route, and says when it answers 404', () => {
    for (const r of INSTANCE_ROUTES) {
      expect(r.errors, key(r)).toContain('not_found')
      expect(r.notes ?? '', key(r)).toContain('404')
    }
  })
  it('gives every route a summary ending in a full stop, plain http, no limiter and no query', () => {
    for (const r of INSTANCE_ROUTES) {
      expect(r.summary.endsWith('.'), `${key(r)} summary ends without a full stop`).toBe(true)
      expect(r.transport, key(r)).toBe('http')
      expect(r.rateLimited, key(r)).toBe(false)
      expect(r.query, key(r)).toBeNull()
    }
  })
})

describe('the wiring of each instance route', () => {
  it.each([
    ['GET /api/instance', {
      ownerTier: false, status: 200, params: [], request: null, response: instanceResponse,
      errors: ['not_found'],
    }],
    ['PUT /api/instance/registration', {
      ownerTier: true, status: 200, params: [], request: putInstanceRegistrationRequest, response: instanceResponse,
      errors: ['tier_required', 'validation_error', 'not_found'],
    }],
    ['GET /api/instance/registration-requests', {
      ownerTier: false, status: 200, params: [], request: null, response: registrationRequestListResponse,
      errors: ['not_found'],
    }],
    ['POST /api/instance/registration-requests/:id/approve', {
      ownerTier: true, status: 200, params: [requestId],
      request: approveRegistrationRequestRequest, response: approveRegistrationRequestResponse,
      errors: ['tier_required', 'invalid_uuid', 'validation_error', 'not_found', 'plan_limit', 'target_state_conflict', 'email_taken'],
    }],
    ['DELETE /api/instance/registration-requests/:id', {
      ownerTier: true, status: 204, params: [requestId], request: null, response: null,
      errors: ['tier_required', 'invalid_uuid', 'not_found', 'target_state_conflict'],
    }],
  ])('wires %s: guard, owner tier, status, schemas and refusals', (k, row) => {
    const r = INSTANCE_ROUTES.find((x) => key(x) === k)
    expect(r, k).toBeDefined()
    expect(r!.auth).toBe('developer')
    expect(r!.ownerTier).toBe(row.ownerTier)
    expect(r!.status).toBe(row.status)
    expect(r!.params).toEqual(row.params)
    // The schema objects themselves, not look-alikes: the cloud validates
    // with them and the console parses with them.
    expect(r!.request).toBe(row.request)
    expect(r!.requestOptional).toBeUndefined()
    expect(r!.response).toBe(row.response)
    expect(r!.errors.slice(developerGuard.length)).toEqual(row.errors)
  })
  it('guards every route as a developer route', () => {
    for (const r of INSTANCE_ROUTES) expect(r.auth, key(r)).toBe('developer')
  })
  it('reads past the fields an older server sent in the instance read', () => {
    const shape = Object.keys(instanceResponse.shape)
    expect(shape).toEqual(['mode', 'org_id', 'registration_open', 'version', 'usage'])
    // Not strict: what an older server still sends is dropped, not refused.
    const before = { mode: 'single_org', org_id: '00000000-0000-4000-8000-000000000001', registration_open: true, version: null,
      license: { state: 'valid' }, effective_count_quotas: { max_robots: 1 }, update: { status: 'idle' } }
    expect(instanceResponse.parse(before)).toEqual({ mode: 'single_org', org_id: before.org_id, registration_open: true, version: null })
  })
  it('names the audit event of every change, and keeps a rejection from mailing', () => {
    const notes = (k: string) => INSTANCE_ROUTES.find((r) => key(r) === k)?.notes ?? ''
    expect(notes('PUT /api/instance/registration')).toContain('`org.registration_changed`')
    expect(notes('POST /api/instance/registration-requests/:id/approve')).toContain('`org.registration_approved`')
    expect(notes('DELETE /api/instance/registration-requests/:id')).toContain('`org.registration_rejected`')
    expect(notes('DELETE /api/instance/registration-requests/:id')).toMatch(/no mail/i)
  })
})

describe('the instance path rule', () => {
  it('names the one prefix', () => {
    expect([...INSTANCE_PATH_PREFIXES]).toEqual(['/api/instance'])
  })
  it.each([
    '/api/instance', '/api/instance/registration', '/api/instance/registration-requests/x',
  ])('counts %s as an instance path', (path) => {
    expect(isInstancePath(path)).toBe(true)
  })
  it.each([
    '/api/instances', '/api/instancex', '/api/instance-authority', '/api/instance-authority/v1/check-in', '/api/admin/instances', '/instance',
  ])('goes by whole segments, so %s is not one', (path) => {
    expect(isInstancePath(path)).toBe(false)
  })
})
