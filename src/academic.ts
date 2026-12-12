// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import { planChangeKeep } from './plans.js'

/**
 * Fleetless Academic (fleetless/fleetless#1458): Pro's features with
 * `ACADEMIC_ROBOTS` robots, free of charge, for 12 months, for an
 * organisation on Basic whose owner signs in with the address of a research
 * institution. A recorded institution's address activates it after the code
 * step; any other address applies and waits for Fleetless's decision. The
 * same code step extends it by 12 months; it ends at once by the owner, or on
 * the day after its end date.
 */

/** The robots Academic includes. More are a request to support, granted by Fleetless alone. */
export const ACADEMIC_ROBOTS = 3

/** Days before the end date from which `Extend` and the choice of what stays are offered. */
export const ACADEMIC_ACTION_DAYS = 30

/** The longest institution name an applicant may type. */
export const ACADEMIC_INSTITUTION_TEXT_MAX = 200

/**
 * Why an Academic request does not fit the organisation's state, nothing
 * changed (`409 target_state_conflict`): `academic_not_basic` (not on Basic:
 * a plan that bills, a scheduled plan change, a lock, a Checkout left open),
 * `academic_address_taken` (the address, counted without its `+` part,
 * already holds Academic or an open application for an organisation),
 * `academic_active` (Academic runs for this organisation; also the answer of
 * every plan, robots and plan-change route while it runs),
 * `academic_pending` (an application of this organisation waits),
 * `academic_domain_mismatch` (an approval whose address matches none of the
 * institution's domains), `academic_too_early` (`Extend` or the choice of
 * what stays before `ACADEMIC_ACTION_DAYS` days ahead of the end) and
 * `keep_required` (`End Academic` over Basic's limits without `keep`).
 */
export const academicConflictRule = z.enum([
  'academic_not_basic',
  'academic_address_taken',
  'academic_active',
  'academic_pending',
  'academic_domain_mismatch',
  'academic_too_early',
  'keep_required',
])
export type AcademicConflictRule = z.infer<typeof academicConflictRule>

/** The `details` of an Academic route's `409 target_state_conflict`. `from` only with `academic_too_early`. */
export const academicConflictDetails = z.object({
  field: z.string().min(1).meta({ description: 'The request field or state the refusal is about (`code`, `keep`, `plan`, `address`, …).' }),
  rule: academicConflictRule.meta({ description: 'Why.' }),
  from: z.iso.date().optional().meta({ description: 'With `academic_too_early`: the first day `Extend` and the choice are offered.' }),
}).strict().superRefine((value, ctx) => {
  if ((value.rule === 'academic_too_early') !== (value.from !== undefined)) {
    ctx.addIssue({ code: 'custom', path: ['from'], message: 'from comes exactly with academic_too_early.' })
  }
})
export type AcademicConflictDetails = z.infer<typeof academicConflictDetails>

/** A six-digit Academic code as the owner typed it. */
export const academicCode = z.string().regex(/^[0-9]{6}$/).meta({ description: 'The six-digit code from the mail.' })

/** What a code proves: the address for an application of this organisation, or for its extension. */
export const academicCodePurpose = z.enum(['apply', 'extend'])
export type AcademicCodePurpose = z.infer<typeof academicCodePurpose>

/**
 * `POST /api/org/academic/code`: mails a code to the signed-in owner's own
 * address. A new code spends the previous one.
 */
export const academicCodeRequest = z.object({
  purpose: academicCodePurpose.meta({ description: '`apply` for the application (also from the lock), `extend` for the extension.' }),
}).strict()
export type AcademicCodeRequest = z.infer<typeof academicCodeRequest>

export const academicCodeResponse = z.object({
  sent_to: z.email().meta({ description: 'The address the code went to: the signed-in owner\'s own.' }),
  expires_at: isoDateTime().meta({ description: 'When the code stops working: 10 minutes after it was sent.' }),
  resend_at: isoDateTime().meta({ description: 'When another code may be requested: 60 seconds after this one.' }),
}).strict()
export type AcademicCodeResponse = z.infer<typeof academicCodeResponse>

/**
 * `POST /api/org/academic/application`: the code, and for an address no
 * recorded institution matches, the institution's name and website. A known
 * institution activates Academic at once; an unknown one stores a pending
 * application. The right code accepts the Fleetless Academic Conditions.
 */
export const academicApplicationRequest = z.object({
  code: academicCode,
  institution_text: z.string().trim().min(1).max(ACADEMIC_INSTITUTION_TEXT_MAX).optional().meta({
    description: 'The university or research institution, as the applicant names it. Only when no recorded institution matches the address.',
  }),
  website: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(2048).optional().meta({
    description: 'The institution\'s website, `https://` only. Only together with `institution_text`.',
  }),
}).strict().superRefine((value, ctx) => {
  if ((value.institution_text === undefined) !== (value.website === undefined)) {
    ctx.addIssue({ code: 'custom', path: ['website'], message: 'institution_text and website come together.' })
  }
})
export type AcademicApplicationRequest = z.infer<typeof academicApplicationRequest>

