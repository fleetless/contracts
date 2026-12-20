// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import { planFeature, type PlanFeature } from './plans.js'

/**
 * `GET /api/org/capabilities`: what the caller's
 * organization can do on this installation. The console reads its edition,
 * its features and its limits from here and works none of them out itself.
 *
 * The shape grows: a client ignores fields, modules and features it does not
 * know, and reads a feature that is not listed as one this installation
 * cannot have. Only a new `edition` or a new `reason` is a breaking change.
 */

/**
 * What the installation runs as. `licensed` names the build that holds the
 * Team features, with or without a licence in effect: `tier` says whether one
 * is.
 */
export const edition = z.enum(['community', 'licensed', 'cloud'])
export type Edition = z.infer<typeof edition>

/** What switches a feature on that is off: a higher tier in the cloud, or a licence file where the installation is self-hosted. */
export const featureWayOut = z.enum(['tier', 'licence'])
export type FeatureWayOut = z.infer<typeof featureWayOut>

/** Why a feature is off: `tier` in the cloud, the other two self-hosted. */
export const featureOffReason = z.enum(['tier', 'licence_missing', 'licence_ended'])
export type FeatureOffReason = z.infer<typeof featureOffReason>

export const featureCapability = z.discriminatedUnion('on', [
  z.object({ on: z.literal(true).meta({ description: 'The organization can use the feature.' }) }),
  z.object({
    on: z.literal(false).meta({ description: 'The feature is off.' }),
    reason: featureOffReason.meta({
      description:
        'Why: `tier`, the organization\'s tier does not have it; `licence_missing`, it needs a licence and none has been in effect; ' +
        '`licence_ended`, the licence ended at `licence.ends_at`. What was set up is kept.',
    }),
  }),
])
export type FeatureCapability = z.infer<typeof featureCapability>

const count = z.number().int().nonnegative()
const usedOfMax = {
  used: count.meta({ description: 'What the organization uses now, counted the way the limit refuses against.' }),
  max: count.nullable().meta({ description: 'The limit; `null` for no limit.' }),
}
const licensed = {
  ...usedOfMax,
  base: count.optional().meta({ description: 'What the base licence gives. Absent while no licence sets this limit.' }),
  extension: count.optional().meta({ description: 'What the extensions add together, `0` without one. Absent while no licence sets this limit.' }),
}

/** A licence's two numbers come together, and their sum is the limit. */
function checkLicensed(value: { max: number | null; base?: number; extension?: number }, ctx: z.RefinementCtx): void {
  if (value.base === undefined && value.extension === undefined) return
  if (value.base === undefined || value.extension === undefined || value.max !== value.base + value.extension) {
    ctx.addIssue({ code: 'custom', path: ['max'], message: 'Under a licence, base and extension are both set and max is their sum.' })
  }
}

/** The six limits a usage page shows, under the keys of `meteredLimitKey`. */
export const capabilityLimits = z.object({
  seats: z.object({
    ...licensed,
    open_invitations: count.meta({ description: 'The open team invitations among `used`: each one takes a seat.' }),
  }).superRefine((value, ctx) => {
    checkLicensed(value, ctx)
    if (value.open_invitations > value.used) ctx.addIssue({ code: 'custom', path: ['open_invitations'], message: 'Open invitations are part of used.' })
  }).meta({ description: 'Developer seats: developers, owners included, plus open team invitations.' }),
  robots: z.object(licensed).superRefine(checkLicensed).meta({ description: 'Robots in the organization.' }),
  apps: z.object(usedOfMax).meta({ description: 'Apps in the organization.' }),
  app_users: z.object(usedOfMax).meta({ description: 'App users across every app, plus open app-user invitations.' }),
  live_video_ms_per_month: z.object({
    ...usedOfMax,
    used: count.nullable().meta({ description: 'What was watched this month; `null` where the installation does not meter it.' }),
  }).meta({
    description: 'Live video watched by app users in the current UTC calendar month, in milliseconds. Console sessions do not count.',
  }),
  collection_bytes: z.object(usedOfMax).meta({
    description: 'App data: bytes the current records of all app collections occupy, as stored JSON (decimal: 1 GB = 1,000,000,000).',
  }),
})
export type CapabilityLimits = z.infer<typeof capabilityLimits>

const features = z.object(
  Object.fromEntries(planFeature.options.map((f) => [f, featureCapability.optional()])) as Record<PlanFeature, z.ZodOptional<typeof featureCapability>>,
)

