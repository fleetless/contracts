// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'

/**
 * **Telemetry**: the one report a self-hosted installation sends each day,
 * and what its Telemetry page reads.
 *
 * A report holds the fields below and nothing else. Every value is cut before
 * it leaves: a URL to its host name, an address to its domain, the release
 * to a version number, a setting other than the named ones to `set` or
 * `not set`, a number to a non-negative integer. No field holds a password, a secret, a key, a token, a whole
 * address, a robot's or an app's name, or anything measured. The
 * organization's name and the domains are sent as they are, and each of them
 * can name a company or a person.
 *
 * `FLEETLESS_TELEMETRY=off` stops it: no report is made, sent or kept.
 */

/** The path of the intake on the telemetry host. A report is `POST`ed there as JSON. */
export const TELEMETRY_INTAKE_PATH = '/api/telemetry/reports'

/** The host a report goes to when the installation names no other. */
export const TELEMETRY_DEFAULT_HOST = 'telemetry.fleetless.dev'

/**
 * The most a report counts of one thing (robots, seats, apps, app users,
 * organizations): `TELEMETRY_COUNT_MAX`, the bound the reports' readers hold
 * too. An installation with more sends this number.
 */
export const TELEMETRY_COUNT_MAX = 1_000_000
const count = z.number().int().nonnegative().max(TELEMETRY_COUNT_MAX)
/** A measure, not a count of things: minutes and bytes, bounded only by what JSON carries exactly. */
const measure = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)

/** A host name: a configured URL cut to its host, or the part of an address after the `@`. */
const hostName = z.string().min(1).max(253).regex(/^[a-z0-9.:\-[\]]+$/).meta({
  description: 'A host name in lower case, as the installation publishes it. It can name a company or a person.',
})

/** The name of a setting the installation defines. */
const settingName = z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/)

/**
 * The release a server runs, as a version number: `24.3.0`, or with a
 * pre-release part, `24.3.0-rc.1`. An installation sends `null` for a value
 * that is no version number, so nothing else set in its place can leave.
 */
export const telemetryRelease = z.string().max(64).regex(/^\d{1,9}\.\d{1,9}\.\d{1,9}(?:-[0-9A-Za-z][0-9A-Za-z.-]{0,39})?$/)

/** `YYYY-MM-DD`, a calendar day in UTC. */
const day = z.iso.date()

/** The licence the installation holds, as it issued it: nothing of the licensee. */
const telemetryLicense = z.object({
  state: z.enum(['valid', 'ended']),
  tier: z.string().min(1).max(32),
  seats: count,
  robots: count,
  expires: day.meta({ description: 'The last day of the term, in Europe/Berlin.' }),
}).strict()

/** Numbers of the whole installation, counted when the report is made. */
const telemetryUsage = z.object({
  robots: count,
  developer_seats: count.meta({ description: 'Developers, owners included, and open team invitations.' }),
  apps: count,
  app_users: count,
  organizations: count,
  live_video_minutes: measure.meta({ description: 'Minutes of live video in the calendar month of `day`, UTC.' }),
  asset_bytes: measure,
}).strict()

/**
 * **One telemetry report**, as an installation sends it to
 * `https://<host>/api/telemetry/reports`. Unknown fields are refused.
 */
