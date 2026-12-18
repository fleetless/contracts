// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'
import {
  ERROR_CODES, INSTALLATION_ROUTES, ROUTES, TELEMETRY_COUNT_MAX, TELEMETRY_DEFAULT_HOST, TELEMETRY_ERROR_CODES, TELEMETRY_INTAKE_PATH, installationTelemetryResponse,
  journalManifestBinding, telemetryDayOutOfRangeDetails, telemetryIntakeResponse, telemetryRelease, telemetryReport,
} from '../src/index.js'
import { exportedSchemas, schemaIo } from '../scripts/export-schemas.js'

const ajv = new Ajv2020({ strict: false, validateFormats: false })
const artifact = (name: string) => JSON.parse(readFileSync(new URL(`../artifacts/schema/${name}.schema.json`, import.meta.url), 'utf8'))
const nameOf = (schema: unknown) => Object.entries(exportedSchemas).find(([, s]) => s === schema)?.[0]

const REPORT = {
  instance_id: '3f9c1e7a-5b2d-4c8e-9a61-0d7e42b8f15c',
  day: '2027-03-02',
  release: '2027.1.0',
  edition: 'licensed',
  modules: { video: true, mcp: true },
  first_start: '2027-01-15',
  license: { state: 'valid', tier: 'team', seats: 15, robots: 35, expires: '2028-01-14' },
  usage: { robots: 21, developer_seats: 12, apps: 4, app_users: 412, organizations: 1, live_video_minutes: 12720, asset_bytes: 48211034112 },
  organization: 'Northwind Robotics',
  owner_domain: 'northwind-robotics.example',
  sender_domain: 'northwind-robotics.example',
  domains: ['fleet.northwind-robotics.example', 'auth.fleet.northwind-robotics.example'],
  environment: 'production',
  settings: { DATABASE_URL: 'set', SMTP_HOST: 'set', SMTP_PASSWORD: 'set', HTTP_PROXY: 'not set' },
} as const

describe('the telemetry report', () => {
  it('parses and matches its published JSON Schema', () => {
    expect(telemetryReport.parse(REPORT)).toEqual(REPORT)
    const name = nameOf(telemetryReport)!
    expect(schemaIo(name)).toBe('input')
    const validate = ajv.compile(artifact(name))
    expect(validate(REPORT), JSON.stringify(validate.errors)).toBe(true)
  })

  it('refuses a field it does not know, at the top and inside', () => {
    expect(telemetryReport.safeParse({ ...REPORT, smtp_host: 'mail.northwind-robotics.example' }).success).toBe(false)
    expect(telemetryReport.safeParse({ ...REPORT, usage: { ...REPORT.usage, robot_names: 1 } }).success).toBe(false)
    expect(telemetryReport.safeParse({ ...REPORT, license: { ...REPORT.license, licensee: 'Northwind Robotics GmbH' } }).success).toBe(false)
  })

  it('takes a setting only as set or not set, and a domain only as a host name', () => {
    expect(telemetryReport.safeParse({ ...REPORT, settings: { DATABASE_URL: 'postgres://u:secret@db/fleetless' } }).success).toBe(false)
    expect(telemetryReport.safeParse({ ...REPORT, domains: ['https://fleet.northwind-robotics.example/'] }).success).toBe(false)
    expect(telemetryReport.safeParse({ ...REPORT, owner_domain: 'ada@northwind-robotics.example' }).success).toBe(false)
    expect(telemetryReport.safeParse({ ...REPORT, usage: { ...REPORT.usage, robots: -1 } }).success).toBe(false)
  })

  it('counts no thing past TELEMETRY_COUNT_MAX, the bound its readers hold; minutes and bytes are measures, not counts', () => {
    expect(TELEMETRY_COUNT_MAX).toBe(1_000_000)
    const at = (patch: object) => telemetryReport.safeParse({ ...REPORT, ...patch }).success
    for (const key of ['robots', 'developer_seats', 'apps', 'app_users', 'organizations'] as const) {
      expect(at({ usage: { ...REPORT.usage, [key]: TELEMETRY_COUNT_MAX } }), key).toBe(true)
      expect(at({ usage: { ...REPORT.usage, [key]: TELEMETRY_COUNT_MAX + 1 } }), key).toBe(false)
    }
    for (const key of ['seats', 'robots'] as const) expect(at({ license: { ...REPORT.license, [key]: TELEMETRY_COUNT_MAX + 1 } }), key).toBe(false)
    expect(at({ usage: { ...REPORT.usage, live_video_minutes: TELEMETRY_COUNT_MAX + 1, asset_bytes: 2 ** 40 } })).toBe(true)
    expect(ajv.compile(artifact(nameOf(telemetryReport)!))({ ...REPORT, usage: { ...REPORT.usage, robots: TELEMETRY_COUNT_MAX + 1 } })).toBe(false)
  })

  it('takes the release only as a version number', () => {
    const at = (release: unknown) => telemetryReport.safeParse({ ...REPORT, release }).success
    for (const release of ['24.3.0', '0.0.0-test', '24.3.0-next.2', '24.3.0-rc.1']) {
      expect(at(release), release).toBe(true)
      expect(telemetryRelease.safeParse(release).success, release).toBe(true)
    }
    for (const release of ['', 'C4NRY_FLEETLESS_VERSION_s3cr3t', 'v24.3.0', '24.3', '24.3.0 ', '24.3.0+build.1', '24.3.0-', `24.3.0-${'a'.repeat(41)}`, 'https://u:p@h.example/24.3.0']) {
      expect(at(release), release).toBe(false)
    }
    expect(ajv.compile(artifact(nameOf(telemetryReport)!))({ ...REPORT, release: 'C4NRY_FLEETLESS_VERSION_s3cr3t' })).toBe(false)
  })

  it('is the Community Edition\'s before setup and without a license too', () => {
    const early = { ...REPORT, edition: 'community', license: null, organization: null, owner_domain: null, sender_domain: null, domains: [], environment: null, release: null }
    expect(telemetryReport.parse(early)).toEqual(early)
  })

  it('names where it goes', () => {
    expect(TELEMETRY_INTAKE_PATH).toBe('/api/telemetry/reports')
    expect(TELEMETRY_DEFAULT_HOST).toBe('telemetry.fleetless.dev')
  })
})

