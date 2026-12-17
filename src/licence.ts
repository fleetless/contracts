// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'

/**
 * The licence file of a self-hosted installation (fleetless/fleetless#1494):
 * one line of signed text, a JWS in compact form over `licenceClaims`, checked
 * on the installation against the public keys its release carries. Nothing is
 * sent anywhere for it.
 *
 * Several files add up. A base gives the tier and its numbers until its end;
 * an extension adds seats or robots to the base it names and ends with it.
 *
 * Parsing proves the form alone. The reader still checks the signature, the
 * installation's id, the dates and, for an extension, that it holds the base.
 */

/** The longest licence file, in characters. */
export const LICENCE_FILE_MAX_CHARS = 16_384

/** A tier a licence can name. */
export const licenceTier = z.enum(['team', 'enterprise'])
export type LicenceTier = z.infer<typeof licenceTier>

const START_DAY = 'A message names the calendar day of this instant, in Europe/Berlin.'
const END_DAY = 'Exclusive: the last valid day, the one a message names, is the calendar day of the instant just before it, in Europe/Berlin.'

const id = z.uuid()
const added = z.number().int().nonnegative()
const claims = {
  license_id: id.meta({ description: 'This file\'s own id.' }),
  instance_id: id.meta({ description: 'The one installation the file is valid for.' }),
  licensee: z.string().min(1).max(300).regex(/\S/).meta({ description: 'Who the licence was issued to.' }),
  issued_at: isoDateTime().meta({ description: 'When it was issued. Of several valid bases the one issued last counts.' }),
}

/** A base: the tier, its numbers and its term. */
export const licenceBaseClaims = z.object({
  kind: z.literal('base').meta({ description: 'A base licence.' }),
  ...claims,
  tier: licenceTier.meta({ description: 'The tier it gives.' }),
  seats: z.number().int().positive().meta({ description: 'Developer seats it gives.' }),
  robots: z.number().int().positive().meta({ description: 'Robots it gives.' }),
  starts_at: isoDateTime().meta({ description: `From when it is valid. ${START_DAY}` }),
  ends_at: isoDateTime().meta({ description: `When it ends, and every extension of it. ${END_DAY}` }),
}).strict()
export type LicenceBaseClaims = z.infer<typeof licenceBaseClaims>

/** An extension: seats or robots on top of the base it names. It has no tier and no term of its own. */
export const licenceExtensionClaims = z.object({
  kind: z.literal('extension').meta({ description: 'An extension of a base licence.' }),
  ...claims,
  base_id: id.meta({ description: 'The `license_id` of the base it adds to and ends with.' }),
  seats: added.meta({ description: 'Developer seats it adds.' }),
  robots: added.meta({ description: 'Robots it adds.' }),
}).strict()
export type LicenceExtensionClaims = z.infer<typeof licenceExtensionClaims>

/** What a licence file says. A file with any other field is refused. */
export const licenceClaims = z.discriminatedUnion('kind', [licenceBaseClaims, licenceExtensionClaims]).superRefine((value, ctx) => {
  if (value.kind === 'base') {
    if (Date.parse(value.ends_at) <= Date.parse(value.starts_at)) ctx.addIssue({ code: 'custom', path: ['ends_at'], message: 'A licence ends after it starts.' })
    return
  }
  if (value.seats === 0 && value.robots === 0) ctx.addIssue({ code: 'custom', path: ['seats'], message: 'An extension adds seats or robots.' })
  if (value.base_id === value.license_id) ctx.addIssue({ code: 'custom', path: ['base_id'], message: 'An extension names another file as its base.' })
})
export type LicenceClaims = z.infer<typeof licenceClaims>

/** The signed text's protected header: Ed25519, and the id of the key that signed it. */
export const licenceFileHeader = z.object({
  alg: z.literal('EdDSA').meta({ description: 'Ed25519, the only algorithm.' }),
  typ: z.literal('fleetless-license+jwt').meta({ description: 'What the text is.' }),
  kid: z.string().min(1).max(100).meta({ description: 'The id of the signing key. A release reads files of the keys it knows.' }),
}).strict()
export type LicenceFileHeader = z.infer<typeof licenceFileHeader>

/** The file's text: header, claims and signature, each base64url without padding, joined by dots. Whitespace around it is cut. */
export const licenceFileText = z.string().trim().min(1).max(LICENCE_FILE_MAX_CHARS).regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  .meta({ description: 'The licence file\'s text: a JWS in compact form.' })

/**
 * Why a licence file is refused. Nothing changes then; the files in effect stay.
 * `other_installation`: issued for another instance id. `not_a_licence`: no
 * licence file at all, or one with a field it should not have. `bad_signature`:
 * changed after it was signed, or not Fleetless's. `unknown_key`: signed with a
 * key this release does not know. `expired`: its term is over. `not_yet_valid`:
 * it starts later than the server's clock says. `base_missing`: an extension
 * whose base this installation does not hold.
 */
export const licenceRefusalReason = z.enum([
  'other_installation', 'not_a_licence', 'bad_signature', 'unknown_key', 'expired', 'not_yet_valid', 'base_missing',
])
export type LicenceRefusalReason = z.infer<typeof licenceRefusalReason>

const reason = <const T extends LicenceRefusalReason>(value: T) => ({ reason: z.literal(value).meta({ description: 'Why the file is refused.' }) })

/** A refused licence file: the reason, and what its sentence names. The file's own facts are repeated only once its signature held. */
export const licenceRefusedDetails = z.discriminatedUnion('reason', [
  z.object({
    ...reason('other_installation'),
    file_instance_id: id.meta({ description: 'The installation the file was issued for.' }),
    instance_id: id.meta({ description: 'This installation.' }),
  }).strict(),
  z.object(reason('not_a_licence')).strict(),
  z.object(reason('bad_signature')).strict(),
  z.object(reason('unknown_key')).strict(),
  z.object({ ...reason('expired'), ended_at: isoDateTime().meta({ description: `When it ended; for an extension, when its base ended. ${END_DAY}` }) }).strict(),
  z.object({
    ...reason('not_yet_valid'),
    starts_at: isoDateTime().meta({ description: `When it starts; for an extension, when its base starts. ${START_DAY}` }),
    server_time: isoDateTime().meta({ description: 'What the server\'s clock says.' }),
  }).strict(),
  z.object({ ...reason('base_missing'), base_id: id.meta({ description: 'The base the extension names.' }) }).strict(),
])
export type LicenceRefusedDetails = z.infer<typeof licenceRefusedDetails>
