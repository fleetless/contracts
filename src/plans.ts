// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'

/**
 * The tier catalogue (Stripe billing since 21.0.0, tiers since 25.0.0).
 *
 * Three tiers, cheapest first: `core`, `team` and `enterprise`. Core and Team
 * are bought through Stripe, each for a base fee, monthly or yearly. Both
 * include the same robots and developer seats, and both take two add-ons on
 * top, one more robot and one more seat at a time; they differ in features and
 * in the other limits. Enterprise is sold by contract, never self-service: its
 * limits are the contract's. A new organization in the cloud starts on a trial
 * with Core's limits and features and without add-ons (`TRIAL_DAYS`).
 *
 * The wire keeps the word `plan` in its field and schema names (`plan`,
 * `planId`, `PLANS`); their values are tiers.
 */
export const planId = z.enum(['core', 'team', 'enterprise'])
export type PlanId = z.infer<typeof planId>

/** The two tiers bought through Stripe, each for a base fee, monthly or yearly. */
export const paidPlanId = z.enum(['core', 'team'])
export type PaidPlanId = z.infer<typeof paidPlanId>

/**
 * Cheapest first. `requiredPlanFor` and `nextPlanRaising` both read "higher"
 * and "lower" from this order, so a tier's position here — not its name — is
 * what decides whether a change is an upgrade or a downgrade.
 */
export const PLAN_ORDER: readonly PlanId[] = ['core', 'team', 'enterprise']

/** The billing cycle: monthly, or yearly at the yearly price, paid once a year. */
export const billingCycle = z.enum(['monthly', 'yearly'])
export type BillingCycle = z.infer<typeof billingCycle>

/**
 * The days of the trial a new organization in the cloud gets: Core's limits
 * and features, no payment method. When it ends is the organization's own
 * `trial.ends_at`; a client reads that and adds up nothing.
 */
export const TRIAL_DAYS = 30

/** The tier whose limits and features the trial has. */
export const TRIAL_PLAN: PlanId = 'core'

/**
 * The limits a tier ties a number to. `history_days` is not refused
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
  robots: limit.meta({ description: 'Robots in the org: the tier\'s, plus the ones added.' }),
  apps: limit.meta({ description: 'Apps in the org. `null` on Enterprise: no limit.' }),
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
 * What a tier unlocks beyond a number: `app_mcp` (the app's MCP server, for
 * its app users), `two_factor` (a developer may turn it on), `require_two_factor`
 * (an owner may force it org-wide), `app_oidc` (an app may federate sign-in
 * to an external IdP), `hosted_logo` (a custom logo on the app's hosted
 * pages), `audit_export` (the audit log's CSV export) and `deploy_tokens` (an
 * owner may make tokens that save and publish a robot's configuration from
 * CI). `app_oidc`, `hosted_logo` and `deploy_tokens`
 * are Team's; every other feature is on in every tier. A move to Core revokes
 * every live deploy token and turns the other two off; a move back revives no
 * token.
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
  deploy_tokens: 'An owner may make deploy tokens that save and publish robot configurations from CI. A move to a tier without them revokes every token.',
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

/**
 * A price, monthly and yearly. `eur_month` is what one month costs billed
 * monthly; `eur_year` is what one year costs billed yearly, twelve times the
 * figure per month the yearly price is shown with.
 */
export const planPrices = z.object({
  eur_month: cents.meta({ description: 'One month in euro cents, excluding VAT, billed monthly.' }),
  eur_year: cents.meta({ description: 'One year in euro cents, excluding VAT, billed yearly: twelve times the price per month shown for yearly billing.' }),
}).strict()
export type PlanPrices = z.infer<typeof planPrices>

/**
 * The two add-ons, sold on Core and on Team: `seats` adds one developer seat
 * per unit, `robots` one robot. Self-hosted Team takes them too, at their
 * yearly prices, where an extension licence adds them.
 */