/** `POST /api/org/academic/extend`: the code of an `extend` request. */
export const academicExtendRequest = z.object({ code: academicCode }).strict()
export type AcademicExtendRequest = z.infer<typeof academicExtendRequest>

/**
 * `POST /api/org/academic/end`: ends Academic at once and moves the
 * organisation to Basic. `keep` is the choice of what stays, needed when the
 * organisation uses more than Basic allows.
 */
export const academicEndRequest = z.object({
  keep: planChangeKeep.optional().meta({ description: 'What stays on Basic. Without it over Basic\'s limits: `409 target_state_conflict`, `keep_required`.' }),
}).strict()
export type AcademicEndRequest = z.infer<typeof academicEndRequest>

/**
 * `PUT /api/org/academic/choice`: what stays on Basic on the day after the
 * end date, chosen ahead. A new choice replaces it; an extension withdraws
 * it.
 */
export const academicChoiceRequest = z.object({
  keep: planChangeKeep.meta({ description: 'What stays on Basic after the end date.' }),
}).strict()
export type AcademicChoiceRequest = z.infer<typeof academicChoiceRequest>

const institutionName = z.string().min(1).max(ACADEMIC_INSTITUTION_TEXT_MAX)

/** Why the viewer cannot apply now. */
export const academicUnavailableReason = z.enum(['not_owner', 'not_basic', 'address_taken'])
export type AcademicUnavailableReason = z.infer<typeof academicUnavailableReason>

/**
 * `GET /api/org/academic`: the organisation's Academic state as the console's
 * `/academic` page shows it, for the signed-in viewer.
 *
 * - `closed`: the programme is not open yet; the code and application routes answer `403 academic_closed`.
 * - `apply`: the form. `institution` is the recorded institution the viewer's address matches, or `null` for the
 *   unknown-institution form.
 * - `pending`: an application waits for Fleetless's decision.
 * - `active`: Academic runs, from `starts_on` to `ends_on`.
 * - `ended_locked`: Academic ended over Basic's limits and the organisation is locked; applying again is the first way out.
 * - `unavailable`: the viewer cannot apply, and `reason` says why.
 */
export const academicView = z.discriminatedUnion('state', [
  z.object({
    state: z.literal('closed'),
  }).strict(),
  z.object({
    state: z.literal('apply'),
    address: z.email().meta({ description: 'The viewer\'s sign-in address, where the code goes.' }),
    institution: z.object({ name: institutionName }).strict().nullable().meta({
      description: 'The recorded institution the address matches, or `null`: then the form asks for the institution and its website.',
    }),
  }).strict(),
  z.object({
    state: z.literal('pending'),
    address: z.email().meta({ description: 'The applicant\'s address; the decision is mailed there.' }),
    institution_text: institutionName.meta({ description: 'The institution as the applicant named it.' }),
    website: z.url().meta({ description: 'The institution\'s website as the applicant gave it.' }),
    applied_at: isoDateTime().meta({ description: 'When the application was stored.' }),
  }).strict(),
  z.object({
    state: z.literal('active'),
    institution: z.object({ name: institutionName }).strict().meta({ description: 'The institution Academic was granted for.' }),
    starts_on: z.iso.date().meta({ description: 'The first day, Europe/Berlin.' }),
    ends_on: z.iso.date().meta({ description: 'The last day, Europe/Berlin. Academic ends on the day after unless it is extended.' }),
    actions_from: z.iso.date().meta({
      description: 'The first day `Extend` and the choice of what stays are offered: `ACADEMIC_ACTION_DAYS` days before `ends_on`.',
    }),
    may_extend: z.boolean().meta({
      description: 'Whether the viewer may extend: the account that activated it, still an owner, from `actions_from`.',
    }),
    choice: planChangeKeep.nullable().meta({
      description: 'What stays on Basic after the end date, chosen ahead, or `null`. Applied only by the end.',
    }),
  }).strict(),
  z.object({
    state: z.literal('ended_locked'),
    ended_on: z.iso.date().meta({ description: 'The end date of the Academic that ended into the lock.' }),
    address: z.email().meta({ description: 'The viewer\'s sign-in address, where the code goes when applying again.' }),
    institution: z.object({ name: institutionName }).strict().nullable().meta({
      description: 'The recorded institution the viewer\'s address matches, or `null`: then applying again asks for the institution.',
    }),
  }).strict(),
  z.object({
    state: z.literal('unavailable'),
    reason: academicUnavailableReason.meta({
      description: '`not_owner`: only an owner applies. `not_basic`: the organisation is not on Basic. `address_taken`: the address holds Academic ' +
        'or an open application elsewhere.',
    }),
  }).strict(),
])
export type AcademicView = z.infer<typeof academicView>
