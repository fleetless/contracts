// SPDX-License-Identifier: Apache-2.0
/** The manifest's org rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import { auditListResponse, auditQuery } from '../audit.js'
import { feedbackRequest, feedbackResponse } from '../feedback.js'
import { createOrgRoleRequest, orgRole, orgRoleListResponse, patchOrgRoleRequest, putRoleDefaultsRequest, roleDefaultsResponse } from '../org-roles.js'
import { controllerRegisterOrgResponse, controllerRegisterWrite } from '../controller-register.js'
import { createDeployTokenRequest, createDeployTokenResponse, deployToken, deployTokenListResponse, updateDeployTokenRequest } from '../deploy-tokens.js'
import { jobRunListResponse, jobRunQuery, jobRunSummary, jobRunSummaryQuery } from '../jobs.js'
import { legalAcceptanceListQuery, legalAcceptanceListResponse } from '../legal-acceptances.js'
import {
  legalOfferListQuery,
  legalOfferListResponse,
  legalOfferDisplayRequest,
  legalOfferDisplayResponse,
  legalOfferDecisionRequest,
  legalOfferDecisionLookupQuery,
  legalOfferDecisionResult,
} from '../legal-offers.js'
import {
  adminPlanChangeRequest,
  limitsResponse,
  orgPlan,
  planChangeRequest,
  planChangePrepareRequest,
  planChangeDecisionLookupQuery,
  planChangeDecisionStatusResponse,
} from '../plans.js'
import { planChangePrepareResponse } from '../billing.js'
import {
  academicApplicationRequest,
  academicChoiceRequest,
  academicCodeRequest,
  academicCodeResponse,
  academicEndRequest,
  academicExtendRequest,
  academicView,
} from '../academic.js'
import { orgHealthQuery, orgLatencyQuery, orgLatencyResponse, orgQuotaUsage, orgUsageQuery, orgUsageResponse, resourceHealthListResponse } from '../rest.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD, DEPLOY_TOKEN_ID, BILLING_OFF, STRIPE } from './shared.js'

export const orgRoutes: readonly RouteEntry[] = [
  /* ---------------------------------------------------------------- org */
  {
    method: 'GET', path: '/api/org/legal/offers', section: 'org',
    summary: 'Lists Terms and price notices for the authenticated organization.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: legalOfferListQuery, request: null, response: legalOfferListResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'legal_offer_unavailable'], transport: 'http',
    notes: 'Cache-Control: no-store. Any authenticated org member may read notices; support is read-only. No proof or decision rights are returned. ' +
      'Newest first; default limit 50, maximum 100, canonical decimal strings only. Cursor is canonical unpadded base64url of UTF-8 JSON ' +
      '{v:1,created_at:UTC,id:UUID} in that key order, scoped by Cloud to the active org. Terms notices expose the published deadline and developer access state for Basic and paid orgs. ' +
      'The authenticated offer read stays reachable for a Terms-suspended org so an Owner can recover the acceptance path.',
  },
  {
    method: 'POST', path: '/api/org/legal/offers/:id/display', section: 'org',
    summary: 'Issues an Owner-bound Terms or price decision display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The organization-scoped offer UUID.' }],
    query: null, request: legalOfferDisplayRequest, response: legalOfferDisplayResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'not_found', 'target_state_conflict', 'legal_offer_unavailable'], transport: 'http',
    notes: 'Cache-Control: no-store. Real Owner only; support and synthetic identities cannot receive a proof. Display alone makes no decision. ' +
      'Cloud stores the complete snapshot and a hash of the 32-byte proof for at most ten minutes, bound to Owner, org, offer revision and operation key. ' +
      'Terms-suspended Owners can still read the offer and create an accept-only proof. Pending displays permit decline before the deadline; ' +
      'at or after the deadline decline_label is null and the changed consequence requires a fresh proof. Both Basic and paid Terms offers use their published deadline. ' +
      'An expired proof, withdrawn or changed offer requires a fresh display; the deadline alone never expires Terms acceptance. ' +
      'Unknown/foreign offers return 404. target_state_conflict uses legalOfferConflictDetails.',
  },
  {
    method: 'POST', path: '/api/org/legal/offers/:id/decisions', section: 'org',
    summary: 'Records an explicit Owner acceptance or decline of a served offer.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The offer UUID bound to the served display.' }],
    query: null, request: legalOfferDecisionRequest, response: legalOfferDecisionResult,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'not_found', 'target_state_conflict', 'legal_offer_unavailable'], transport: 'http',
    notes: 'Cache-Control: no-store. Real Owner only; support and synthetic identities cannot decide. Cloud atomically checks the actor/org/offer/revision, wording, ' +
      'legal references, selection, prices, boundaries and expiry before consuming the proof and recording the decision. Changed-body/key replays and stale proofs conflict without mutation. ' +
      'An exact same-key retry recovers the original response even after proof expiry. Declines stay out of the acceptance list. ' +
      'Terms decline and silence share the same published deadline; neither causes contract termination. Acceptance remains available after decline ' +
      'or Terms suspension, takes effect at decision time, clears only the Terms restriction and causes no contract termination or deletion. ' +
      'At or after the deadline decline is unavailable, including with an old pending proof. Price decline causes no suspension; ' +
      'price acceptance at or after the offered boundary starts at the next full boundary. ' +
      'target_state_conflict uses legalOfferConflictDetails; unavailable/not_found/tier_required/support_forbidden omit details.',
  },
  {
    method: 'GET', path: '/api/org/legal/offers/:id/decisions', section: 'org',
    summary: 'Recovers the original offer decision by operation key.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The offer UUID of the original decision.' }],
    query: legalOfferDecisionLookupQuery, request: null, response: legalOfferDecisionResult,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'not_found', 'legal_offer_unavailable'], transport: 'http',
    notes: 'Cache-Control: no-store. Real Owner only; support and synthetic identities are refused. Match the original Owner, org, offer and operation key; ' +
      'unknown/foreign keys return 404 without disclosure. Return the exact original decision arm, including a decline before later acceptance. ' +
      'Use this lookup after a lost response before asking for another display. It remains reachable for a Terms-suspended org. No proof is returned.',
  },
  {
    method: 'GET', path: '/api/org/legal/acceptances', section: 'org',
    summary: "Lists the calling organization's accepted legal document versions, newest first.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: legalAcceptanceListQuery, request: null, response: legalAcceptanceListResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error'], transport: 'http',
    notes: 'A real Owner reads only the authenticated organization; Developer and support sessions cannot read it. ' +
      'Rows carry stored Terms and applicable DPA references, never the current versions substituted for history. ' +
      'Accepted amendments and price offers use amendment and price_offer; declines appear only in the separate offer decision history. ' +
      'The Fleetless Academic Conditions, accepted with an application\'s code, use academic. ' +
      'The default page limit is 50, maximum 100. The opaque cursor is unpadded base64url of UTF-8 JSON ' +
      '`[accepted_at,id]`, with a six-digit UTC timestamp and lowercase UUID; Cloud rejects noncanonical tokens. ' +
      'Follow `next_cursor` until null. Equal timestamps sort by id descending; a new acceptance cannot displace older rows.',
  },
  {
    method: 'GET', path: '/api/org/controller-register', section: 'org',
    summary: "Reads the calling owner's customer-confirmed controller register details.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: controllerRegisterOrgResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required'], transport: 'http',
    notes: 'The authenticated org is the only source. Members and support sessions receive no register data. ' +
      'A missing detail record is null. Billing data never populates this response. Access is audited.',
  },
  {
    method: 'PUT', path: '/api/org/controller-register', section: 'org',
    summary: "Replaces the calling owner's confirmed controller register details.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: controllerRegisterWrite, response: controllerRegisterOrgResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error'], transport: 'http',
    notes: 'The authenticated org is the only target. Null contacts explicitly clear earlier values. ' +
      'The write is atomic and audited; billing data is never an implicit source. Support sessions cannot write.',
  },
  {
    method: 'GET', path: '/api/org/deploy-tokens', section: 'org',
    summary: "Lists the organization's deploy tokens as metadata, never a value or a hash.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: deployTokenListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'Every developer of the organization reads the list; only an Owner makes, renames, rotates or revokes a token. Revoked tokens stay ' +
      'listed for 90 days with `revoked_reason`: `owner`, or `plan` when the organization moved to a plan without deploy tokens.',
  },
  {
    method: 'POST', path: '/api/org/deploy-tokens', section: 'org',
    summary: 'Makes a deploy token for the robots it names and returns the raw value once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 201,
    params: [], query: null, request: createDeployTokenRequest, response: createDeployTokenResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'plan_required', 'validation_error', 'not_found', 'deploy_token_limit_reached', 'deploy_token_name_taken'], transport: 'http',
    notes:
      'A token reads, saves, validates and publishes the configuration of its robots, and nothing else. `token` is the only moment the ' +
      'value exists outside the caller\'s hands: it is never listed, never logged and never in the audit. Expiry is required: ' +
      '`expires_in_days` or `expires_at`, at most 365 days, 90 when the body names neither. A robot of another organization is `404 ' +
      'not_found`. At most 20 live tokens: the 21st is `409 deploy_token_limit_reached` with `{ limit, count }`. Pro and Enterprise; Basic ' +
      'and Plus `403 plan_required`.',
  },
  {
    method: 'PATCH', path: '/api/org/deploy-tokens/:id', section: 'org',
    summary: "Renames a deploy token or replaces its list of robots.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [DEPLOY_TOKEN_ID], query: null, request: updateDeployTokenRequest, response: deployToken,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'invalid_uuid', 'validation_error', 'not_found', 'deploy_token_name_taken'], transport: 'http',
    notes: 'The value stays the same. A robot removed from the list is unreachable for the token from the next request on.',
  },
  {
    method: 'POST', path: '/api/org/deploy-tokens/:id/rotate', section: 'org',
    summary: "Replaces a deploy token's value in place and returns the new one once.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [DEPLOY_TOKEN_ID], query: null, request: null, response: createDeployTokenResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'plan_required', 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The old value stops working at once, and a new expiry period of the same length starts. An expired token may be rotated; a ' +
      'revoked one may not. Pro and Enterprise; Basic and Plus `403 plan_required`.',
  },
  {
    method: 'DELETE', path: '/api/org/deploy-tokens/:id', section: 'org',
    summary: 'Revokes a deploy token.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [DEPLOY_TOKEN_ID], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'The token stops working at once. Its row stays, so the history and the audit keep its name; the list shows it for 90 days.',
  },
  {
    method: 'GET', path: '/api/org/roles', section: 'org',
    summary: "Lists the organization's roles with how much depends on each, and the keys that are written somewhere but are no role.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: orgRoleListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'Roles belong to the organization and are shared by all its apps; console members hold none and are never filtered by them. Each role ' +
      'carries the number of app users that hold it, of invitations that carry it, of apps that use it as their default and of places in ' +
      'documents that name it. `dangling` lists the keys that are written somewhere and are no role, each with every place that writes it, ' +
      'so a deleted or misspelled key can be found. None of this is an error: a key that names no role grants nothing and is reported here.',
  },
  {
    method: 'POST', path: '/api/org/roles', section: 'org',
    summary: 'Creates an organization role.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createOrgRoleRequest, response: orgRole,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'role_cycle', 'role_key_taken'], transport: 'http',
    notes:
      'An organization holds at most 50 roles; the next one is `400 validation_error`. A key in `inherits` that names no role is accepted and ' +
      'warns: inheritance through it grants nothing until a role with that key exists. A role that would inherit from itself, as `inherits` ' +
      'naming its own key does, is `400 role_cycle`. A key that another role has is `409 role_key_taken`.',
  },
  {
    method: 'PATCH', path: '/api/org/roles/:key', section: 'org',
    summary: "Changes a role's name, its parents or its key.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'key', description: "The role's key, as listed by `GET /api/org/roles`; a key that names no role answers `404`." }],
    query: null, request: patchOrgRoleRequest, response: orgRole,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'not_found', 'role_cycle', 'role_key_taken', 'confirmation_required', 'rate_limited'],
    transport: 'http',
    notes:
      'A field that is left out stays as it is; `inherits` replaces the whole list. A change to `inherits` that would lead back to the role is ' +
      '`400 role_cycle`, with the loop in `details`. \n\n**Renaming the key is one call or two.** Without `update_references`, the rename is ' +
      'accepted at once; everything that still names the old key, in documents, assignments, invitations, default roles, other roles and ' +
      'organization defaults, keeps it and turns into a warning. With `update_references: true` and no `confirm`, a rename that has places to ' +
      'rewrite changes nothing and answers `409 confirmation_required` whose `details` is a `roleRenamePreview`: every place that would be ' +
      'rewritten, the document it is in, the version a published document would get, and a `confirm` token. A rename with no place to ' +
      'rewrite applies at once and needs no token. The second call repeats the same body with ' +
      '`confirm` set to that token and rewrites all of it in one transaction. Assignments and role rows change directly; each affected ' +
      'published `fleetless.yaml` and each app\'s published collections schema get a new version that differs only in the key, and an ' +
      'existing draft of either is updated the same way. If the ' +
      'places changed between the two calls, the token is stale and the second call answers a new preview instead of applying. A rename ' +
      'that has to rewrite the collections schema of an app whose collections are busy with a publish, a restore or a purge waits up to two ' +
      'seconds for it, then answers `429 rate_limited` with `retry_after_ms` and changes nothing; repeat the call. A schema whose text cannot ' +
      'be rewritten without losing it, because an access rule is an alias for instance, refuses the rename with `400 validation_error` ' +
      'naming `update_references` and changes nothing; rename the role without `update_references` and edit that schema by hand. A new key ' +
      'that another role has is `409 role_key_taken`.',
  },
  {
    method: 'DELETE', path: '/api/org/roles/:key', section: 'org',
    summary: 'Deletes a role at once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'key', description: "The role's key, as listed by `GET /api/org/roles`; a key that names no role answers `404`." }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'not_found'], transport: 'http',
    notes:
      'Nothing is moved and nothing is refused for what depends on the role. App users that hold it keep their account and can sign in, with ' +
      'no rights from the role; everything that names the key turns into a warning and is listed under `dangling` of `GET /api/org/roles`. ' +
      'Live subscriptions that relied on the role are re-checked at once. Creating a role with the same key later makes the places that ' +
      'name it count again.',
  },
  {
    method: 'GET', path: '/api/org/roles/defaults', section: 'org',
    summary: "Reads the organization's default roles for each kind of access.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: roleDefaultsResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'Every kind of access is present; an empty list means nobody holds it, not even the most senior role. A default applies where a robot\'s ' +
      'published `fleetless.yaml` names no role for the thing asked about. A new organization starts with `observe` for `read` and `assets`, ' +
      'and `operate` for `invoke`, `publish` and `job_history`.',
  },
  {
    method: 'PUT', path: '/api/org/roles/defaults', section: 'org',
    summary: "Changes the organization's default roles for the named kinds of access.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: putRoleDefaultsRequest, response: roleDefaultsResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'Despite the verb, kinds that are not named keep their default; `null` or `[]` sets a kind to nobody. A key that names no role is ' +
      'accepted and warns, and grants nothing. Answers all the defaults as they stand afterwards. A default that narrows who holds a kind ' +
      're-checks the live subscriptions it affects.',
  },
  {
    method: 'GET', path: '/api/audit', section: 'org',
    summary: "Reads the org's audit log, newest first, cursor-paged over the durable sequence number.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: auditQuery, request: null, response: auditListResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      '`action` and `action_prefix` are mutually exclusive, a cross-field rule no JSON Schema can express: this route is where it is ' +
      'enforced. An event\'s `details` come back exactly as the call site wrote them, with one exception: a cancellation reason the owner ' +
      'typed (`billing.canceled`, `details.reason`) is withheld, and only Fleetless reads it.',
  },
  {
    method: 'GET', path: '/api/audit/export', section: 'org',
    summary: 'Downloads every audit event matching the same filters as a CSV attachment.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: auditQuery, request: null, response: null, contentType: 'text/csv',
    errors: [...DEVELOPER_GUARD, 'plan_required', 'validation_error'], transport: 'http',
    notes:
      'Answers `text/csv; charset=utf-8` with a `Content-Disposition` attachment, not JSON — so it has no response schema. `AUDIT_CSV_COLUMNS` names the ' +
      'columns and their order. Takes the same filters as `GET /api/audit` but refuses `before_seq` and `limit` with `400 validation_error`: ' +
      'an export is not a page, it is everything the filter matches up to a fixed row ceiling. `403 plan_required` (`planRequiredDetails`, feature `audit_export`) below Pro.',
  },
]