export const addOnId = z.enum(['seats', 'robots'])
export type AddOnId = z.infer<typeof addOnId>

const addOnCount = z.number().int().nonnegative()

/** How many of each add-on an organization has: `0` of both on the trial and on Enterprise. */
export const addOnQuantities = z.object({
  seats: addOnCount.meta({ description: 'Developer seats added, one each.' }),
  robots: addOnCount.meta({ description: 'Robots added, one each.' }),
}).strict()
export type AddOnQuantities = z.infer<typeof addOnQuantities>

/** No add-ons. */
export const NO_ADD_ONS: Readonly<AddOnQuantities> = { seats: 0, robots: 0 }

export const addOnCatalogueEntry = z.object({
  id: addOnId.meta({ description: 'The add-on.' }),
  name: z.string().min(1).meta({ description: 'The add-on\'s display name.' }),
  limit: planLimitKey.extract(['seats', 'robots']).meta({ description: 'The limit one unit raises.' }),
  per_unit: z.number().int().positive().meta({ description: 'How much one unit raises `limit` by.' }),
  prices: planPrices.meta({ description: 'The price of one unit.' }),
}).strict()
export type AddOnCatalogueEntry = z.infer<typeof addOnCatalogueEntry>

/** The two add-ons, at the same price in Core and in Team: a developer seat for 33 € a month, or 30 € billed yearly; a robot for 22 €, or 20 €. */
export const ADD_ONS: Readonly<Record<AddOnId, AddOnCatalogueEntry>> = {
  seats: { id: 'seats', name: 'More developer seats', limit: 'seats', per_unit: 1, prices: { eur_month: 3300, eur_year: 36000 } },
  robots: { id: 'robots', name: 'More robots', limit: 'robots', per_unit: 1, prices: { eur_month: 2200, eur_year: 24000 } },
}

/**
 * The most robots an organization on Core or Team has by self-service, the
 * included ones counted. From the next one on it is Enterprise, by contract.
 * The cloud holds it, at the checkout and in a change; what an operator or a
 * contract sets may lie above it. Developer seats have no such number.
 */
export const SELF_SERVICE_ROBOTS_MAX = 50

export const planSupport = z.enum(['community', 'email', 'contract'])
export type PlanSupport = z.infer<typeof planSupport>

export const planCatalogueEntry = z.object({
  id: planId.meta({ description: 'The tier.' }),
  name: z.string().min(1).meta({ description: 'The tier\'s display name: Core, Team or Enterprise.' }),
  limits: planLimits.meta({ description: 'What the tier allows, without add-ons. `null` means by contract, or no limit.' }),
  features: planFeatures.meta({ description: 'What the tier unlocks.' }),
  prices: planPrices.nullable().meta({ description: 'The base fee. `null` for Enterprise: sold by contract, on request.' }),
  add_ons: z.array(addOnId).meta({ description: 'The add-ons the tier takes on top of its base fee; `[]` for none.' }),
  support: planSupport.meta({ description: 'The support that comes with the tier: by `email` on Core and Team, by `contract` on Enterprise. No tier has `community`.' }),
}).strict()
export type PlanCatalogueEntry = z.infer<typeof planCatalogueEntry>

const HOUR_MS = 3_600_000
const GB = 1_000_000_000

/**
 * The catalogue: Core 99 € a month, or 89 € a month billed yearly; Team 209 €
 * a month, or 189 € a month billed yearly; both with the add-ons on top;
 * Enterprise by contract. Prices are net.
 *
 * **Asset storage is the same in every tier**, one gigabyte per robot:
 * what a robot's meshes need depends on its CAD, not on the tier, so it is
 * no tier differentiator. An organization that needs more gets it as an
 * operator override (`planOverrides.asset_bytes_per_robot`), as goodwill
 * that no text communicates. Its way out (`limitWayOut`) is `null`.
 *
 * Live video is in milliseconds, storage in decimal bytes. Enterprise's
 * limits other than asset storage are `null` and its features `true`
 * throughout because they are set by contract, not read off this table.
 */
