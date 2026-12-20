// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import type { ErrorCode } from './errors.js'
import type { RouteMethod, RouteParam } from './routes/types.js'

/**
 * **The instance**: a server that runs for one organization, and the routes
 * only such a server answers.
 *
 * `INSTANCE_MODE` says which kind of server it is. The instance routes are
 * registered on every server whatever the mode says, so the routes a server
 * has never depend on it; outside its instance each answers `404 not_found`.
 * They are not in `ROUTES`; `INSTANCE_ROUTES` lists them.
 */

/**
 * What `INSTANCE_MODE` may say. `multi_tenant`, the default, serves any
 * number of organizations. `single_org` serves exactly one: the first
 * registration founds it, and every later sign-up is a request its owners
 * decide.
 */
export const INSTANCE_MODES = ['multi_tenant', 'single_org'] as const
export const instanceMode = z.enum(INSTANCE_MODES)
export type InstanceMode = z.infer<typeof instanceMode>

const count = z.number().int().nonnegative()

/**
 * The installation's six counts: seats with open invitations, robots, apps,
 * app users with open invitations, this UTC month's live video and the
 * largest asset use of a robot. Retention is a policy, not a count.
 */
export const instanceCounters = z.object({
  robots: count, seats: count, apps: count, app_users: count,
  live_video_ms_per_month: count, asset_bytes_per_robot: count,
}).strict()
export type InstanceCounters = z.infer<typeof instanceCounters>

/**
 * One sample of the counts, or `unavailable` when they could not be counted.
 * A failed count is never reported as zero.
 */
export const instanceUsage = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), values: instanceCounters,
    sampled_at: z.iso.datetime(), period_start: z.iso.date() }).strict()
    .refine(value => value.period_start === `${value.sampled_at.slice(0, 7)}-01`, 'Expected the sample UTC month start'),
  z.object({ status: z.literal('unavailable'), values: z.null(), sampled_at: z.null(), period_start: z.null() }).strict(),
])
export type InstanceUsage = z.infer<typeof instanceUsage>

/**
 * `GET /api/instance`, answered only to a member of the instance's
 * organization. A `multi_tenant` server answers `404`, and so does an
 * instance to a member of another organization; that `404` is how the console
 * tells it is not on an instance. Unknown top-level fields are ignored.
 */
export const instanceResponse = z.object({
  mode: instanceMode,
  org_id: z.uuid(),
  /** `true`: a sign-up becomes a request an owner decides; `false`: only an invitation lets anyone in. */
  registration_open: z.boolean(),
  /** The server's release version; null on a local build. */
  version: z.string().min(1).nullable(),
  /** Absent from an older server. `unavailable` when the counts failed, never zero. */
  usage: instanceUsage.optional(),
})
export type InstanceResponse = z.infer<typeof instanceResponse>

/**
 * `PUT /api/instance/registration`, Owner only: sets `registration_open`.
 * Strict: a key the server does not know is `400 validation_error`.
 */
export const putInstanceRegistrationRequest = z.object({ open: z.boolean() }).strict()
export type PutInstanceRegistrationRequest = z.infer<typeof putInstanceRegistrationRequest>

/** The tiers an approval can grant: the values of `orgAdminTier`. */
export const INSTANCE_TIERS = ['owner', 'developer'] as const
export const instanceTier = z.enum(INSTANCE_TIERS)
export type InstanceTier = z.infer<typeof instanceTier>

/**
 * A request waits as `pending` until an owner decides it. `approved` created
 * an account. `rejected` did not: an owner rejected it, or the address had an
 * account by the time an owner approved it.
 */
export const REGISTRATION_REQUEST_STATES = ['pending', 'approved', 'rejected'] as const
export const registrationRequestState = z.enum(REGISTRATION_REQUEST_STATES)
export type RegistrationRequestState = z.infer<typeof registrationRequestState>

