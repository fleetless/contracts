// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import type { InstallationRoute } from './installation.js'
import { licenceRefusedDetails, licenceTier } from './licence.js'

/**
 * **The License page of the Installation area** (fleetless/fleetless#1494):
 * what the installation is, what it is licensed for, and the upload of a
 * licence file. Only a self-hosted installation has it, and only `admin`
 * reads it. Its routes take the area's session, as every route of the area
 * does, and `LICENCE_ROUTES` lists them.
 *
 * Every instant is ISO 8601. A licence's `ends_at` is exclusive: the day a
 * page names is the calendar day of the instant just before it, in
 * Europe/Berlin, and a start's the day of the instant itself
 * (`formatInstantDay`).
 */

/**
 * The refusal of an upload, in `ERROR_CODES`. `license_refused`: `422`, the
 * file was not taken and nothing changed; the files in effect stay.
 * `details` is `licenceRefusedDetails`, the reason and what its sentence names.
 */
export const LICENCE_ERROR_CODES = ['license_refused'] as const
export type LicenceErrorCode = (typeof LICENCE_ERROR_CODES)[number]

/**
 * The largest upload request the server reads, in bytes: one MiB. A larger
 * body answers `413 payload_too_large` before the file is looked at, so a
 * client checks the file's size first and says that it is not a licence file,
 * as the server would for any text that is not one.
 */
export const LICENCE_UPLOAD_MAX_BYTES = 1024 * 1024

/** The id of an installation: random, made at its first start, one per installation, written in lower case. */
export const instanceId = z.uuid().regex(/^[0-9a-f-]+$/, 'An instance id is written in lower case.').meta({
  description: 'The installation\'s id: random, made at its first start, one per installation, in lower case. A licence file names it.',
})
export type InstanceId = z.infer<typeof instanceId>

const count = z.number().int().nonnegative()

const END_DAY = 'Exclusive: the last valid day, the one a page names, is the calendar day of the instant just before it, in Europe/Berlin.'

/** A licensed number as the page's meter shows it: what is used, the licensed maximum, and its two parts. */
const licensedMeter = {
  used: count.meta({ description: 'What the installation uses now, counted the way an addition is refused against.' }),
  max: count.meta({ description: '`base + extension`.' }),
  base: count.meta({ description: 'What the base licence gives.' }),
  extension: count.meta({ description: 'What its extensions add together, `0` without one.' }),
}

/** The two parts add up to the maximum. */
function checkMeter(value: { max: number; base: number; extension: number }, ctx: z.RefinementCtx): void {
  if (value.max !== value.base + value.extension) ctx.addIssue({ code: 'custom', path: ['max'], message: 'max is base plus extension.' })
}

const person = z.object({
  id: z.uuid(),
  display_name: z.string().nullable(),
  email: z.string(),
})

/** One licence file as the page lists it. */
export const licenceFileView = z.object({
  license_id: z.uuid().meta({ description: 'The file\'s own id.' }),
  kind: z.enum(['base', 'extension']),
  tier: licenceTier.nullable().meta({ description: 'A base\'s tier; `null` for an extension.' }),
  seats: count.meta({ description: 'The developer seats a base gives, or an extension adds.' }),
  robots: count.meta({ description: 'The robots a base gives, or an extension adds.' }),
  issued_at: isoDateTime(),
  ends_at: isoDateTime().meta({ description: `A base's own end; an extension's is its base's. ${END_DAY}` }),
  source: z.enum(['upload', 'folder']).meta({ description: '`upload`: through the License page; `folder`: read from the licence folder at start.' }),
  uploaded_by: person.nullable().meta({ description: 'Who uploaded it; `null` for the folder, and once that account is gone.' }),
  state: z.enum(['in_effect', 'ended', 'ended_with_base', 'valid']).meta({
    description:
      '`in_effect`; `ended`, a base whose term is over; `ended_with_base`, an extension whose base ended; `valid`, a valid file that takes ' +
      'no effect: every file in the Community Edition, and, in the answer to an upload only, a base issued before the one in effect or ' +
      'an extension of such a base.',
  }),
})
export type LicenceFileView = z.infer<typeof licenceFileView>

