// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import {
  TRIAL_PLAN,
  addOnQuantities,
  addOnsAllowed,
  billingCycle,
  planFeatures,
  planId,
  planLimitKey,
  planLimits,
  planLimitsFor,
  type PlanLimitKey,
} from './plans.js'

const limit = z.number().int().positive().nullable()
const usageCount = z.number().int().nonnegative()

/**
 * The organization's plan (2026-10-02, fleetless/fleetless#103; Stripe since
 * fleetless/fleetless#1355; tiers since fleetless/fleetless#1494).
 *
 * `plans.ts` is the catalogue: the same three rows for every org. This is
 * one org's position in it — its tier and add-ons, what it is using, its
 * trial, its lock and the change it has queued but not yet crossed into.
 */

/** Recorded currency. USD remains readable for historical records; every Stripe price is EUR. */
export const planCurrency = z.enum(['eur', 'usd'])
export type PlanCurrency = z.infer<typeof planCurrency>

/**
 * What the org is using right now, counted the way each limit refuses
 * against: `seats` is developers, owners included, plus pending team
 * invitations; `app_users` is app users of every app plus pending app-user
 * invitations; `live_video_ms_this_month` is this UTC calendar month's
 * app-attributed live video only — a console session never counts and is
 * never ended for it; `asset_bytes` is the sum of every robot's stored
 * assets across the whole org. Read fresh on every call.
 */
export const orgPlanUsage = z.object({
  seats: usageCount.meta({ description: 'Developers, owners included, plus pending team invitations.' }),
  robots: usageCount.meta({ description: 'Robots in the org.' }),
  apps: usageCount.meta({ description: 'Apps in the org.' }),
  app_users: usageCount.meta({ description: 'App users across every app, plus pending app-user invitations.' }),
  live_video_ms_this_month: usageCount.meta({
    description: 'Live video watched by app users in the current UTC calendar month, in milliseconds. Console sessions do not count.',
  }),
  asset_bytes: usageCount.meta({ description: 'Bytes the assets of every robot of the org occupy, together.' }),
})
export type OrgPlanUsage = z.infer<typeof orgPlanUsage>

/**
 * The org's Stripe subscription as the plan sees it:
 * `none` without a subscription (the trial, Enterprise by contract, a tier
 * that ended, or an operator assignment); `active` while Stripe says `active`
 * or `trialing`; `past_due` after a failed payment, while Stripe retries;
 * `unpaid` after the retries, and then the org is locked (`lock.reason:
 * payment`).
 */
export const billingStatus = z.enum(['none', 'active', 'past_due', 'unpaid'])
export type BillingStatus = z.infer<typeof billingStatus>

/**
 * What a move from Team to Core keeps, by id, when Core cannot hold
 * everything the org has today. `owners` is deliberately not a field: an
 * owner is never a candidate for deletion and always stays, so a chooser
 * cannot even name one here — but an owner still counts against the target
 * tier's `seats`, and if the owners alone already exceed it the change is
 * refused `409 plan_limit` naming `seats`. `.strict()` so an extra key —
 * `owners` most of all — is refused at the door rather than silently ignored.
 */
export const planChangeKeep = z.object({
  robots: z.array(z.uuid()).meta({ description: 'The robots that stay, by id. Every other robot is deleted when the change takes effect.' }),
  apps: z.array(z.uuid()).meta({ description: 'The apps that stay, by id. Every other app is deleted when the change takes effect.' }),
  app_users: z.array(z.uuid()).meta({
    description: 'The app users that stay, by id, across every app. Every other app user is deleted when the change takes effect.',
  }),
  developers: z.array(z.uuid()).meta({
    description:
      'The developers that stay, by user id, owners never among them: every owner stays. Every other developer is removed from the org ' +
      'when the change takes effect.',
  }),
}).strict()
export type PlanChangeKeep = z.infer<typeof planChangeKeep>

/**
 * Why a change is pending: `downgrade`, the owner's choice of what stays on
 * a move from Team to Core over Core's limits (`POST /api/billing/plan` with
 * `keep`). A cancellation is no pending change: the tier ends at the
 * period's end and the org is locked, with nothing deleted.
 */