export const PLANS: Readonly<Record<PlanId, PlanCatalogueEntry>> = {
  core: {
    id: 'core',
    name: 'Core',
    limits: {
      seats: 3,
      robots: 5,
      apps: 2,
      app_users: 50,
      live_video_ms_per_month: 100 * HOUR_MS,
      asset_bytes_per_robot: GB,
      history_days: 30,
      collection_bytes: GB,
    },
    features: {
      app_mcp: true,
      two_factor: true,
      require_two_factor: true,
      app_oidc: false,
      hosted_logo: false,
      audit_export: true,
      deploy_tokens: false,
    },
    prices: { eur_month: 9900, eur_year: 106800 },
    add_ons: ['seats', 'robots'],
    support: 'email',
  },
  team: {
    id: 'team',
    name: 'Team',
    limits: {
      seats: 3,
      robots: 5,
      apps: 10,
      app_users: 1000,
      live_video_ms_per_month: 500 * HOUR_MS,
      asset_bytes_per_robot: GB,
      history_days: 90,
      collection_bytes: 25 * GB,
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
    prices: { eur_month: 20900, eur_year: 226800 },
    add_ons: ['seats', 'robots'],
    support: 'email',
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
      asset_bytes_per_robot: GB,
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
    add_ons: [],
    support: 'contract',
  },
}

/**
 * A tier on a self-hosted installation, as the pricing page shows it. Core
 * is the Community Edition: no licence file, no limit and no price. Team
 * needs a licence file, is billed for a year at a time, on request, and
 * includes `seats` and `robots`; the add-ons of `ADD_ONS` raise them at their
 * yearly prices. How many robots it may have is the offer's matter:
 * `SELF_SERVICE_ROBOTS_MAX` is the cloud's. Enterprise is by contract.
 */
export const selfHostedEntry = z.object({
  plan: planId.meta({ description: 'The tier.' }),
  licence: z.boolean().meta({ description: 'Whether it needs a licence file.' }),
  prices: planPrices.nullable().meta({
    description: 'Its price; `eur_month` is the figure per month the page shows, `eur_year` what a year costs. `null` by contract.',
  }),
  billed: z.enum(['never', 'yearly', 'contract']).meta({ description: '`never` for the free Community Edition, `yearly` on request, or by `contract`.' }),
  seats: limit.meta({ description: 'Developer seats included; `null` for no limit or by contract.' }),
  robots: limit.meta({ description: 'Robots included; `null` for no limit or by contract.' }),
  add_ons: z.array(addOnId).meta({ description: 'The add-ons it takes; `[]` for none.' }),
}).strict()
export type SelfHostedEntry = z.infer<typeof selfHostedEntry>

/** The self-hosted side of the pricing page: Core free, Team 100 € a month billed yearly, Enterprise by contract. */
export const SELF_HOSTED: Readonly<Record<PlanId, SelfHostedEntry>> = {
  core: { plan: 'core', licence: false, prices: { eur_month: 0, eur_year: 0 }, billed: 'never', seats: null, robots: null, add_ons: [] },
  team: {
    plan: 'team', licence: true, prices: { eur_month: 10000, eur_year: 120000 }, billed: 'yearly', seats: 3, robots: 5,
    add_ons: ['seats', 'robots'],
  },
  enterprise: { plan: 'enterprise', licence: true, prices: null, billed: 'contract', seats: null, robots: null, add_ons: [] },
}

/** Whether `plan` takes `addOns`: any add-on above zero needs a tier that sells it. */
export function addOnsAllowed(plan: PlanId, addOns: AddOnQuantities): boolean {
  return addOnId.options.every((id) => addOns[id] === 0 || PLANS[plan].add_ons.includes(id))
}

/** Whether `plan` with `addOns` stays within `SELF_SERVICE_ROBOTS_MAX`: the included robots and the added ones together. */
export function withinSelfService(plan: PaidPlanId, addOns: AddOnQuantities): boolean {
  const robots = planLimitsFor(plan, addOns).robots
  return robots === null || robots <= SELF_SERVICE_ROBOTS_MAX
}

/**
 * The limits of `plan` with `addOns` on top: the catalogue row, seats and
 * robots raised by the add-ons. Enterprise's limits stay the catalogue's
 * (`null`, by contract): the cloud puts the contract's numbers in their place.
 * Throws for an add-on the tier does not sell.
 */
export function planLimitsFor(plan: PlanId, addOns: AddOnQuantities = NO_ADD_ONS): PlanLimits {
  if (!addOnsAllowed(plan, addOns)) throw new Error(`planLimitsFor: ${plan} takes no add-ons`)
  const row = { ...PLANS[plan].limits }
  for (const id of addOnId.options) {
    const { limit: key, per_unit } = ADD_ONS[id]
    const base = row[key]
    if (base !== null) row[key] = base + addOns[id] * per_unit
  }
  return row
}

/**
 * The net price of `plan` with `addOns` for one period of `cycle`: the base
 * fee and each add-on times its quantity. `null` for Enterprise. Throws for an
 * add-on the tier does not sell.
 */
export function periodNetCents(plan: PlanId, cycle: BillingCycle, addOns: AddOnQuantities = NO_ADD_ONS): number | null {
  if (!addOnsAllowed(plan, addOns)) throw new Error(`periodNetCents: ${plan} takes no add-ons`)
  const prices = PLANS[plan].prices
  if (prices === null) return null
  const of = (p: PlanPrices) => (cycle === 'monthly' ? p.eur_month : p.eur_year)
  return addOnId.options.reduce((sum, id) => sum + of(ADD_ONS[id].prices) * addOns[id], of(prices))
}

function monthNetCents(prices: PlanPrices, cycle: BillingCycle): number {
  return cycle === 'monthly' ? prices.eur_month : prices.eur_year / 12
}

/** The net price of a tier per month, in cents: billed monthly, or a twelfth of the year. Without its add-ons. */
export function planMonthNetCents(plan: PaidPlanId, cycle: BillingCycle): number {
  return monthNetCents(PLANS[plan].prices!, cycle)
}

/** The net price of one more seat or robot per month, in cents: billed monthly, or a twelfth of the year. */
export function addOnMonthNetCents(addOn: AddOnId, cycle: BillingCycle): number {
  return monthNetCents(ADD_ONS[addOn].prices, cycle)
}

/** The cheapest tier that has the feature. */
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
 * The cheapest tier above `plan` whose catalogue limit for `key` is higher
 * than `plan`'s own (`null` counts as higher, since it means unlimited or by
 * contract); `null` when no tier above it raises the limit any further.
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
 * What the console offers an owner when a limit is reached: `add_on` at the
 * seats and robots of Core and Team, `tier` (see the tiers) at Core's other
 * limits and at every limit of the trial, `enterprise` at Team's other limits
 * and at `SELF_SERVICE_ROBOTS_MAX` robots, and `extension` (of the licence) at
 * a licensed number of seats or robots. `release_change` comes before any of
 * them while a change waits for the period's end: release it first
 * (`POST /api/billing/resume`), since it brings the smaller limit, or since
 * a tier or an add-on is refused until then. For a scheduled cancellation it
 * means taking the cancellation back. Nobody raises a limit by hand, and no
 * text says so.
 */
