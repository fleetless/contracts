// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'
import { purchaseOperationKey } from './purchase-operation-key.js'
import { confirmationProof } from './confirmation-proof.js'
import { orgPlanAcademic } from './org-plan-academic.js'

/**
 * The plan catalogue (fleetless/fleetless#1355, Stripe billing).
 *
 * Four plans, cheapest first: `basic` (free, one robot), `plus` and `pro`
 * (priced per robot, 1 to `PLAN_ROBOTS_MAX` robots, no base fee) and
 * `enterprise` (sold by contract, never self-service: its limits and
 * features are the catalogue's ceiling, not a priced row). Only the robots
 * are counted per robot; every other limit is per organization. Nothing is
 * sold as an add-on.
 */
export const planId = z.enum(['basic', 'plus', 'pro', 'enterprise'])
export type PlanId = z.infer<typeof planId>

/** The two plans bought through Stripe: priced per robot, monthly or yearly. */
export const paidPlanId = z.enum(['plus', 'pro'])
export type PaidPlanId = z.infer<typeof paidPlanId>

/**
 * Cheapest first. `requiredPlanFor` and `nextPlanRaising` both read "higher"
 * and "lower" from this order, so a plan's position here — not its name — is
 * what decides whether a change is an upgrade or a downgrade.
 */
export const PLAN_ORDER: readonly PlanId[] = ['basic', 'plus', 'pro', 'enterprise']

/**
 * The most robots Plus and Pro sell. More is Enterprise,
 * by contract. Every robots field of the billing shapes refuses more, and
 * the cloud answers `robots_above_plan_max` before it calls Stripe.
 */
export const PLAN_ROBOTS_MAX = 100

/** A number of robots paid for on Plus or Pro: 1 to `PLAN_ROBOTS_MAX`. */
export const planRobots = z.number().int().min(1).max(PLAN_ROBOTS_MAX).meta({
  description: `Robots paid for: 1 to ${PLAN_ROBOTS_MAX}. More is Enterprise, by contract.`,
})

/** The billing cycle: monthly, or yearly at twelve months less 15 %. */
export const billingCycle = z.enum(['monthly', 'yearly'])
export type BillingCycle = z.infer<typeof billingCycle>

/**
 * The limits a plan ties a number to. `history_days` is not refused
 * against: it sizes the one retention window of the robot history and the
 * audit log, not a quota an action can exceed, but it shares this
 * vocabulary because it is read off the same catalogue row.
 * `collection_bytes` is counted over the org's app collections, across all
 * its apps. No key is per robot but `robots` itself, and
 * `asset_bytes_per_robot`, which sizes the asset pool (robots × its value).
 */
export const planLimitKey = z.enum([
  'seats',
  'robots',
  'apps',
  'app_users',
  'live_video_ms_per_month',
  'asset_bytes_per_robot',
  'history_days',
  'collection_bytes',
])
export type PlanLimitKey = z.infer<typeof planLimitKey>

/** `null` = by contract (Enterprise) or unlimited; see `orgPlan.limits`. */
const limit = z.number().int().positive().nullable()

export const planLimits = z.object({
  seats: limit.meta({ description: 'Developer seats: developers, owners included, plus pending team invitations.' }),
  robots: limit.meta({
    description: `Robots in the org. The catalogue names the most a plan sells (${PLAN_ROBOTS_MAX} on Plus and Pro); an org's own limit is the number it pays for.`,
  }),
  apps: limit.meta({ description: 'Apps in the org. `null` on Pro: no limit.' }),
  app_users: limit.meta({ description: 'App users across every app of the org, plus pending app-user invitations.' }),
  live_video_ms_per_month: limit.meta({
    description: 'Live video watched by app users in one UTC calendar month, in milliseconds, across the org. Console sessions do not count.',
  }),
  asset_bytes_per_robot: limit.meta({
    description: 'Asset storage per robot, in bytes (decimal: 1 GB = 1,000,000,000). The org stores up to robots × this value in total.',
  }),
  history_days: limit.meta({ description: 'Days the org\'s robot history and audit log are kept: one retention for both.' }),
  collection_bytes: limit.meta({
    description:
      'Bytes the current records of all the org\'s app collections occupy, as stored JSON (decimal: 1 GB = 1,000,000,000): one budget ' +
      'shared by all apps. The history is shown beside it and not limited. A write or an import that would add data past it is refused ' +
      '`409 plan_limit` naming this key; reads continue.',
  }),
})
export type PlanLimits = z.infer<typeof planLimits>