export const planChangeReason = z.enum(['downgrade'])
export type PlanChangeReason = z.infer<typeof planChangeReason>

/**
 * A move to a lower tier that the owner has chosen, not yet in effect. The
 * billing routes store it with `effective_at` `null`: the webhook applies it
 * when Stripe moves the subscription to Core, so the org keeps full use of
 * what it has until then; while it is being applied, `effective_at` is the
 * time it applied. `keep` is `null` when the org's usage already fits the
 * target tier outright and nothing is deleted; otherwise it is exactly what
 * the confirmation counted — anything created while the choice is still
 * pending is checked against the target tier too and, passing, is folded
 * into `keep`. `history_days_after` is what the confirmation announced.
 */
export const pendingPlanChange = z.object({
  target_plan: planId.meta({ description: 'The tier the org moves to.' }),
  reason: planChangeReason.meta({ description: 'Why the change is pending: `downgrade`, the owner chose what stays on a move from Team to Core.' }),
  effective_at: isoDateTime().nullable().meta({
    description:
      'When the change takes effect. `null` while it waits for Stripe to move the subscription, then the time it applied, while it is ' +
      'being applied.',
  }),
  keep: planChangeKeep.nullable().meta({
    description: 'What stays. `null` when the org already fits the target tier and nothing is deleted.',
  }),
  history_days_after: z.number().int().positive().meta({
    description: 'Days of history and audit log the org keeps on the target tier.',
  }),
  chosen_by: z.uuid().meta({ description: 'The user id of the owner who chose the change.' }),
  chosen_at: isoDateTime().meta({ description: 'When the change was chosen.' }),
})
export type PendingPlanChange = z.infer<typeof pendingPlanChange>

/**
 * The words every exclusive end shares (fleetless/fleetless#1494, P-27): at
 * the instant itself it is over, and a message names the calendar day of the
 * instant just before it, in Europe/Berlin.
 */
const EXCLUSIVE_END = 'Exclusive: the last day, the one a message names, is the calendar day of the instant just before it, in Europe/Berlin.'

/**
 * The trial of a new organization in the cloud: Core's limits and features
 * for `TRIAL_DAYS`, without a payment method. Buying a tier ends it, and the
 * organization's `trial` is `null` from then on.
 */
export const orgTrial = z.object({
  ends_at: isoDateTime().meta({ description: `When the trial ends or ended. ${EXCLUSIVE_END}` }),
  ended: z.boolean().meta({ description: 'Whether it has ended, by the server\'s clock. An ended trial locks the org (`trial_ended`).' }),
}).strict()
export type OrgTrial = z.infer<typeof orgTrial>

/**
 * An org that is locked: every sign-in and token refresh except an owner's
 * answers `403 org_locked`, and its bridges are refused. Owners still sign
 * in, export and buy or pay.
 *
 * - `payment`: Stripe marked the subscription `unpaid` after two weeks of
 *   retries; paying the open invoice lifts it.
 * - `plan_ended`: the tier ended: a cancellation took effect, the VAT ID
 *   deadline passed, or a contract ended. Buying a tier lifts it.
 * - `trial_ended`: the trial ended without a tier bought. Buying one lifts it.
 * - `operator`: Fleetless locked the org itself. Nothing is deleted, and no
 *   day is named.
 *
 * Every lock but `operator` is kept until `kept_until`, then the org is
 * deleted; the server works the instant out, so no client adds up days.
 */
export const orgLockReason = z.enum(['payment', 'plan_ended', 'trial_ended', 'operator'])
export type OrgLockReason = z.infer<typeof orgLockReason>