export const limitWayOut = z.enum(['tier', 'add_on', 'enterprise', 'extension', 'release_change'])
export type LimitWayOut = z.infer<typeof limitWayOut>

/** What `limitWayOutFor` reads off the organization, besides its tier. */
export interface LimitSituation {
  /** Whether the organization is on the trial: it takes no add-ons, so a tier is its way out of every limit. */
  trial: boolean
  /** The organization's limit for the key now, add-ons and overrides included; `null` without one. */
  max: number | null
  /** What the change that waits for the period's end does to this limit; `null` or absent without one. */
  scheduled?: 'lowers' | 'keeps' | null
}

/**
 * The way out of `key`'s limit on `plan` in the cloud, where the organization
 * stands as `situation` says.
 * `null` where nothing is offered: on Enterprise, for `history_days` (a
 * retention, never reached) and for `asset_bytes_per_robot` (the internal
 * goodwill exception of the catalogue, communicated nowhere).
 *
 * `scheduled` is what the change that waits for the period's end does to this
 * limit: `lowers` it (fewer add-ons, a move to Core), or `keeps` it.
 * A limit it lowers is lifted by releasing the change, whatever
 * else is reached; one it keeps too, where a tier or an add-on is the way out.
 * Live video is never lowered ahead: the org keeps Team's limit until Core holds.
 */