/**
 * What a plan unlocks beyond a number: `app_mcp` (the app's MCP server, for
 * its app users), `two_factor` (a developer may turn it on), `require_two_factor`
 * (an owner may force it org-wide), `app_oidc` (an app may federate sign-in
 * to an external IdP), `hosted_logo` (a custom logo on the app's hosted
 * pages), `audit_export` (the audit log's CSV export) and `deploy_tokens` (an
 * owner may make tokens that save and publish a robot's configuration from
 * CI; fleetless/fleetless#896). The last five are Pro and Enterprise only.
 * A move below Pro revokes every live deploy token and turns the
 * others off; an upgrade revives no token.
 */
export const planFeature = z.enum(['app_mcp', 'two_factor', 'require_two_factor', 'app_oidc', 'hosted_logo', 'audit_export', 'deploy_tokens'])
export type PlanFeature = z.infer<typeof planFeature>

const FEATURE_DESCRIPTIONS: Record<PlanFeature, string> = {
  app_mcp: 'An app\'s own MCP endpoint, for its app users.',
  two_factor: 'Two-factor sign-in for developers.',
  require_two_factor: 'An owner may require two-factor sign-in for every developer of the org.',
  app_oidc: 'An app may let its users sign in through an OpenID Connect identity provider.',
  hosted_logo: 'An app\'s hosted pages show its logo and accent colour, not only its name.',
  audit_export: 'The audit log can be exported as CSV.',
  deploy_tokens: 'An owner may make deploy tokens that save and publish robot configurations from CI. A move to a plan without them revokes every token.',
}

export const planFeatures = z.object(
  Object.fromEntries(planFeature.options.map((f) => [f, z.boolean().meta({ description: FEATURE_DESCRIPTIONS[f] })])) as Record<
    PlanFeature,
    z.ZodBoolean
  >,
)
export type PlanFeatures = z.infer<typeof planFeatures>

/** Integer cents, excluding VAT. */
const cents = z.number().int().nonnegative()

/** The price of one robot: Plus and Pro have no base fee. */
export const planPrices = z.object({
  eur_month_per_robot: cents.meta({ description: 'Per robot and month in euro cents, excluding VAT, billed monthly.' }),
  eur_year_per_robot: cents.meta({ description: 'Per robot and year in euro cents, excluding VAT, billed yearly: twelve months less 15 %.' }),
})
export type PlanPrices = z.infer<typeof planPrices>

export const planSupport = z.enum(['community', 'email', 'priority', 'named_contact'])
export type PlanSupport = z.infer<typeof planSupport>

export const planCatalogueEntry = z.object({
  id: planId.meta({ description: 'The plan.' }),
  name: z.string().min(1).meta({ description: 'The plan\'s display name: Basic, Plus, Pro or Enterprise.' }),
  limits: planLimits.meta({ description: 'What the plan allows. `null` means by contract, or no limit.' }),
  features: planFeatures.meta({ description: 'What the plan unlocks.' }),
  prices: planPrices.nullable().meta({ description: 'The price per robot. `null` for Enterprise: sold by contract, on request.' }),
  support: planSupport.meta({ description: 'The support that comes with the plan.' }),
})
export type PlanCatalogueEntry = z.infer<typeof planCatalogueEntry>

/**
 * Historical conversion helper only; the current catalogue and all new quotes are EUR.
 * **No floating-point money, anywhere.** `eurCents * 1.15` would introduce
 * the fraction of a cent that floating point cannot hold exactly, so the
 * conversion is integer arithmetic throughout: scale by 115, add 9_999 to
 * round the result up to the next whole 10_000 (i.e. the next whole dollar)
 * and only then divide back down. Rounds *up*, never to nearest.
 */
export function usdCentsFromEurCents(eurCents: number): number {
  return Math.floor((eurCents * 115 + 9_999) / 10_000) * 100
}

/** Yearly is twelve months at 15 % off, rounded to the nearest cent. */
export function yearlyEurCents(monthEurCents: number): number {
  return Math.round((monthEurCents * 12 * 85) / 100)
}