describe('the Telemetry page', () => {
  const answers = [
    ['on, sent', { state: 'on', sends_to: TELEMETRY_DEFAULT_HOST, last_report: { day: '2027-03-02', sent_at: '2027-03-02T03:12:00.000Z', body: JSON.stringify(REPORT, null, 2) }, last_try: null }],
    ['on, nothing yet', { state: 'on', sends_to: TELEMETRY_DEFAULT_HOST, last_report: null, last_try: null }],
    ['on, failed', { state: 'on', sends_to: TELEMETRY_DEFAULT_HOST, last_report: null, last_try: { day: '2027-03-02', at: '2027-03-02T03:12:00.000Z', failure: 'no_connection' } }],
    ['off', { state: 'off', sends_to: TELEMETRY_DEFAULT_HOST, last_report: { day: '2027-03-02', sent_at: '2027-03-02T03:12:00.000Z', body: null }, last_try: null }],
  ] as const

  it.each(answers)('%s parses and matches its published JSON Schema', (_name, value) => {
    expect(installationTelemetryResponse.parse(value)).toEqual(value)
    const name = nameOf(installationTelemetryResponse)!
    const validate = ajv.compile(artifact(name))
    expect(validate(value), JSON.stringify(validate.errors)).toBe(true)
  })

  it('is a route of the Installation area for admin, not of the public list', () => {
    expect(INSTALLATION_ROUTES.find((r) => r.path === '/api/installation/telemetry')).toMatchObject({ method: 'GET', auth: 'installation', roles: ['admin'], change: false })
    expect(ROUTES.some((r) => r.path === '/api/installation/telemetry')).toBe(false)
  })

  it('the intake is the one telemetry row of the public list: anonymous, rate limited, the report in, the answer out', () => {
    const rows = ROUTES.filter((r) => r.section === 'telemetry')
    expect(rows.map((r) => `${r.method} ${r.path}`)).toEqual([`POST ${TELEMETRY_INTAKE_PATH}`])
    expect(rows[0]).toMatchObject({ audience: 'internal', auth: 'none', rateLimited: true, status: 200, request: telemetryReport, response: telemetryIntakeResponse })
    expect(rows[0]!.errors).toEqual(['validation_error', 'payload_too_large', 'telemetry_day_out_of_range', 'rate_limited'])
  })
})