export function limitWayOutFor(plan: PlanId, key: PlanLimitKey, { trial, max, scheduled = null }: LimitSituation): LimitWayOut | null {
  if (plan === 'enterprise' || key === 'history_days' || key === 'asset_bytes_per_robot') return null
  const wayOut = unscheduledWayOut(plan, key, trial, max)
  const lowered = scheduled === 'lowers' && key !== 'live_video_ms_per_month'
  return lowered || (scheduled !== null && wayOut !== 'enterprise') ? 'release_change' : wayOut
}

function unscheduledWayOut(plan: PaidPlanId, key: PlanLimitKey, trial: boolean, max: number | null): LimitWayOut {
  if (trial) return 'tier'
  if (key === 'robots' && max !== null && max >= SELF_SERVICE_ROBOTS_MAX) return 'enterprise'
  if (key === 'seats' || key === 'robots') return 'add_on'
  return plan === 'core' ? 'tier' : 'enterprise'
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
 * the refusal at it. While a change waits for the period's end, `limit` is
 * still the one that holds now.
 */
export const limitMeter = z.object({
  key: meteredLimitKey.meta({ description: 'The limit.' }),
  used: usageCount.meta({ description: 'What the org uses now, counted the way the limit refuses against.' }),
  limit: z.number().int().positive().nullable().meta({ description: 'The org\'s effective limit; `null` for no limit or by contract.' }),
  percent: z.number().int().nonnegative().nullable().meta({ description: '`used` as a share of `limit`, rounded down; `null` without a limit.' }),
  near: z.boolean().meta({ description: `\`true\` from ${LIMIT_NEAR_PERCENT} % of the limit on: the meter turns amber.` }),
  reached: z.boolean().meta({ description: '`true` at the limit: the action that would pass it is refused `409 plan_limit`.' }),
  way_out: limitWayOut.nullable().meta({
    description:
      'What lifts the limit for an owner: `tier`, `add_on`, `enterprise` or `extension` (of the licence); `release_change` while a scheduled ' +
      'change lowers it or refuses the other way out; `null` when nothing is offered.',
  }),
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
  plan: planId.meta({ description: 'The org\'s tier; `core` on the trial.' }),
  add_ons: addOnQuantities.meta({ description: 'The add-ons the org has: both `0` on the trial and on Enterprise.' }),
  history_days: z.number().int().positive().nullable().meta({ description: 'Days of robot history and audit log kept; `null` by contract.' }),
  live_video_resets_at: isoDateTime().meta({ description: 'When this month\'s live video starts over: the next UTC calendar month.' }),
  meters: z.array(limitMeter).length(meteredLimitKey.options.length).meta({
    description: 'One meter per metered key, in the order `robots`, `app_users`, `live_video_ms_per_month`, `collection_bytes`, `seats`, `apps`.',
  }),
}).strict().superRefine((value, ctx) => {
  if (!addOnsAllowed(value.plan, value.add_ons)) ctx.addIssue({ code: 'custom', path: ['add_ons'], message: 'Only a tier that sells add-ons has them.' })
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