const END_DAY = 'Exclusive: the last day, the one a message names, is the calendar day of the instant just before it, in Europe/Berlin.'

/** What the fields of one answer have to say together. */
function checkTogether(value: CapabilitiesShape, ctx: z.RefinementCtx): void {
  const states = Object.values(value.features)
  const reasons = states.flatMap((state) => (state === undefined || state.on ? [] : [state.reason]))
  const cloud = value.edition === 'cloud'
  const { seats, robots } = value.limits
  const split = [seats.base, seats.extension, robots.base, robots.extension].some((n) => n !== undefined)
  const rules: { broken: boolean; path: string; message: string }[] = [
    { broken: cloud && value.licence !== null, path: 'licence', message: 'The cloud holds no licence.' },
    { broken: cloud && value.installation_entry, path: 'installation_entry', message: 'The cloud never offers the Installation area here.' },
    { broken: !cloud && value.trial !== null, path: 'trial', message: 'Only the cloud has a trial.' },
    { broken: reasons.some((r) => cloud !== (r === 'tier')), path: 'features', message: 'A tier is the reason in the cloud, a licence everywhere else.' },
    { broken: value.edition === 'community' && reasons.length > 0, path: 'features', message: 'The Community Edition lists no feature that is off.' },
    { broken: value.edition === 'community' && value.tier !== null, path: 'tier', message: 'The Community Edition has no tier.' },
    { broken: reasons.includes('licence_ended') && value.licence === null, path: 'licence', message: 'A licence that ended is named with its end.' },
    { broken: reasons.includes('licence_ended') && value.tier !== null, path: 'tier', message: 'A licence that ended gives no tier.' },
    { broken: value.edition === 'licensed' && value.tier !== null && value.licence === null, path: 'licence', message: 'A tier outside the cloud comes from a licence.' },
    { broken: split && (value.edition !== 'licensed' || value.tier === null), path: 'limits', message: 'Only a licence in effect splits a limit into base and extension.' },
  ]
  for (const { broken, path, message } of rules) if (broken) ctx.addIssue({ code: 'custom', path: [path], message })
}

const capabilitiesShape = z.object({
  edition: edition.meta({
    description: 'What the installation runs as: `community`, `licensed` (the build with the Team features, whether or not a licence is in effect) or `cloud`.',
  }),
  tier: z.object({
    id: z.string().min(1).meta({ description: 'The tier\'s id. An open list: a client shows `name` and does not branch on an id it does not know.' }),
    name: z.string().min(1).meta({ description: 'The tier\'s name, as it is shown.' }),
  }).nullable().meta({ description: 'The organization\'s tier in the cloud, or the tier of the licence in effect; `null` without one.' }),
  trial: z.object({
    ends_at: isoDateTime().meta({ description: `When the trial ends or ended. ${END_DAY}` }),
    ended: z.boolean().meta({ description: 'Whether it has ended, by the server\'s clock.' }),
  }).nullable().meta({ description: 'The organization\'s trial in the cloud; `null` when it is not on one, and always `null` self-hosted.' }),
  modules: z.array(z.object({
    name: z.string().min(1).meta({ description: 'The module\'s name. An open list: a client ignores a name it does not know.' }),
    on: z.boolean().meta({ description: 'Whether it runs on this installation.' }),
  })).meta({ description: 'The modules this installation holds. One it does not hold is not listed.' }),
  features: features.meta({
    description: 'The features this installation can have, each on, or off with its reason. One it cannot have, whatever its licence or tier, is not listed.',
  }),
  limits: capabilityLimits.meta({ description: 'What is counted, and against what.' }),
  licence: z.object({
    ends_at: isoDateTime().meta({ description: `When the base licence ends or ended. ${END_DAY}` }),
    test: z.boolean().meta({ description: 'Whether it was issued for testing, which marks the installation as a test installation.' }),
  }).nullable().meta({ description: 'The installation\'s base licence, after its end too; `null` when it never had one, and always `null` in the cloud.' }),
  mail: z.boolean().meta({ description: 'Whether a mail server is set. Without one, no invitation, sign-in code or other mail goes out.' }),
  installation_entry: z.boolean().meta({ description: 'Whether the organization menu offers this caller the Installation area. Always `false` in the cloud.' }),
})
type CapabilitiesShape = z.infer<typeof capabilitiesShape>

export const orgCapabilities = capabilitiesShape.superRefine(checkTogether)
export type OrgCapabilities = z.infer<typeof orgCapabilities>
