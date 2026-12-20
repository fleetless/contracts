// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import {
  TRIAL_PLAN,
  addOnId,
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
 * The organization's plan (2026-10-02; Stripe since 21.0.0; tiers since
 * 25.0.0).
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
 * The org's Stripe subscription as the plan sees it, in Stripe's words:
 * `none` without a subscription (the trial, Enterprise by contract, a tier
 * that ended, or an operator assignment); `active` while Stripe says `active`
 * or `trialing`; `past_due` and `unpaid` while a renewal is not paid. Neither
 * locks anything by itself: an unpaid renewal makes the org overdue
 * (`orgPlan.overdue`), and its stages lock it.
 */
export const billingStatus = z.enum(['none', 'active', 'past_due', 'unpaid'])
export type BillingStatus = z.infer<typeof billingStatus>

/**
 * What a move from Team to Core keeps, by id, when Core cannot hold
 * everything the org has today: apps and their users. Robots and developers
 * are no choice, since both tiers include the same number and the add-ons
 * stay: a change of tier never deletes a robot and never removes a
 * developer. `.strict()` so an extra key, one of those most of all, is
 * refused at the door rather than silently ignored.
 */
export const planChangeKeep = z.object({
  apps: z.array(z.uuid()).meta({ description: 'The apps that stay, by id. Every other app is deleted when the change takes effect.' }),
  app_users: z.array(z.uuid()).meta({
    description: 'The app users that stay, by id, across every app. Every other app user is deleted when the change takes effect.',
  }),
}).strict()
export type PlanChangeKeep = z.infer<typeof planChangeKeep>

/**
 * Why a change is pending: `downgrade`, the move from Team to Core an owner
 * ordered (`POST /api/billing/plan`), with or without a `keep`. A cancellation is no pending change: the tier ends at the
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
  cycle: billingCycle.meta({ description: 'How that tier is billed from then: monthly or yearly.' }),
  reason: planChangeReason.meta({ description: 'Why the change is pending: `downgrade`, an owner ordered the move from Team to Core.' }),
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
 * The words every exclusive end shares: at
 * the instant itself it is over, and a message names the calendar day of the
 * instant just before it, in Europe/Berlin.
 */
const EXCLUSIVE_END = 'Exclusive: the last day, the one a message names, is the calendar day of the instant just before it, in Europe/Berlin.'

/** The days left of a trial, as the server counts them: no client works them out from `ends_at`. */
export const trialDaysLeft = z.number().int().nonnegative().meta({
  description: 'The days left, counted by the server by the calendar in Europe/Berlin; `0` once it has ended.',
})

/** Nothing is left of a trial that has ended. */
export function checkTrialDaysLeft(value: { ended: boolean; days_left: number }, ctx: z.RefinementCtx): void {
  if (value.ended && value.days_left !== 0) ctx.addIssue({ code: 'custom', path: ['days_left'], message: 'An ended trial has no days left.' })
}

/**
 * The trial of a new organization in the cloud: Core's limits and features
 * for `TRIAL_DAYS`, without a payment method. Buying a tier ends it, and the
 * organization's `trial` is `null` from then on.
 */
export const orgTrial = z.object({
  ends_at: isoDateTime().meta({ description: `When the trial ends or ended. ${EXCLUSIVE_END}` }),
  ended: z.boolean().meta({ description: 'Whether it has ended, by the server\'s clock. An ended trial locks the org (`trial_ended`).' }),
  days_left: trialDaysLeft,
}).strict().superRefine(checkTrialDaysLeft)
export type OrgTrial = z.infer<typeof orgTrial>

/**
 * An org that is locked: every sign-in and token refresh except an owner's
 * answers `403 org_locked`, and its bridges are refused. Owners still sign
 * in, export and buy or pay.
 *
 * - `overdue`: a tier's period fee is still unpaid on day 30
 *   (`overdue.lock_at`); paying it lifts the lock at once.
 * - `plan_ended`: the tier ended: a cancellation took effect, the VAT ID
 *   deadline passed, or a contract ended. Buying a tier lifts it.
 * - `trial_ended`: the trial ended without a tier bought. Buying one lifts it.
 * - `operator`: Fleetless locked the org itself. Nothing is deleted, and no
 *   day is named.
 *
 * Every lock but `operator` keeps everything at least until `kept_until`;
 * after it a person may delete the org, and nothing deletes it on its own.
 * The server works the instant out, so no client adds up days.
 */
export const orgLockReason = z.enum(['overdue', 'plan_ended', 'trial_ended', 'operator'])
export type OrgLockReason = z.infer<typeof orgLockReason>