export const orgLock = z.object({
  reason: orgLockReason.meta({
    description:
      '`payment`: an invoice is unpaid after Stripe\'s retries. `plan_ended`: the tier ended (a cancellation, the VAT ID deadline or a ' +
      'contract\'s end). `trial_ended`: the trial ended without a tier. `operator`: Fleetless locked the org.',
  }),
  since: isoDateTime().meta({ description: 'When the org was locked. A lock whose reason changes keeps it.' }),
  kept_until: isoDateTime().nullable().meta({
    description:
      `Until when everything of the org is kept; then, still locked, it is deleted. ${EXCLUSIVE_END} \`null\` exactly for \`operator\`: ` +
      'nothing is deleted then.',
  }),
}).strict().superRefine((value, ctx) => {
  if ((value.kept_until === null) !== (value.reason === 'operator')) {
    ctx.addIssue({ code: 'custom', path: ['kept_until'], message: 'kept_until is null exactly for a lock Fleetless set itself (operator).' })
  }
  if (value.kept_until !== null && Date.parse(value.kept_until) <= Date.parse(value.since)) {
    ctx.addIssue({ code: 'custom', path: ['kept_until'], message: 'kept_until lies after since.' })
  }
})
export type OrgLock = z.infer<typeof orgLock>

/**
 * **The one read everything about an org's plan comes from**: the console's
 * gauges, every upgrade prompt and every gate a feature check renders, for
 * owners and developers alike. `limits` is the *effective* ceiling — the
 * catalogue row with the add-ons on top (`planLimitsFor`), Enterprise's
 * contract numbers, and an operator's override in its place — so a consumer
 * never recomputes it.
 */
const orgPlanShape = {
  plan: planId.meta({ description: 'The org\'s tier: `core` on the trial; after a tier ended, the tier that ended.' }),
  currency: planCurrency.meta({ description: 'The currency the org\'s prices are shown and billed in: `eur` for every Stripe subscription.' }),
  cycle: billingCycle.nullable().meta({ description: 'Monthly or yearly; `null` without a Stripe subscription.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons the org pays for: both `0` on every tier but Team.' }),
  robots_in_use: usageCount.meta({ description: 'Robots registered in the org: `usage.robots`, named next to the robot limit.' }),
  billing_status: billingStatus.meta({ description: 'The Stripe subscription as the plan sees it: `none`, `active`, `past_due` or `unpaid`.' }),
  period_ends_at: isoDateTime().meta({
    description:
      "The end of the organization's current billing period; without a subscription, the end of the current UTC calendar month. A " +
      'cancellation takes effect at this instant.',
  }),
  limits: planLimits.meta({
    description:
      'The org\'s effective limits: the tier\'s with the add-ons on top, Enterprise\'s by contract, with an operator\'s override in its ' +
      'place. `null` means no limit, or by contract.',
  }),
  features: planFeatures.meta({ description: 'What the org\'s tier unlocks.' }),
  usage: orgPlanUsage.meta({ description: 'What the org uses now, counted the way each limit counts it.' }),
  pending_change: pendingPlanChange.nullable().meta({ description: 'A move to a lower tier that has not taken effect yet, or `null`.' }),
  lock: orgLock.nullable().meta({ description: 'Why and since when the org is locked, and until when it is kept, or `null` when it is not locked.' }),
  trial: orgTrial.nullable().meta({ description: 'The org\'s trial, running or ended; `null` once a tier is bought, and for an org that never had one.' }),
  paid_plans: z.enum(['open', 'closed']).meta({
    description:
      'Whether this org may buy a tier. `open` when this cloud sells tiers to every org, or Fleetless has unlocked this ' +
      'one; `closed` otherwise, and then the checkout session, an add-ons change and a tier change answer `403 plan_purchase_closed`. ' +
      'The tiers and their prices stay readable either way, and a cancellation is never refused by it.',
  }),
}
type OrgPlanShape = z.infer<z.ZodObject<typeof orgPlanShape>>

type OrgPlanCheck = Pick<OrgPlanShape, 'plan' | 'cycle' | 'add_ons' | 'robots_in_use' | 'billing_status' | 'limits' | 'usage' | 'lock' | 'trial'>

