// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ACADEMIC_ACTION_DAYS,
  ACADEMIC_ROBOTS,
  ERROR_CODES,
  ROUTES,
  academicApplicationRequest,
  academicChoiceRequest,
  academicCodeRequest,
  academicCodeResponse,
  academicConflictDetails,
  academicConflictRule,
  academicEndRequest,
  academicExtendRequest,
  academicView,
  academicWebsite,
  billingBanner,
  billingConflictRule,
  billingFixtures,
  orgPlan,
  orgPlanAcademic,
} from '../src/index.js'

// Fleetless Academic (fleetless/fleetless#1458): the shapes of its routes, the org plan's Academic days, the lock
// banner after its end and its refusals.

const keep = { robots: ['5b1e3c7a-2d4f-4a6b-8c9d-0e1f2a3b4c5d'], apps: [], app_users: [], developers: [] }
const key = (r: { method: string; path: string }) => `${r.method} ${r.path}`
const route = (k: string) => {
  const r = ROUTES.find((x) => key(x) === k)
  if (!r) throw new Error(`No route ${k}`)
  return r
}

describe('Fleetless Academic constants', () => {
  it('includes three robots and offers its actions 30 days ahead', () => {
    expect(ACADEMIC_ROBOTS).toBe(3)
    expect(ACADEMIC_ACTION_DAYS).toBe(30)
  })
})

describe('the Academic requests', () => {
  it('asks for a code for an application or an extension, nothing else', () => {
    expect(academicCodeRequest.safeParse({ purpose: 'apply' }).success).toBe(true)
    expect(academicCodeRequest.safeParse({ purpose: 'extend' }).success).toBe(true)
    expect(academicCodeRequest.safeParse({ purpose: 'login' }).success).toBe(false)
    expect(academicCodeRequest.safeParse({}).success).toBe(false)
    expect(academicCodeRequest.safeParse({ purpose: 'apply', email: 'x@tum.de' }).success).toBe(false)
  })

  it('answers where the code went and when it expires and may be resent', () => {
    const ok = { sent_to: 'alice+lab@tum.de', expires_at: '2026-12-18T09:10:00Z', resend_at: '2026-12-18T09:01:00Z' }
    expect(academicCodeResponse.safeParse(ok).success).toBe(true)
    expect(academicCodeResponse.safeParse({ ...ok, sent_to: 'not an address' }).success).toBe(false)
    expect(academicCodeResponse.safeParse({ ...ok, code: '123456' }).success).toBe(false)
  })

  it('takes a six-digit code, and the institution and its https website only together', () => {
    const a = academicApplicationRequest
    expect(a.safeParse({ code: '012345' }).success).toBe(true)
    expect(a.safeParse({ code: '12345' }).success).toBe(false)
    expect(a.safeParse({ code: '1234567' }).success).toBe(false)
    expect(a.safeParse({ code: '12345a' }).success).toBe(false)
    expect(a.safeParse({ code: 123456 }).success).toBe(false)
    const unknown = { code: '123456', institution_text: 'Institute of Robots, Example University', website: 'https://robots.example.edu' }
    expect(a.safeParse(unknown).success).toBe(true)
    expect(a.safeParse({ ...unknown, website: undefined }).success).toBe(false)
    expect(a.safeParse({ ...unknown, institution_text: undefined }).success).toBe(false)
    expect(a.safeParse({ ...unknown, website: 'http://robots.example.edu' }).success).toBe(false)
    expect(a.safeParse({ ...unknown, website: 'javascript:alert(1)' }).success).toBe(false)
    expect(a.safeParse({ ...unknown, website: 'https://localhost' }).success).toBe(false)
    expect(a.safeParse({ ...unknown, institution_text: 'x'.repeat(201) }).success).toBe(false)
    expect(a.safeParse({ ...unknown, institution_text: '   ' }).success).toBe(false)
    expect(a.parse({ ...unknown, institution_text: '  Example University  ' }).institution_text).toBe('Example University')
    expect(a.safeParse({ ...unknown, institution_id: 'x' }).success).toBe(false)
    // No credentials (an @ before the host hides the real one), no control characters or bidi overrides in the name.
    for (const website of ['https://www.tum.de@evil.example/', 'https://u:p@tum.de/', 'https://evil.example\\@tum.de/']) {
      expect(a.safeParse({ ...unknown, website }).success, website).toBe(false)
    }
    for (const text of ['a\u0000b', 'a\nb', 'a\u202Eb', 'a\u2066b', 'a\u2028b', 'a\u2029b', 'a\u0085b']) expect(a.safeParse({ ...unknown, institution_text: text }).success, text).toBe(false)
  })

  it('publishes the website and name rules and the pairing in the JSON Schema too', () => {
    const schema = JSON.parse(readFileSync(new URL('../artifacts/schema/academic-application-request.schema.json', import.meta.url), 'utf8'))
    const website = new RegExp(schema.properties.website.pattern, 'u')
    expect(website.test('https://robots.example.edu/about')).toBe(true)
    for (const bad of ['http://robots.example.edu', 'javascript:alert(1)', 'https://www.tum.de@evil.example/']) expect(website.test(bad), bad).toBe(false)
    expect(schema.properties.website.maxLength).toBe(2048)
    const plain = schema.properties.institution_text.allOf.map((p: { pattern: string }) => new RegExp(p.pattern, 'u'))
    expect(plain.every((r: RegExp) => r.test('Example University'))).toBe(true)
    for (const bad of ['a\u0000b', '   ', 'a\u202Eb']) expect(plain.every((r: RegExp) => r.test(bad)), bad).toBe(false)
    expect(schema.dependentRequired).toEqual({ institution_text: ['website'], website: ['institution_text'] })
    expect(academicWebsite.safeParse('https://' + 'a'.repeat(2050) + '.de').success).toBe(false)
  })

  it('extends with a code alone', () => {
    expect(academicExtendRequest.safeParse({ code: '654321' }).success).toBe(true)
    expect(academicExtendRequest.safeParse({ code: '654321', purpose: 'extend' }).success).toBe(false)
  })

  it('ends with an optional keep, and chooses ahead with a required one', () => {
    expect(academicEndRequest.safeParse({}).success).toBe(true)
    expect(academicEndRequest.safeParse({ keep }).success).toBe(true)
    expect(academicEndRequest.safeParse({ keep: null }).success).toBe(false)
    expect(academicEndRequest.safeParse({ keep: { ...keep, owners: [] } }).success).toBe(false)
    expect(academicChoiceRequest.safeParse({ keep }).success).toBe(true)
    expect(academicChoiceRequest.safeParse({}).success).toBe(false)
  })
})