/** How many requests may wait at once. A sign-up that would add one more is refused until an owner decides one. */
export const REGISTRATION_REQUESTS_MAX_PENDING = 50

/**
 * One registration request: a sign-up, confirmed with its code, from an
 * address without an account, while the instance's organization exists and
 * registration is open.
 */
export const registrationRequest = z.object({
  id: z.uuid(),
  email: z.string().min(1),
  state: registrationRequestState,
  created_at: z.iso.datetime(),
  decided_at: z.iso.datetime().nullable(),
  /** The user id of the owner who decided. */
  decided_by: z.uuid().nullable(),
  /** Set on approval only. */
  tier: instanceTier.nullable(),
  /** The account the approval created. */
  user_id: z.uuid().nullable(),
})
export type RegistrationRequest = z.infer<typeof registrationRequest>

/** `GET /api/instance/registration-requests`: the pending requests, oldest first. */
export const registrationRequestListResponse = z.object({ requests: z.array(registrationRequest) })
export type RegistrationRequestListResponse = z.infer<typeof registrationRequestListResponse>

/** `POST /api/instance/registration-requests/:id/approve`, Owner only: the tier the new account gets. Strict. */
export const approveRegistrationRequestRequest = z.object({ tier: instanceTier }).strict()
export type ApproveRegistrationRequestRequest = z.infer<typeof approveRegistrationRequestRequest>

/** The account an approval created. */
export const approvedRegistrationUser = z.object({ id: z.uuid(), email: z.string().min(1), tier: instanceTier })
export type ApprovedRegistrationUser = z.infer<typeof approvedRegistrationUser>

/** What an approval answers: the request, now `approved`, and the account it created. */
export const approveRegistrationRequestResponse = z.object({ request: registrationRequest, user: approvedRegistrationUser })
export type ApproveRegistrationRequestResponse = z.infer<typeof approveRegistrationRequestResponse>

/** How a server guards an instance route: the developer guard, as on the public routes that say `developer`. */
export type InstanceRouteAuth = 'developer'

/**
 * One instance route: the fields of `RouteEntry`, without `section` and
 * `audience`, which place a route in the API reference, where no instance
 * route appears, and without `contentType`, since none answers bytes.
 */
export interface InstanceRouteEntry {
  /** No MCP tool calls it. */
  readonly mcp?: 'deliberately_absent'
  readonly method: RouteMethod
  /** The display path with `:name` params and no inline regex. */
  readonly path: string
  /** One sentence ending in a full stop. */
  readonly summary: string
  readonly auth: InstanceRouteAuth
  /** A rate limiter is registered as an anonymous preHandler. */
  readonly rateLimited: boolean
  /** The handler also requires the access level Owner of a developer. */
  readonly ownerTier: boolean
  /** The success status the handler answers with. */
  readonly status: number
  readonly params: readonly RouteParam[]
  readonly query: z.ZodType | null
  readonly request: z.ZodType | null
  /** The handler accepts a missing body. Absent means a body is required. */
  readonly requestOptional?: true
  readonly response: z.ZodType | null
  readonly errors: readonly ErrorCode[]
  readonly transport: 'http' | 'websocket'
  /** Markdown; the place for what the schema cannot say. */
  readonly notes?: string
}

/** The path prefix of the instance routes. */
export const INSTANCE_PATH_PREFIXES = ['/api/instance'] as const

/**
 * Whether a route path is an instance path: a prefix, or below one by a whole
 * segment. `/api/instance` and `/api/instance/…` are; `/api/instances` is not.
 */