/** The fields of a lock, shared by `orgLock` and the `details` of `403 org_locked`. */
export const orgLockFields = {
  reason: orgLockReason.meta({
    description:
      '`overdue`: a tier\'s period fee is still unpaid on day 30. `plan_ended`: the tier ended (a cancellation, the VAT ID deadline or a ' +
      'contract\'s end). `trial_ended`: the trial ended without a tier. `operator`: Fleetless locked the org.',
  }),
  since: isoDateTime().meta({ description: 'When the org was locked. A lock whose reason changes keeps it.' }),
  kept_until: isoDateTime().nullable().meta({
    description:
      `Until when everything of the org is kept at least; after it a person may delete the org. ${EXCLUSIVE_END} \`null\` exactly for ` +
      '`operator`: nothing is deleted then. For `overdue` it is `since`: the org may be deleted from the lock\'s start.',
  }),
}

/** The rules of a lock: `kept_until` is `null` exactly for `operator`, `since` for `overdue`, and after `since` otherwise. */
export function checkOrgLock(value: { reason: OrgLockReason, since: string, kept_until: string | null }, ctx: z.RefinementCtx): void {
  if ((value.kept_until === null) !== (value.reason === 'operator')) {
    ctx.addIssue({ code: 'custom', path: ['kept_until'], message: 'kept_until is null exactly for a lock Fleetless set itself (operator).' })
  }
  if (value.kept_until === null) return
  const kept = Date.parse(value.kept_until)
  const since = Date.parse(value.since)
  if (value.reason === 'overdue' ? kept !== since : kept <= since) {
    ctx.addIssue({ code: 'custom', path: ['kept_until'], message: 'kept_until is since for an overdue lock, and lies after since for any other.' })
  }
}

export const orgLock = z.object(orgLockFields).strict().superRefine(checkOrgLock)
export type OrgLock = z.infer<typeof orgLock>

/**
 * How far an overdue org has gone, by the server's clock: `overdue` from the
 * day the period fell due (everything runs), `console_locked` from day 10
 * (the team's console, MCP sign-ins and deploy tokens answer
 * `403 org_console_locked`; robots, apps and their users run), `locked` from
 * day 30 (`lock.reason: overdue`).
 */
export const overdueStage = z.enum(['overdue', 'console_locked', 'locked'])
export type OverdueStage = z.infer<typeof overdueStage>

/**
 * An org whose payment is overdue: the renewal
 * of its tier was not paid, and the tier runs on with its invoice open.
 * Days are calendar days in Europe/Berlin after the day the period fell due;
 * day N begins at 00:00 on the Nth day after it. The server works both
 * instants out in one place, so no client adds up days. Paying the invoice
 * ends the state at once, and `overdue` is `null` again.
 */
export const orgOverdue = z.object({
  since: isoDateTime().meta({
    description: 'When the period fell due, or when a debit that had succeeded was returned. Day 0 is its calendar day in Europe/Berlin.',
  }),
  invoice_number: z.string().min(1).meta({ description: 'The open invoice (`FL-…`).' }),
  amount_cents: z.number().int().positive().meta({ description: 'What is open, VAT included, in integer cents.' }),
  hosted_invoice_url: z.url().nullable().meta({
    description: 'Stripe\'s page for the invoice, where it is paid without a sign-in (`Pay now`); `null` for everyone but owners.',
  }),
  locks: z.boolean().meta({
    description:
      'Whether the open amount is a tier\'s period fee, which brings the stages. `false` for any other amount owed: then neither ' +
      'instant is set and the org never locks for it.',
  }),
  console_lock_at: isoDateTime().nullable().meta({
    description: 'Day 10, from when the team\'s console, MCP sign-ins and deploy tokens are locked. `null` exactly when `locks` is `false`.',
  }),
  lock_at: isoDateTime().nullable().meta({
    description:
      'Day 30, from when the org is locked (`lock.reason: overdue`) and a person may delete it. `null` exactly when `locks` is `false`.',
  }),
  stage: overdueStage.meta({ description: 'How far it has gone, by the server\'s clock: `overdue`, `console_locked` or `locked`.' }),
}).strict().superRefine((value, ctx) => {
  const instants = [value.console_lock_at, value.lock_at]
  if (instants.some((at) => (at === null) === value.locks)) {
    ctx.addIssue({ code: 'custom', path: ['locks'], message: 'console_lock_at and lock_at are set exactly when the amount locks.' })
  }
  if (!value.locks && value.stage !== 'overdue') ctx.addIssue({ code: 'custom', path: ['stage'], message: 'An amount that does not lock stays at overdue.' })
  if (value.console_lock_at !== null && value.lock_at !== null) {
    const [since, day10, day30] = [value.since, value.console_lock_at, value.lock_at].map((at) => Date.parse(at))
    if (!(since < day10 && day10 < day30)) ctx.addIssue({ code: 'custom', path: ['lock_at'], message: 'since, console_lock_at and lock_at follow each other.' })
  }
})
export type OrgOverdue = z.infer<typeof orgOverdue>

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
  add_ons: addOnQuantities.meta({ description: 'The add-ons the org pays for: both `0` on the trial and on Enterprise.' }),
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
  overdue: orgOverdue.nullable().meta({
    description: 'The open invoice of an overdue org, its stages and their instants, or `null` when nothing is overdue.',
  }),
  trial: orgTrial.nullable().meta({ description: 'The org\'s trial, running or ended; `null` once a tier is bought, and for an org that never had one.' }),
  paid_plans: z.enum(['open', 'closed']).meta({
    description:
      'Whether this org may buy a tier. `open` when this cloud sells tiers to every org, or Fleetless has unlocked this ' +
      'one; `closed` otherwise, and then the checkout session, an add-ons change and a tier change answer `403 plan_purchase_closed`. ' +
      'The tiers and their prices stay readable either way, and a cancellation is never refused by it.',
  }),
}
type OrgPlanShape = z.infer<z.ZodObject<typeof orgPlanShape>>