/** `GET /api/installation/license`: the installation, its licence and the files. */
export const licenceAreaResponse = z.object({
  installation: z.object({
    instance_id: instanceId,
    edition: z.enum(['community', 'licensed']).meta({ description: 'The image the installation runs: the Community Edition, or the licensed one.' }),
    release: z.string().nullable().meta({ description: 'The release the server runs; `null` for a build without one.' }),
    first_start_at: isoDateTime().meta({ description: 'The installation\'s first start, when its id was made.' }),
  }),
  license: z.object({
    state: z.enum(['valid', 'ended']),
    licensee: z.string(),
    tier: licenceTier,
    starts_at: isoDateTime().meta({ description: 'From when the base is valid. A page names the calendar day of this instant, in Europe/Berlin.' }),
    ends_at: isoDateTime().meta({ description: `When the base ends or ended, and every extension of it. ${END_DAY}` }),
    test: z.boolean().meta({ description: 'Signed with a key for testing: the installation is a test installation.' }),
    seats: z.object({
      ...licensedMeter,
      open_invitations: count.meta({ description: 'The open team invitations among `used`: each one takes a seat.' }),
    }).superRefine(checkMeter).optional().meta({ description: 'Developer seats. Absent once the licence ended.' }),
    robots: z.object(licensedMeter).superRefine(checkMeter).optional().meta({ description: 'Robots. Absent once the licence ended.' }),
  }).nullable().meta({
    description:
      'The base that counts, with what its extensions add; after its end, the base that ended last. `null` while the installation never ' +
      'held one. In the Community Edition a valid base is `valid` too and takes no effect: `installation.edition` says so.',
  }),
  files: z.array(licenceFileView).meta({ description: 'The base of `license` and its extensions; empty without one. A new base replaces them.' }),
}).superRefine((value, ctx) => {
  const licence = value.license
  if (licence === null) {
    if (value.files.length > 0) ctx.addIssue({ code: 'custom', path: ['files'], message: 'Files are listed with the licence they belong to.' })
    return
  }
  const meters = licence.seats !== undefined || licence.robots !== undefined
  if (licence.state === 'ended' && meters) ctx.addIssue({ code: 'custom', path: ['license'], message: 'A licence that ended shows no meters.' })
  if (licence.state === 'valid' && (licence.seats === undefined || licence.robots === undefined)) {
    ctx.addIssue({ code: 'custom', path: ['license'], message: 'A valid licence shows both meters.' })
  }
})
export type LicenceAreaResponse = z.infer<typeof licenceAreaResponse>

/**
 * `POST /api/installation/license/files`: the file's text, as it is. A text
 * that is no licence file, however long, is refused as `not_a_licence`, up to
 * `LICENCE_UPLOAD_MAX_BYTES` for the whole request.
 */
export const uploadLicenceRequest = z.object({ text: z.string() }).strict()
export type UploadLicenceRequest = z.infer<typeof uploadLicenceRequest>

/** Its answer: the file, whether it is new here (`201`) or was held already (`200`), and the page as it is now. */
export const uploadLicenceResponse = z.object({
  added: z.boolean().meta({ description: '`true` with `201` for a file the installation did not hold; `false` with `200` for one it held already.' }),
  file: licenceFileView,
  area: licenceAreaResponse,
})
export type UploadLicenceResponse = z.infer<typeof uploadLicenceResponse>

/** `422 license_refused`: the file was not taken, and nothing changed. */
export const licenceRefusedError = z.object({
  code: z.literal('license_refused'),
  message: z.string().meta({ description: 'The reason in a sentence that ends "Nothing was changed."' }),
  details: licenceRefusedDetails,
})
export type LicenceRefusedError = z.infer<typeof licenceRefusedError>

/**
 * The routes of the License page, both for `admin` alone. An upload is a
 * change: it needs a proof not older than ten minutes. A self-hosted
 * installation has them; our cloud does not.
 */
export const LICENCE_ROUTES = [
  { method: 'GET', path: '/api/installation/license', auth: 'installation', roles: ['admin'], change: false, rateLimited: false, status: 200 },
  { method: 'POST', path: '/api/installation/license/files', auth: 'installation', roles: ['admin'], change: true, rateLimited: false, status: 201 },
] as const satisfies readonly InstallationRoute[]