/**
 * The catalogue writes every price through this one function, from the
 * monthly EUR cents per robot alone — never as yearly numbers typed
 * separately — so the yearly rule is applied once, here.
 */
export function pricesFromEurMonth(eurMonthCentsPerRobot: number): PlanPrices {
  return {
    eur_month_per_robot: eurMonthCentsPerRobot,
    eur_year_per_robot: yearlyEurCents(eurMonthCentsPerRobot),
  }
}

const HOUR_MS = 3_600_000
const GB = 1_000_000_000

/**
 * The catalogue (fleetless/fleetless#1355): Plus 19 € and Pro 29 € per
 * robot and month, yearly −15 % (193.80 € and 295.80 € per robot and year);
 * every limit but the robots per organization; OIDC, the hosted logo, deploy
 * tokens, the team two-factor rule and the audit export on Pro and
 * Enterprise only.
 *
 * **Asset storage is the same on every sold plan**, one gigabyte per robot:
 * what a robot's meshes need depends on its CAD, not on the plan, so it is
 * no plan differentiator. An organization that needs more gets it as an
 * operator override (`planOverrides.asset_bytes_per_robot`), as goodwill
 * that no text communicates. Its way out (`limitWayOut`) is `null`.
 *
 * `robots` on Plus and Pro is the most the plan sells; the org's own robot
 * limit is the number it pays for (`planLimitsFor`, `orgPlan.robots_paid`).
 * Live video is in milliseconds, storage in decimal bytes. Enterprise's
 * limits are `null` and its features `true` throughout because they are set
 * by contract, not read off this table.
 */
export const PLANS: Readonly<Record<PlanId, PlanCatalogueEntry>> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    limits: {
      seats: 1,
      robots: 1,
      apps: 1,
      app_users: 10,
      live_video_ms_per_month: 10 * HOUR_MS,
      asset_bytes_per_robot: GB,
      history_days: 7,
      collection_bytes: GB,
    },
    features: {
      app_mcp: false,
      two_factor: true,
      require_two_factor: false,
      app_oidc: false,
      hosted_logo: false,
      audit_export: false,
      deploy_tokens: false,
    },
    prices: pricesFromEurMonth(0),
    support: 'community',
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    limits: {
      seats: 5,
      robots: PLAN_ROBOTS_MAX,
      apps: 5,
      app_users: 50,
      live_video_ms_per_month: 100 * HOUR_MS,
      asset_bytes_per_robot: GB,
      history_days: 30,
      collection_bytes: 10 * GB,
    },
    features: {
      app_mcp: true,
      two_factor: true,
      require_two_factor: false,
      app_oidc: false,
      hosted_logo: false,
      audit_export: false,
      deploy_tokens: false,
    },
    prices: pricesFromEurMonth(1900),
    support: 'email',
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    limits: {
      seats: 25,
      robots: PLAN_ROBOTS_MAX,
      apps: null,
      app_users: 500,
      live_video_ms_per_month: 500 * HOUR_MS,
      asset_bytes_per_robot: GB,
      history_days: 365,
      collection_bytes: 100 * GB,
    },
    features: {
      app_mcp: true,
      two_factor: true,
      require_two_factor: true,
      app_oidc: true,
      hosted_logo: true,
      audit_export: true,
      deploy_tokens: true,
    },
    prices: pricesFromEurMonth(2900),
    support: 'priority',
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    limits: {
      seats: null,
      robots: null,
      apps: null,
      app_users: null,
      live_video_ms_per_month: null,
      asset_bytes_per_robot: null,
      history_days: null,
      collection_bytes: null,
    },
    features: {
      app_mcp: true,
      two_factor: true,
      require_two_factor: true,
      app_oidc: true,
      hosted_logo: true,
      audit_export: true,
      deploy_tokens: true,
    },
    prices: null,
    support: 'named_contact',
  },
}

/**
 * The limits of `plan` for an org that pays for `robots`: the catalogue row
 * with `robots` set to the number paid for. Basic is always one robot,
 * Enterprise's limits stay `null` (by contract). Throws for a paid plan
 * outside 1 to `PLAN_ROBOTS_MAX`. No other limit depends on the number of
 * robots; the asset pool is `robots × asset_bytes_per_robot`.
 */