type OrgPlanCheck = Pick<OrgPlanShape, 'plan' | 'cycle' | 'add_ons' | 'robots_in_use' | 'billing_status' | 'limits' | 'usage' | 'lock' | 'trial' | 'overdue'>

/** The subscription's side of `orgPlan`: robots in use, cycle and add-ons. */
function checkOrgPlanSubscription(value: OrgPlanCheck, ctx: z.RefinementCtx): void {
  if (value.robots_in_use !== value.usage.robots) ctx.addIssue({ code: 'custom', path: ['robots_in_use'], message: 'robots_in_use is usage.robots.' })
  if ((value.billing_status === 'none') !== (value.cycle === null)) {
    ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A cycle exists exactly while a subscription does.' })
  }
  if (!addOnsAllowed(value.plan, value.add_ons)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only a tier that sells add-ons has them.' })
  if (value.plan !== 'enterprise' && addOnsAllowed(value.plan, value.add_ons)) {
    const expected = planLimitsFor(value.plan, value.add_ons)
    if (value.limits.seats !== expected.seats || value.limits.robots !== expected.robots) {
      ctx.addIssue({ code: 'custom', path: ['limits'], message: 'Seats and robots are the tier\'s with the add-ons on top.' })
    }
  }
}

/** The overdue side of `orgPlan`: only a tier that runs is overdue. */
function checkOrgPlanOverdue(value: OrgPlanCheck, ctx: z.RefinementCtx): void {
  if (value.overdue !== null && (value.billing_status === 'none' || value.trial !== null)) {
    ctx.addIssue({ code: 'custom', path: ['overdue'], message: 'Only a tier with a subscription is overdue.' })
  }
}

/** The lock of day 30: with the stage `locked`, starting at `lock_at`. */
function checkOrgPlanOverdueLock(value: OrgPlanCheck, ctx: z.RefinementCtx): void {
  if (value.lock?.reason === 'overdue' && value.overdue?.stage !== 'locked') {
    ctx.addIssue({ code: 'custom', path: ['lock'], message: 'An overdue lock comes with the stage locked.' })
  }
  if (value.overdue?.stage === 'locked' && value.lock === null) {
    ctx.addIssue({ code: 'custom', path: ['lock'], message: 'The stage locked locks the org.' })
  }
  if (value.lock?.reason === 'overdue' && Date.parse(value.lock.since) !== Date.parse(value.overdue?.lock_at ?? '')) {
    ctx.addIssue({ code: 'custom', path: ['lock', 'since'], message: 'An overdue lock starts at overdue.lock_at.' })
  }
}

/** The trial's side of `orgPlan`: Core without a subscription and without add-ons, and a lock once it ended. */
function checkOrgPlanTrial(value: OrgPlanCheck, ctx: z.RefinementCtx): void {
  if (value.trial !== null && (value.plan !== TRIAL_PLAN || value.billing_status !== 'none')) {
    ctx.addIssue({ code: 'custom', path: ['trial'], message: 'A trial is Core without a subscription: buying a tier ends it.' })
  }
  if (value.trial !== null && addOnId.options.some((id) => value.add_ons[id] > 0)) {
    ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'The trial takes no add-ons.' })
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
  checkOrgPlanOverdue(value, ctx)
  checkOrgPlanOverdueLock(value, ctx)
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