/** The subscription's side of `orgPlan`: robots in use, cycle, add-ons and the lock of an unpaid invoice. */
function checkOrgPlanSubscription(value: OrgPlanCheck, ctx: z.RefinementCtx): void {
  if (value.robots_in_use !== value.usage.robots) ctx.addIssue({ code: 'custom', path: ['robots_in_use'], message: 'robots_in_use is usage.robots.' })
  if ((value.billing_status === 'none') !== (value.cycle === null)) {
    ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A cycle exists exactly while a subscription does.' })
  }
  if (!addOnsAllowed(value.plan, value.add_ons)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only a tier that sells add-ons has them.' })
  if (value.plan === 'team') {
    const expected = planLimitsFor('team', value.add_ons)
    if (value.limits.seats !== expected.seats || value.limits.robots !== expected.robots) {
      ctx.addIssue({ code: 'custom', path: ['limits'], message: 'Team\'s seats and robots are the tier\'s with the add-ons on top.' })
    }
  }
  if (value.billing_status === 'unpaid' && value.lock?.reason !== 'payment') {
    ctx.addIssue({ code: 'custom', path: ['lock'], message: 'An unpaid subscription locks the org for payment.' })
  }
}

/** The trial's side of `orgPlan`: Core without a subscription, and a lock once it ended. */
function checkOrgPlanTrial(value: OrgPlanCheck, ctx: z.RefinementCtx): void {
  if (value.trial !== null && (value.plan !== TRIAL_PLAN || value.billing_status !== 'none')) {
    ctx.addIssue({ code: 'custom', path: ['trial'], message: 'A trial is Core without a subscription: buying a tier ends it.' })
  }
  if (value.lock?.reason === 'trial_ended' && value.trial?.ended !== true) {
    ctx.addIssue({ code: 'custom', path: ['lock'], message: 'A trial_ended lock comes with the trial that ended.' })
  }
  if (value.trial?.ended === true && value.lock === null) {
    ctx.addIssue({ code: 'custom', path: ['lock'], message: 'An ended trial locks the org.' })
  }
}

/** `GET /api/org/plan`: the shape above with the rules of the subscription and the trial. */
export const orgPlan = z.object(orgPlanShape).superRefine((value, ctx) => {
  checkOrgPlanSubscription(value, ctx)
  checkOrgPlanTrial(value, ctx)
})
export type OrgPlan = z.infer<typeof orgPlan>

/**
 * An operator's per-org replacement of a catalogue limit. On Enterprise
 * every key: the contract's numbers. On Core and Team only
 * `asset_bytes_per_robot`, the goodwill exception that no text communicates.
 * A key present with `null` clears an earlier override back to the tier's
 * own number, so the value is nullable as well as optional — omitted and
 * `null` are two different instructions. On Enterprise a cleared key is no
 * limit.
 */
export const planOverrides = z.object(
  Object.fromEntries(planLimitKey.options.map((key) => [
    key,
    limit.optional().meta({ description: `Replaces the tier's \`${key}\`. \`null\` clears the override.` }),
  ])) as Record<PlanLimitKey, z.ZodOptional<typeof limit>>,
).strict()
export type PlanOverrides = z.infer<typeof planOverrides>

/**
 * What the operator sends on `PATCH /api/admin/orgs/:id/plan`. `plan` is
 * required: every request names the tier the org ends up on. Overrides other
 * than `asset_bytes_per_robot` come only with Enterprise, whose limits are
 * the contract's.
 */
export const adminPlanChangeRequest = z.object({
  plan: planId.meta({ description: 'The tier the org is on after this request.' }),
  overrides: planOverrides.optional().meta({
    description: 'The contract\'s limits on Enterprise; the asset storage override on any tier. `null` clears one.',
  }),
  currency: planCurrency.optional().meta({ description: 'The currency the org is billed in.' }),
  period_ends_at: isoDateTime().nullable().optional().meta({
    description: 'The end of the org\'s billing period. `null` falls back to the end of the current UTC month.',
  }),
}).strict().superRefine((value, ctx) => {
  if (value.plan === 'enterprise' || value.overrides === undefined) return
  for (const key of planLimitKey.options) {
    if (key !== 'asset_bytes_per_robot' && value.overrides[key] !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['overrides', key], message: 'Only Enterprise takes limits by contract.' })
    }
  }
})
export type AdminPlanChangeRequest = z.infer<typeof adminPlanChangeRequest>