export function planLimitsFor(plan: PlanId, robots: number): PlanLimits {
  const row = PLANS[plan].limits
  if (plan === 'basic' || plan === 'enterprise') return { ...row }
  if (!Number.isInteger(robots) || robots < 1 || robots > PLAN_ROBOTS_MAX) {
    throw new Error(`planLimitsFor: ${plan} sells 1 to ${PLAN_ROBOTS_MAX} robots, not ${robots}`)
  }
  return { ...row, robots }
}

/** The cheapest plan that has the feature. */
export function requiredPlanFor(feature: PlanFeature): PlanId {
  for (const plan of PLAN_ORDER) {
    if (PLANS[plan].features[feature]) return plan
  }
  // Every feature is true on `enterprise`, the last entry in `PLAN_ORDER`, so
  // this is unreachable — kept as a defined return rather than a non-null
  // assertion at the call site.
  return PLAN_ORDER[PLAN_ORDER.length - 1]
}

/**
 * The cheapest plan above `plan` whose catalogue limit for `key` is higher
 * than `plan`'s own (`null` counts as higher, since it means unlimited);
 * `null` when no plan above it raises the limit any further.
 */
export function nextPlanRaising(plan: PlanId, key: PlanLimitKey): PlanId | null {
  const at = PLAN_ORDER.indexOf(plan)
  const current = PLANS[plan].limits[key]
  if (current === null) return null // already unlimited, nothing raises it further
  for (let i = at + 1; i < PLAN_ORDER.length; i++) {
    const candidate = PLAN_ORDER[i]
    const candidateLimit = PLANS[candidate].limits[key]
    if (candidateLimit === null || candidateLimit > current) return candidate
  }
  return null
}

/*
 * ---------------------------------------------------------------------------
 * Limits: the 80 % warning and the way out.
 * ---------------------------------------------------------------------------
 */

/**
 * What the console offers an owner when a limit is reached:
 * `add_robot` at the robot limit of Plus or Pro only, `upgrade_pro` on Basic
 * and Plus, `enterprise` on Pro and at `PLAN_ROBOTS_MAX` robots. Nobody
 * raises a limit by hand, and no text says so.
 */
export const limitWayOut = z.enum(['add_robot', 'upgrade_pro', 'enterprise'])
export type LimitWayOut = z.infer<typeof limitWayOut>

/**
 * The way out of `key`'s limit on `plan` for an org paying for
 * `robotsPaid` robots. `null` where nothing is offered: on Enterprise, for
 * `history_days` (a retention, never reached) and for
 * `asset_bytes_per_robot` (the internal goodwill exception of the catalogue,
 * communicated nowhere).
 */
export function limitWayOutFor(plan: PlanId, key: PlanLimitKey, robotsPaid: number): LimitWayOut | null {
  if (plan === 'enterprise' || key === 'history_days' || key === 'asset_bytes_per_robot') return null
  if (key === 'robots' && plan !== 'basic') return robotsPaid < PLAN_ROBOTS_MAX ? 'add_robot' : 'enterprise'
  return plan === 'pro' ? 'enterprise' : 'upgrade_pro'
}

/** A limit's meter turns amber from this share of the limit on. */
export const LIMIT_NEAR_PERCENT = 80

/**
 * Where `used` stands against `limit`, in integer arithmetic: `percent`
 * rounded down (`null` without a limit), `near` from `LIMIT_NEAR_PERCENT`,
 * `reached` at the limit. The cloud and the console both read a meter
 * through this, so 79.9 % is never amber on one and not on the other.
 */
export function limitState(used: number, max: number | null): { percent: number | null; near: boolean; reached: boolean } {
  if (max === null) return { percent: null, near: false, reached: false }
  return {
    percent: Math.floor((used * 100) / max),
    near: used * 100 >= max * LIMIT_NEAR_PERCENT,
    reached: used >= max,
  }
}

/** The six limits a usage meter shows, in the order of the usage card. */
export const meteredLimitKey = planLimitKey.extract(['robots', 'app_users', 'live_video_ms_per_month', 'collection_bytes', 'seats', 'apps'])
export type MeteredLimitKey = z.infer<typeof meteredLimitKey>

const usageCount = z.number().int().nonnegative()

/**
 * One meter of `GET /api/limits`. `near` and `reached` are `limitState`'s;
 * `way_out` is `limitWayOutFor` and is set on every row, near or not, so
 * the console words the line before the limit bites the same way it words
 * the refusal at it.
 */