describe('the Academic plain-text rule', () => {
  it('refuses the same characters in zod and in the published pattern, with or without a Unicode-aware engine', () => {
    const schema = JSON.parse(readFileSync(new URL('../artifacts/schema/academic-application-request.schema.json', import.meta.url), 'utf8'))
    const source: string = schema.properties.institution_text.allOf[0].pattern
    expect(source).not.toContain('\\p{')
    const plain = new RegExp(source)
    const unicode = new RegExp(source, 'u')
    const refused = (ch: string) => /\p{Cc}/u.test(ch) || ['\u2028', '\u2029'].includes(ch) || /[\u202A-\u202E\u2066-\u2069]/.test(ch)
    const points = [...Array(0x10000).keys()].filter(cp => cp < 0xd800 || cp > 0xdfff).concat([0x1f916, 0xe0001, 0x10ffff])
    for (const cp of points) {
      const text = `a${String.fromCodePoint(cp)}b`
      const ok = !refused(String.fromCodePoint(cp))
      expect(plain.test(text), cp.toString(16)).toBe(ok)
      expect(unicode.test(text), cp.toString(16)).toBe(ok)
    }
    // zod over every refused code point and their neighbours, and a sample of the rest (zod is slower than a bare RegExp).
    const sample = points.filter(cp => cp < 0xa1 || (cp >= 0x2027 && cp <= 0x206a) || cp % 97 === 0 || cp > 0xffff)
    for (const cp of sample) {
      const text = `a${String.fromCodePoint(cp)}b`
      expect(academicApplicationRequest.safeParse({ code: '123456', institution_text: text, website: 'https://lab.example.org' }).success, cp.toString(16))
        .toBe(!refused(String.fromCodePoint(cp)))
    }
  })
})