export const orgFleetRoutes: readonly RouteEntry[] = [
  /* ------------------------------------------------ org (quotas and fleet reads) */
  {
    method: 'GET', path: '/api/org/quotas', section: 'org',
    summary: "Reports every quota's limit next to what the org is currently using.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: orgQuotaUsage,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'Every dial is read at the moment of the call and nothing is cached, so an exhausted quota is self-evident from this one answer rather ' +
      'than something a developer needs audit access to discover. `max_end_users` counts app users only — an org admin is not an app user, and ' +
      'counting the whole pool would report the Owner an org has by construction as consumption. It is summed **across the org\'s apps**, ' +
      'because the same address in two apps is two accounts, and that sum is the number the four routes that create an app user refuse ' +
      '`409 quota_exceeded` against: `POST /api/apps/:id/users`, `POST /api/client/register`, `POST /api/client/invitations/accept`, and a ' +
      'federated sign-in that would create an account, which carries `quota_exceeded` back to the app as its error redirect. A gauge nothing ' +
      'enforces is a number that reads as a limit and is not one. \n\n' +
      '`collection_bytes` is the plan limit of the same name, `null` when the plan leaves it to the contract, and its usage counts the ' +
      '**current** records of all the org\'s apps; a write or an import that would add data past it is refused `409 plan_limit` naming ' +
      'the key, and reads continue. The plan\'s meters with their 80 % flag and way out are `GET /api/limits`. `collection_history_bytes` is the size of the history and only informs: nothing ' +
      'is refused against it. A usage figure the cloud does not measure is absent, never `0`.',
  },
  {
    method: 'GET', path: '/api/org/health', section: 'org',
    summary: 'Reports the health of every camera and streaming resource across the org.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: orgHealthQuery, request: null, response: resourceHealthListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '`?robot_id=` narrows it to one robot; omitted, the answer is the whole org. Org-wide rather than per-robot because ' +
      'the console shows health on the robot list too, and a per-robot path would make that N requests to render one screen. This is the ' +
      'snapshot half of the channel; the live half is the `/realtime` socket.',
  },
  {
    method: 'GET', path: '/api/org/jobs', section: 'org',
    summary: 'Reads durable job-run history across the org, newest first, cursor-paged.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: jobRunQuery, request: null, response: jobRunListResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'Developer-only, and that is a property of the scope: a run row names the actor who invoked it, so a client-facing version would tell ' +
      'one end user which others have been driving the machine. Page until the cursor is null, not until a page looks short. A malformed ' +
      '`robot_id` is refused by the query schema as a `validation_error`; an unknown but well-formed one is an empty list, never a `404` — it ' +
      'is a filter.',
  },
  {
    method: 'GET', path: '/api/org/jobs/summary', section: 'org',
    summary: 'Counts the running, started and failed job runs since a moment the caller names.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: jobRunSummaryQuery, request: null, response: jobRunSummary,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      '`since_ms` is required and has no default: which day "today" is, only the browser knows, and a cloud that chose its own boundary would ' +
      'show a developer in another timezone a number they cannot reproduce. The window is echoed back so a rendered tile can say what it is ' +
      'describing.',
  },
  {
    method: 'GET', path: '/api/org/latency', section: 'org',
    summary: 'Reads one-minute bridge latency buckets per robot over a window the caller names.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: orgLatencyQuery, request: null, response: orgLatencyResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'Both bounds are required: the table holds a bucket per robot per minute, so "everything" is thousands of rows per robot and a default ' +
      'window would be a query size chosen by whoever forgot to pass one. `from_ms < to_ms` is a cross-field rule the published JSON Schema ' +
      'cannot express, so this route is the only place it is enforced. `truncated` costs whole robots off the end of the id order, not the ' +
      'tail of every series — narrow the window or name a `robot_id`.',
  },
  {
    method: 'GET', path: '/api/org/usage', section: 'org',
    summary: 'Reads what the org consumed per day, per app and per metric.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: orgUsageQuery, request: null, response: orgUsageResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'A window longer than `USAGE_WINDOW_MAX_DAYS` is refused naming the field, not silently capped: a caller who asked for more than the ' +
      'platform will answer is owed a refusal, not a shorter answer they will mistake for the whole picture. `from_day <= to_day` is a ' +
      'cross-field rule no JSON Schema can express and is enforced here. The window is echoed back.',
  },
  {
    method: 'POST', path: '/api/feedback', section: 'org',
    summary: 'Sends a message from a developer to the people who build Fleetless.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: false, status: 202,
    params: [], query: null, request: feedbackRequest, response: feedbackResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'rate_limited'], transport: 'http',
    notes:
      'The message is stored before any mail is tried, so `202` means it is kept whatever `mail` says: `sent`, `failed`, or ' +
      '`not_configured` when this cloud has no feedback address. At most 10 messages per developer per hour; the 11th answers ' +
      '`429 rate_limited` with `retry_after_ms`. Replies come by mail, to the sender\'s address.',
  },
]