export const limitMeter = z.object({
  key: meteredLimitKey.meta({ description: 'The limit.' }),
  used: usageCount.meta({ description: 'What the org uses now, counted the way the limit refuses against.' }),
  limit: z.number().int().positive().nullable().meta({ description: 'The org\'s effective limit; `null` for no limit or by contract.' }),
  percent: z.number().int().nonnegative().nullable().meta({ description: '`used` as a share of `limit`, rounded down; `null` without a limit.' }),
  near: z.boolean().meta({ description: `\`true\` from ${LIMIT_NEAR_PERCENT} % of the limit on: the meter turns amber.` }),
  reached: z.boolean().meta({ description: '`true` at the limit: the action that would pass it is refused `409 plan_limit`.' }),
  way_out: limitWayOut.nullable().meta({ description: 'What lifts the limit for an owner; `null` when nothing is offered.' }),
  by_app: z
    .array(
      z.object({
        app_id: z.uuid().meta({ description: 'The app.' }),
        name: z.string().min(1).meta({ description: 'The app\'s name.' }),
        used: usageCount.meta({ description: 'The app\'s share of `used`.' }),
      }).strict(),
    )
    .nullable()
    .meta({ description: 'Each app\'s share, largest first, for `collection_bytes`; `null` for every other key.' }),
}).strict()
export type LimitMeter = z.infer<typeof limitMeter>

/**
 * `GET /api/limits`: usage, limit, the 80 % flag and the
 * way out per metered key, fresh on every call. Read by owners and
 * developers alike; no request, no raise.
 */
export const limitsResponse = z.object({
  plan: planId.meta({ description: 'The org\'s plan.' }),
  robots_paid: planRobots.nullable().meta({ description: 'Robots the org pays for: 1 on Basic, `null` on Enterprise (by contract).' }),
  history_days: z.number().int().positive().nullable().meta({ description: 'Days of robot history and audit log kept; `null` by contract.' }),
  live_video_resets_at: isoDateTime().meta({ description: 'When this month\'s live video starts over: the next UTC calendar month.' }),
  meters: z.array(limitMeter).length(meteredLimitKey.options.length).meta({
    description: 'One meter per metered key, in the order `robots`, `app_users`, `live_video_ms_per_month`, `collection_bytes`, `seats`, `apps`.',
  }),
}).strict().superRefine((value, ctx) => {
  value.meters.forEach((meter, i) => {
    if (meter.key !== meteredLimitKey.options[i]) ctx.addIssue({ code: 'custom', path: ['meters', i, 'key'], message: 'Meters come in the order of meteredLimitKey.' })
    const state = limitState(meter.used, meter.limit)
    if (meter.percent !== state.percent || meter.near !== state.near || meter.reached !== state.reached) {
      ctx.addIssue({ code: 'custom', path: ['meters', i], message: 'percent, near and reached must be limitState(used, limit).' })
    }
    if ((meter.key === 'collection_bytes') !== (meter.by_app !== null)) {
      ctx.addIssue({ code: 'custom', path: ['meters', i, 'by_app'], message: 'by_app is set for collection_bytes only.' })
    }
  })
})
export type LimitsResponse = z.infer<typeof limitsResponse>

/*
 * ---------------------------------------------------------------------------
 * The organization's plan (2026-10-02, fleetless/fleetless#103; Stripe since
 * fleetless/fleetless#1355).
 *
 * Everything above is the catalogue: the same four rows for every org. What
 * follows is one org's position in it — what it pays for, what it is using,
 * and the change it has queued but not yet crossed into.
 * ---------------------------------------------------------------------------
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
 * `none` without a subscription (Basic, Enterprise by contract, or an
 * operator assignment); `active` while Stripe says `active` or `trialing`;
 * `past_due` after a failed payment, while Stripe retries; `unpaid` after the
 * retries, and then the org is locked (`lock.reason: payment`).
 */
export const billingStatus = z.enum(['none', 'active', 'past_due', 'unpaid'])
export type BillingStatus = z.infer<typeof billingStatus>