describe('the Academic read', () => {
  const institution = { name: 'Example University' }
  const states = {
    closed: { state: 'closed' },
    applyKnown: { state: 'apply', address: 'alice@cs.example.edu', institution },
    applyUnknown: { state: 'apply', address: 'alice@lab.example.org', institution: null },
    pending: {
      state: 'pending', address: 'alice@lab.example.org', institution_text: 'Example Lab', website: 'https://lab.example.org',
      applied_at: '2026-12-18T09:00:00Z',
    },
    active: {
      state: 'active', institution, starts_on: '2026-10-01', ends_on: '2027-09-30', actions_from: '2027-08-31', may_extend: false, choice: null,
    },
    activeWithChoice: {
      state: 'active', institution, starts_on: '2026-10-01', ends_on: '2027-09-30', actions_from: '2027-08-31', may_extend: true, choice: keep,
    },
    endedLocked: { state: 'ended_locked', ended_on: '2027-09-30', address: 'bob@example.edu', institution, may_apply: true },
    endedLockedTaken: { state: 'ended_locked', ended_on: '2027-09-30', address: 'bob@example.edu', institution: null, may_apply: false },
    notOwner: { state: 'unavailable', reason: 'not_owner' },
    notBasic: { state: 'unavailable', reason: 'not_basic' },
    addressTaken: { state: 'unavailable', reason: 'address_taken' },
  }

  it('parses every state the page shows', () => {
    for (const [name, value] of Object.entries(states)) expect(academicView.safeParse(value).success, name).toBe(true)
  })

  it('refuses a state with fields of another, or none it needs', () => {
    expect(academicView.safeParse({ ...states.closed, address: 'a@b.de' }).success).toBe(false)
    expect(academicView.safeParse({ ...states.active, institution: null }).success).toBe(false)
    expect(academicView.safeParse({ ...states.active, starts_on: '2026-10-01T00:00:00Z' }).success).toBe(false)
    expect(academicView.safeParse({ state: 'unavailable', reason: 'single_org' }).success).toBe(false)
    expect(academicView.safeParse({ state: 'expired' }).success).toBe(false)
    const { website: _website, ...noWebsite } = states.pending
    expect(academicView.safeParse(noWebsite).success).toBe(false)
    const { may_apply: _mayApply, ...noMayApply } = states.endedLocked
    expect(academicView.safeParse(noMayApply).success).toBe(false)
  })

  it('bounds what it shows: an https website, addresses of 320 characters, days in order', () => {
    for (const website of ['javascript:alert(1)', 'http://lab.example.org', 'https://u:p@lab.example.org']) {
      expect(academicView.safeParse({ ...states.pending, website }).success, website).toBe(false)
    }
    expect(academicView.safeParse({ ...states.pending, institution_text: 'Lab\u0000' }).success).toBe(false)
    const long = `${'a'.repeat(64)}@${'b'.repeat(250)}.example.org`
    for (const value of [states.applyKnown, states.pending, states.endedLocked]) expect(academicView.safeParse({ ...value, address: long }).success).toBe(false)
    expect(academicCodeResponse.safeParse({ sent_to: long, expires_at: '2026-12-18T09:10:00Z', resend_at: '2026-12-18T09:01:00Z' }).success).toBe(false)
    expect(academicView.safeParse({ ...states.active, ends_on: '2026-09-30' }).success).toBe(false)
    expect(academicView.safeParse({ ...states.active, actions_from: '2027-09-01' }).success).toBe(false)
  })

  it('reads every address sign-up accepts, an internationalized one too, and refuses what sign-up refuses', () => {
    for (const address of ['jörg@lab.example', 'ina@uni-köln.de', 'a&b@lab.de', 'ina@xn--uni-kln-e1a.de', 'alice+lab@cs.example.edu', 'a@lab.рф']) {
      for (const value of [states.applyKnown, states.pending, states.endedLocked]) expect(academicView.safeParse({ ...value, address }).success, address).toBe(true)
      expect(academicCodeResponse.safeParse({ sent_to: address, expires_at: '2026-12-18T09:10:00Z', resend_at: '2026-12-18T09:01:00Z' }).success, address).toBe(true)
    }
    for (const address of ['not an address', 'a@b', '@lab.de', 'a@@lab.de', 'a b@lab.de', 'a\tb@lab.de', 'a@lab.de\n', 'a@lab.', 'a@.de', '']) {
      expect(academicView.safeParse({ ...states.applyKnown, address }).success, address).toBe(false)
    }
  })
})