export function isInstancePath(path: string): boolean {
  return INSTANCE_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

/** The three refusals every `developer` route inherits from its guard. */
const DEVELOPER_GUARD = ['unauthorized', 'token_expired', 'token_revoked'] as const satisfies readonly ErrorCode[]

/** What every instance route answers outside its instance. */
const outsideNotes = 'Once the developer guard has passed, a multi-tenant cloud, and an instance to a member of any other ' +
  'organization, answers `404 not_found` with exactly the body an unknown route gets. '
const decidedNotes = 'A request already decided answers `409 target_state_conflict` naming the field `state`; an unknown id, or ' +
  "another organization's request, `404 not_found`. "

/** The instance and its registration. */
export const INSTANCE_ROUTES: readonly InstanceRouteEntry[] = [
  {
    method: 'GET', path: '/api/instance',
    summary: "Reads the instance: its mode, its organization, whether registration is open and the cloud's version.",
    auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: instanceResponse,
    errors: [...DEVELOPER_GUARD, 'not_found'], transport: 'http',
    notes: outsideNotes +
      'That `404` is how the console tells it is not on an instance. Any member of the instance\'s organization may read this, ' +
      'developer or Owner.',
  },
  {
    method: 'PUT', path: '/api/instance/registration',
    summary: 'Opens or closes public registration on the instance.',
    auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: putInstanceRegistrationRequest, response: instanceResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'not_found'], transport: 'http',
    notes: outsideNotes +
      'Needs the access level Owner, checked before the body is looked at: a developer of the instance\'s organization gets `403 tier_required` ' +
      'whatever they sent. Answers the instance, as `GET /api/instance` does. Open, a sign-up from an address without an account ' +
      'becomes a registration request an Owner decides; closed, the sign-in page offers no sign-up, and a newcomer can join only ' +
      'by invitation. Setting the value already held writes nothing and records no audit event; a change is audited as ' +
      '`org.registration_changed`. ',
  },
  {
    method: 'GET', path: '/api/instance/registration-requests',
    summary: "Lists the registration requests waiting for an Owner's decision.",
    auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: registrationRequestListResponse,
    errors: [...DEVELOPER_GUARD, 'not_found'], transport: 'http',
    notes: outsideNotes +
      'Pending requests only, oldest first, at most `REGISTRATION_REQUESTS_MAX_PENDING`: while that many wait, a sign-up that ' +
      'would add a request is refused (`403 signup_closed`). Any member of the organization may read the list, as with the ' +
      'pending team invitations of `GET /api/org/invitations`; deciding is Owner-only.',
  },
  {
    method: 'POST', path: '/api/instance/registration-requests/:id/approve',
    summary: 'Approves a registration request, creating the account it asked for with the access level given.',
    auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: "The registration request's uuid, as listed by `GET /api/instance/registration-requests`." }],
    query: null, request: approveRegistrationRequestRequest, response: approveRegistrationRequestResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'validation_error', 'not_found', 'plan_limit', 'target_state_conflict', 'email_taken'],
    transport: 'http',
    notes: outsideNotes +
      'Needs the access level Owner, checked before the id and the body are looked at. ' + decidedNotes +
      'Only a pending request reaches the seat check: the new member takes a seat, and with none left the answer is ' +
      '`409 plan_limit` and nothing is created. If the address got an account since it asked, the request is closed as rejected ' +
      '(audited as `org.registration_rejected`) and the answer is `409 email_taken`. On success, any pending team invitation to ' +
      'the same address is expired, so the new member does not count twice against the seats; the requester gets one mail ' +
      'saying they can sign in; the approval is audited as `org.registration_approved`.',
  },
  {
    method: 'DELETE', path: '/api/instance/registration-requests/:id',
    summary: 'Rejects a pending registration request.',
    auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [{ name: 'id', description: "The registration request's uuid, as listed by `GET /api/instance/registration-requests`." }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'target_state_conflict'], transport: 'http',
    notes: outsideNotes +
      'Needs the access level Owner, checked before the id is looked at. ' + decidedNotes +
      'The request is kept, as `rejected`, and leaves the list; audited as `org.registration_rejected`. **No mail**: a rejection ' +
      'must not confirm that an address asked. The address may ask again 24 hours after the rejection; a sign-up from it before ' +
      'then is answered as if it were recorded, and nothing is recorded.',
  },
]