export const telemetryReport = z.object({
  instance_id: z.uuid(),
  day: day.meta({ description: 'The day the report is for. An installation sends one report a day.' }),
  release: telemetryRelease.nullable().meta({ description: 'The release the server runs, a version number such as `24.3.0` or `24.3.0-rc.1`; `null` in a build without one, and when the value is no version number.' }),
  edition: z.enum(['community', 'licensed']),
  modules: z.record(z.string().regex(/^[a-z][a-z0-9-]{0,31}$/), z.boolean()).meta({
    description: 'The modules of the edition, and whether each is on.',
  }),
  first_start: day.meta({ description: 'The day the installation first started.' }),
  license: telemetryLicense.nullable().meta({ description: '`null` when the installation never held a license file.' }),
  usage: telemetryUsage,
  organization: z.string().min(1).max(200).nullable().meta({
    description: 'The name of the installation\'s organization; `null` before setup. It can name a company or a person.',
  }),
  owner_domain: hostName.nullable().meta({ description: 'The part after the `@` of the first owner\'s address.' }),
  sender_domain: hostName.nullable().meta({ description: 'The part after the `@` of the mail sender\'s address, if one is set.' }),
  domains: z.array(hostName).max(64).meta({
    description: 'The host names of the addresses the installation publishes: its API, console, sign-in and MCP addresses, its passkey domain and its allowed origins.',
  }),
  environment: z.enum(['production', 'staging', 'other']).nullable().meta({
    description: '`FLEETLESS_ENV` if it is `production` or `staging`, `other` for any other value, `null` when it is not set.',
  }),
  settings: z.record(settingName, z.enum(['set', 'not set'])).meta({
    description: 'Every other setting the server reads, by name, and only whether it is set.',
  }),
}).strict()
export type TelemetryReport = z.infer<typeof telemetryReport>

/** Why the last try did not go out. */
export const telemetryFailure = z.enum(['no_connection', 'refused']).meta({
  description: '`no_connection`: the host could not be reached, or did not answer in time. `refused`: it answered with an error.',
})
export type TelemetryFailure = z.infer<typeof telemetryFailure>

/**
 * `GET /api/installation/telemetry`: the Telemetry page of the Installation
 * area. Self-hosted only; our cloud sends nothing and has no such route.
 */
export const installationTelemetryResponse = z.object({
  state: z.enum(['on', 'off']).meta({ description: '`off` while `FLEETLESS_TELEMETRY=off` is set.' }),
  sends_to: z.string().min(1).meta({ description: 'The host the reports go to.' }),
  last_report: z.object({
    day,
    sent_at: isoDateTime(),
    body: z.string().nullable().meta({
      description: 'The report exactly as it was sent: the JSON text, byte for byte. `null` while telemetry is off: the page names the last report then and does not show it.',
    }),
  }).nullable().meta({ description: 'The last report that went out; `null` when none has.' }),
  last_try: z.object({
    day,
    at: isoDateTime(),
    failure: telemetryFailure,
  }).nullable().meta({ description: 'The last day\'s try, when it did not go out; `null` when the last try was sent or there was none.' }),
})
export type InstallationTelemetryResponse = z.infer<typeof installationTelemetryResponse>

/**
 * **The intake's answer** to `POST /api/telemetry/reports`, `200`: whether this
 * report was kept. The intake keeps one report per installation and day; a
 * second one for the same day replaces nothing and answers `stored: false`.
 * Its refusals:
 *
 * - `400 validation_error`: the body is no `telemetryReport`, a field it does
 *   not know included.
 * - `413 payload_too_large`: the body is larger than the intake takes.
 * - `422 telemetry_day_out_of_range`: `day` is more than one UTC day away
 *   from the intake's today; `telemetryDayOutOfRangeDetails` names the rule.
 * - `429 rate_limited`: too many reports from one address.
 */
export const telemetryIntakeResponse = z.object({
  stored: z.boolean().meta({ description: '`false` when a report for this installation and day was already kept.' }),
  day: day.meta({ description: 'The report\'s day, as it sent it.' }),
}).strict()
export type TelemetryIntakeResponse = z.infer<typeof telemetryIntakeResponse>

/** The refusal the intake adds to `ERROR_CODES`. */
export const TELEMETRY_ERROR_CODES = ['telemetry_day_out_of_range'] as const

/** `details` of `422 telemetry_day_out_of_range`. */
export const telemetryDayOutOfRangeDetails = z.object({
  rule: z.literal('day_within_one_day_of_today').meta({ description: 'A report\'s day is the intake\'s UTC today, or one day before or after it.' }),
  day,
  today: day,
})
export type TelemetryDayOutOfRangeDetails = z.infer<typeof telemetryDayOutOfRangeDetails>