/**
 * What a move to Basic keeps, by id, when Basic cannot hold everything the
 * org has today; also what a move from Pro to Plus keeps when Plus cannot.
 * `owners` is deliberately not a field: an owner is never a candidate for
 * deletion and always stays, so a chooser cannot even name one here — but
 * an owner still counts against the target plan's `seats`, and if the owners
 * alone already exceed it the change is refused `409 plan_limit` naming
 * `seats`. `.strict()` so an extra key — `owners` most of all — is refused
 * at the door rather than silently ignored.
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
 * Why a change is pending. `cancel` is an owner's cancellation at the
 * period's end (`POST /api/billing/cancel`); `downgrade` is the owner's
 * choice of what stays on a move from Pro to Plus over Plus's limits
 * (`POST /api/billing/plan` with `keep`), and on changes stored before
 * Stripe; `migration` is the platform's move off the beta; `lock` is a
 * change the platform queued because the org is locked and must land on
 * Basic. A `cancel` and a `downgrade` the billing routes store have
 * `effective_at` `null`: no date applies them, only Stripe's own end of the
 * period or move to Plus, which the webhook reports.
 */
export const planChangeReason = z.enum(['downgrade', 'cancel', 'migration', 'lock'])
export type PlanChangeReason = z.infer<typeof planChangeReason>

/**
 * A move to a lower plan that the org has chosen, or been queued for by the
 * platform, not yet in effect. A `cancel` or `downgrade` stored by the
 * billing routes has `effective_at` `null`: the webhook applies it when
 * Stripe ends the subscription or moves it to Plus, so the org keeps full use
 * of what it has until then; while it is being applied, `effective_at` is the
 * time it applied. A choice made while the org was locked takes
 * effect at once; a `migration` takes effect at the platform's switch date,
 * and is `null` only while that date is not yet set. `keep` is `null` when the
 * org's usage already fits the target plan outright and nothing is deleted;
 * otherwise it is exactly what the confirmation counted — anything created
 * while the choice is still pending is checked against the target plan too
 * and, passing, is folded into `keep`. `history_days_after` is what the
 * confirmation announced.
 */
export const pendingPlanChange = z.object({
  target_plan: planId.meta({ description: 'The plan the org moves to.' }),
  reason: planChangeReason.meta({
    description:
      'Why the change is pending: `cancel` (the owner cancelled), `downgrade` (the owner chose what stays on a move from Pro to Plus), ' +
      '`migration` or `lock`.',
  }),
  effective_at: isoDateTime().nullable().meta({
    description:
      'When the change takes effect. `null` for a `cancel` or `downgrade` the billing routes stored, which the webhook applies when Stripe ' +
      'ends the period or moves the plan (then the time it applied, while it is being applied), and for a move off the beta whose date ' +
      'is not set yet.',
  }),
  keep: planChangeKeep.nullable().meta({
    description: 'What stays. `null` when the org already fits the target plan and nothing is deleted.',
  }),
  history_days_after: z.number().int().positive().meta({
    description: 'Days of history and audit log the org keeps on the target plan.',
  }),
  chosen_by: z.uuid().meta({ description: 'The user id of the owner who chose the change, or the nil UUID when Fleetless queued it.' }),
  chosen_at: isoDateTime().meta({ description: 'When the change was chosen.' }),
})
export type PendingPlanChange = z.infer<typeof pendingPlanChange>

/**
 * An org that is locked: every sign-in and token refresh except an owner's
 * answers `403 org_locked`, and its bridges are refused; nothing is
 * deleted. `payment`: Stripe marked the subscription `unpaid` after two
 * weeks of retries; paying the open invoice lifts it. `plan_ended`: a paid
 * plan ended (a cancellation, or the VAT ID deadline) without a stored choice
 * of what stays, while the org uses more than Basic allows; an owner's
 * choice (`POST /api/org/plan/change/prepare`, then `PUT`) lifts it.
 * `migration` is the platform's own move off the beta.
 */
export const orgLockReason = z.enum(['payment', 'plan_ended', 'migration'])
export type OrgLockReason = z.infer<typeof orgLockReason>

export const orgLock = z.object({
  reason: orgLockReason.meta({
    description:
      '`payment`: an invoice is unpaid after Stripe\'s retries. `plan_ended`: the plan ended without a choice of what stays, over Basic\'s ' +
      'limits. `migration`: the org did not choose what stays when the beta ended.',
  }),
  since: isoDateTime().meta({ description: 'When the org was locked.' }),
})
export type OrgLock = z.infer<typeof orgLock>