describe('Academic on the org plan', () => {
  it('reads null, or the first and last day', () => {
    expect(orgPlanAcademic.safeParse({ starts_on: '2026-10-01', ends_on: '2027-09-30' }).success).toBe(true)
    expect(orgPlanAcademic.safeParse({ starts_on: '2026-10-01' }).success).toBe(false)
    expect(orgPlan.safeParse(billingFixtures.orgPlan.basic).success).toBe(true)
    expect(orgPlan.safeParse(billingFixtures.orgPlan.academic).success).toBe(true)
    const { academic: _academic, ...without } = billingFixtures.orgPlan.basic
    expect(orgPlan.safeParse(without).success).toBe(false)
  })

  it('is Pro without a subscription', () => {
    expect(billingFixtures.orgPlan.academic.robots_paid).toBe(ACADEMIC_ROBOTS)
    const academic = { starts_on: '2026-10-01', ends_on: '2027-09-30' }
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.plus, academic }).success).toBe(false)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.pro, academic }).success).toBe(false)
    expect(orgPlan.safeParse({ ...billingFixtures.orgPlan.basic, academic }).success).toBe(false)
  })
})

describe('the lock banner after Academic', () => {
  it('names the end date and what Basic cannot hold', () => {
    const banner = { kind: 'locked_academic_ended', ended_on: '2027-09-30', over_limit: ['robots'] }
    expect(billingBanner.safeParse(banner).success).toBe(true)
    expect(billingBanner.safeParse({ ...banner, over_limit: [] }).success).toBe(false)
    expect(billingBanner.safeParse({ ...banner, plan: 'pro' }).success).toBe(false)
    expect(billingBanner.safeParse({ ...banner, ended_on: '2027-09-30T00:00:00Z' }).success).toBe(false)
  })
})

describe('the Academic refusals', () => {
  it('names its seven rules and keep_required, and from only with academic_too_early', () => {
    expect(academicConflictRule.options).toEqual([
      'academic_not_basic', 'academic_address_taken', 'academic_address_unusable', 'academic_active', 'academic_pending',
      'academic_domain_mismatch', 'academic_too_early', 'keep_required',
    ])
    expect(academicConflictDetails.safeParse({ field: 'address', rule: 'academic_address_unusable' }).success).toBe(true)
    expect(academicConflictDetails.safeParse({ field: 'plan', rule: 'academic_not_basic' }).success).toBe(true)
    expect(academicConflictDetails.safeParse({ field: 'code', rule: 'academic_too_early', from: '2027-08-31' }).success).toBe(true)
    expect(academicConflictDetails.safeParse({ field: 'code', rule: 'academic_too_early' }).success).toBe(false)
    expect(academicConflictDetails.safeParse({ field: 'plan', rule: 'academic_active', from: '2027-08-31' }).success).toBe(false)
    expect(academicConflictDetails.safeParse({ field: 'plan', rule: 'locked' }).success).toBe(false)
  })

  it('lets the billing routes answer academic_active', () => {
    expect(billingConflictRule.options).toContain('academic_active')
  })

  it('registers its two codes before the collections', () => {
    const codes: readonly string[] = ERROR_CODES
    for (const code of ['academic_code_invalid', 'academic_closed']) {
      expect(codes).toContain(code)
      expect(codes.indexOf(code)).toBeLessThan(codes.indexOf('record_referenced'))
    }
  })
})