describe('the intake\'s answer', () => {
  it('says whether the report was kept, and for which day', () => {
    for (const value of [{ stored: true, day: '2027-03-02' }, { stored: false, day: '2027-03-02' }]) {
      expect(telemetryIntakeResponse.parse(value)).toEqual(value)
      const validate = ajv.compile(artifact(nameOf(telemetryIntakeResponse)!))
      expect(validate(value), JSON.stringify(validate.errors)).toBe(true)
    }
    expect(telemetryIntakeResponse.safeParse({ stored: true, day: '2027-03-02', id: 1 }).success).toBe(false)
  })

  it('refuses a day out of range with a code of ERROR_CODES and the rule in details', () => {
    for (const code of TELEMETRY_ERROR_CODES) expect(ERROR_CODES).toContain(code)
    const details = { rule: 'day_within_one_day_of_today', day: '2027-03-05', today: '2027-03-02' }
    expect(telemetryDayOutOfRangeDetails.parse(details)).toEqual(details)
    const validate = ajv.compile(artifact(nameOf(telemetryDayOutOfRangeDetails)!))
    expect(validate(details), JSON.stringify(validate.errors)).toBe(true)
  })
})

describe('the retention of reports in the deletion journal', () => {
  const intent = {
    operation_id: '44444444-4444-4444-8444-444444444444',
    kind: 'telemetry.retention',
    ids: { batch_id: '66666666-6666-4666-8666-666666666666', cutoff_at: '2026-11-01T00:00:00.000Z', policy_revision: 1 },
  }
  const row = { type: 'telemetry_installation', instance_id: '3f9c1e7a-5b2d-4c8e-9a61-0d7e42b8f15c', membership_kind: 'affected' }
  const manifest = (rows: unknown[]) => ({
    schema: 'fleetless.deletion-manifest.v1', environment: 'staging', generation: 1,
    operation_id: intent.operation_id, manifest_id: '55555555-5555-4555-8555-555555555555',
    scope: { kind: 'telemetry' }, entries: [], rows,
    batches: [{ batch_id: intent.ids.batch_id, kind: 'telemetry.retention', cutoff_at: intent.ids.cutoff_at, policy_revision: 1, rows }],
  })

  it('binds a sweep of one installation\'s reports to the telemetry scope', () => {
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([row]) }).success).toBe(true)
  })

  it('takes no row of another kind, and an instance id only in lower case', () => {
    const other = { type: 'global_operator_audit', audit_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', membership_kind: 'affected' }
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([other]) }).success).toBe(false)
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([{ ...row, instance_id: row.instance_id.toUpperCase() }]) }).success).toBe(false)
  })
})

describe('the retention of the reports an installation keeps, in the deletion journal', () => {
  const intent = {
    operation_id: '77777777-7777-4777-8777-777777777777',
    kind: 'telemetry_sent.retention',
    ids: { batch_id: '88888888-8888-4888-8888-888888888888', cutoff_at: '2027-03-01T00:00:00.000Z', policy_revision: 1 },
  }
  const row = { type: 'telemetry_sent_report', day: '2026-11-30', membership_kind: 'affected' }
  const manifest = (rows: unknown[], scope: object = { kind: 'telemetry_sent' }) => ({
    schema: 'fleetless.deletion-manifest.v1', environment: 'staging', generation: 1,
    operation_id: intent.operation_id, manifest_id: '99999999-9999-4999-8999-999999999999',
    scope, entries: [], rows,
    batches: [{ batch_id: intent.ids.batch_id, kind: 'telemetry_sent.retention', cutoff_at: intent.ids.cutoff_at, policy_revision: 1, rows }],
  })

  it('binds a sweep of the kept reports, each named by its day, to the telemetry_sent scope', () => {
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([row, { ...row, day: '2026-12-01' }]) }).success).toBe(true)
  })

  it('takes no row of the intake, no other scope and only a calendar day', () => {
    const intake = { type: 'telemetry_installation', instance_id: '3f9c1e7a-5b2d-4c8e-9a61-0d7e42b8f15c', membership_kind: 'affected' }
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([intake]) }).success).toBe(false)
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([row], { kind: 'telemetry' }) }).success).toBe(false)
    expect(journalManifestBinding.safeParse({ intent, manifest: manifest([{ ...row, day: '2026-11-30T00:00:00Z' }]) }).success).toBe(false)
  })
})