/**
 * **The one read everything about an org's plan comes from**: the console's
 * gauges, every upgrade prompt and every gate a feature check renders, for
 * owners and developers alike. `limits` is the *effective* ceiling — the
 * catalogue row at `robots_paid` (`planLimitsFor`), with an operator's
 * `asset_bytes_per_robot` override in its place — so a consumer never
 * recomputes it. `switch` is set only for an organization still on the beta.
 */
export const orgPlan = z.object({
  plan: planId.meta({ description: 'The org\'s current plan.' }),
  currency: planCurrency.meta({ description: 'The currency the org\'s prices are shown and billed in: `eur` for every Stripe subscription.' }),
  cycle: billingCycle.nullable().meta({ description: 'Monthly or yearly; `null` without a Stripe subscription.' }),
  robots_paid: planRobots.nullable().meta({
    description: 'Robots the org pays for, its robot limit: the subscription\'s quantity, 1 on Basic, `null` on Enterprise (by contract).',
  }),
  robots_in_use: usageCount.meta({ description: 'Robots registered in the org: `usage.robots`, named next to `robots_paid`.' }),
  billing_status: billingStatus.meta({ description: 'The Stripe subscription as the plan sees it: `none`, `active`, `past_due` or `unpaid`.' }),
  period_ends_at: isoDateTime().meta({
    description:
      "The end of the organization's current billing period; without a subscription, the end of the current UTC calendar month. A " +
      'cancellation takes effect at this instant — except one chosen while the org was locked, which lands at once, and the ' +
      "platform's own move off the beta, which lands at its switch date instead.",
  }),
  limits: planLimits.meta({
    description:
      'The org\'s effective limits: the plan\'s at `robots_paid`, with the operator\'s `asset_bytes_per_robot` override in its place. ' +
      '`null` means no limit, or by contract.',
  }),
  features: planFeatures.meta({ description: 'What the org\'s plan unlocks.' }),
  usage: orgPlanUsage.meta({ description: 'What the org uses now, counted the way each limit counts it.' }),
  pending_change: pendingPlanChange.nullable().meta({ description: 'A move to a lower plan that has not taken effect yet, or `null`.' }),
  lock: orgLock.nullable().meta({ description: 'Why and since when the org is locked, or `null` when it is not.' }),
  switch: z
    .object({
      at: isoDateTime().nullable().meta({
        description: 'When the org moves from the beta onto its plan. `null` while the date is not set.',
      }),
      needs_choice: z.boolean().meta({
        description: 'Whether the org uses more than Basic allows, so an owner has to choose what stays before `at`.',
      }),
    })
    .nullable()
    .meta({ description: 'Set only while the org is still on the beta; `null` for every other org.' }),
  academic: orgPlanAcademic.nullable().meta({ description: 'Fleetless Academic while it runs (Pro, no subscription), or `null`; plan writers then answer `academic_active`.' }),
  paid_plans: z.enum(['open', 'closed']).meta({
    description:
      'Whether this org may buy a paid plan. `open` when this cloud sells paid plans to every org, or Fleetless has unlocked this ' +
      'one; `closed` otherwise, and then the checkout session, a robots change and a plan change answer `403 plan_purchase_closed`. ' +
      'The plans and their prices stay readable either way, and a cancellation is never refused by it.',
  }),
}).superRefine((value, ctx) => {
  if (value.robots_in_use !== value.usage.robots) ctx.addIssue({ code: 'custom', path: ['robots_in_use'], message: 'robots_in_use is usage.robots.' })
  if ((value.billing_status === 'none') !== (value.cycle === null)) {
    ctx.addIssue({ code: 'custom', path: ['cycle'], message: 'A cycle exists exactly while a subscription does.' })
  }
  if (value.plan === 'enterprise' ? value.robots_paid !== null : value.robots_paid === null) {
    ctx.addIssue({ code: 'custom', path: ['robots_paid'], message: 'robots_paid is null exactly on Enterprise.' })
  }
  if (value.plan === 'basic' && value.robots_paid !== 1) ctx.addIssue({ code: 'custom', path: ['robots_paid'], message: 'Basic is one robot.' })
  if (value.robots_paid !== null && value.limits.robots !== value.robots_paid) {
    ctx.addIssue({ code: 'custom', path: ['limits', 'robots'], message: 'The robot limit is the number paid for.' })
  }
  if (value.academic !== null && (value.plan !== 'pro' || value.billing_status !== 'none')) ctx.addIssue({ code: 'custom', path: ['academic'], message: 'Academic is Pro without a subscription.' })
  if (value.billing_status === 'unpaid' && value.lock?.reason !== 'payment') {
    ctx.addIssue({ code: 'custom', path: ['lock'], message: 'An unpaid subscription locks the org for payment.' })
  }
})
export type OrgPlan = z.infer<typeof orgPlan>