describe('the Academic routes', () => {
  const writes = [
    'POST /api/org/academic/code', 'POST /api/org/academic/application', 'POST /api/org/academic/extend', 'POST /api/org/academic/end',
    'PUT /api/org/academic/choice', 'DELETE /api/org/academic/choice',
  ]

  it('has the read and six owner-only writes, each refused to a support session', () => {
    expect(ROUTES.filter((r) => r.path.startsWith('/api/org/academic')).map(key).sort()).toEqual(['GET /api/org/academic', ...writes].sort())
    expect(route('GET /api/org/academic').ownerTier).toBe(false)
    for (const k of writes) {
      const r = route(k)
      expect(r.ownerTier, k).toBe(true)
      expect(r.audience, k).toBe('developer')
      expect(r.errors, k).toEqual(expect.arrayContaining(['tier_required', 'forbidden', 'support_forbidden']))
      expect(r.errors, k).not.toContain('support_read_only')
    }
  })

  it('answers academic_closed only where the programme opens, and the code check where a code is spent', () => {
    expect(ROUTES.filter((r) => r.errors.includes('academic_closed')).map(key).sort())
      .toEqual(['POST /api/org/academic/application', 'POST /api/org/academic/code'])
    expect(ROUTES.filter((r) => r.errors.includes('academic_code_invalid')).map(key).sort())
      .toEqual(['POST /api/org/academic/application', 'POST /api/org/academic/extend'])
    for (const k of ['POST /api/org/academic/code', 'POST /api/org/academic/application', 'POST /api/org/academic/extend']) {
      expect(route(k).errors, k).toContain('rate_limited')
      expect(route(k).rateLimited, k).toBe(true)
    }
  })

  it('names the rules each write answers', () => {
    const rules: Record<string, readonly string[]> = {
      'POST /api/org/academic/code': [
        'academic_not_basic', 'academic_address_taken', 'academic_address_unusable', 'academic_active', 'academic_pending', 'academic_too_early',
      ],
      'POST /api/org/academic/application': ['academic_not_basic', 'academic_address_taken', 'academic_active', 'academic_pending'],
      'POST /api/org/academic/extend': ['academic_too_early'],
      'POST /api/org/academic/end': ['keep_required'],
      'PUT /api/org/academic/choice': ['academic_too_early'],
    }
    for (const [k, list] of Object.entries(rules)) {
      expect(route(k).errors, k).toContain('target_state_conflict')
      for (const rule of list) expect(route(k).notes, `${k}: ${rule}`).toContain(`\`${rule}\``)
    }
    for (const k of ['POST /api/org/academic/end', 'PUT /api/org/academic/choice']) expect(route(k).errors, k).toContain('plan_limit')
  })

  it('states the address rule for the whole address, the domain included, not for the local part alone', () => {
    const notes = route('POST /api/org/academic/code').notes
    expect(notes).toContain('special anywhere')
    expect(notes).toContain('hostname of letters, digits, hyphens and dots')
    expect(notes).not.toContain('local part')
  })

  it('names the extension\'s answers when Academic does not run and for another owner', () => {
    for (const k of ['POST /api/org/academic/code', 'POST /api/org/academic/extend']) {
      expect(route(k).errors, k).toEqual(expect.arrayContaining(['not_found', 'forbidden']))
      expect(route(k).notes, k).toContain('`404 not_found`')
      expect(route(k).notes, k).toContain('By an owner other than the account that activated it, or once that account is no longer an owner: `403 forbidden`')
    }
    expect(route('POST /api/org/academic/application').notes).toContain('`503 billing_unavailable`')
    // The cloud answers Stripe's refusals with 502, as on every billing route.
    expect(route('POST /api/org/academic/application').notes).toContain('`502 payment_provider_unavailable`')
    expect(route('POST /api/org/academic/application').notes).not.toContain('`503 payment_provider_unavailable`')
    for (const k of ['POST /api/org/plan/change/prepare', 'PUT /api/org/plan/change']) {
      expect(route(k).notes, k).toContain('Locked `plan_ended` by a Fleetless Academic end: the org is on Pro at its robots without a subscription')
    }
  })

  it('refuses every plan, robots and plan-change route while Academic runs', () => {
    for (const k of [
      'POST /api/billing/checkout/session', 'POST /api/billing/plan/preview', 'POST /api/billing/plan', 'POST /api/billing/cancel/preview',
      'POST /api/billing/cancel', 'POST /api/billing/resume', 'POST /api/billing/robots/preview', 'POST /api/billing/robots',
      'POST /api/billing/change/discard', 'POST /api/org/plan/change/prepare', 'PUT /api/org/plan/change', 'DELETE /api/org/plan/change',
      'PATCH /api/admin/orgs/:id/plan',
    ]) {
      expect(route(k).errors, k).toContain('target_state_conflict')
      expect(route(k).notes, k).toContain('`academic_active`')
    }
  })
})