export const orgPlanRoutes: readonly RouteEntry[] = [
  /* ----------------------------------------------------------- org (plan) */
  {
    method: 'GET', path: '/api/org/plan', section: 'org',
    summary: "Reads the org's plan: its robots paid for, limits, usage, features and any change already queued.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: orgPlan,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      "The one read every feature gate and upgrade prompt draws from — nothing else computes `limits` on its own. `limits` is already the " +
      'effective ceiling: the plan\'s at `robots_paid`, with the operator\'s asset storage override in its place. `usage` is counted ' +
      'fresh on every call, never cached. `billing_status` and `cycle` mirror the Stripe subscription as the webhook last wrote it. ' +
      '`switch` is present only for an organization still on the beta.',
  },
  {
    method: 'GET', path: '/api/limits', section: 'org',
    summary: "Reads each limit of the org's plan with its usage, the 80 % flag and the way out.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: limitsResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'One meter per limit the usage card shows (robots, app users, live video, collection storage, developer seats, ' +
      'apps), counted fresh. A meter is `near` from 80 % (`limitState`) and names its `way_out` for owners: `add_robot` for the robots ' +
      'only, `upgrade_pro` on Basic and Plus, `enterprise` on Pro (`limitWayOutFor`). `by_app` splits collection storage by app. Owners ' +
      'and developers read the same answer; nothing here requests or raises a limit.',
  },
  {
    method: 'POST', path: '/api/org/plan/change/prepare', section: 'org',
    summary: 'Prepares a move to Basic and its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: planChangePrepareRequest, response: planChangePrepareResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'plan_limit', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF], transport: 'http',
    notes:
      'Owner only, and **Basic only**: a locked org that keeps Basic, or a beta org\'s choice before the switch; the display is ' +
      '`keep_basic`. Locked for `payment`: the open invoice is voided and the subscription cancelled now. Locked for `plan_ended` (the ' +
      'plan ended, by cancellation or at the VAT ID deadline, without a stored choice while the org uses more than Basic allows): the ' +
      'org is already on Basic with no invoice open, and the choice of what stays lifts the lock. Locked `plan_ended` by a Fleetless ' +
      'Academic end: the org is on Pro at its robots without a subscription; the choice moves it to Basic and lifts the lock. A paying org cancels through `POST /api/billing/cancel` ' +
      'and changes plans through `POST /api/billing/plan`; here it answers `409 target_state_conflict` with rule `not_locked`. ' +
      'Persists a prepared change and a short-lived display without changing the plan. A same-key, same-input retry while ' +
      'undecided returns the same `change_id` with a fresh display. A synthetic organization answers `403 forbidden`, a support ' +
      'session `403 support_forbidden`. A target other than Basic answers `403 plan_purchase_closed` while paid plans are closed for ' +
      'the org, before the body is checked. `503 billing_unavailable` when the display cannot be stored durably. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'PUT', path: '/api/org/plan/change', section: 'org',
    summary: 'Confirms a prepared move to Basic with its C.4 proof.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: planChangeRequest, response: orgPlan,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'not_found', 'plan_limit', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE], transport: 'http',
    notes:
      'Owner tier, Basic only: requires the prepare\'s `confirmation_proof` and the same `operation_key` and `keep`. A locked org lands ' +
      'on Basic at once: the Stripe subscription is cancelled now, its open invoice voided, and everything of a kind not named in ' +
      '`keep` is deleted. Locked `plan_ended` by a Fleetless Academic end: the org is on Pro at its robots without a subscription; ' +
      'the choice moves it to Basic and lifts the lock. A beta org\'s choice takes effect at the switch date. An owner is never named in `keep` and always stays, ' +
      'but counts against Basic\'s `seats`; `409 plan_limit` names whichever limit `keep` still exceeds. `cancellation_reason` (at ' +
      'most 500 characters) is idempotency metadata, not evidence. An exact replay returns the original result; a changed reason with ' +
      'the same key conflicts before effect. A synthetic organization answers `403 forbidden`, a support session `403 ' +
      'support_forbidden`. `404 not_found` when no prepared change has the `change_id`. A target other than Basic answers `403 ' +
      'plan_purchase_closed` while paid plans are closed, as the prepare does. `503 billing_unavailable` when the decision cannot be ' +
      'verified durably, or while an accepted locked choice is still being applied: retry the same decision. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'GET', path: '/api/org/plan/change/decisions', section: 'org',
    summary: 'Looks up the prepared or accepted owner plan decision by operation key.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: planChangeDecisionLookupQuery, request: null, response: planChangeDecisionStatusResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'not_found'], transport: 'http',
    notes: 'Scope the operation key to the authenticated real Owner and organization. An unknown or foreign key returns 404 without disclosure. Prepared returns only change_id; accepted returns the stored original orgPlan result. No proof is returned. Console checks this before asking for a fresh display after a lost final response. ' +
      'A synthetic organization answers `403 forbidden`, a support session `403 support_forbidden`.',
  },
  {
    method: 'DELETE', path: '/api/org/plan/change', section: 'org',
    summary: 'Withdraws a plan change that was queued but has not taken effect yet.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'Owner tier: withdraws a beta org\'s choice before the switch. `404 not_found` when the org has no `pending_change` to withdraw. A ' +
      'cancellation at the period\'s end (`reason: cancel`) is withdrawn with `POST /api/billing/resume` instead, and here answers ' +
      '`409 target_state_conflict` with rule `cancel_scheduled`. The choice of what stays that a move from Pro to Plus stored ' +
      '(`reason: downgrade`) answers `409 target_state_conflict` with rule `downgrade_scheduled`: the way back to Pro is ' +
      '`POST /api/billing/plan` once the move to Plus has landed (while the choice is pending, the plan routes answer ' +
      '`one_change_at_a_time`). That is the Stripe-era choice, with `effective_at` `null`; a dated `downgrade` stored before ' +
      'Stripe is withdrawn here as before while it is neither due nor partly applied; one that is due or partly applied is being ' +
      'applied and answers `409 ' +
      'target_state_conflict` with rule `downgrade_scheduled`. The org stays on its current plan, unchanged, as if the choice had never ' +
      'been made; an Owner who wants a different one prepares a new display and confirms it with a final PUT. A synthetic ' +
      'organization answers `403 forbidden`, a support session `403 support_forbidden`. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  /* ----------------------------------------------------------- academic */
  {
    method: 'GET', path: '/api/org/academic', section: 'org',
    summary: "Reads the org's Fleetless Academic state for the signed-in viewer.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: academicView,
    errors: [...DEVELOPER_GUARD, 'forbidden'], transport: 'http',
    notes:
      'What the console\'s `/academic` page shows: `closed` until the programme opens; `apply` with the recorded institution the ' +
      'viewer\'s sign-in address matches (its domain equal to a recorded domain or below it), or `null` for the unknown-institution form; ' +
      '`pending` while an application waits; `active` with its days, `may_extend` and a choice of what stays made ahead; `ended_locked` ' +
      'after Academic ended into the lock, where applying again comes first; `unavailable` with the reason the viewer cannot apply ' +
      '(`not_owner`, `not_basic`, `address_taken`). Every member reads it; only owners act. A synthetic organization answers `403 forbidden`.',
  },
  {
    method: 'POST', path: '/api/org/academic/code', section: 'org',
    summary: "Mails a six-digit Fleetless Academic code to the signed-in owner's own address.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: academicCodeRequest, response: academicCodeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'not_found', 'academic_closed', 'legal_acceptance_required', 'target_state_conflict', 'rate_limited'], transport: 'http',
    notes:
      'Owner tier. `apply` checks the application\'s rules first (`409 target_state_conflict` with rule `academic_not_basic`, ' +
      '`academic_address_taken`, `academic_active` or `academic_pending`, `academicConflictDetails`). An address that holds an RFC 5322 ' +
      'special anywhere (`" ( ) < > , ; : \\ [ ]`), whose domain in punycode is not a hostname of letters, digits, hyphens and dots, ' +
      'or that is longer than 254 characters cannot be used for Academic: rule ' +
      '`academic_address_unusable`, field `address`, for either purpose. `extend` only for the account that ' +
      'activated Academic, from its `actions_from` (rule `academic_too_early` with `from`). The code is valid 10 minutes for this org ' +
      'only, and a new one spends the previous one. `429 rate_limited` with `retry_after_ms` 60 s after the last code, and past the ' +
      'hourly and daily sums per account and per address; Academic codes never pause a sign-in. `403 academic_closed` until the programme ' +
      'opens, `403 legal_acceptance_required` until an owner accepted the current Terms. `extend` while Academic does not run for ' +
      'the org: `404 not_found`. By an owner other than the account that activated it, or once that account is no longer an owner: ' +
      '`403 forbidden`. A synthetic organization answers `403 forbidden`, a support session `403 support_forbidden`.',
  },
  {
    method: 'POST', path: '/api/org/academic/application', section: 'org',
    summary: 'Applies for Fleetless Academic with the code: activated at once for a recorded institution, else checked by Fleetless.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: academicApplicationRequest, response: academicView,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'academic_closed', 'legal_acceptance_required', 'academic_code_invalid', 'target_state_conflict', 'rate_limited', ...BILLING_OFF, ...STRIPE], transport: 'http',
    notes:
      'Owner tier; the right code accepts the Fleetless Academic Conditions. An address of a recorded institution activates Academic ' +
      'at once and answers `active`: Pro with `ACADEMIC_ROBOTS` robots for 12 months, no subscription, open Checkout sessions expired ' +
      'first (`502 payment_provider_unavailable` when Stripe does not expire one, nothing changed; `503 billing_unavailable` when ' +
      'the org has open Checkout sessions and this cloud has no working Stripe key, nothing changed). From the lock after an Academic end ' +
      'it lifts the lock and keeps a robot limit above `ACADEMIC_ROBOTS`. Any other address needs `institution_text` and `website` and ' +
      'answers `pending`; Fleetless decides. `422 academic_code_invalid` for a wrong, expired or spent code (an attempt counted), `429 ' +
      'rate_limited` after five attempts. `409 target_state_conflict` (`academicConflictDetails`) with rule `academic_not_basic`, ' +
      '`academic_address_taken` (the address, counted without its `+` part, holds Academic or an open application for an org), ' +
      '`academic_active` or `academic_pending`. `403 academic_closed` until the programme opens. A synthetic organization answers `403 ' +
      'forbidden`, a support session `403 support_forbidden`.',
  },
  {
    method: 'POST', path: '/api/org/academic/extend', section: 'org',
    summary: 'Extends Fleetless Academic by 12 months with an extend code.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: academicExtendRequest, response: academicView,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'not_found', 'academic_code_invalid', 'target_state_conflict', 'rate_limited'], transport: 'http',
    notes:
      'Only the account that activated Academic, still an owner, from `actions_from`, `ACADEMIC_ACTION_DAYS` days before the end ' +
      '(`409 target_state_conflict` with rule `academic_too_early` and `from` before). The end moves 12 months on and a choice of what ' +
      'stays made ahead is withdrawn. `404 not_found` when Academic does not run for the org. By an owner other than the account ' +
      'that activated it, or once that account is no longer an owner: `403 forbidden`. `422 academic_code_invalid` and `429 ' +
      'rate_limited` as for the application. A synthetic organization answers `403 forbidden`, a support session `403 support_forbidden`.',
  },
  {
    method: 'POST', path: '/api/org/academic/end', section: 'org',
    summary: 'Ends Fleetless Academic at once and moves the org to Basic.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: academicEndRequest, response: orgPlan,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'not_found', 'plan_limit', 'target_state_conflict'], transport: 'http',
    notes:
      'Owner tier. The org lands on Basic at once and everything not named in `keep` is deleted, as a move to Basic does. Within ' +
      'Basic\'s limits `keep` may be left out. Over them without `keep`: `409 target_state_conflict` with rule `keep_required` ' +
      '(`academicConflictDetails`), nothing changed; a `keep` that does not fit answers `409 plan_limit`, nothing changed. An owner is ' +
      'never named in `keep` and always stays. `404 not_found` when Academic does not run for the org. A synthetic organization answers ' +
      '`403 forbidden`, a support session `403 support_forbidden`.',
  },
  {
    method: 'PUT', path: '/api/org/academic/choice', section: 'org',
    summary: 'Chooses ahead what stays on Basic on the day after Fleetless Academic ends.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: academicChoiceRequest, response: academicView,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'not_found', 'plan_limit', 'target_state_conflict'], transport: 'http',
    notes:
      'Owner tier, from `actions_from` (`409 target_state_conflict` with rule `academic_too_early` and `from` before). Stored, not ' +
      'applied: the end applies it, on the day after the end date or at `POST /api/org/academic/end` without its own `keep`. A new choice ' +
      'replaces it; an extension withdraws it. `409 plan_limit` for a `keep` that does not fit Basic. `404 not_found` when Academic does ' +
      'not run for the org. The one plan choice allowed while Academic runs. A synthetic organization answers `403 forbidden`, a support ' +
      'session `403 support_forbidden`.',
  },
  {
    method: 'DELETE', path: '/api/org/academic/choice', section: 'org',
    summary: 'Withdraws the choice of what stays made ahead of the Fleetless Academic end.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'not_found'], transport: 'http',
    notes:
      'Owner tier. `404 not_found` when no choice is stored or Academic does not run for the org. A synthetic organization answers ' +
      '`403 forbidden`, a support session `403 support_forbidden`.',
  },
  {
    method: 'PATCH', path: '/api/admin/orgs/:id/plan', section: 'org',
    summary: "Changes an org's plan, robots of an operator assignment, asset storage override, currency or billing period as the operator.",
    audience: 'internal', auth: 'ops', rateLimited: true, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The org\'s uuid, whose plan or override the operator is changing.' }],
    query: null, request: adminPlanChangeRequest, response: orgPlan,
    errors: ['unauthorized', 'not_found', 'validation_error', 'plan_limit', 'rate_limited', 'target_state_conflict'], transport: 'http',
    notes:
      'Every public host answers `404 not_found` for every `/api/admin/*` path — this route is reachable only on the cloud\'s private ' +
      'address — and that same address answers `404` here too while `OPS_API_TOKEN` is not configured. An unknown `:id` is the same ' +
      '`404`. Applies at once, and only when the org\'s current usage fits the result: `409 plan_limit` otherwise; the operator never ' +
      'deletes an org\'s things. `robots` sets an operator assignment on Plus or Pro without a Stripe subscription (the switch-over ' +
      'and the open beta\'s overrides), and with any other `plan` is `400 validation_error` with rule `plus_or_pro_only`; ' +
      '`overrides` holds only `asset_bytes_per_robot`, the goodwill exception. `409 ' +
      'target_state_conflict` (`billingConflictDetails`) names `plan`, `robots`, `currency` or `period_ends_at` with rule `billed` when the org has a Stripe ' +
      'subscription: Stripe owns those from then on. On success it withdraws any `pending_change`, ends a beta org\'s wait for the ' +
      'switch and lifts a lock. Audited as `org.plan_changed` with the `fleetless` actor. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
]