/**
 * `POST /api/org/plan/change/prepare`: a move to **Basic** only — keeping
 * Basic while locked, or the beta org's choice before the switch. A paying
 * org cancels through `POST /api/billing/cancel` and changes plans through
 * `POST /api/billing/plan`. `.strict()`: a caller cannot send a field this
 * shape does not name, and an owner cannot be smuggled into `keep`.
 */
export const planChangePrepareRequest = z.object({
  operation_key: purchaseOperationKey,
  target_plan: z.literal('basic').meta({ description: 'Basic: the only target this route takes.' }),
  keep: planChangeKeep.nullable().meta({
    description: 'What stays. `null` when the org already fits Basic, so nothing is deleted.',
  }),
}).strict()
export type PlanChangePrepareRequest = z.infer<typeof planChangePrepareRequest>

/** `PUT /api/org/plan/change`: confirms a prepared move to Basic with its C.4 proof. */
export const planChangeRequest = z.object({
  change_id: z.uuid(),
  operation_key: purchaseOperationKey,
  keep: planChangeKeep.nullable(),
  confirmation_proof: confirmationProof,
  target_plan: z.literal('basic'),
  cancellation_reason: z.string().max(500).trim().optional(),
}).strict()
export type PlanChangeRequest = z.infer<typeof planChangeRequest>

export const planChangeDecisionLookupQuery = z.object({ operation_key: purchaseOperationKey }).strict()
export type PlanChangeDecisionLookupQuery = z.infer<typeof planChangeDecisionLookupQuery>

export const planChangeDecisionStatusResponse = z.discriminatedUnion('state', [
  z.object({ state: z.literal('prepared'), change_id: z.uuid() }).strict(),
  z.object({ state: z.literal('accepted'), change_id: z.uuid(), result: orgPlan }).strict(),
])
export type PlanChangeDecisionStatusResponse = z.infer<typeof planChangeDecisionStatusResponse>

/**
 * An operator's per-org replacement of a catalogue limit: since
 * fleetless/fleetless#1355 only `asset_bytes_per_robot`, the goodwill
 * exception that no text communicates. A key present with `null`
 * clears an earlier override back to the plan's own number, so the value is
 * nullable as well as optional — omitted and `null` are two different
 * instructions.
 */
export const planOverrides = z.object({
  asset_bytes_per_robot: limit.optional().meta({ description: 'Replaces the plan\'s `asset_bytes_per_robot`. `null` clears the override.' }),
}).strict()
export type PlanOverrides = z.infer<typeof planOverrides>

/**
 * What the operator sends on `PATCH /api/admin/orgs/:id/plan`. `plan` is
 * required: every request names the plan the org ends up on. `robots` is the
 * robot limit of an operator assignment without a Stripe subscription (the
 * switch-over of existing orgs onto Stripe billing): Plus or
 * Pro only, until the org buys through Stripe.
 */
export const adminPlanChangeRequest = z.object({
  plan: planId.meta({ description: 'The plan the org is on after this request.' }),
  robots: planRobots.optional().meta({
    description: `Robots of an operator assignment on Plus or Pro, 1 to ${PLAN_ROBOTS_MAX}. Refused on a billed org and on Basic or Enterprise.`,
  }),
  overrides: planOverrides.optional().meta({ description: 'The asset storage override. `null` clears it.' }),
  currency: planCurrency.optional().meta({ description: 'The currency the org is billed in.' }),
  period_ends_at: isoDateTime().nullable().optional().meta({
    description: 'The end of the org\'s billing period. `null` falls back to the end of the current UTC month.',
  }),
}).strict()
export type AdminPlanChangeRequest = z.infer<typeof adminPlanChangeRequest>
