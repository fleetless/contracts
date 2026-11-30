// SPDX-License-Identifier: Apache-2.0
/**
 * **The route manifest: every HTTP route the cloud registers, declared once.**
 *
 * The cloud's `test/route-manifest.test.ts` boots the server and asserts set
 * equality with this list in both directions, so a route cannot be added,
 * renamed or removed without this file moving with it. `scripts/export-schemas.ts`
 * writes it to `artifacts/routes.json` (schemas resolved to artifact names)
 * and derives `artifacts/openapi.json` from it; the docs site renders its
 * route and field tables from those two files.
 *
 * `OAUTH_PATHS` (`oauth.ts`) was the precedent: nine paths declared once so
 * two repositories could not spell them differently. Its `idpStart` entry
 * named a route the cloud had deleted, and nothing noticed for months. This
 * list exists so that cannot happen again — and the cloud test is the half
 * that makes it true.
 *
 * **What an entry does not prove.** `errors` is hand-written: the codes a
 * route is known to answer, read from its handler, the service it calls and
 * the helpers they share. Nothing checks that each code is still reachable,
 * and a code the route stopped emitting stays listed until a reader
 * notices. A runtime tally across the suite was considered and rejected: a
 * code no test provokes would look identical to one the route cannot emit.
 *
 * `audience` is who the documentation addresses; `auth` is the mechanism,
 * and the cloud test checks it against the registered guards exactly
 * (`preHandler` names, `preParsing` names, an anonymous rate limiter).
 */
import type { ZodType } from 'zod'
import {
  appAccess,
  appAccessResponse,
  appListResponse,
  appDeletionSummary,
  createAppRequest,
  createServerKeyResponse,
  app as appSchema,
  effectiveRightsQuery,
  effectiveRightsResponse,
  serverKeyListResponse,
  updateAppRequest,
} from './apps.js'
import { alertListResponse, orgAlertsQuery, orgFiringAlertsResponse } from './alerts.js'
import { asset, assetListResponse, assetsClearResponse, assetSyncRequest, assetSyncResponse, assetSyncStatus, missingAssetQuery } from './assets.js'
import { auditListResponse, auditQuery } from './audit.js'
import {
  collectionDefinitionsResponse,
  collectionListResponse,
  collectionRecord,
  collectionRecordHistoryQuery,
  collectionRecordHistoryResponse,
  collectionRecordListQuery,
  collectionRecordGetQuery,
  collectionRecordListResponse,
  collectionRecordRestoreRequest,
  collectionRecordWrite,
} from './collections-records.js'
import {
  collectionsDraftResponse,
  collectionsPublishRequest,
  collectionsPublishResponse,
  collectionsPurgePreview,
  collectionsPurgeRequest,
  collectionsPurgeResponse,
  collectionsRestorePreview,
  collectionsRestorePreviewQuery,
  collectionsRestoreRequest,
  collectionsRestoreResponse,
  collectionsSchemaPreview,
  collectionsVersionResponse,
  collectionsVersionsResponse,
  putCollectionsDraftRequest,
} from './collections-schema.js'
import { collectionExportQuery, collectionImportPreview, collectionImportRequest, collectionImportResult } from './collections-transfer.js'
import { feedbackRequest, feedbackResponse } from './feedback.js'
import {
  CLIENT_OIDC_CALLBACK_PATH,
  clientAcceptInvitationRequest,
  clientIdentity,
  clientLoginCodeRequest,
  clientLoginCodeVerifyRequest,
  clientLoginRequest,
  clientLogoutRequest,
  clientMcpInteraction,
  clientMcpInteractionDecisionResponse,
  clientOidcCallbackQuery,
  clientOidcExchangeRequest,
  clientOidcStartQuery,
  clientPasswordResetConfirmRequest,
  clientPasswordResetRequest,
  clientProviderListQuery,
  clientProviderListResponse,
  clientRefreshRequest,
  clientRegisterRequest,
  clientResendVerificationRequest,
  clientSignInResult,
  clientTwoFactorDisableRequest,
  clientTwoFactorSetupConfirmRequest,
  clientTwoFactorSetupConfirmResponse,
  clientTwoFactorSetupRequest,
  clientTwoFactorVerifyRequest,
  clientVerifyEmailRequest,
  mcpConsentGrantListResponse,
} from './client-auth.js'
import { clientRobotListResponse } from './client-robots.js'
import {
  appAuthConfig,
  appInvitation,
  appInvitationListResponse,
  appMailTemplate,
  appMailTemplateListResponse,
  appOidcProvider,
  appOidcProviderListResponse,
  appUser,
  appUserListResponse,
  createAppInvitationRequest,
  createAppOidcProviderRequest,
  createAppUserRequest,
  mailOutcome,
  mailTemplatePreviewRequest,
  mailTemplatePreviewResponse,
  patchAppOidcProviderRequest,
  patchAppUserRequest,
  putAppAuthLookRequest,
  putAppAuthMcpRequest,
  putAppAuthRegistrationRequest,
  putAppAuthSignInRequest,
  putAppAuthUrlsRequest,
  putAppMailTemplateRequest,
} from './app-users.js'
import type { ErrorCode } from './errors.js'
import {
  createOrgRoleRequest,
  orgRole,
  orgRoleListResponse,
  patchOrgRoleRequest,
  putRoleDefaultsRequest,
  roleDefaultsResponse,
} from './org-roles.js'
import { controllerRegisterOrgResponse, controllerRegisterWrite } from './controller-register.js'
import { createDeployTokenRequest, createDeployTokenResponse, deployToken, deployTokenListResponse, updateDeployTokenRequest } from './deploy-tokens.js'
import {
  acceptTeamInviteRequest,
  authMeResponse,
  createPasskeyRequest,
  createPasskeyResponse,
  createTeamInviteRequest,
  developerPasskey,
  developerTwoFactor,
  fleetlessUser,
  fleetlessUserListResponse,
  passwordChangeRequest,
  patchAuthMeRequest,
  patchFleetlessUserRequest,
  patchOrgRequest,
  patchOrgResponse,
  pendingTeamInviteListResponse,
  refreshRequest,
  sessionTokens,
  teamInvite,
  recoveryCodesResponse,
  renamePasskeyRequest,
  tierChangeRequest,
  totpConfirmRequest,
  totpConfirmResponse,
  twoFactorSetupResponse,
  waitlistRequest,
  webauthnOptionsResponse,
} from './identity.js'
import { introspectionQuery, introspectionSummaryQuery, typesQuery } from './introspection.js'
import { jobRunListResponse, jobRunQuery, jobRunSummary, jobRunSummaryQuery } from './jobs.js'
import { legalAcceptanceListQuery, legalAcceptanceListResponse } from './legal-acceptances.js'
import {
  legalOfferListQuery, legalOfferListResponse, legalOfferDisplayRequest, legalOfferDisplayResponse,
  legalOfferDecisionRequest, legalOfferDecisionLookupQuery, legalOfferDecisionResult,
} from './legal-offers.js'
import { MCP_APP_PATHS, mcpRobotDatasheet } from './mcp.js'
import {
  authorizationServerMetadata,
  dynamicClientRegistrationRequest,
  dynamicClientRegistrationResponse,
  oauthAuthorizeQuery,
  oauthRedirectResponse,
  oauthTokenRequest,
  oauthTokenResponse,
  protectedResourceMetadata,
} from './oauth.js'
import { adminPlanChangeRequest, orgPlan, planChangeRequest, planChangePrepareRequest, planChangeDecisionLookupQuery, planChangeDecisionStatusResponse } from './plans.js'
import { supportRenewFailRequest, supportTokenRequest, supportTokenResponse } from './support.js'
import {
  purchaseIntentLookupQuery,
  purchaseIntentConfirmRequest,
  billingDecisionDisplayRequest,
  billingDecisionDisplayResponse,
  planChangePrepareResponse,
  purchaseIntentResponse,
  invoicePayRequest,
  billingCancelRequest,
  billingChangeRequest,
  billingChangeResponse,
  billingDetailsUpdate,
  billingInvoicePdfQuery,
  billingDocumentDetail,
  billingDocumentFileQuery,
  billingDocumentList,
  billingView,
  chargePayRequest,
  checkoutRequest,
  checkoutResponse,
  checkoutStartResponse,
  checkoutDraftResponse,
  checkoutStatus,
  paymentMethodChangeRequest,
  vatIdCheckRequest,
  vatIdCheckResponse,
} from './billing.js'
import {
  cameraListResponse,
  cancelRequest,
  recoverHeldJobRequest,
  recoverHeldJobResponse,
  configDraftResponse,
  configVersionResponse,
  configVersionsResponse,
  createRobotRequest,
  createRobotResponse,
  datapointListResponse,
  datapointValue,
  exposureListResponse,
  fetchTypesRequest,
  fetchTypesResponse,
  historyQuery,
  historyResponse,
  introspectionResponse,
  introspectionSummaryResponse,
  invokeOrServiceResponse,
  invokeRequest,
  jobResponse,
  liveSessionResponse,
  orgHealthQuery,
  orgLatencyQuery,
  orgLatencyResponse,
  orgQuotaUsage,
  orgUsageQuery,
  orgUsageResponse,
  patchRobotOverviewSettingsRequest,
  patchRobotRequest,
  patchRobotResponse,
  publishConfigResponse,
  publishRequest,
  putConfigDraftRequest,
  robotOverviewSettings,
  robotTokenRotateResponse,
  jointStatePutRequest,
  jointStatePutResponse,
  releaseLiveQuery,
  renameSlugRequest,
  renameSlugResponse,
  robotDeleteQuery,
  resourceHealthListResponse,
  robotDeletionSummary,
  robotDetailResponse,
  robotJobsResponse,
  robotListResponse,
  slugUsageResponse,
  snapshotMetaResponse,
  typesListResponse,
  configValidateResponse,
} from './rest.js'

export type RouteMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type RouteAudience = 'developer' | 'client' | 'internal'
/**
 * `ops` (2026-10-02, fleetless/fleetless#103): a bearer token the operator
 * holds (`OPS_API_TOKEN`); never reachable through a public host.
 */
/**
 * `developer_or_deploy_token` (fleetless/fleetless#896): a developer session,
 * or a deploy token (`fld_…`) naming the robot in the path. Four routes carry
 * it: the configuration draft's read and save, validate and publish. A deploy
 * token anywhere else meets the developer guard and answers `401 unauthorized`.
 */
export type RouteAuth = 'developer' | 'developer_or_client' | 'developer_or_deploy_token' | 'none' | 'robot_upload' | 'in_handler' | 'ops'
export type RouteTransport = 'http' | 'websocket'
export type RouteSection =
  | 'health' | 'developer-auth' | 'client-auth' | 'org' | 'billing' | 'users' | 'apps'
  | 'collections' | 'robots' | 'config' | 'alerts' | 'commands' | 'cameras' | 'assets'
  | 'mcp' | 'transports'

export interface RouteParam {
  readonly name: string
  /** One sentence: what the segment identifies and where a caller gets it. */
  readonly description: string
}

export interface RouteEntry {
  readonly method: RouteMethod
  /** The display path with `:name` params and no inline regex. */
  readonly path: string
  readonly section: RouteSection
  /** One sentence ending in a full stop. */
  readonly summary: string
  readonly audience: RouteAudience
  readonly auth: RouteAuth
  /** A rate limiter is registered as an anonymous preHandler. */
  readonly rateLimited: boolean
  /** The handler additionally requires the Owner tier of a developer. */
  readonly ownerTier: boolean
  /** The success status the handler answers with. */
  readonly status: number
  readonly params: readonly RouteParam[]
  readonly query: ZodType | null
  readonly request: ZodType | null
  /**
   * The handler accepts a **missing** body; the schema still describes it when
   * one is present. Absent means a body is required.
   *
   * It exists because the OpenAPI render marked every request body `required`,
   * which documented a refusal `POST /api/robots/:id/jobs/:slug/cancel` does not
   * make: it parses `request.body ?? {}`, and a bodyless `POST` was every
   * caller's shape before `job_id` existed. Getting it wrong in the other
   * direction — a bodyless `POST` with a JSON content type rejected outright —
   * makes whole routes unreachable, so this is a fact worth carrying rather
   * than a default worth assuming.
   */
  readonly requestOptional?: true
  readonly response: ZodType | null
  /**
   * For routes that answer bytes rather than JSON: the media type, or a family
   * such as `image/*` where the producer decides it. Implies `response: null`.
   *
   * It exists because `response: null` alone says two different things — *this
   * route sends no body* and *this route sends a body contracts cannot
   * describe* — and the generated reference rendered both as **returns
   * nothing**. Five routes that hand back a CSV, an XML document, a camera
   * frame or an asset were documented as answering nothing at all.
   */
  readonly contentType?: string
  readonly errors: readonly ErrorCode[]
  readonly transport: RouteTransport
  /** Markdown rendered under the route; the place for what the schema cannot say. */
  readonly notes?: string
}

export const ROUTE_SECTIONS: readonly { readonly id: RouteSection; readonly title: string }[] = [
  { id: 'health', title: 'Health' },
  { id: 'developer-auth', title: 'Developer auth' },
  { id: 'client-auth', title: 'App-user (client) auth' },
  { id: 'org', title: 'Org' },
  { id: 'billing', title: 'Billing' },
  { id: 'users', title: 'Team' },
  { id: 'apps', title: 'Apps' },
  { id: 'collections', title: 'App collections' },
  { id: 'robots', title: 'Robots' },
  { id: 'config', title: 'Configuration (draft/publish)' },
  { id: 'alerts', title: 'Alerts' },
  { id: 'commands', title: 'Commands (jobs, publishers)' },
  { id: 'cameras', title: 'Cameras' },
  { id: 'assets', title: 'Assets (URDF, meshes)' },
  { id: 'mcp', title: 'MCP' },
  { id: 'transports', title: 'Realtime and bridge transports' },
]

/**
 * **The per-app MCP paths as the manifest spells them**, built by the same
 * function the cloud, the console and the reverse proxy call — with the
 * display parameter `:appIdentifier` where a real identifier goes.
 *
 * The rows below take their `path` from this object rather than from a string
 * literal, which is the discipline `CLIENT_OIDC_CALLBACK_PATH` established: a
 * path an MCP client **discovers** cannot be allowed to be spelled twice, and
 * `MCP_APP_PATHS` is where it is spelled. `test/routes.test.ts` pins the
 * literal characters, because a row compared only against the constant it was
 * built from is two references to one string agreeing with themselves.
 */
const MCP_APP = MCP_APP_PATHS(':appIdentifier')

/** The one path parameter every per-app MCP route takes, described once rather than eight times. */
const APP_IDENTIFIER: RouteParam = {
  name: 'appIdentifier',
  description:
    "The app's public identifier — `app.identifier`, what the console prints beside its copy button. It is not a secret: it appears in this path, in both metadata documents, and in the URL an app user pastes into their AI tool.",
}

/** The routes that verify a credential inside the handler; `auth: 'in_handler'` is refused elsewhere. */
export const IN_HANDLER_ROUTES: readonly string[] = [
  // The old support bearer must reach the flow transaction after a newer
  // generation wins; a generic current-generation guard would hide that race.
  'POST /console/support/renew/fail',
  'POST /mcp',
  // The per-app endpoint, all three verbs: the bearer decides which app user
  // is calling, and the path names none of that. Built from `MCP_APP` so the
  // list cannot drift from the rows.
  `POST ${MCP_APP.endpoint}`,
  `GET ${MCP_APP.endpoint}`,
  `DELETE ${MCP_APP.endpoint}`,
  // The one route whose bearer is **optional**: it answers the same document
  // with or without one, and only `already_granted` moves.
  'GET /api/client/mcp/interactions/:id',
  // Two-factor setup: during sign-in the challenge in the body is the
  // credential, from the app's account settings the app user's bearer is.
  // Either one, decided in the handler.
  'POST /api/client/two-factor/setup',
  'POST /api/client/two-factor/setup/confirm',
  'GET /api/asset-links/missing',
  'GET /api/asset-links/:token',
]

/**
 * **The three refusals every `auth: 'developer'` route inherits from its guard**,
 * spelled once rather than retyped eighty times.
 *
 * They are the arms of the developer guard: no bearer or an unverifiable one is
 * `401 unauthorized`, an expired one `401 token_expired`, a
 * vanished account or a bumped `token_version` `401 token_revoked`.
 *
 * **Three, not four: `403 forbidden` went with the Org Admins group.** It stood
 * for "an account that is no longer in the org's Org Admins group", and the
 * two identity spaces leave a Fleetless user who IS the team, and the guard's
 * refusal reasons are `'expired' | 'revoked' | 'invalid'` — 401 codes only. A
 * removed team member gets `401 token_revoked`; a reader of the API reference
 * who branched on
 * `forbidden` to render "you lost console access" was branching on an answer no
 * developer-guarded route can send. The `forbidden` producers that remain
 * (`history.ts`, `commands.ts`, `cameras.ts`, `robots.ts`, `mcp.ts`) all sit on
 * `developer_or_client` or MCP surfaces, which is why `CLIENT_GUARD` keeps it.
 *
 * **Not `invalid_token`.** That code exists in `ERROR_CODES` and this guard has
 * never sent it; the three above are what the token refusal actually maps to.
 * Said plainly, because a documented refusal a caller cannot receive is worse
 * than an undocumented one: a consumer branches on it and the branch is dead.
 */
const DEVELOPER_GUARD = ['unauthorized', 'token_expired', 'token_revoked'] as const satisfies readonly ErrorCode[]

/**
 * **What the four configuration routes a deploy token reaches add to the
 * developer guard** (fleetless/fleetless#896): a token's own requests are
 * rate limited per token (60 a minute over the four, 10 publishes a minute),
 * and a refusal carries `Retry-After`. The token's other refusals are the
 * developer guard's codes: unknown, rotated away or revoked `token_revoked`,
 * expired `token_expired`; a robot the token does not name is `not_found`.
 */
const DEPLOY_TOKEN_GUARD = [...DEVELOPER_GUARD, 'rate_limited'] as const satisfies readonly ErrorCode[]

const DEPLOY_TOKEN_ID: RouteParam = {
  name: 'id',
  description: "The deploy token's uuid, from `GET /api/org/deploy-tokens`; a token of another organization, or a revoked one, answers `404`.",
}

/**
 * The billing section's shorthand for the two refusals that come from
 * billing's own infrastructure rather than from what the caller sent
 * (2026-10-04, fleetless/fleetless#104): `BILLING_OFF` is no payment
 * provider configured at all, `MOLLIE` is Mollie itself not
 * answering. Every billing route that charges or opens a Mollie checkout
 * lists both; a route that only reads or edits local state lists neither,
 * and answers normally without a key.
 */
const BILLING_OFF = ['billing_unavailable'] as const satisfies readonly ErrorCode[]
const MOLLIE = ['payment_provider_unavailable'] as const satisfies readonly ErrorCode[]

/**
 * The same, for `auth: 'developer_or_client'` — one guard resolving a developer
 * bearer, an end-user bearer **or** a server key through a single token lookup.
 *
 * **The same four codes, not five.** The token refusal has a fifth arm,
 * `account_blocked`, which this list must not carry. Nothing reaches it: the
 * refusal type admits `'blocked'`, but no site in
 * the cloud constructs one — the only reasons ever returned are `'invalid'`,
 * `'revoked'` and `'forbidden'`. Access is withdrawn by removing an assignment
 * rather than by blocking an account, so an app user who loses access loses it
 * because no assignment resolves, and there is no blocked state left to
 * re-check.
 *
 * Listing it would have documented a refusal no caller can receive — the same
 * mistake as the `invalid_token` above. No check here catches it, because a
 * code in `ERROR_CODES` satisfies every one of them.
 *
 * It keeps `forbidden`, which `DEVELOPER_GUARD` no longer carries: this guard's
 * routes have live 403 producers — a slug the caller's rights do not cover
 * (`routes/history.ts`), a capability the role does not carry
 * (`routes/commands.ts`), a camera or datapoint outside the caller's rights
 * (`routes/cameras.ts`, `routes/robots.ts`). That divergence is the reason the
 * two lists were kept as separate constants while they still read alike.
 */
const CLIENT_GUARD = ['unauthorized', 'token_expired', 'token_revoked', 'forbidden'] as const satisfies readonly ErrorCode[]

/**
 * **What the app collection routes share**, written once: the path parameters
 * they describe the same way, the refusals every one of them can answer, and the
 * two paragraphs that tell a reader who may do what.
 */
const COLLECTIONS_APP: RouteParam = {
  name: 'id',
  description: "The app's uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`. A malformed id is `400 invalid_uuid`.",
}
const COLLECTIONS_VERSION: RouteParam = {
  name: 'v',
  description:
    'The schema version number, as listed by `GET /api/apps/:id/collections/schema/versions`: a positive whole number of at most nine digits. Anything else is the same `404 not_found` as a version the app does not have.',
}
const COLLECTIONS_KEY: RouteParam = {
  name: 'c',
  description: "The collection's key, as listed by `GET /api/apps/:id/collections`. The records of a collection whose key is `schema` or `history` are reached the same way.",
}
const COLLECTIONS_KEY_CLIENT: RouteParam = {
  name: 'c',
  description: "The collection's key, as listed by `GET /api/client/collections`.",
}
const COLLECTIONS_RECORD: RouteParam = {
  name: 'rid',
  description: "The record's uuid: the `id` of a record that a create or a list returned. A malformed id is `400 invalid_uuid`.",
}

/** The guard's refusals, a malformed uuid, and an app (or record) that is not there. */
const COLLECTIONS_DEVELOPER = [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'] as const satisfies readonly ErrorCode[]
/**
 * The same for the client twins, which also name a collection and can be refused for a missing right. A route with a record in
 * its path can answer a malformed id and a missing record; one with only a collection key (a list, a create, an import, an
 * export) answers neither, because the app is the bearer's and a collection key is not an id.
 */
const COLLECTIONS_CLIENT = [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'collection_not_found'] as const satisfies readonly ErrorCode[]
const COLLECTIONS_CLIENT_COLLECTION = [...CLIENT_GUARD, 'collection_not_found'] as const satisfies readonly ErrorCode[]

const COLLECTIONS_RIGHTS =
  "**Who may do what.** Developers and the app's server keys do everything with records. The schema, its versions and its restore are for " +
  "developers only, and purging old history is for an organization owner alone. An app user's rights come from `access` in the published " +
  "schema, per collection: `read`, `create`, `update` and `delete` each name roles, and `update` and `delete` can also say `{ all, own }`, " +
  "where `own` compares `created_by` with the caller. A collection, or an action, that `access` does not mention is allowed to nobody. " +
  "In a collection that belongs to robots a caller reaches only the records of robots the app has attached and the caller's role reaches. " +
  "The history of a record is readable, and its revisions restorable, by whoever may update it; a deleted record is brought back with " +
  "the right to create."

const COLLECTIONS_UNKNOWN =
  "**`404 collection_not_found` or `403 forbidden`.** A caller who has none of `read`, `create`, `update` and `delete` on a collection is " +
  "answered `404 collection_not_found`, exactly as for a key the schema does not have, so a collection they may not touch cannot be found " +
  "out by asking. A caller who has some right on it, but not the one the request needs, is answered `403 forbidden`."

const COLLECTIONS_PAGES =
  "**A page can be cut short.** A page of records ends at 4 MiB of stored record values (for the list of deleted records, of the revisions that " +
  "deleted them), so it can hold fewer than `limit` records while more follow. It always holds at least one record when there is one, " +
  "`next_cursor` continues after the last record it holds, and a list of ordinary size is never cut; only `next_cursor: null` says the list is at " +
  "its end. `total` is not affected, and the records `expand` embeds are not counted.";

const COLLECTIONS_HISTORY_PAGES =
  "A page of revisions ends at 4 MiB of stored revisions, since the changes of a revision keep the old and the new value and a `delete` " +
  "the whole record. It always holds at least one revision, `next_before_seq` names the last revision the page holds, and a history of ordinary " +
  "size is never cut.";

const COLLECTIONS_RECORD_SIZE =
  "The values of a record may be 1,048,576 bytes as JSON; more is `400 validation_error` (field `values`, rule `record_too_large`), and so is a " +
  "request body of more than 2 MiB, so a record at the cap is sent in a body a little over 1 MiB.";

const COLLECTIONS_IMPORT_LIMITS =
  "The request body is at most 21,048,576 bytes (twice the 10,000,000 characters of a file, since a file inside a JSON string can double in " +
  "size on the way, plus 1 MiB); a larger one is `400 validation_error`, field `content`, rule `too_large`. A request without a bearer token is " +
  "`401` before its body is read. An app runs one import at a time, preview or confirmation, and the cloud three at once; the next is " +
  "`429 rate_limited` with `retry_after_ms: 5000`. A large file can take a while in each of its two requests. The cloud sets no " +
  "request timeout of its own, so a reverse proxy in front of it must not cut these routes short.";

const COLLECTIONS_IMPORT_CELLS =
  "A blank cell is no value: the field's default on a new record, a cleared field on an existing one. A multiple `select` is a JSON list or " +
  "comma-separated values, and a `json` field is JSON text. A column named after a system field is left out unless it is mapped, and the apostrophe " +
  "that an export puts in front of a cell that looks like a formula is taken off.";

const COLLECTIONS_NOT_FOR_DEVELOPERS =
  "A developer's bearer is answered `403 forbidden` (\"Developers use /api/apps/:id/collections.\").";

/**
 * **The steps of a developer sign-in, written once for both portal flows.**
 *
 * The console's own OAuth flow (`/console/oauth`) and the central MCP
 * endpoint's (`/mcp/oauth`) sign the same people in the same way: an emailed
 * code or a passkey, then the second factor where the person has one or the
 * organisation requires one. Two hand-written copies of thirteen rows would
 * drift; this returns them for a prefix, and `ROUTES` spreads both.
 *
 * Every step is a page the auth portal serves to itself: `audience:
 * 'internal'`, no request schema — the handlers read form fields by hand — and
 * HTML for a browser form post, JSON for a JSON caller.
 *
 * **The browser-proof cookie binds the interaction to one browser**, and it
 * is set by whichever of these comes first for the interaction: the email
 * card (`GET <prefix>/interaction/:id`), `POST <prefix>/identify`, or `POST
 * <prefix>/passkey/options`. The email card is what a browser normally opens
 * first; the two steps set it for a caller that never loaded the page, so
 * `Sign in with a passkey` works without an email step. Once the interaction
 * is bound, every step — those three included — without the matching cookie
 * renders the `wrong_browser` page. The interaction's ten
 * minutes cover every step; only when the last one is done is anything
 * minted. **For `/mcp/oauth`, "done" means the consent step**, as the
 * password did before.
 */
export function developerSignInRoutes(prefix: '/console/oauth' | '/mcp/oauth'): RouteEntry[] {
  const section: RouteSection = prefix === '/console/oauth' ? 'developer-auth' : 'mcp'
  const done = prefix === '/console/oauth'
    ? 'the console callback with the authorization code'
    : 'the consent screen for a self-registered client, or straight to the callback for the central one'
  const page = (path: string, summary: string, notes: string): RouteEntry => ({
    method: 'GET', path: `${prefix}${path}`, section, summary,
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id of this sign-in; the step before redirects the browser here.' }],
    query: null, request: null, response: null, errors: [], transport: 'http', notes,
  })
  const step = (path: string, summary: string, response: ZodType | null, errors: readonly ErrorCode[], notes: string): RouteEntry => ({
    method: 'POST', path: `${prefix}${path}`, section, summary,
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response, errors: ['rate_limited', ...errors], transport: 'http', notes,
  })
  return [
    step('/identify', 'Takes the email address, mails a sign-in code and hands back the code step.', null, ['validation_error', 'token_spent', 'wrong_browser'],
      'The page answers `Check your email` **for every address**: a known one gets `Your Fleetless sign-in code`, six digits valid ten ' +
      'minutes; an unknown one gets a mail saying no Fleetless account uses it, with a link to sign up (or the waiting list while sign-up ' +
      'is closed). So the page never reveals who has an account, and the address is trimmed and compared case-insensitively. A request ' +
      'within sixty seconds of the last one for the same address renders the same page without a second mail. The browser-proof cookie is ' +
      `set here when the interaction has none yet, and checked when it has. A browser form post gets the code card; a JSON caller gets \`{ "next": "${prefix}/code" }\`, which has no schema. A dead ` +
      'interaction is `410 token_spent`.'),
    step('/code', 'Checks the emailed code and finishes the sign-in, or hands back the second step.', oauthRedirectResponse,
      ['validation_error', 'token_spent', 'wrong_browser', 'invalid_code'],
      'A wrong code renders the code card again with the attempts left (`400 invalid_code`, `details.attempts_left`); a code spent, past ' +
      'its ten minutes or out of its five attempts is `410 token_spent` and a new one has to be asked for. Spaces inside a typed code are ' +
      `removed before it is checked. With no second factor to give, a browser gets a \`303\` to ${done}, and a JSON caller that URL as ` +
      '`redirect_to`. Otherwise the next step: a JSON caller gets `{ "next" }` naming `' + prefix + '/two-factor` — the person has a ' +
      'passkey or an authenticator — or `' + prefix + '/two-factor/setup` — the organisation requires one and the person has none — and a ' +
      'browser the page itself. Audited as `developer.login` with `details.method` `email_code` once the sign-in completes.'),
    page('/two-factor/:id', 'Serves the second step: the authenticator code, or the passkey prompt.',
      'HTML. Six boxes for the authenticator code, `Use a passkey`, and `Use a recovery code`; a developer with passkeys only sees the ' +
      'passkey prompt directly. The browser-proof cookie is checked on this GET too. A dead interaction renders the `410` page.'),
    page('/two-factor/:id/recovery', 'Serves the recovery-code page of the second step.',
      'HTML. One field for a recovery code, and the way out when none is left: an owner of the organisation can reset the member\'s ' +
      'two-factor in Settings › Team.'),
    step('/two-factor', 'Checks an authenticator code or a recovery code and finishes the sign-in.', oauthRedirectResponse,
      ['validation_error', 'token_spent', 'wrong_browser', 'invalid_code'],
      'The form carries either `code` or `recovery_code`. **An authenticator code is accepted at most once**, so the same code sent twice ' +
      'finishes one sign-in. A recovery code is spent by its use. Five wrong codes end the interaction (`410 token_spent`). A browser gets ' +
      `a \`303\` to ${done}; a JSON caller that URL as \`redirect_to\`.`),
    step('/passkey/options', 'Answers the WebAuthn request options for a passkey sign-in or second step.', webauthnOptionsResponse,
      ['token_spent', 'wrong_browser'],
      'Before an address is known the options name no credential, so the browser offers every discoverable passkey for `fleetless.dev` ' +
      '(`Sign in with a passkey`); after the code step they name the account\'s own passkeys. User verification is required. The challenge ' +
      'is bound to the interaction and single-use. **This is the first step of a passkey sign-in**, which has no email step: the ' +
      'browser-proof cookie is set here when the interaction has none yet, and checked when it has — so `POST ' + prefix + '/passkey` ' +
      'can require it.'),
    step('/passkey', 'Checks a passkey assertion; a passkey completes the sign-in on its own.', oauthRedirectResponse,
      ['validation_error', 'token_spent', 'wrong_browser', 'invalid_credentials'],
      '**A passkey is a full sign-in**: it proves possession and user verification, two factors, so it skips the emailed code and the ' +
      'second step — used as the second step, it finishes it. An assertion that does not verify, or names no passkey of an account, is ' +
      '`401 invalid_credentials`, the same answer for both. When the organisation requires two-factor, a passkey satisfies it. A browser ' +
      `gets a \`303\` to ${done}; a JSON caller that URL as \`redirect_to\`. Audited as \`developer.login\` with \`details.method\` \`passkey\`.`),
    page('/two-factor/setup/:id', 'Serves the "your organisation requires two-factor" choice between a passkey and an authenticator.',
      'HTML. Reached when the organisation requires two-factor and the person has none; no session exists until the setup is done. Two ' +
      'options, the passkey recommended because it also signs the person in without an emailed code. `Signed in as <email> · Sign out` ' +
      'under it.'),
    step('/two-factor/setup/totp', 'Starts an authenticator setup inside the sign-in and hands back its QR code and key.', twoFactorSetupResponse,
      ['token_spent', 'wrong_browser'],
      'A browser gets the page with the QR code, the key and the confirm field; a JSON caller the secret and `otpauth_url`. Nothing is ' +
      'stored as confirmed yet.'),
    step('/two-factor/setup/totp/confirm', 'Confirms the new authenticator and hands back the ten recovery codes.', recoveryCodesResponse,
      ['validation_error', 'token_spent', 'wrong_browser', 'invalid_code'],
      'A code that does not match is `400 invalid_code`. On success the authenticator is on and ten recovery codes are shown once; ' +
      '`I saved my recovery codes` then finishes the sign-in. Audited as `developer.two_factor_added` with `details.kind` `authenticator`.'),
    step('/two-factor/setup/passkey/options', 'Answers the WebAuthn creation options for a passkey set up inside the sign-in.', webauthnOptionsResponse,
      ['token_spent', 'wrong_browser'],
      'The same options `POST /api/auth/passkeys/options` answers a signed-in developer: relying party `fleetless.dev`, user verification ' +
      'required, a discoverable credential.'),
    step('/two-factor/setup/passkey', 'Registers the passkey and hands back the ten recovery codes.', recoveryCodesResponse,
      ['validation_error', 'token_spent', 'wrong_browser'],
      'A ceremony that does not verify is `400 validation_error`. On success the passkey is stored, named after the browser\'s device ' +
      'where it says so, and ten recovery codes are shown once. Audited as `developer.two_factor_added` with `details.kind` `passkey`.'),
    step('/two-factor/setup/done', 'Finishes the sign-in once the recovery codes are saved.', oauthRedirectResponse,
      ['token_spent', 'wrong_browser'],
      '`I saved my recovery codes` gates the button on the page; the step itself only checks that a second factor now exists. A browser ' +
      `gets a \`303\` to ${done}; a JSON caller that URL as \`redirect_to\`.`),
  ]
}

/**
 * **The Fleetless-hosted pages an app falls back to**, under
 * `/app/:appIdentifier` on the auth portal.
 *
 * An app that leaves one of its URLs unset gets these instead: the invitation,
 * email-confirmation and new-password pages its mails link to, a forgot-password
 * and a sign-up page, and the MCP sign-in. They are pages the portal serves to
 * itself — `audience: 'internal'`, HTML only, forms with no request schema —
 * on a neutral shell carrying the app's name, its optional logo and accent,
 * and `Secured by Fleetless`. They call the same sign-in policy as the
 * `/api/client/*` routes, so there is one set of rules, not two; the portal
 * origin is always allowed for them, whatever the app's `allowed_origins`.
 * They are not a hosted login for the app's own web UI: nothing hands a
 * session to the app's origin.
 *
 * **A mailed link never spends its token on `GET`**: the `GET` renders a form,
 * and only its `POST` spends the token — a mail scanner opening the link
 * changes nothing. Every MCP step after the sign-in needs the browser-proof
 * cookie set there. A done page offers `Open <app>` when the app's `app_url`
 * is set, and `You can close this tab` otherwise; a spent or expired link
 * renders one `410` page with the next step for its kind.
 */
const HOSTED_TOKEN: RouteParam = {
  name: 'token',
  description: 'The opaque token from the mailed link; it is never sent as a query parameter.',
}
const HOSTED_INTERACTION: RouteParam = {
  name: 'interaction',
  description: 'The interaction id `GET /mcp/:appIdentifier/oauth/authorize` put into the hosted MCP sign-in URL.',
}
function hostedPage(method: 'GET' | 'POST', path: string, summary: string, notes: string, params: readonly RouteParam[] = []): RouteEntry {
  return {
    method, path: `/app/:appIdentifier${path}`, section: 'client-auth', summary,
    audience: 'internal', auth: 'none', rateLimited: method === 'POST', ownerTier: false, status: 200,
    params: [APP_IDENTIFIER, ...params], query: null, request: null, response: null,
    errors: method === 'POST' ? ['rate_limited'] : [], transport: 'http', notes,
  }
}
const HOSTED_FORM = 'Renders a form; only its `POST` spends the token, so a mail scanner opening the link changes nothing. '
const HOSTED_DEAD = 'A spent, expired or unknown token renders the `410` page with the next step for its kind.'
const HOSTED_POST = 'HTML: the next page on success, the same page with the problem named on a refusal. '

const HOSTED_APP_ROUTES: readonly RouteEntry[] = [
  hostedPage('GET', '/logo', "Serves the app's logo for its hosted pages.",
    'The stored PNG or SVG, as written through `PUT /api/apps/:id/auth-config/logo`; `404` when the app has none. **Served sandboxed**: ' +
    '`X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src \'none\'; style-src \'unsafe-inline\'; sandbox`, so a ' +
    'script inside an SVG never runs, even opened directly. The hosted pages embed it as an image only.'),
  hostedPage('GET', '/mcp/:interaction', 'Serves the hosted MCP sign-in, the page an unset `mcp_login_url` falls back to.',
    'HTML: the app\'s identity providers, then the sign-in the app offers — email and password with `Email me a sign-in code instead`, ' +
    'or email and `Email me a code` for a code-only app — and `Create one` when self-registration is on. A dead interaction renders the ' +
    '`410` page. The browser-proof cookie is set here.', [HOSTED_INTERACTION]),
  hostedPage('POST', '/mcp/:interaction/password', 'Checks the email and password of the hosted MCP sign-in.',
    HOSTED_POST + 'One refusal for every miss, as `POST /api/client/login` answers. With a second factor to give, the two-factor page ' +
    'follows; otherwise the consent page.', [HOSTED_INTERACTION]),
  hostedPage('POST', '/mcp/:interaction/code', 'Mails a sign-in code for the hosted MCP sign-in and renders the code page.',
    HOSTED_POST + 'The same page for a known and an unknown address, as `POST /api/client/login/code` answers; six boxes, `Resend code ' +
    'in 0:42`, and `Use password instead` where the app has passwords on.', [HOSTED_INTERACTION]),
  hostedPage('POST', '/mcp/:interaction/code/verify', 'Checks the emailed code of the hosted MCP sign-in.',
    HOSTED_POST + 'A wrong code renders the code page with the attempts left; a spent one asks for a new code. With a second factor to ' +
    'give, the two-factor page follows; otherwise the consent page.', [HOSTED_INTERACTION]),
  hostedPage('POST', '/mcp/:interaction/consent', 'Records the allow-or-deny of the hosted MCP sign-in and sends the browser back to the client.',
    'Answers a `303` to the MCP client\'s callback, carrying the code or `error=access_denied`, as `POST ' +
    '/api/client/mcp/interactions/:id/approve` and `…/deny` do. Fail-closed: anything but the Allow value denies. The browser-proof cookie ' +
    'set at the sign-in must match, or the `wrong_browser` page renders.', [HOSTED_INTERACTION]),
  hostedPage('POST', '/two-factor', 'Checks an authenticator or recovery code on a hosted page and finishes the sign-in it interrupted.',
    HOSTED_POST + 'The form carries the challenge the step before answered and either `code` or `recovery_code`, checked as `POST ' +
    '/api/client/two-factor/verify` checks them. Success continues where the sign-in was going: the MCP consent, or the done page.'),
  hostedPage('POST', '/two-factor/setup', 'Starts an authenticator setup on a hosted page, when the app requires two-factor.',
    HOSTED_POST + 'Renders the QR code, the key with `Copy key`, and the confirm field, for the challenge the step before answered.'),
  hostedPage('POST', '/two-factor/setup/confirm', 'Confirms the new authenticator on a hosted page and shows the ten recovery codes.',
    HOSTED_POST + 'A wrong code renders the setup page again. On success the ten recovery codes are shown once, with `Copy` and `Download ' +
    '.txt`; `I saved my recovery codes` gates `Continue`.'),
  hostedPage('GET', '/invite/:token', 'Serves the hosted invitation page, the one an unset `invite_url` falls back to.',
    'HTML. ' + HOSTED_FORM + 'Asks for a name, and a password only while the app has passwords on; announces the two-factor setup when ' +
    'the app requires it. ' + HOSTED_DEAD, [HOSTED_TOKEN]),
  hostedPage('POST', '/invite', 'Accepts an invitation from the hosted invitation page.',
    HOSTED_POST + 'Spends the token as `POST /api/client/invitations/accept` does; the two-factor setup follows when the app requires it, ' +
    'then the done page.'),
  hostedPage('GET', '/reset/:token', 'Serves the hosted new-password page, the one an unset `reset_url` falls back to.',
    'HTML. ' + HOSTED_FORM + 'Says that two-factor stays on. ' + HOSTED_DEAD, [HOSTED_TOKEN]),
  hostedPage('POST', '/reset', 'Sets the new password from the hosted new-password page.',
    HOSTED_POST + 'Spends the token as `POST /api/client/password/reset/confirm` does; a person with an authenticator gives a code ' +
    'before the done page.'),
  hostedPage('GET', '/forgot', 'Serves the hosted "forgot your password" page.',
    'HTML: the address field. Reached from the hosted sign-in and the dead-link page.'),
  hostedPage('POST', '/forgot', 'Mails a reset link from the hosted "forgot your password" page.',
    HOSTED_POST + 'The same "check your mail" page for a known and an unknown address, as `POST /api/client/password/reset` answers.'),
  hostedPage('GET', '/sign-up', 'Serves the hosted sign-up page, when the app has self-registration on.',
    'HTML: the address, a password while the app has passwords on, and an optional name. With self-registration off it renders the ' +
    '"registration closed" page.'),
  hostedPage('POST', '/sign-up', 'Creates an account from the hosted sign-up page and mails the confirmation link.',
    HOSTED_POST + 'Registers as `POST /api/client/register` does, and renders the same "check your mail" page for a new and a known ' +
    'address.'),
  hostedPage('GET', '/verify/:token', 'Serves the hosted email-confirmation page, the one an unset `verify_url` falls back to.',
    'HTML. ' + HOSTED_FORM + HOSTED_DEAD, [HOSTED_TOKEN]),
  hostedPage('POST', '/verify', 'Confirms the address from the hosted email-confirmation page.',
    HOSTED_POST + 'Spends the token as `POST /api/client/verify-email` does; the two-factor setup follows when the app requires it, then ' +
    'the done page.'),
]

export const ROUTES: readonly RouteEntry[] = [
  /* ------------------------------------------------------------- health */
  {
    method: 'GET', path: '/healthz', section: 'health',
    summary: 'Reports whether the database, the object store and LiveKit each answered a probe.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'Answers `{ ok, dependencies: { database, storage, liveKit } }` — a cloud-local shape, not a wire contract, so nothing here pins it. ' +
      'The status is always `200`: each dependency is probed independently and a failure is reported in the body rather than thrown, because ' +
      '`/healthz` must never itself be a reason the process looks down. Read `ok`, not the status code.',
  },

  /* ----------------------------------------------------- developer auth */
  {
    method: 'POST', path: '/api/auth/refresh', section: 'developer-auth',
    summary: 'Rotates a developer refresh token and mints a fresh access token.',
    audience: 'developer', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: refreshRequest, response: sessionTokens,
    errors: ['rate_limited', 'validation_error', 'token_expired', 'token_revoked'], transport: 'http',
    notes:
      'The whole family is re-checked here, not just the token: an account that has been removed from the org, or whose `token_version` was ' +
      'bumped by an owner\'s two-factor reset, cannot mint a fresh console token and answers `token_revoked`. Refusing that only on the other routes ' +
      'would leave a session that is dead everywhere but here.',
  },
  {
    method: 'POST', path: '/api/auth/logout', section: 'developer-auth',
    summary: 'Revokes the whole refresh family behind a developer refresh token.',
    audience: 'developer', auth: 'none', rateLimited: true, ownerTier: false, status: 204,
    params: [], query: null, request: refreshRequest, response: null,
    errors: ['rate_limited', 'validation_error'], transport: 'http',
    notes:
      'Unauthenticated by design — the refresh token in the body is the credential. A token the server does not recognise is still a `204`: ' +
      'the end state a caller asked for is the end state they get, and distinguishing the two would say whether a token ever existed. ' +
      'Open `/realtime` sockets for the session are closed too.',
  },
  {
    method: 'GET', path: '/api/auth/me', section: 'developer-auth',
    summary: 'Answers the calling developer and the org they belong to.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: authMeResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
  },
  {
    method: 'PATCH', path: '/api/auth/me', section: 'developer-auth',
    summary: "Changes the calling developer's own display name and nothing else.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: patchAuthMeRequest, response: authMeResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'No Owner tier: this can only ever touch the caller\'s own row, so there is nothing for a tier check to gate. Saving the name already ' +
      'held writes nothing and records no audit event — the org activity stream reaches every developer with the console open, and an event ' +
      'for a no-op would misreport that something changed.',
  },
  {
    method: 'POST', path: '/api/auth/support/end', section: 'developer-auth',
    summary: 'Ends the calling support session immediately, from the console side.',
    audience: 'internal', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'forbidden'], transport: 'http',
    notes:
      'Internal: the console calls this so the person a support session is driving can end it themselves — the counterpart to the operator ' +
      'side\'s `support_session_end` command, each ending the same session through its own path. The bearer must be a support token ' +
      '(`kind: \'support\'`, `aud: \'console\'`, minted by `POST /console/support/token`); any other token, including an ordinary developer ' +
      'session, answers `403 forbidden`. The session row behind the token is re-read on every request rather than trusted from its own ' +
      'claims, so a session already ended elsewhere is reflected here immediately.',
  },

  /* ------------------------------------ a developer's own second factors */
  {
    method: 'GET', path: '/api/auth/two-factor', section: 'developer-auth',
    summary: "Answers the calling developer's passkeys, authenticator, recovery codes left and the org's policy.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: developerTwoFactor,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'What Settings › Profile › Security draws. No key material, secret or code travels here — the passkeys are names and dates, the ' +
      'authenticator is a date, the recovery codes are a count.',
  },
  {
    method: 'POST', path: '/api/auth/passkeys/options', section: 'developer-auth',
    summary: 'Answers the WebAuthn creation options for registering a passkey.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: webauthnOptionsResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'Hand `options` to the browser\'s WebAuthn API as it is. The relying party is `fleetless.dev`, so the passkey works on the auth ' +
      'portal and in the console alike; user verification is required and the credential is discoverable, so it can sign the person in ' +
      'without an address. The passkeys the caller already has are excluded. The challenge is single-use and expires with the ceremony.',
  },
  {
    method: 'POST', path: '/api/auth/passkeys', section: 'developer-auth',
    summary: 'Registers a passkey from the browser\'s answer to the creation options.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createPasskeyRequest, response: createPasskeyResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'A ceremony that does not verify — a wrong challenge, origin or relying party, no user verification — is `400 validation_error` ' +
      'naming `credential`. When this is the account\'s first second factor, ten recovery codes are issued and answered once; otherwise ' +
      '`recovery_codes` is `null` and the existing ones stay valid. Audited as `developer.two_factor_added` with `details.kind` `passkey`.',
  },
  {
    method: 'PATCH', path: '/api/auth/passkeys/:id', section: 'developer-auth',
    summary: "Renames one of the caller's passkeys.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The passkey\'s uuid, as listed by `GET /api/auth/two-factor`; another person\'s passkey answers `404`.' }],
    query: null, request: renamePasskeyRequest, response: developerPasskey,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
  },
  {
    method: 'DELETE', path: '/api/auth/passkeys/:id', section: 'developer-auth',
    summary: "Removes one of the caller's passkeys.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The passkey\'s uuid, as listed by `GET /api/auth/two-factor`; another person\'s passkey answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      '`409 target_state_conflict` names `two_factor` with rule `required_by_org` when this is the caller\'s last second factor and the ' +
      'organisation requires one. Removing the last one otherwise also voids the recovery codes. Audited as `developer.two_factor_removed` ' +
      'with `details.kind` `passkey`.',
  },
  {
    method: 'POST', path: '/api/auth/totp', section: 'developer-auth',
    summary: 'Starts an authenticator setup and answers its secret and otpauth URL.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: twoFactorSetupResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'The secret is pending until `POST /api/auth/totp/confirm` accepts a code from it; a second call replaces a pending secret. A ' +
      'developer who already has an authenticator keeps it until the new one is confirmed, which is how `Replace…` works.',
  },
  {
    method: 'POST', path: '/api/auth/totp/confirm', section: 'developer-auth',
    summary: 'Confirms the pending authenticator with a code it shows now.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: totpConfirmRequest, response: totpConfirmResponse,
    errors: [...DEVELOPER_GUARD, 'rate_limited', 'validation_error', 'invalid_code', 'token_spent'], transport: 'http',
    notes:
      'A code that does not match the pending secret is `400 invalid_code`; no pending setup is `410 token_spent`. On success the new ' +
      'authenticator replaces any earlier one. Ten recovery codes are answered when it is the account\'s first second factor, otherwise ' +
      '`null`. Audited as `developer.two_factor_added` with `details.kind` `authenticator`.',
  },
  {
    method: 'DELETE', path: '/api/auth/totp', section: 'developer-auth',
    summary: "Removes the caller's authenticator app.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      '`404 not_found` when there is no authenticator. `409 target_state_conflict` names `two_factor` with rule `required_by_org` when it ' +
      'is the caller\'s last second factor and the organisation requires one. Audited as `developer.two_factor_removed` with ' +
      '`details.kind` `authenticator`.',
  },
  {
    method: 'POST', path: '/api/auth/recovery-codes', section: 'developer-auth',
    summary: 'Issues ten new recovery codes and voids the old ones.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: recoveryCodesResponse,
    errors: [...DEVELOPER_GUARD, 'target_state_conflict'], transport: 'http',
    notes:
      'The codes are shown this once. `409 target_state_conflict` names `two_factor` with rule `off` when the caller has no second factor: ' +
      'recovery codes only stand in for one. Audited as `developer.recovery_codes_generated`.',
  },

  /* ------------------------------------------- client auth (portal pages) */
  {
    method: 'GET', path: '/favicon.svg', section: 'client-auth',
    summary: 'Serves the Fleetless icon for the auth portal\'s browser tab.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'An SVG, not JSON. Those pages carry a Content-Security-Policy that admits no `data:` image, so the icon is a file on their own ' +
      'origin — the one source `img-src \'self\'` names. Cached for a day: the bytes change when the brand does, not per deploy.',
  },

  {
    method: 'POST', path: '/api/waitlist', section: 'developer-auth',
    summary: 'Adds an address to the closed-beta waiting list.',
    audience: 'developer', auth: 'none', rateLimited: true, ownerTier: false, status: 202,
    params: [], query: null, request: waitlistRequest, response: null,
    errors: ['rate_limited', 'validation_error'], transport: 'http',
    notes:
      'Answers `202` whether or not the address was already listed: the landing page\'s form must not be an oracle for who signed up. The ' +
      'operator notification is detached from the response — awaiting it made latency answer the question the status code refuses to — and is ' +
      'capped by its own global ceiling, above which the row is still written and the mail is skipped.',
  },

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
      'not_found`. At most 20 live tokens: the 21st is `409 deploy_token_limit_reached` with `{ limit, count }`. Plus and up; on Basic ' +
      '`403 plan_required`.',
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
      'revoked one may not. Plus and up.',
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
      '`action` and `action_prefix` are mutually exclusive, a cross-field rule no JSON Schema can express — this route is where it is ' +
      'enforced. Nothing redacts an event\'s `details`: it is returned exactly as the call site wrote it.',
  },
  {
    method: 'GET', path: '/api/audit/export', section: 'org',
    summary: 'Downloads every audit event matching the same filters as a CSV attachment.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: auditQuery, request: null, response: null, contentType: 'text/csv',
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      'Answers `text/csv; charset=utf-8` with a `Content-Disposition` attachment, not JSON — so it has no response schema. `AUDIT_CSV_COLUMNS` names the ' +
      'columns and their order. Takes the same filters as `GET /api/audit` but refuses `before_seq` and `limit` with `400 validation_error`: ' +
      'an export is not a page, it is everything the filter matches up to a fixed row ceiling.',
  },

  /* --------------------------------------------------------------- apps */
  {
    method: 'POST', path: '/api/apps', section: 'apps',
    summary: 'Creates an app, optionally attaching robots to it at the same time.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createAppRequest, response: appSchema,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'identifier_taken', 'quota_exceeded'], transport: 'http',
    notes:
      'Every robot id is checked before anything is created, so a bad one never leaves a robotless app to clean up. The identifier `mcp` is ' +
      'reserved by the central MCP server and refused as a `validation_error`. An app belongs to the org and to nothing inside it: the group ' +
      'an app used to be created in, and the `409 target_state_conflict` that refused the Org Admins one, are both gone with the group model. ' +
      'A new app has no default role: `default_role` is `null` until `PUT /api/apps/:id/access` sets one.',
  },
  {
    method: 'GET', path: '/api/apps', section: 'apps',
    summary: "Lists every app in the caller's org.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: appListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes: 'Answers `{ "apps": [app, …] }` — the whole org, unpaged; an org\'s app count is bounded by quota.',
  },
  {
    method: 'GET', path: '/api/apps/:id', section: 'apps',
    summary: 'Reads one app of the org, with its robots and default role.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appSchema,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An app belonging to another org reads exactly like one that does not exist — `404`, never a `403`. `default_role` is the key as stored, ' +
      'or `null` when the app has none; a key that names no role is shown as it is, and `GET /api/apps/:id/access` warns about it.',
  },
  {
    method: 'PATCH', path: '/api/apps/:id', section: 'apps',
    summary: "Changes an app's name or its attached robots.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: updateAppRequest, response: appSchema,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'The default role is not set here: `PUT /api/apps/:id/access` replaces it together with the locks, and a body that names ' +
      'a default role, by id or by key, is `400 validation_error`. ' +
      'Changing the robot set closes every live subscription the app\'s users hold, since a robot they were using may no longer be reachable.',
  },
  {
    method: 'GET', path: '/api/apps/:id/deletion-preview', section: 'apps',
    summary: 'Reports what deleting the app would destroy, without destroying it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appDeletionSummary,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The same shape the delete\'s own audit event carries, computed by the same function on purpose: the confirmation dialog and the eventual ' +
      'receipt agree by construction, and any difference between them is real drift rather than two estimates that quietly disagree. \n\n' +
      '**No `force` parameter, unlike the robot pair this is modelled on.** A robot\'s open live session is a single nameable state whose ' +
      'interruption is its own hazard, which is why that route makes the caller pass `force` explicitly. An app has no equivalent state to ' +
      'force past, and inventing one would be a guess wearing a guard\'s clothes — this preview is the guard.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id', section: 'apps',
    summary: 'Deletes an app and everything it produced.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An app outside the caller\'s org answers `404`, as an unknown id does. A full cascade — its users, server keys, ' +
      'invitations, OIDC provider configuration, mail templates, and collections with their records and history all go, recorded once as ' +
      '`app.deleted` carrying an `appDeletionSummary`. ' +
      'Its robots and the organization\'s roles are untouched: they belong to the org, not to the app. \n\n**No `force` parameter** — see ' +
      '`GET /api/apps/:id/deletion-preview`.',
  },
  {
    method: 'POST', path: '/api/apps/:id/server-keys', section: 'apps',
    summary: 'Mints a server key for the app and returns the raw secret once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: createServerKeyResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'A server key carries full app rights and outlives its creator\'s removal. The body is `{ "name": string }`, too ' +
      'trivial to be a contract shape. `key` is the only moment the raw secret exists outside the caller\'s hands — it is never in a ' +
      'listing, never in an audit event, and cannot be read back.',
  },
  {
    method: 'GET', path: '/api/apps/:id/server-keys', section: 'apps',
    summary: "Lists the app's server keys as metadata, never the secrets.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: serverKeyListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "server_keys": [serverKey, …] }`. `serverKey` names the five fields it carries rather than spreading the stored row — that ' +
      'is what keeps this listing from becoming a second place a credential leaves the cloud.',
  },
  {
    method: 'POST', path: '/api/apps/:id/server-keys/:keyId/rotate', section: 'apps',
    summary: 'Replaces a server key\'s secret in place and returns the new one once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' },
      { name: 'keyId', description: 'The server key\'s uuid, from `GET /api/apps/:id/server-keys`; a key of another app answers `404`.' },
    ],
    query: null, request: null, response: createServerKeyResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The old secret is refused from this call on, and any `/realtime` socket that authenticated with ' +
      'it is closed — rotation is what a developer reaches for when a key has leaked, and the holder of that socket is exactly who they are ' +
      'rotating against.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/server-keys/:keyId', section: 'apps',
    summary: 'Revokes a server key and closes every socket holding it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [
      { name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' },
      { name: 'keyId', description: 'The server key\'s uuid, from `GET /api/apps/:id/server-keys`; a key of another app answers `404`.' },
    ],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'The key stops working at once. Minting, rotating and revoking all decide who may speak for the whole app.',
  },

  {
    method: 'GET', path: '/api/apps/:id/access', section: 'apps',
    summary: "Reads what an app locks and which role its users get by default, with what is out of step in it.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appAccessResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An app can only lock, never extend: roles decide who may use what, and a lock takes capabilities away from every user and server key of ' +
      'the app, whatever their role. `warnings` lists what the access names that does not exist as written, such as a default role that ' +
      'is no role or a lock on a slug the robot does not have. None of it is an error. `revision` identifies the access as it stands: ' +
      'send it back with the next `PUT` and a write composed from a stale read is refused.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/access', section: 'apps',
    summary: "Replaces what an app locks and which role its users get by default.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: appAccess, response: appAccessResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'A full replacement: the body is exactly what the app has afterwards, so a lock that is not in it is lifted. A default role that is no ' +
      'role, a lock on a slug the robot does not have and a lock on a robot the app does not attach are accepted and come back as ' +
      '`warnings`. A change that can narrow rights re-checks the live subscriptions of the app\'s users at once. \n\n**Send the `revision` you ' +
      'read.** The access can change under a caller without a write of its own: a slug rename adds the new name to every lock that lists the ' +
      'old one, and detaching a robot drops its lock. A body composed before such a change would lift the lock it added, so a `revision` that ' +
      'is no longer the stored one is `409 target_state_conflict` naming `revision` (rule `stale`), and nothing is written, audited or ' +
      'announced; read the access again and compose the body anew. Left out, the body replaces whatever is stored, as before: the last ' +
      'writer wins. A `revision` that is not a revision is `400 validation_error`.',
  },
  {
    method: 'GET', path: '/api/apps/:id/effective-rights', section: 'apps',
    summary: 'Shows what one role, or one app user, may use on each robot the app attaches.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: effectiveRightsQuery, request: null, response: effectiveRightsResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'Name exactly one of `role` and `user`; both or neither is `400 validation_error`. Per attached robot, every capability is listed with ' +
      'whether it is granted, the requirement, where that came from (the entry, rule n of `access.rules`, or the organization default), the ' +
      'inherited role that satisfied it and whether the app locks it; the datasheet is the one an MCP session of that role would get. ' +
      'Only the published configuration counts: a robot with nothing published has no exposures, and its `assets` and `job_history` follow ' +
      'the organization defaults. `reachable` says whether a session of the role reaches the robot at all; a robot it does not reach is ' +
      'still listed, with every capability that explains why. A role that is no role is not an error; it answers `role_known: false` with ' +
      'nothing granted, and so does a user who is not `active`. A user of another app answers `404`. `collections` says what the role may do ' +
      'with the records of each collection of the latest published schema: read, create, and update and delete for every record, only the ' +
      'role\'s own, or none; it is empty when the app has no published schema.',
  },


  /* -------------------------------------- the app's users and invitations */
  {
    method: 'GET', path: '/api/apps/:id/users', section: 'apps',
    summary: "Lists the app's users — the developer's own customers, not the Fleetless team.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appUserListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "users": [appUser, …] }`. **A different identity space from `GET /api/org/users`**, and nothing joins the two: an app user ' +
      'belongs to exactly one app, their address is unique per app rather than globally, and the same address may exist as unrelated accounts ' +
      'in several apps of one org. No password hash, no token and no provider secret appears here — `appUser` names the fields it carries ' +
      'rather than spreading the stored row. An account that holds no role key lists with `role: null`; it reaches nothing until ' +
      '`PATCH /api/apps/:id/users/:userId` gives it one.',
  },
  {
    method: 'POST', path: '/api/apps/:id/users', section: 'apps',
    summary: 'Creates an app user directly, without an invitation or a self-registration.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: createAppUserRequest, response: appUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'email_taken', 'target_state_conflict', 'quota_exceeded'], transport: 'http',
    notes:
      'The developer-authenticated door into the app\'s user table, and the one place `409 email_taken` is an honest answer about an app user: ' +
      'the caller is authenticated into this app already, so telling them the address is taken discloses nothing they could not read from the ' +
      'listing beside it. `POST /api/client/register` answers `202` to the same fact, because there the caller is a stranger. `404 not_found` ' +
      'is the app. The `role` is a key of the organization\'s roles: a malformed one is `400 validation_error`, and a well-formed one is stored ' +
      'as given even when it names no role, which grants nothing and shows up under `dangling` of `GET /api/org/roles`. **The password policy ' +
      'answers `400 validation_error`**, not a code of its own: the ' +
      'twelve-character minimum is the `password` field\'s schema rule, and every route that takes a password refuses a ' +
      'short one exactly the way it refuses any other malformed field. An account created here is `active` immediately: a developer entering ' +
      'somebody by hand has made the decision the verification mail automates, and its address counts as proven. `409 target_state_conflict` ' +
      'names `default_role` with rule `not_set` when `role` is absent and the app has no default role — there would be no role to give the ' +
      'user, so nothing is created. \n\n**`409 quota_exceeded` when the org holds as ' +
      'many app users as `max_end_users` allows**, counted across every app of the org — the same number `GET /api/org/quotas` reports as ' +
      '`usage.max_end_users`, since the same address in two apps is two accounts. `details` carries `{ quota, limit }`, as every count quota\'s ' +
      'refusal does. The check is at **creation** only: an existing user signs in, is patched and is deleted at the quota exactly as under it, ' +
      'because a protection limit that also froze the accounts already made would be an outage rather than a limit.',
  },
  {
    method: 'GET', path: '/api/apps/:id/users/:userId', section: 'apps',
    summary: 'Reads one user of the app.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: appUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'A user of another app, or of another org, reads exactly like one that does not exist — `404`, never a `403`.',
  },
  {
    method: 'PATCH', path: '/api/apps/:id/users/:userId', section: 'apps',
    summary: "Changes an app user's display name, role or status.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: patchAppUserRequest, response: appUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'The address is immutable: it is half of what identifies the account within the app, and a rewrite would silently move every token and ' +
      'invitation addressed to the old one. Setting `status` to `blocked` ends every session the user holds and closes their live ' +
      '`/realtime` subscriptions — blocking somebody who keeps a working socket is not blocking them. Moving them back to `active` mints ' +
      'nothing; they log in again. \n\n**`active` is a way out of `blocked` and out of nothing else.** An account still ' +
      '`pending_verification` answers `409 target_state_conflict` naming `status` with rule `unverified`: activating it would let somebody ' +
      'who typed an address they do not own log in without ever spending the mailed token. Unblocking restores the status the account had — ' +
      '`active` for one whose address was proven, `pending_verification` for one blocked before it ever verified. A write that names the ' +
      'status the account already holds changes nothing and mints no event, so it does not end the sessions a re-sent form would otherwise ' +
      'have killed. A `role` is stored as given, as creation does: a malformed key is `400 validation_error`, one that names no role grants ' +
      'nothing, and the same key the user already holds changes nothing. A changed role is applied to the user\'s open subscriptions at once, ' +
      'and those the new role no longer allows end.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/users/:userId', section: 'apps',
    summary: 'Deletes an app user and ends every session they hold.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Sessions are revoked before the row goes, for the reason `DELETE /api/org/users/:id` states: a live user with a dead session is ' +
      'recoverable by retrying, a deleted user whose token still works is not. Outstanding invitations and unspent tokens for that address are ' +
      'expired with it — a link mailed before the deletion is a standing re-admission ticket. **Nothing outside this app is touched**: a ' +
      'Fleetless user sharing the address keeps their console account, and an account with the same address in a sibling app is a different ' +
      'person as far as this platform is concerned.',
  },
  {
    method: 'POST', path: '/api/apps/:id/users/:userId/reset-password', section: 'apps',
    summary: "Mails an app user a password-reset link on the developer's behalf.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 202,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: mailOutcome,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'target_state_conflict', 'method_not_allowed'], transport: 'http',
    notes:
      'The support door beside `POST /api/client/password/reset`, refused like it with `403 method_not_allowed` while the app has the ' +
      'password method off: the same one-hour token and the same link, triggered by a developer for a ' +
      'user who asked them rather than the form. **No enumeration discipline applies** — the caller is authenticated into the app and can read ' +
      'the user list — so this one answers what actually happened: `{ "mail": mailStatus }`, where `not_configured` is a deployment without a ' +
      'mailer and `failed` is the state worth somebody\'s attention. The link points at the app\'s `reset_url`, or at the hosted reset page ' +
      'when the app has configured none. `409 target_state_conflict` names `password` with rule ' +
      '`not_set` for an account that has none — an OIDC-only app user, whom a reset link would hand a second, quieter door — and `status` ' +
      'with rule `blocked` for a blocked one, since `POST /api/client/password/reset` mails a blocked account nothing and the two doors may ' +
      'not disagree. Setting the password directly is deliberately not offered; a developer who could would hold their customers\' ' +
      'credentials.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/users/:userId/two-factor', section: 'apps',
    summary: "Removes an app user's authenticator and recovery codes and ends every session they hold.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The support door for a person who lost their authenticator and their recovery codes. The authenticator and every recovery code go, ' +
      'and so does every session of the account — whoever held one may be the reason for the reset. **A user with no second factor answers ' +
      '`204` too**: that is the end state being asked for. When the app requires two-factor, the person sets it up again at their next ' +
      'sign-in, before any session exists. Audited as `app_user.two_factor_reset`.',
  },
  /* ---------------------------- the MCP clients one app user has connected */
  {
    method: 'GET', path: '/api/apps/:id/users/:userId/mcp-grants', section: 'apps',
    summary: 'Lists the MCP clients one app user has consented to.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: mcpConsentGrantListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'A consent is remembered so that a later authorization can skip the app\'s own screen, and a client\'s registration lapsing does not ' +
      'end it — so a person who approved something once had no way back and neither did the developer supporting them. This is the reading ' +
      'half of that door. \n\n**Every name here is a claim the client made about itself.** Dynamic registration takes no credential, so ' +
      '`client_name` is attacker-chosen text, unverified on every row, and `client_name_verified` is the literal `false`; a console that renders it as an ' +
      'identity is rendering a string somebody picked. **Withdrawn grants are absent** rather than listed as withdrawn: the question is what ' +
      'is connected now. \n\nThe user is scoped to the app and the app to the org, so a user of a sibling app and one that does not exist ' +
      'read identically — `404`, never a `403`. **A developer sees which clients their customer connected and nothing those clients did**: ' +
      'this route reads the consent table alone, and no scope, token or session of the person appears in it, because the authorization ' +
      'server issues no scopes at all.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/users/:userId/mcp-grants/:clientId', section: 'apps',
    summary: 'Withdraws one app user\'s consent to an MCP client, on the developer\'s behalf.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [
      { name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' },
      { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' },
      { name: 'clientId', description: 'The MCP client, as `GET /api/apps/:id/users/:userId/mcp-grants` reports its `client_id`. Not a uuid: the identifier dynamic registration issued, or the HTTPS URL of a Client ID Metadata Document, percent-encoded as one path segment (`encodeURIComponent`); the server decodes it once.' },
    ],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The support door beside `DELETE /api/client/mcp/grants/:clientId`, which is the same act by the person themselves. Audited as ' +
      '`app_user.mcp_grant_revoked`, whose `details` carry the client id and the app\'s uuid — and nothing else, in particular no token and ' +
      'no name the client chose for itself. \n\n**`204` whether or not there was anything to withdraw**, so a ' +
      'double-clicked button and a client id no grant names both land on the end state the caller asked for. The alternative — `404` for a ' +
      'client this user never approved — would make the route an oracle for which clients somebody has connected, answered before the ' +
      'listing beside it was read; and it would turn the ordinary retry into a refusal. Only a withdrawal that actually ended a standing ' +
      'agreement writes an audit event, so the log counts consents ended rather than buttons pressed. **`404` is still the app and the ' +
      'user**, which are the two things the caller must own. \n\n**It ends a session already running, at that client\'s very next call.** ' +
      'The app\'s MCP endpoint reads this table on every request, beside the account checks it already makes, so a withdrawn client is ' +
      'answered `401` with the `WWW-Authenticate` challenge that sends it back to the consent screen. The refusal is keyed on the ' +
      '`client_id` the access token carries, so it bites at the next call rather than at the next token: that token is still unexpired — ' +
      'up to fifteen minutes are left on it — and is refused anyway. Only this client stops. The person\'s other clients and their own use ' +
      'of the app are untouched, which is the difference from blocking the account (`PATCH /api/apps/:id/users/:userId`).',
  },

  {
    method: 'GET', path: '/api/apps/:id/invitations', section: 'apps',
    summary: "Lists the app's outstanding invitations, without their tokens.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appInvitationListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "invitations": [pendingAppInvitation, …] }` — pending only, since an accepted invitation is history rather than something to ' +
      'revoke. **No `accept_url`**, the rule the team listing already keeps: this list exists so a developer can see what is outstanding and ' +
      'withdraw it, and neither needs the token, while a list that carried it would turn every screenshot and browser-history entry of that ' +
      'page into a live credential for somebody else\'s account. `mail` is omitted too — it described what happened at creation time, and ' +
      're-serving it invites a reader to take it as current. An invitation that holds no role key and whose app has no default role lists ' +
      'with `role: null`; accepting or reissuing it is `409 target_state_conflict` naming `default_role`.',
  },
  {
    method: 'POST', path: '/api/apps/:id/invitations', section: 'apps',
    summary: 'Invites an address into the app with a role, and optionally mails the link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: createAppInvitationRequest, response: appInvitation,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'email_taken', 'target_state_conflict', 'rate_limited'],
    transport: 'http',
    notes:
      '**An app user, not a team member.** `POST /api/org/invitations` is the other space and leads to the console; this link leads into the ' +
      'developer\'s own app. The role is resolved and stored now, so a later change to `default_role` does not re-aim a link already sent. ' +
      'An invitation **always bypasses `allowed_domains`**. \n\nThe answer carries `accept_url`: the app\'s `invite_url` with the token in it, ' +
      'or the Fleetless-hosted invitation page when the app has configured none — so mailing it is never refused for a missing URL. ' +
      '`409 target_state_conflict` names `default_role` with rule `not_set` when `role` is absent and the app has no default role: an invitation ' +
      'that names no role has nothing to hand its acceptor, so it is refused here rather than at the acceptance a week later. A `role` that ' +
      'names no role is accepted and grants nothing; a malformed key is `400 validation_error`. `409 ' +
      'email_taken` is an address the app already has as a user; `404 not_found` is the app. ' +
      '\n\nCreating shares the reissue route\'s ceiling of **five invitation mails a minute per app**, answering `429 rate_limited` with ' +
      '`retry_after_ms`: re-creating an invitation for one address replaces it and mails again, so a limit that bound only reissue would be ' +
      'a limit on the wrong door.',
  },
  {
    method: 'POST', path: '/api/apps/:id/invitations/:invId/reissue', section: 'apps',
    summary: 'Mints a fresh token onto the same invitation and returns the new link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'invId', description: 'The invitation\'s uuid, from `GET /api/apps/:id/invitations`; an invitation of another app answers `404`.' }],
    query: null, request: null, response: appInvitation,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'target_state_conflict', 'rate_limited'], transport: 'http',
    notes:
      'The old link stops resolving the instant this returns: the row is found by token hash and the previous hash is gone. Two live links to ' +
      'one invitation would reopen the door the listing\'s missing `accept_url` closes. \n\n**The answer carries a new `id`.** The old row ' +
      'is revoked and a fresh one takes its place, so a caller holding the previous `id` gets `404` from its next revoke or reissue: re-read ' +
      'the listing after this call rather than keeping the id you sent. The new invitation holds the same role, and the seven days start ' +
      'again. An invitation that holds no role key and whose app has no default role is refused with `409 target_state_conflict` naming ' +
      '`default_role` (rule `not_set`) before the old link is revoked: set the default role, or revoke it and invite again. \n\nLimited server-side to **five ' +
      'reissues a minute per app** — shared with `POST /api/apps/:id/invitations`, since both mint a link and mail it — answering `429 ' +
      'rate_limited` with `retry_after_ms`. A disabled button is a hint, this is the limit. An invitation that has already been accepted is ' +
      'not pending and answers `404`.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/invitations/:invId', section: 'apps',
    summary: 'Revokes a pending invitation so its link stops resolving.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'invId', description: 'The invitation\'s uuid, from `GET /api/apps/:id/invitations`; an invitation of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An invitation that was already accepted is not pending and answers `404`, the same answer one that never existed gets — the account it ' +
      'created is a user now, and deleting that is `DELETE /api/apps/:id/users/:userId`. A revoked token answers `410 token_spent` at ' +
      '`POST /api/client/invitations/accept`, the same answer one that expired or never existed gets — the developer withdrew it deliberately, ' +
      'and an answer saying so would tell whoever still holds the link that it was once real.',
  },

  /* ------------------------------------------- the app's OIDC providers */
  {
    method: 'GET', path: '/api/apps/:id/oidc-providers', section: 'apps',
    summary: "Lists every OIDC provider configured on the app, enabled or not.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appOidcProviderListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "providers": [appOidcProvider, …] }` — **the management view, so a disabled provider is here** and is absent from the public ' +
      '`GET /api/client/providers`. An app may have any number: the at-most-one rule this replaces was a property of the deleted group, not of ' +
      'identity, and a developer serving two customers needs two. **No client secret appears in the answer**, by construction of ' +
      '`appOidcProvider` — a secret a response can carry is a secret in every log that captured a response, which is the rule server keys and ' +
      'the deleted group provider already kept.',
  },
  {
    method: 'POST', path: '/api/apps/:id/oidc-providers', section: 'apps',
    summary: 'Configures an OIDC provider on the app after checking that its issuer answers.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: createAppOidcProviderRequest, response: appOidcProvider,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'duplicate_slug', 'provider_misconfigured', 'idp_unavailable'],
    transport: 'http',
    notes:
      '**Discovery runs before the row is written**, so a provider that cannot work is refused while the developer is looking at the form ' +
      'rather than a week later in an app user\'s failed sign-in. `502 idp_unavailable` is an issuer that could not be reached and may work on ' +
      'a retry; `422 provider_misconfigured` is one that answered with something unusable — not a discovery document, an `issuer` disagreeing ' +
      'with the configured one, or an `authorization_endpoint`, `token_endpoint` or `jwks_uri` that is not an http(s) URL — and will answer ' +
      'the same until somebody changes the configuration. That is the whole ' +
      'reason the two codes are separate: one says wait, the other says fix it. \n\nThe issuer is **shape-checked** by `idpIssuer` (http(s), ' +
      'no credentials, query or fragment) and that is not the SSRF defence: it cannot tell a loopback dev provider from a loopback database, ' +
      'and the real check refuses loopback, link-local and private ranges at the fetch itself. `409 duplicate_slug` is a slug this app already ' +
      'uses — slugs are unique per app and immutable, since linked identities are keyed by them. `404 not_found` is the app. **The client ' +
      'secret goes in here and comes back out of nothing**: not this answer, not the read, not an audit detail.',
  },
  {
    method: 'GET', path: '/api/apps/:id/oidc-providers/:providerId', section: 'apps',
    summary: 'Reads one OIDC provider of the app, without its client secret.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'providerId', description: 'The provider\'s uuid, from `GET /api/apps/:id/oidc-providers`; a provider of another app answers `404`.' }],
    query: null, request: null, response: appOidcProvider,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'A provider of another app, or of another org, reads exactly like one that does not exist — `404`, never a `403`. The stored client ' +
      'secret is not in `appOidcProvider` and there is no route that reads one back; a developer who has lost theirs sends a replacement ' +
      'through the `PATCH`.',
  },
  {
    method: 'PATCH', path: '/api/apps/:id/oidc-providers/:providerId', section: 'apps',
    summary: "Changes a provider's name, issuer, client, scopes, linking policy or enabled flag.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'providerId', description: 'The provider\'s uuid, from `GET /api/apps/:id/oidc-providers`; a provider of another app answers `404`.' }],
    query: null, request: patchAppOidcProviderRequest, response: appOidcProvider,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'provider_misconfigured', 'idp_unavailable'], transport: 'http',
    notes:
      '**`slug` is not in the body and offering it is a `400 validation_error`** naming the field, because the request is strict: the slug is ' +
      'in the path and is what `app_user_identities` rows are keyed by, so a rename would orphan every linked account. An answer that ignored ' +
      'it silently is the failure `updateAppRequest` was made strict to avoid. \n\n**`client_secret` absent means keep the stored one**, so a ' +
      'routine scope edit need not put the secret back on the wire. Changing the issuer re-runs discovery, which is why this route carries the ' +
      'same `422 provider_misconfigured` and `502 idp_unavailable` the create does — and identities linked under the old issuer keep their ' +
      '`(provider, subject)` key rather than being re-resolved. `409 duplicate_slug` is absent because the one field that could collide cannot ' +
      'be written here. Turning `enabled` off keeps the row and its linked identities: the provider disappears from ' +
      '`GET /api/client/providers` and a start answers `provider_disabled`.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/oidc-providers/:providerId', section: 'apps',
    summary: 'Deletes an OIDC provider and every identity linked through it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'providerId', description: 'The provider\'s uuid, from `GET /api/apps/:id/oidc-providers`; a provider of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**The linked identities go with it, and the app users do not.** An account that only ever signed in through this provider survives with ' +
      'no way back in until the developer mails them a reset link or re-configures the provider — deleting the accounts instead would make a ' +
      'mistyped click destroy the developer\'s customers. Setting `enabled` to `false` on the `PATCH` is the reversible door and is what a ' +
      'developer switching a provider off should use; this one is not reversible, because a re-created provider with the same slug resolves ' +
      'no old `(provider, subject)` link. Answers `204` and `404` only: a provider in use is still deleted, since the alternative is a row ' +
      'nothing can remove.',
  },

  /* ------------------------------- the app's auth configuration and mails */
  {
    method: 'GET', path: '/api/apps/:id/auth-config', section: 'apps',
    summary: "Reads the app's auth settings: sign-in methods, two-factor, registration, pages, the hosted look and the MCP switch.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'One row per app, created with the app and never absent — an app that has configured nothing reads back the defaults rather than a ' +
      '`404`. `oidc_callback_url` is in the answer and not in the request: it is minted by the cloud from its own public base URL, is the same ' +
      'for every app and every provider, and is the value a developer registers at their identity provider. It stays read-only on every slice ' +
      'write below for a second reason: a writable callback URL would let a caller point the return leg of an OIDC sign-in, which carries an ' +
      'authorization code, at a host they own. `updated_at` is read-only for a duller one: the server stamps it on every write, and a ' +
      'client-supplied value would be a lie about when the row last changed. `hosted_pages` and `hosted_logo_url` are read-only as well: ' +
      'the cloud mints both from the auth portal\'s base URL and the app\'s identifier.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/auth-config/registration', section: 'apps',
    summary: 'Replaces who may self-register, and from where.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: putAppAuthRegistrationRequest, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      '**A replace, not a merge, and `.strict()`**: `self_registration`, `allowed_domains` and `allowed_origins` all arrive or the write is ' +
      'refused, so a client built against an older shape cannot silently clear a setting it does not know about. `oidc_callback_url` and ' +
      '`updated_at` are the server\'s, refused in this body as in every slice\'s — see `GET`\'s notes for why. ' +
      '\n\n`400 validation_error` is where the two field rules land: an entry in `allowed_domains` must be lowercase, since a capitalised one ' +
      'can never match a lowercased address, and an entry in `allowed_origins` must be a bare scheme-host-port with no path, since a browser ' +
      'sends nothing longer in its `Origin` header. Each refuses at configuration time rather than failing silently later. ' +
      '\n\nThe merge is server-side against the stored row, so this write never disturbs another slice.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/auth-config/sign-in', section: 'apps',
    summary: 'Replaces how the app\'s users sign in and whether they give a second factor.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: putAppAuthSignInRequest, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      '**A replace, not a merge, and `.strict()`**: `sign_in_methods` and `two_factor` both arrive or the write is refused. Both methods off ' +
      'is `400 validation_error` naming `sign_in_methods.password` — an app needs at least one door besides its identity providers. ' +
      '\n\nTurning a method off refuses its routes with `method_not_allowed` from the next request on; a stored password stays stored. ' +
      'Setting `two_factor` to `required` signs nobody out: each person without an authenticator sets one up at their next sign-in, before ' +
      'any session exists. Audited with both old and new values. The merge is server-side against the stored row, so this write never ' +
      'disturbs another slice.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/auth-config/urls', section: 'apps',
    summary: "Replaces the app's home page and the four pages Fleetless's mails and MCP sign-in point at.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: putAppAuthUrlsRequest, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      '**A replace, not a merge, and `.strict()`**: `app_url`, `invite_url`, `verify_url`, `reset_url` and `mcp_login_url` all arrive or ' +
      'the write is refused, so a client built against an older shape cannot silently clear a setting it does not know about. ' +
      '`oidc_callback_url` and `updated_at` are the server\'s, refused in this body as in every slice\'s — see `GET`\'s notes for why. ' +
      '\n\nEach may be `null`, and then the Fleetless-hosted page in `hosted_pages` stands in for it: nothing is refused for a missing URL. ' +
      '`400 validation_error` is where the field rules land: a URL template must be https (or `http` on `localhost`) and carry its ' +
      'placeholder exactly once — a second occurrence leaves one literal in a mailed link, refused here rather than failing silently once ' +
      'the mail is sent — and `app_url` takes the same host rule with no placeholder. `mcp_login_url` moved here from the `mcp` slice, ' +
      'because one screen owns all four pages. ' +
      '\n\nThe merge is server-side against the stored row, so this write never disturbs another slice.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/auth-config/mcp', section: 'apps',
    summary: 'Turns the app\'s MCP endpoint on or off.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: putAppAuthMcpRequest, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      '**A replace, not a merge, and `.strict()`**: `mcp_enabled` arrives or the write is refused. It used to take `mcp_login_url` as ' +
      'well, because on without a URL refused every sign-in; the hosted MCP sign-in now stands in for an unset URL, and the URL moved to ' +
      'the `urls` slice. A body still carrying it is `400 validation_error`. `oidc_callback_url` and `updated_at` are the server\'s, ' +
      'refused in this body as in every slice\'s. The merge is server-side against the stored row, so this write never disturbs another slice.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/auth-config/look', section: 'apps',
    summary: "Replaces the hosted pages' accent colour.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: putAppAuthLookRequest, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      '**A replace, and `.strict()`**: `hosted_accent` arrives, `#rrggbb` in lowercase, or `null` for the neutral shell\'s own accent. ' +
      'The logo is its own write, `PUT /api/apps/:id/auth-config/logo`, because it is an image rather than a field. The merge is ' +
      'server-side against the stored row, so this write never disturbs another slice.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/auth-config/logo', section: 'apps',
    summary: "Stores the logo the hosted pages show above the app's name.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'unsupported_media_type', 'rate_limited', 'logo_draw_unavailable'],
    transport: 'http',
    notes:
      'The body is the **raw image**, not JSON, so it has no request schema: `Content-Type` is one of `HOSTED_LOGO_TYPES` (`image/png`, ' +
      '`image/svg+xml`) and anything else is `415 unsupported_media_type`. At most `HOSTED_LOGO_MAX_BYTES` (512 KB); a larger body, or one ' +
      'that is not the image its type names, is `400 validation_error`. A new logo replaces the stored one. The hosted pages load it from ' +
      '`hosted_logo_url` as an image only, and the cloud serves an SVG sandboxed, so a script inside one never runs. \n\n**Each upload is ' +
      'also drawn once**, into the small picture the app\'s mails show, and a logo that cannot be drawn is `400 validation_error`. Drawing ' +
      'costs the server, so uploads are limited per organization: five at once, then one a minute, answering `429 rate_limited` with ' +
      '`retry_after_ms`. When too many logos already wait to be drawn on the server, or the drawing itself fails, the answer is ' +
      '`503 logo_draw_unavailable`: nothing was stored, the logo in place stays, and retrying shortly may work.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/auth-config/logo', section: 'apps',
    summary: 'Removes the logo from the hosted pages.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appAuthConfig,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers the whole configuration, with `hosted_logo_url` now `null`; the hosted pages show the app\'s name alone. An app with no ' +
      'logo answers the same: that is the end state being asked for.',
  },
  {
    method: 'GET', path: '/api/apps/:id/mail-templates', section: 'apps',
    summary: 'Lists the custom mail templates the app has, which may be none.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appMailTemplateListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "templates": [appMailTemplate, …] }` with **only the kinds that have a custom template** — at most four. A kind that does ' +
      'not appear is one using the Fleetless default text, which is an ordinary state and not a missing row. Mails to *Fleetless* users, a ' +
      'team invitation or a console sign-in code, are not in this list and are deliberately not customisable: they are about this platform, ' +
      'not about the developer\'s product.',
  },
  {
    method: 'GET', path: '/api/apps/:id/mail-templates/:kind', section: 'apps',
    summary: 'Reads one custom mail template of the app.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'kind', description: 'Which of the four mails this template replaces — a `mailTemplateKind`: `invite`, `verify`, `reset` or `login_code`.' }],
    query: null, request: null, response: appMailTemplate,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'The `kind` segment is a `mailTemplateKind`, so a fourth word is `400 validation_error` — the path names a set that is closed, and ' +
      'answering `404` about it would read as "this app has no such template" when the truth is that no app can. `404 not_found` is the app, ' +
      'or a kind this app has left on the Fleetless default: there is no stored row to read back, and inventing one would present the default ' +
      'text as something the developer wrote.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/mail-templates/:kind', section: 'apps',
    summary: 'Stores or replaces the app\'s template for one kind of mail, refusing one that does not render.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'kind', description: 'Which of the four mails this template replaces — a `mailTemplateKind`: `invite`, `verify`, `reset` or `login_code`.' }],
    query: null, request: putAppMailTemplateRequest, response: appMailTemplate,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'template_invalid', 'rate_limited'], transport: 'http',
    notes:
      'The body carries `subject`, `text` and an optional `html`, each a Liquid template; `kind` is in the path and `updated_at` is the ' +
      'server\'s, so neither may arrive. `text` is required even when `html` is given — a mail with no text part is unreadable to a client ' +
      'that refuses HTML. \n\n**Liquid runs in strict mode and every part is rendered here before anything is stored**, so `422 ' +
      'template_invalid` is an unknown variable or a syntax error rather than an empty line in a mail somebody already received. Its `details` ' +
      'is a `mailTemplateProblemDetails` naming which of the three parts failed and the renderer\'s own message, because an error that did not ' +
      'say which leaves the developer re-reading all three. The permitted variables are `MAIL_TEMPLATE_VARIABLES` and the set is closed. ' +
      'Rendering here promises nothing about send time: a template that fails for one recipient falls back to the Fleetless default and writes ' +
      'an audit event, and no answer on this route can say otherwise. \n\nA rendered part is capped while it is being written, so a template ' +
      'that would produce megabytes answers `422 template_invalid` rather than building the string first. Limited server-side to **ten calls ' +
      'a minute per app**, shared with the preview, answering `429 rate_limited` with `retry_after_ms`.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/mail-templates/:kind', section: 'apps',
    summary: 'Drops the app\'s custom template for one kind, returning that mail to the Fleetless default.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'kind', description: 'Which of the four mails this template replaces — a `mailTemplateKind`: `invite`, `verify`, `reset` or `login_code`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'The mail keeps being sent — this removes the developer\'s wording, not the message. A kind that already has no custom template answers ' +
      '`404 not_found` rather than `204`: there is nothing here to reach the end state of, and the two facts are worth telling apart to ' +
      'somebody who thinks they still have a template stored.',
  },
  {
    method: 'POST', path: '/api/apps/:id/mail-templates/:kind/preview', section: 'apps',
    summary: 'Renders a template with sample data and answers the three parts, storing nothing.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'kind', description: 'Which of the four mails this template replaces — a `mailTemplateKind`: `invite`, `verify`, `reset` or `login_code`.' }],
    query: null, request: mailTemplatePreviewRequest, response: mailTemplatePreviewResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'template_invalid', 'rate_limited'], transport: 'http',
    notes:
      'Takes the same document the PUT does and writes nothing, so a developer can see the rendered subject, text and HTML before anybody ' +
      'receives them. The sample data fills every variable in `MAIL_TEMPLATE_VARIABLES`, including `link`, which is a plausible URL and not a ' +
      'live token. `422 template_invalid` carries the same `mailTemplateProblemDetails` the PUT does, which is the point of previewing: the ' +
      'error arrives on the screen where the template is being written. `404 not_found` is the app — a kind with no stored template previews ' +
      'perfectly well, since the body being rendered is the one in the request. \n\n**The sample data does not vary with the `kind`.** ' +
      'Every kind renders against one fixed set: an invite-shaped `link` and `expires_in_hours: 24`, where a real reset mail says 1 and a ' +
      'real invitation says 168. A preview shows how the template renders, not what the recipient of that kind will read. \n\nLimited ' +
      'server-side to **ten calls a minute per app**, shared with the PUT, answering `429 rate_limited` with `retry_after_ms`: rendering is ' +
      'synchronous CPU work on the shared cloud and an unbounded loop of it is a denial of service against every other org.',
  },
  {
    method: 'POST', path: '/api/apps/:id/mail-templates/:kind/test', section: 'apps',
    summary: 'Sends the rendered template as a real mail to the calling developer.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 202,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'kind', description: 'Which of the four mails this template replaces — a `mailTemplateKind`: `invite`, `verify`, `reset` or `login_code`.' }],
    query: null, request: mailTemplatePreviewRequest, response: mailOutcome,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'template_invalid', 'rate_limited', 'target_state_conflict'],
    transport: 'http',
    notes:
      '**The recipient is the calling developer\'s own address and cannot be chosen.** A test send that named an arbitrary address would be a ' +
      'mail relay with an authentication step in front of it. The body and the sample data are the preview\'s, so what arrives is what the ' +
      'preview showed, in a real client with real HTML. \n\nThe answer is `{ "mail": mailStatus }` rather than an empty `202`, because the one ' +
      'thing a developer needs next is whether a mail actually left: `not_configured` on a deployment with no mailer looks exactly like a ' +
      'successful send otherwise, and they wait for a message nobody posted. `409 target_state_conflict` is that state made explicit where the ' +
      'deployment can already tell — there is no mailer configured at all, so nothing will be attempted. `422 template_invalid` refuses before ' +
      'sending, and `429 rate_limited` bounds how often this can be used to mail anybody, the developer included.',
  },

  /* ------------------------------------------- the team and its invites */
  {
    method: 'GET', path: '/api/org/users', section: 'users',
    summary: "Lists the organisation's Fleetless users — the team who reach the console.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: fleetlessUserListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      '**Fleetless users, not an app\'s users.** The two identity spaces are separate and nothing joins them, so an app\'s users are listed ' +
      'per app and never appear here. There is nothing to narrow by: the group filter this route used to take described a model with no ' +
      'successor, and every Fleetless user of the org is in this answer.',
  },
  {
    method: 'GET', path: '/api/org/users/:id', section: 'users',
    summary: 'Reads one Fleetless user of the org.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: fleetlessUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
  },
  {
    method: 'POST', path: '/api/org/invitations', section: 'users',
    summary: 'Invites an address onto the team and returns the accept link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createTeamInviteRequest, response: teamInvite,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'email_taken', 'plan_limit', 'forbidden', 'support_forbidden', 'support_read_only', 'legal_acceptance_required'], transport: 'http',
    notes:
      '**A Fleetless user, not an app user.** Inviting somebody into an app is `POST /api/apps/:id/invitations` and is a different link into ' +
      'a different space. `tier` is required, because "I did not think about it" and "I meant developer" must not be the same request on the ' +
      'field that decides who can remove whom. **Inviting an Owner is Owner-only** — an invitation carrying `tier: "owner"` is a promotion ' +
      'with an extra step, since the response hands back the `accept_url`. `ownerTier` is `false` here because the gate is on that value, not ' +
      'on the route: any team member may invite a developer. **This collection sits beside `/api/org/users`, not under it**: an invitation is ' +
      'not a user yet, and the old spelling put a literal `invitations` where `GET /api/org/users/:id` expects a uuid — reachable only because ' +
      'a router ranks a static segment above a parametric one.',
  },
  {
    method: 'GET', path: '/api/org/invitations', section: 'users',
    summary: 'Lists the pending team invitations of the org, without their tokens.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: pendingTeamInviteListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'No `accept_url` is in this listing, and that omission is the point: it exists so an admin can spot a backdoor invitation planted for an ' +
      'address they merely control, not so anyone can re-read a link.',
  },
  {
    method: 'DELETE', path: '/api/org/invitations/:id', section: 'users',
    summary: 'Revokes a pending invitation so its link stops resolving.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The invitation\'s uuid, as listed by `GET /api/org/invitations`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'An invitation that was already accepted is not pending and answers `404`, the same answer one that never existed gets.',
  },
  {
    method: 'POST', path: '/api/org/invitations/:id/reissue', section: 'users',
    summary: 'Mints a fresh token onto the same invitation and returns the new accept link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The invitation\'s uuid, as listed by `GET /api/org/invitations`.' }],
    query: null, request: null, response: teamInvite,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'rate_limited'], transport: 'http',
    notes:
      'The old link stops resolving the instant this returns — the row is looked up by token hash and the previous hash is gone. Two live ' +
      'links to one invitation would reopen the door the listing\'s missing `accept_url` closes. Limited server-side to once a minute per ' +
      'invitation, answering `429 rate_limited` with `retry_after_ms`; a disabled button is a hint, this is the limit. Re-issuing an ' +
      'owner-tier invitation needs Owner tier, exactly as creating one does.',
  },
  {
    method: 'POST', path: '/api/org/invitations/accept', section: 'users',
    summary: 'Spends an invitation token and creates the account it was addressed to.',
    audience: 'developer', auth: 'none', rateLimited: true, ownerTier: false, status: 204,
    params: [], query: null, request: acceptTeamInviteRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'token_spent', 'email_taken'], transport: 'http',
    notes:
      '**`204`, not a session.** The console signs in through its own OAuth portal, so a session minted here would be a second credential door ' +
      'for one account — and every security property would then have to be right in two places. **No password**: the mailed link proves the ' +
      'address, so accepting needs no code either, and the new member signs in by emailed code from then on. When the organisation requires ' +
      'two-factor, the member sets one up at their first sign-in. Unknown, expired and already-accepted tokens collapse into `410 token_spent`. ' +
      'A browser form post gets the rendered "you\'re in" page instead.',
  },
  {
    method: 'GET', path: '/accept-invite/:token', section: 'users',
    summary: 'Serves the invitation card a mailed accept link opens.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'token', description: 'The opaque invitation token from the mailed link; it is never sent as a query parameter.' }],
    query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'HTML, served by the cloud from the auth portal origin; the form on it posts to `POST /api/org/invitations/accept`. **The GET spends ' +
      'nothing** — a mail scanner opening the link must not accept the invitation — only the form\'s POST does. An unknown, spent or ' +
      'expired token renders the "link no longer valid" page at `410`, which says to ask the organisation for a new invitation: the person ' +
      'holding a dead link cannot re-issue it.',
  },
  {
    method: 'PATCH', path: '/api/org/users/:id', section: 'users',
    summary: "Changes a team member's display name.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: patchFleetlessUserRequest, response: fleetlessUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'Nothing here has a consequence a PATCH body cannot carry: the tier is its own route, because it is owner-only and has a last-owner ' +
      'guard, and the address is immutable. The audit event records which fields were addressed, never their values.',
  },
  {
    method: 'DELETE', path: '/api/org/users/:id', section: 'users',
    summary: 'Removes a team member and ends every session they hold.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'last_owner'], transport: 'http',
    notes:
      'Sessions are revoked before the row is deleted: a still-existing user with a dead session is recoverable by retrying, a deleted user ' +
      'whose old token still works is not. Any team invitation still outstanding for that address is expired too — a link mailed before the ' +
      'removal is a standing re-admission ticket. **App accounts sharing the address are untouched**, in this org and in every other: they are ' +
      'separate identities in a separate space, and deleting a colleague must not delete a customer. Removing an Owner needs Owner tier, and ' +
      'removing the last one is `409 last_owner`.',
  },
  {
    method: 'PUT', path: '/api/org/users/:id/tier', section: 'users',
    summary: 'Promotes or demotes a team member between Owner and developer tier.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: tierChangeRequest, response: fleetlessUser,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'validation_error', 'last_owner'],
    transport: 'http',
    notes:
      'Owner tier, unconditionally — this is the route the whole owner-exclusive list is about. A uuid that is not a Fleetless user of this ' +
      'org answers `404 not_found`, the same as one that does not exist anywhere: the `409 target_state_conflict` documented here until the ' +
      'two-space cut had exactly one producer, the Org Admins membership check, and went with it. Demoting the last Owner is `409 ' +
      'last_owner`, decided by a row lock inside the writing ' +
      'transaction rather than by a read beforehand. Setting the tier already held changes nothing and writes no audit event. No session is ' +
      'revoked: a tier is re-read from the row on every request, so no issued token carries a stale copy of it.',
  },

  {
    method: 'DELETE', path: '/api/org/users/:id/two-factor', section: 'users',
    summary: "Removes a team member's passkeys, authenticator and recovery codes and ends their sessions.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'Owner tier: the door for a member who lost every second factor and every recovery code. Every session of the member ends, and when ' +
      'the organisation requires two-factor they set one up again at their next sign-in. **An owner cannot reset their own** — `409 ' +
      'target_state_conflict` naming `user_id` with rule `self`; Settings › Profile is where they change it. A member with no second factor ' +
      'answers `204` too. Audited as `developer.two_factor_reset`, naming the owner who did it.',
  },

  {
    method: 'PATCH', path: '/api/org', section: 'org',
    summary: 'Renames the org, requires two-factor for its members, or both.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: patchOrgRequest, response: patchOrgResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error'], transport: 'http',
    notes:
      'Answers `{ "org": org }`. Owner tier, and the gate runs ' +
      'before the body is looked at, so a malformed patch and a forbidden one answer the same way — `403 tier_required` for a developer, ' +
      'whichever field they sent. An empty body is `400 validation_error`. Writing the values already held writes ' +
      'nothing and records no audit event. \n\n`require_two_factor` on signs nobody out: each member without a passkey or authenticator ' +
      'sets one up at their next sign-in, before any session exists, on the console and the central MCP endpoint alike. Server keys and ' +
      'robot bridges are not people and are not affected. Audited as `org.two_factor_required_changed`.',
  },





  /* --------------------------------------------------------------- mcp */
  {
    method: 'GET', path: '/.well-known/oauth-protected-resource/mcp', section: 'mcp',
    summary: 'Publishes what the MCP endpoint says about who may authorize for it.',
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: protectedResourceMetadata,
    errors: [], transport: 'http',
    notes:
      'RFC 9728, for the one central MCP endpoint. `resource` and `authorization_servers` are the same URL: the MCP server is its own ' +
      'authorization server here. One document for the whole deployment, because there is one endpoint and it is scoped to nothing ' +
      'narrower: every Fleetless user of every org authorizes for the same resource, and the token names the person.',
  },
  {
    method: 'GET', path: '/.well-known/oauth-authorization-server/mcp', section: 'mcp',
    summary: 'Publishes the authorization-server metadata an MCP client reads to sign a person in.',
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: authorizationServerMetadata,
    errors: [], transport: 'http',
    notes:
      '`registration_endpoint` being present is the whole point of the dynamic-registration work: a client that finds it registers itself and ' +
      'never asks a person for a `client_id`. `client_id_metadata_document_supported: true` says the other way in: a client that publishes a ' +
      'Client ID Metadata Document uses its HTTPS URL as `client_id`, and the server fetches it at authorize. Both are offered; MCP ' +
      '2026-07-28 prefers the document. `authorization_endpoint` is the only field that moves to the auth-portal origin when one is ' +
      'configured — `issuer`, `token_endpoint` and the resource identifier stay canonical, because a client checks a token\'s `iss` and `aud` ' +
      'against those strings and moving them would invalidate every token ever minted.',
  },
  {
    method: 'POST', path: '/mcp/oauth/register', section: 'mcp',
    summary: 'Registers an MCP client dynamically, with no app identifier and no human in the loop.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 201,
    params: [], query: null, request: dynamicClientRegistrationRequest, response: dynamicClientRegistrationResponse,
    errors: ['rate_limited'], transport: 'http',
    notes:
      'RFC 7591. **The request schema is what this endpoint accepts, not what it parses**: the handler reads the body field by field, because ' +
      '§3.2.2 distinguishes `invalid_redirect_uri` from `invalid_client_metadata` and one `safeParse` failure cannot say which of the two a ' +
      'caller earned. The shape is deliberately **not** strict, which is the schema agreeing with §3.1 rather than a gap in it — a conforming ' +
      'client sends `client_uri`, `logo_uri` and `software_id`, and both the schema and the server ignore them. `client_name` and ' +
      '`redirect_uris` are the two fields read; `grant_types`, `response_types` and `scope` are accepted and ignored. What comes back is what ' +
      'was actually granted, which §3.2.1 allows a server to substitute — this authorization server grants `authorization_code` and ' +
      '`refresh_token` to every registration. The registration carries a TTL. Refusals ' +
      'are `oauthError`; the rate limiter answers `apiError`.',
  },
  {
    method: 'GET', path: '/mcp/oauth/authorize', section: 'mcp',
    summary: 'Starts an MCP sign-in and redirects the browser to the identify card.',
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 302,
    params: [], query: oauthAuthorizeQuery, request: null, response: null, errors: [], transport: 'http',
    notes:
      '**The query schema is what this endpoint accepts, not what it parses**: the handler reads it parameter by parameter because the ' +
      'answers differ, and one parse would collapse them. ' +
      'Client and `redirect_uri` are validated first and a failure there never redirects, the same open-redirect discipline the app flow ' +
      'applies; those refusals are `oauthError`. \n\n**Three client kinds.** The one central client; a client that registered itself at ' +
      '`POST /mcp/oauth/register`; and a client whose `client_id` is the HTTPS URL of its Client ID Metadata Document ' +
      '(draft-ietf-oauth-client-id-metadata-document). The last is recognised by its `https://` prefix, which no issued id carries. Its URL ' +
      'must have a host and a path other than `/`, no dot segment, query, fragment or userinfo, and at most 512 characters, and it must be ' +
      'spelled the way a URL parser writes it back (`new URL(id).href === id`: a lower-case host, no `:443`, no escape the parser ' +
      'rewrites), so the id a grant is stored under is the only spelling of it. On a cache miss the server ' +
      'fetches the document: `GET`, no redirects followed, 5 s, at most 5,120 bytes, `200` with a JSON content type, from a public address ' +
      'only, connecting to the exact address it checked. The document must name this URL as its `client_id`, list its `redirect_uris` and ' +
      'be a public client (`token_endpoint_auth_method` absent or `none`). A valid document is cached for its `Cache-Control: max-age`, ' +
      'clamped to 5 min … 24 h (1 h without one); a failed fetch caches nothing and aborts with `invalid_client` and the cause. The fetches ' +
      'of one address share a bucket of 5 and one more a minute — a cache hit spends nothing — and a refused fetch is `invalid_client` too, ' +
      'answered in the handler rather than by a preHandler, which is why `rateLimited` is `false`. \n\n`redirect_uri` is matched exactly. ' +
      'The loopback-port wildcard of RFC 8252 §7.3 applies to the central client, whose URIs are configured ahead of time, and to a ' +
      'metadata-document client, whose static document cannot name the port a native client binds: a loopback `http` URI there may differ ' +
      'from a listed one in its port only. A client that registered itself seconds ago can name the port it bound, so it gets no wildcard. ' +
      'Nothing about the person is decided here — the next card asks for an email address, or a passkey, and the steps ' +
      'after it resolve the account; this route knows only the client.',
  },
  {
    method: 'GET', path: '/mcp/oauth/interaction/:id', section: 'mcp',
    summary: 'Serves the "what is your email address" card of an MCP sign-in.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id minted by `GET /mcp/oauth/authorize`, which redirects the browser here.' }],
    query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'HTML, and a GET rather than the body of the authorize response — so it is reloadable, bookmarkable and survives a back button, which ' +
      'the inline page it replaced was not. An expired, consumed, unknown or hand-edited interaction renders one page at `410`, and so does a ' +
      'client whose dynamic registration lapsed in between. It offers the email field and `Sign in with a passkey`, and opening it binds ' +
      'the interaction to this browser with the browser-proof cookie, which every sign-in step after it checks.',
  },
  ...developerSignInRoutes('/mcp/oauth'),
  {
    method: 'GET', path: '/mcp/oauth/consent/:id', section: 'mcp',
    summary: 'Serves the consent screen for an MCP client that registered itself.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id from the sign-in; the last sign-in step redirects the browser here.' }],
    query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'HTML. The browser-proof cookie is checked on this GET, not only on the POST. The **central** client never reaches this screen and ' +
      'renders the `410` page instead: it is configured by the operator, so there is no self-registered stranger for a person to weigh up.',
  },
  {
    method: 'POST', path: '/mcp/oauth/consent', section: 'mcp',
    summary: 'Records the allow-or-deny and sends the browser back to the MCP client.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: oauthRedirectResponse,
    errors: ['rate_limited', 'validation_error', 'token_spent'], transport: 'http',
    notes:
      'Fail-closed exactly as the app flow\'s consent POST is: the body carries the pressed button\'s `decision`, and anything that is not the ' +
      'Allow value — a missing field included — denies. A denial still answers a `redirect_to`, carrying `error=access_denied` back to the ' +
      'client, because a client that is refused must learn so from its own callback rather than from a page nobody sent it.',
  },
  {
    method: 'POST', path: '/mcp/oauth/token', section: 'mcp',
    summary: 'Exchanges an MCP authorization code for an access token.',
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: oauthTokenRequest, response: oauthTokenResponse,
    errors: [], transport: 'http',
    notes:
      '`authorization_code` mints an `mcp_session` access token bound to the central resource and a refresh token; `refresh_token` rotates that pair, ' +
      'and the presented refresh token is consumed — a second presentation revokes the session, as on `/api/auth/refresh`. The refresh token lives ninety days ' +
      'from its last use and is bound to the `client_id` it was issued to. A refresh re-reads the Fleetless user, so a removed account cannot refresh. ' +
      'Refusals are RFC 6749 §5.2\'s `oauthError`, so this route emits none of the codes in this reference. The code is single-use, PKCE-verified, and its ' +
      '`resource` must match the audience it was authorized for; a `resource` on a refresh must match the session\'s audience, and is checked before the token is consumed.',
  },

  /* ------------------------------- developer auth (the console\'s OAuth portal) */
  {
    method: 'GET', path: '/console/oauth/authorize', section: 'developer-auth',
    summary: 'Starts a console sign-in and redirects the browser to the identify card.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 302,
    params: [], query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'The authorization-code leg of the console\'s own OAuth flow: PKCE `S256` is required and `redirect_uri` must match a configured console ' +
      'callback exactly, never a prefix. Refusals use RFC 6749\'s flat `oauthError` shape, not the `apiError` envelope, so they carry none of ' +
      'the codes in this reference. A bad `redirect_uri` never redirects — until the URI is known-good, sending a browser to it is the attack; ' +
      'later errors go back to the callback as query parameters. `?prompt=create` starts at sign-up rather than sign-in.',
  },
  {
    method: 'GET', path: '/console/oauth/interaction/:id', section: 'developer-auth',
    summary: 'Serves the "what is your email address" card of a console sign-in.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id minted by `GET /console/oauth/authorize`, which redirects the browser here.' }],
    query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'HTML: the email field, `Email me a code`, and `Sign in with a passkey`. Opening it binds the interaction to this browser with the ' +
      'browser-proof cookie, which every sign-in step after it checks. An expired, consumed, unknown or hand-edited interaction ' +
      'renders one page at `410`: which of the four it was is not a fact a stranger may learn, and to the person it is one fact anyway. The ' +
      'page resolves nothing about the address typed into it, so there is no enumeration oracle here at all.',
  },
  ...developerSignInRoutes('/console/oauth'),
  {
    method: 'GET', path: '/waitlist-invite/:token', section: 'developer-auth',
    summary: 'Starts invite-bound console sign-up for a new Basic organization.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 303,
    params: [{ name: 'token', description: 'The opaque waiting-list invitation token from the mailed link; never a query parameter.' }],
    query: null, request: null, response: null, errors: ['rate_limited'], transport: 'http',
    notes:
      'Exchanges a valid seven-day invitation for a short-lived browser-proof cookie, then redirects with `303` into console sign-up. ' +
      'The response uses `Cache-Control: no-store` and `Referrer-Policy: no-referrer`; no caller-supplied redirect is accepted. ' +
      'Invalid, expired, used, declined or replaced links render the same `410` page; the per-IP backstop answers `429 rate_limited`. ' +
      'Only the invited normalized email address may register a new Basic organization under `SIGNUP_MODE=closed`, and the signup code ' +
      'still proves control of that address. Every step rechecks the unspent generation, expiry and address; re-inviting immediately ' +
      'invalidates the old link and any signup it started. The GET does not consume the invitation: final organization/Owner creation, ' +
      'waiting-list transition and single-use consumption share one transaction. The interaction binds the invitation id/generation, ' +
      'never the raw token. Tokens, proof values and recipient links stay out of the directory, logs and operator responses. ' +
      'Team invitations through `/accept-invite/:token` still join an existing organization.',
  },
  {
    method: 'GET', path: '/console/oauth/signup/:id', section: 'developer-auth',
    summary: 'Serves step one of console sign-up, the email card.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id minted by `GET /console/oauth/authorize` with `?prompt=create`.' }],
    query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'HTML: the email field and `Email me a code`, the first of three steps — email, code, organization. While the deployment runs in ' +
      'closed beta this renders the "sign-up is closed" card at `403` instead, keeping the interaction alive and pointing back at sign-in and ' +
      'the waiting list — the person may well already have an account. Under `SIGNUP_MODE=closed`, only a valid invite-bound interaction ' +
      'may continue for the invited normalized email address and a new Basic organization. Each step rechecks its unspent invitation ' +
      'generation, expiry and address; ordinary public sign-up remains refused.',
  },
  {
    method: 'POST', path: '/console/oauth/signup', section: 'developer-auth',
    summary: 'Takes the sign-up email, mails a code and hands back the code step.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null,
    errors: ['rate_limited', 'token_spent', 'signup_closed', 'validation_error', 'email_taken'], transport: 'http',
    notes:
      'A browser form post gets the code card; a JSON caller gets `{ "next", "email" }`, which has no schema. **No password**: the code ' +
      'mailed here, six digits valid ten minutes, proves the address. A per-interaction proof cookie is set here — it is what stops a third ' +
      'party from finishing a sign-up somebody else started. Sign-up is the one surface whose job is to say an address is taken, so `409 ' +
      'email_taken` is not a leak here. Under `SIGNUP_MODE=closed`, only a valid invite-bound interaction may request the code for the ' +
      'invited normalized email address; the unspent invitation generation, expiry and address are rechecked. Ordinary public sign-up ' +
      'still answers `403 signup_closed`.',
  },
  {
    method: 'POST', path: '/console/oauth/signup/code', section: 'developer-auth',
    summary: 'Checks the sign-up code and hands back the organization step.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null,
    errors: ['rate_limited', 'token_spent', 'signup_closed', 'wrong_browser', 'validation_error', 'invalid_code'], transport: 'http',
    notes:
      'A wrong code renders the code card again with the attempts left (`400 invalid_code`); a spent, expired or exhausted one is `410 ' +
      'token_spent`. The step before must have run in **this** browser (`401 wrong_browser`). A browser form post gets the organization card, ' +
      'the address shown `confirmed`; a JSON caller gets `{ "next" }`, which has no schema. Under `SIGNUP_MODE=closed`, only a valid ' +
      'invite-bound interaction may continue after rechecking its unspent invitation generation, expiry and invited normalized email ' +
      'address. Ordinary public sign-up still answers `403 signup_closed`.',
  },
  {
    method: 'POST', path: '/console/oauth/signup/organization', section: 'developer-auth',
    summary: 'Takes the organization name and creates the org and its founding Owner.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: oauthRedirectResponse,
    errors: ['rate_limited', 'token_spent', 'signup_closed', 'wrong_browser', 'validation_error', 'email_taken'], transport: 'http',
    notes:
      'The form carries `org_name` only. The org and its founding Owner are created in one transaction, and only after the code step ' +
      'confirmed the address. Both steps before must have run in **this** browser: a missing or mismatched proof cookie is `401 ' +
      'wrong_browser` and the person is sent back to step one. `409 email_taken` when the address was taken meanwhile. A browser form post ' +
      'gets a `303` to the console callback; a JSON caller gets `redirect_to` at `200`. This is the only way an organisation is created: ' +
      '`POST /api/auth/signup` is gone, because without a password it would hand a session to anybody who names an address. Under ' +
      '`SIGNUP_MODE=closed`, only a valid invite-bound interaction may create a new Basic organization for the invited normalized email ' +
      'address. Rechecking the unspent invitation generation, expiry and address, creating the org/Owner, transitioning the waiting-list ' +
      'entry and consuming the invitation happen in that same transaction. Ordinary public sign-up still answers `403 signup_closed`.',
  },
  {
    method: 'POST', path: '/console/oauth/token', section: 'developer-auth',
    summary: "Exchanges the console's authorization code for a developer session.",
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: sessionTokens, errors: [], transport: 'http',
    notes:
      'Called by the console\'s own server, never by a browser. Refusals use RFC 6749 §5.2\'s flat `oauthError` shape — it is a token endpoint, ' +
      'and that is the dialect a caller of one expects — so it emits none of the codes in this reference. Proof of possession is checked before ' +
      'the replay check, and the single-use consume is atomic, so exactly one caller ever mints. The Org Admins membership is re-read here: the ' +
      'code was minted earlier, and a user moved out in between must not get a console session.',
  },
  {
    method: 'POST', path: '/console/support/token', section: 'developer-auth',
    summary: "Exchanges an operator's one-time support grant for a console session scoped to one org.",
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: supportTokenRequest, response: supportTokenResponse, errors: ['rate_limited'], transport: 'http',
    notes:
      'Called by the console\'s own server, never by a browser — server to server only, exactly like `/console/oauth/token` beside it, but ' +
      'rate-limited where that one is not: the grant this exchanges is short-lived and worth guessing at, which a replay of the code exchange ' +
      'is not. `rate_limited` is the one code in this reference it can still answer, from the limiter itself, before the route\'s own dialect ' +
      'applies. Every other refusal uses the same RFC 6749 §5.2 flat `oauthError` shape, so this emits no other code in this reference: ' +
      '`invalid_grant` for a grant that is unknown, already used or expired, or for a verifier that does not match. Proof of possession is checked before the replay ' +
      'check, and the single-use consume is atomic, so exactly one caller ever mints from a given grant. The minted access token carries ' +
      '`kind: \'support\'` and `aud: \'console\'`, lives at most sixty minutes with no extension, and carries **no refresh token**: a support ' +
      'session that outlives its ceiling is a new grant and a new exchange, not a renewal. The session starts in `read` mode; switching one to ' +
      '`edit` is the operator side\'s `support_session_edit` command, not anything this route does.',
  },
  {
    method: 'POST', path: '/console/support/renew/fail', section: 'developer-auth',
    summary: 'Ends a current-generation support session after Console proves renewal authority failed.',
    audience: 'internal', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 204,
    params: [], query: null, request: supportRenewFailRequest, response: null,
    errors: ['validation_error', 'unauthorized', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'Internal Console-to-Cloud POST only, no CORS. Console must first verify and consume signed Operator failure evidence ' +
      'bound to its original browser flow, or let Cloud timeout/sweep close an uncompleted flow; browser flow_id or error alone ' +
      'must never trigger this call. The evidence stays at Console: this strict Cloud request has no Operator or browser field. ' +
      'Authorization: Bearer <original fl_support>; a valid old bearer must reach the ' +
      'transaction even after another flow wins its generation, so a current-generation pre-handler must not intercept it. Cloud checks ' +
      'signature, audience, original expiry, exact stored bearer hash, S256 verifier, and bound session, org, mode and immutable creator ' +
      'subject. Lock session and flow in redemption order. After proof and before mutation, compare the saved credential generation: ' +
      'stale_generation takes precedence and cannot touch the winner. Only a live, pending, unauthorised current-generation flow before ' +
      'min(flow_created_at + 120 seconds, old credential expiry) atomically records failedAt, endedAt and audit/event. Success is 204 ' +
      'with no body. Missing callback closes an unauthorised expired flow at the next session check or sweep under the same generation fence. ' +
      'No failure extends a lease or compensates a committed redemption. Every refusal is Cache-Control: no-store with ' +
      'supportRenewFailRefusal body: 400 validation_error/invalid_flow for malformed JSON; 401 unauthorized/invalid_authority for missing ' +
      'or invalid bearer or proof; 404 not_found/invalid_flow for unknown or foreign flow, or /identity_mismatch for bound identity mismatch; ' +
      '409 target_state_conflict/expired, /replayed, /session_inactive or /stale_generation. No failure response sets or clears fl_support. ' +
      'Network ambiguity is never a 204 and does not trigger an unconditional support_session.end.',
  },

  /* --------------------------------- the Fleetless-hosted app pages */
  ...HOSTED_APP_ROUTES,

  /* ---------------------------------------------------- mcp (the endpoint) */
  {
    method: 'POST', path: '/mcp', section: 'mcp',
    summary: 'The central MCP endpoint: a stateless Streamable HTTP transport carrying the robot and console tool catalogs.',
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null,
    errors: ['unauthorized', 'forbidden'], transport: 'http',
    notes:
      'JSON-RPC over MCP\'s Streamable HTTP, so neither the request nor the response is a shape contracts describes; the tool arguments and ' +
      'results are the schemas in each tool definition. **Fleetless users only** — an app\'s users reach their own app endpoint instead. ' +
      '**The bearer is verified inside the handler**, not by a route guard: the identity comes from the token and the path names none, and ' +
      'the refusal has to carry a `WWW-Authenticate` challenge that a guard shared with the REST surface does not send. `Origin` is checked ' +
      'against the cloud\'s own, and a foreign one is the `403 forbidden` above. **Both catalogs, unconditionally**: every caller admitted ' +
      'here is a Fleetless user, so the tool list has nothing left to vary with and the admin-ness check on `tools/call` is gone — a console ' +
      'tool that is still narrower than the catalog refuses for itself (`console_team_write.delete` refuses to remove an owner). ' +
      '`403 forbidden` is also what an `mcp_session` token whose subject is an **app user** gets: this endpoint serves the team only, and such ' +
      'a token belongs to its own app\'s endpoint. The code is `forbidden` rather than `mcp_disabled` because nothing is switched off — the ' +
      'caller is at the wrong server — and per-app sign-in mints exactly such tokens, so the two states must not share a word. ' +
      '`mcp_access_denied` is gone with the per-user override and the ' +
      'group flag it read: every Fleetless user has MCP access here. Stateless: a fresh transport per request, no session id, nothing ' +
      'survives the call.',
  },


  /* --------------------------------------------- mcp (one app's own server) */
  {
    method: 'POST', path: MCP_APP.endpoint, section: 'mcp',
    summary: "One app's MCP endpoint: the same stateless Streamable HTTP transport, carrying that app's robots.",
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 200,
    params: [APP_IDENTIFIER], query: null, request: null, response: null,
    errors: ['not_found', 'unauthorized', 'forbidden'], transport: 'http',
    notes:
      'JSON-RPC over MCP\'s Streamable HTTP, so neither the request nor the response is a shape contracts describes — exactly as `POST /mcp` ' +
      'is, and stateless for the same reason: a fresh transport per request, no session id, nothing surviving the call. **App users only.** ' +
      'The tools are this app\'s robots filtered by the caller\'s role, built by the same builder `GET /api/robots/:id/datasheet` ' +
      'answers, so the datasheet and the live catalog cannot drift. The console tool family belongs to the central endpoint and is ' +
      'offered here to nobody. \n\n**The bearer is verified inside the handler**, not by a route guard, for the two reasons the central ' +
      'endpoint gives — the identity comes from the token and the path names none of it, and the refusal has to carry a `WWW-Authenticate` ' +
      'challenge a guard shared with the REST surface does not send. The challenge names **this app\'s** protected-resource document (RFC ' +
      '9728\'s `resource_metadata`), which is how an MCP client discovers the right authorization server from a bare `401`; pointing it at ' +
      'the central document would send every app\'s client to the wrong sign-in. \n\n**`404 not_found` covers an identifier no app carries AND ' +
      'an app whose `appAuthConfig.mcp_enabled` is off — one answer for both, the same one the two metadata documents and `register` give.** ' +
      'A separate `403 mcp_disabled` here would hand an anonymous caller a three-way oracle (`404` = no such app, `403` = the app exists ' +
      'with MCP off, `401` = the app exists and is live), which is exactly the distinction discovery collapses; there is no point ' +
      'collapsing it in one place and publishing it in another. The switch is re-read on every request rather than cached off the token, so ' +
      'a developer turning it off ends the sessions already running, and it is decided **before the bearer is looked at** — the reverse of ' +
      'the usual order, and deliberate: it is a fact about the path, an app identifier is public, and an absent server that answered `401` ' +
      'would send a client hunting a credential no credential can satisfy. `401 unauthorized` is a missing, unverifiable or expired bearer, ' +
      'an `aud` that is not this endpoint, or **a consent this person has since withdrawn from the client the token was minted for**: the ' +
      'access token names its client, and the standing consent is re-read here on every request exactly as the account is, so ' +
      '`DELETE /api/client/mcp/grants/:clientId` and its developer twin bite at the next call rather than when the token expires. `403 ' +
      'forbidden` is a token that verifies and is not this app\'s user: another app\'s session, a Fleetless user\'s central `mcp_session`, ' +
      'an account that is `blocked` or still `pending_verification`, or a foreign `Origin`.',
  },
  {
    method: 'GET', path: MCP_APP.endpoint, section: 'mcp',
    summary: "Answers the standalone SSE stream's GET, which a stateless transport does not serve.",
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 405,
    params: [APP_IDENTIFIER], query: null, request: null, response: null,
    errors: ['not_found', 'unauthorized', 'forbidden'], transport: 'http',
    notes:
      'MCP\'s Streamable HTTP gives this path three verbs: `POST` carries JSON-RPC, `GET` opens the server-initiated SSE stream, and `DELETE` ' +
      'ends a session. This server has no sessions — the argument is in `MCP_PROTOCOL_VERSION`\'s own note, and a per-process session map is ' +
      'what breaks at the second cloud instance — so `GET` and `DELETE` answer `405`, which is what a client is built to fall back from. ' +
      '\n\n**The `405` is this cloud\'s own answer, not the SDK\'s**, and the two differ: MCP SDK 1.30.0 opens an SSE stream on ' +
      '`GET` (`handleGetRequest`) and answers `200` on `DELETE` (`handleDeleteRequest`), neither of which a stateless server has any ' +
      'business doing, so the cloud writes the `405` itself in the transport\'s own JSON-RPC error shape with `Allow: POST`. \n\n**The row exists so that the `405` is not a `404`.** An unregistered verb answers ' +
      '`404`, and at a path whose last segment is an app identifier a `404` already means *no such app* — so an unregistered verb and an ' +
      'unknown app would answer identically. Registering the verb lets the endpoint say "this app\'s server is here; this verb is not ' +
      'part of it". The central `/mcp` registers neither verb and does not need to: its path takes no parameter, so nothing can misread its ' +
      '`404`. \n\n**The `405` body is the transport\'s JSON-RPC error object, not the `apiError` envelope.** The three codes above are the ' +
      'refusals that come *first* — the app, its switch, then the bearer, in the order `POST` describes — and they are `apiError` because ' +
      'they are answered before the transport is reached at all. If this server ever becomes stateful, this row and the `DELETE` beside it ' +
      'are where that lands, and the cloud\'s route-manifest test is what would make both repositories notice.',
  },
  {
    method: 'DELETE', path: MCP_APP.endpoint, section: 'mcp',
    summary: 'Answers the session-termination DELETE, which a stateless transport has no session to end.',
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 405,
    params: [APP_IDENTIFIER], query: null, request: null, response: null,
    errors: ['not_found', 'unauthorized', 'forbidden'], transport: 'http',
    notes:
      'The other half of what the `GET` row above explains, and registered for the same reason: without a row here, a client tidying up after ' +
      'itself would read `404` and could not tell a stateless server from an app that does not exist. `405`, from the same transport, with ' +
      'the same three refusals ahead of it. A caller that wants a session to end simply stops sending requests — there is no server-side state ' +
      'for this verb to remove, which is the point rather than a limitation.',
  },
  {
    method: 'GET', path: MCP_APP.protectedResourceMetadata, section: 'mcp',
    summary: "Publishes what one app's MCP endpoint says about who may authorize for it.",
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [APP_IDENTIFIER], query: null, request: null, response: protectedResourceMetadata,
    errors: ['not_found'], transport: 'http',
    notes:
      'RFC 9728, for the resource `<PUBLIC_API_BASE_URL>/mcp/<identifier>`. `resource` and `authorization_servers` are the same URL: each ' +
      'app\'s MCP server is its own authorization server, as the central one is, and that identity is what keeps one app\'s tokens out of ' +
      'another\'s — the audience a token carries is this app\'s endpoint URL and nothing broader. \n\n**The identifier goes last, after the ' +
      'document name.** §3.1 inserts `/.well-known/oauth-protected-resource` *before* the resource\'s path, so the document for `/mcp/<id>` is ' +
      'at `/.well-known/oauth-protected-resource/mcp/<id>`; a hand-written `/.well-known/oauth-protected-resource/<id>` is a path no ' +
      'conforming client ever fetches. `MCP_APP_PATHS` builds both, which is why this row does not spell either. \n\n**An app with MCP ' +
      'switched off answers `404`, the same as an identifier no app carries, and that is a decision rather than a gap.** A metadata document ' +
      'is present or it is absent; `403` is not a state a client\'s discovery code models, and one that met it would either error out or ' +
      'retry forever. Nothing is being hidden — the identifier is public and is in this very path — the two answers are simply the same ' +
      'answer: there is no MCP server here to authorize for. **Every other unauthenticated route on this surface says the same** — the ' +
      'authorization-server document, `register`, `authorize` and the transport itself all answer `404` for both states, so nothing an ' +
      'anonymous caller can reach distinguishes them. A person whose app has the switch off learns that from the console, not from a ' +
      'status code a stranger can also read.',
  },
  {
    method: 'GET', path: MCP_APP.authorizationServerMetadata, section: 'mcp',
    summary: "Publishes the authorization-server metadata an MCP client reads to sign in to one app.",
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [APP_IDENTIFIER], query: null, request: null, response: authorizationServerMetadata,
    errors: ['not_found'], transport: 'http',
    notes:
      'RFC 8414, for the issuer `<PUBLIC_API_BASE_URL>/mcp/<identifier>` — the same path rule as the document above, and the same `404` for a ' +
      'switched-off app. `registration_endpoint` is present for the reason the central document states: a client that finds it registers ' +
      'itself and never asks a person for a `client_id`, and `client_id_metadata_document_supported` is `true` as there. \n\n**`issuer`, `token_endpoint` and the resource identifier are minted from the ' +
      'canonical public base, never from the friendly `mcp.fleetless.dev` alias or the request\'s `Host`**, because a client checks a minted ' +
      'token\'s `iss` and `aud` against these exact strings. \n\n**Unlike the central document, `authorization_endpoint` does not move to an ' +
      'auth-portal origin**: the authorization step renders no page itself. It redirects to the app\'s own `mcp_login_url`, or to the ' +
      'hosted MCP sign-in on the auth portal when the app has configured none.',
  },
  {
    method: 'POST', path: MCP_APP.register, section: 'mcp',
    summary: 'Registers an MCP client dynamically for one app, with no human in the loop.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 201,
    params: [APP_IDENTIFIER], query: null, request: dynamicClientRegistrationRequest, response: dynamicClientRegistrationResponse,
    errors: ['rate_limited', 'not_found'], transport: 'http',
    notes:
      'RFC 7591, the same wire and the same handler as `POST /mcp/oauth/register` — one implementation, because a ' +
      'second answer to "is this redirect URI acceptable" would agree with the first only by luck. The request schema is what the endpoint ' +
      'accepts rather than what it parses, for the reason that row gives: §3.2.2 needs two distinguishable refusals and one `safeParse` ' +
      'failure offers one. `client_name` and `redirect_uris` are read; `grant_types`, `response_types` and `scope` are accepted and ignored, ' +
      'and what comes back is what was actually ' +
      'granted, which §3.2.1 allows — this authorization server grants `authorization_code` and `refresh_token` to every registration. ' +
      'The registration carries a TTL. \n\n**The registration is scoped to this app.** A `client_id` minted here ' +
      'authorizes at this app\'s endpoint and nowhere else, so a client registered against one app cannot walk into another\'s authorize with ' +
      'it, and a developer who switches MCP off is not left with strangers\' registrations valid somewhere adjacent. \n\nRefusals are ' +
      '`oauthError`; the rate limiter and `404 not_found` answer `apiError`. That `404` covers an unknown identifier **and** an app with the ' +
      'switch off, mirroring the two metadata documents this endpoint is discovered from — a client that could not read those has no business ' +
      'registering here, and giving it a third distinct answer would only tell it something the documents deliberately do not.',
  },
  {
    method: 'GET', path: MCP_APP.authorize, section: 'mcp',
    summary: "Starts an MCP sign-in and redirects the browser to the app's own login page, or to the hosted one.",
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 302,
    params: [APP_IDENTIFIER], query: oauthAuthorizeQuery, request: null, response: null,
    errors: ['not_found'], transport: 'http',
    notes:
      'The same query as `GET /mcp/oauth/authorize`, read the same way — parameter by parameter, because the answers differ and one parse ' +
      'would collapse them. \n\n**This route renders no page.** It writes an interaction — ten minutes, as the OIDC ones live ' +
      '— and redirects to `appAuthConfig.mcp_login_url` with `{interaction}` filled in. The app then authenticates the person with its own ' +
      'UI, reads `GET /api/client/mcp/interactions/:id` to show the client\'s claimed name, its domain and where the answer goes, and calls approve or ' +
      'deny. **An app with no `mcp_login_url` is redirected to the hosted MCP sign-in** (`GET /app/:appIdentifier/mcp/:interaction`), ' +
      'which runs the same steps on the auth portal; nothing is refused for a missing URL. \n\nClient and `redirect_uri` are validated first and a failure there never redirects — the open-redirect discipline `GET ' +
      '/mcp/oauth/authorize` and `GET /api/client/oidc/:slug/start` both keep — and those refusals are RFC 6749\'s flat `oauthError`, which ' +
      'is why none of them appear above. A client is one that registered itself at this app, or a Client ID Metadata Document client, ' +
      'fetched, cached and rate limited exactly as at `GET /mcp/oauth/authorize`; one document serves every app. `redirect_uri` is matched ' +
      '**exactly** against the registration or the document, with a loopback-port wildcard for a document\'s loopback URIs only: a ' +
      'self-registered client named the port it bound minutes ago, so a wildcard there would only widen where a stolen `client_id` may ' +
      'send a browser. \n\nThe code above is the `apiError` envelope because it is a refusal about the **app**, ' +
      'decided before an OAuth parameter is looked at. **`404 not_found` covers an identifier no app carries AND an app with MCP switched ' +
      'off** — the same single answer the two metadata documents, `register` and the transport give. An earlier draft answered `403 ' +
      'mcp_disabled` here, on the argument that a client which registered while the switch was on is owed the difference between "turned ' +
      'off" and "mistyped"; that argument does not survive the caller being anonymous. This route takes no credential, so the extra code ' +
      'was readable by anyone who could type an identifier, and it handed back precisely the existence distinction every neighbouring ' +
      'route collapses. `mcp_disabled` survives only where the caller has already proved they belong to the app — the two decision routes ' +
      'under `/api/client/mcp/interactions/:id`.',
  },
  {
    method: 'POST', path: MCP_APP.token, section: 'mcp',
    summary: "Exchanges one app's MCP authorization code for an access token.",
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [APP_IDENTIFIER], query: null, request: oauthTokenRequest, response: oauthTokenResponse,
    errors: [], transport: 'http',
    notes:
      '`authorization_code`, PKCE-verified and single-use, and `refresh_token`, which rotates the pair the exchange minted; the refresh token lives ninety days from its last use, is bound to its client and to this app, and a refresh re-reads the app user\'s status and their standing consent to the client, so a block or a withdrawn consent ends the session at its next refresh at the latest. ' +
      '**The `aud` is this app\'s endpoint URL on the canonical public base**, and the code\'s `resource` must match ' +
      'it — that is the whole of what stops a token minted for one app being spent at another\'s endpoint. \n\n**Every refusal is RFC 6749 ' +
      '§5.2\'s `oauthError`, so this route emits none of the codes in this reference — including the ones about the app.** An unknown ' +
      'identifier and a switched-off app are `invalid_client` here, not the `404` and `403` the authorize route beside it answers. The ' +
      'difference is who reads the answer: authorize is walked by a browser and its refusal is read by a person, while this endpoint is ' +
      'called by a client\'s own code in the middle of a flow, and handing that code an envelope its OAuth library cannot parse turns a clean ' +
      'refusal into an unexplained crash.',
  },

  /* -------------------------------------------------- app-user (client) auth */
  {
    method: 'POST', path: '/api/client/login', section: 'client-auth',
    summary: 'Signs an app user in with an app identifier, an email address and a password.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientLoginRequest, response: clientSignInResult,
    errors: ['rate_limited', 'validation_error', 'invalid_credentials', 'method_not_allowed'], transport: 'http',
    notes:
      'One refusal for every miss — unknown app, unknown address, wrong password, a `blocked` account and one still `pending_verification` — ' +
      'because the caller supplies the `app_identifier` unauthenticated, so "this app knows this user" is not a fact the answer may carry. ' +
      'The argon2 verify is paid unconditionally, including for an unknown app identifier, so response time is not an oracle either. ' +
      '\n\n**The answer is a `clientSignInResult`**: session tokens, or a `twoFactorChallenge` when the person has a confirmed authenticator ' +
      'or the app requires one — then no session exists until `POST /api/client/two-factor/verify` or the setup is done. `403 ' +
      'method_not_allowed` when the app has the password method off; it names the app\'s policy, not a person.',
  },
  {
    method: 'POST', path: '/api/client/login/code', section: 'client-auth',
    summary: 'Mails a six-digit sign-in code, and answers the same whether or not the address exists.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 202,
    params: [], query: null, request: clientLoginCodeRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'not_found', 'method_not_allowed'], transport: 'http',
    notes:
      '**`202` and an empty body for every request the policy allows**, in status, body and timing, whether or not the address names an ' +
      'active account of this app — a decoy like `POST /api/client/resend-verification`, so this is no enumeration oracle. A mail goes out ' +
      'for an `active` account and for one still `pending_verification` — spending the code proves the address, as the verification link ' +
      'would — and never for a `blocked` one or an unknown address. The code is six digits, valid ten minutes, takes five wrong attempts, and a new request expires ' +
      'the previous one for the same address; a request within sixty seconds of the last sends no second mail. The address is trimmed and ' +
      'compared case-insensitively. `404 not_found` is the **app identifier**, never the address; `403 method_not_allowed` when the app has ' +
      'the email-code method off. Limited per app, address and IP, so it cannot be used to mail somebody repeatedly.',
  },
  {
    method: 'POST', path: '/api/client/login/code/verify', section: 'client-auth',
    summary: 'Spends a mailed sign-in code and answers a session or a two-factor challenge.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientLoginCodeVerifyRequest, response: clientSignInResult,
    errors: ['rate_limited', 'validation_error', 'invalid_code', 'token_spent', 'method_not_allowed'], transport: 'http',
    notes:
      'A wrong code is `400 invalid_code` with `details.attempts_left` (`invalidCodeDetails`). A code that is spent, past its ten minutes, ' +
      'out of attempts, or was never mailed is `410 token_spent` — one answer, because telling them apart would say whether a code was ever ' +
      'sent to that address; the recovery is the same, ask for a new code. The address is trimmed and compared case-insensitively, so the ' +
      'address typed at the request and here need not match in case. \n\n**The answer is a `clientSignInResult`**, like the password ' +
      'login: tokens, or a `twoFactorChallenge` when the person has an authenticator or the app requires one. A pending-verification account ' +
      'that spends a code is activated — reading a mail at that address is the proof verification asks for.',
  },
  {
    method: 'POST', path: '/api/client/register', section: 'client-auth',
    summary: 'Creates an app user in the `pending_verification` state and mails them a verification link.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 202,
    params: [], query: null, request: clientRegisterRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'not_found', 'registration_closed', 'domain_not_allowed', 'target_state_conflict', 'quota_exceeded'],
    transport: 'http',
    notes:
      '**`202` and an empty body for every request policy allows** — a new address, one this app already knows and one it does not answer ' +
      'identically, in status, body and timing. An answer that depended on existence would be the account-enumeration oracle the whole ' +
      'client family is built to avoid. The account cannot log in until the mailed link is spent; `POST /api/client/verify-email` is what ' +
      'does that. \n\n**An address on an account still `pending_verification` is re-registered, not ignored.** The password and display name ' +
      'from this call replace what is stored, every outstanding verification link for the address stops working, and a fresh one is mailed. ' +
      'Otherwise whoever typed an address first would own the password of the account its real owner later verifies. An address on an ' +
      '`active` account changes nothing and sends nothing — that account has already been proven, and its way back in is ' +
      '`POST /api/client/password/reset`. Neither case is visible in the answer. ' +
      '\n\nThe refusals it *does* make are about policy or about what the caller typed, never about a person. `403 registration_closed` when the ' +
      'app has self-registration off and `403 domain_not_allowed` when the address is outside `allowed_domains`: both are the developer\'s own ' +
      'configuration, and a stranger learns the app\'s policy rather than who is in it. **A password under twelve characters is part of that ' +
      '`400 validation_error`** and not a code of its own — the minimum is the `password` field\'s schema rule, and the error names the field, ' +
      'which is what a form needs to mark it. The same `400` names `password` when one is missing while the app\'s password method is on, ' +
      'or sent while it is off: an email-code-only app registers people without one. `404 not_found` names an ' +
      '**app identifier no app carries**, and never an address: an app identifier is already public (it is in the MCP metadata path and in the ' +
      'developer\'s own URLs), while collapsing it into `registration_closed` sent a developer who mistyped their own identifier hunting a ' +
      'configuration bug that was not there. `409 target_state_conflict` naming `default_role` with rule `not_set` when the app has no default ' +
      'role — there would be no role to give the person. A default that names no role is not a refusal: the account holds the key and ' +
      'reaches nothing. An app with no `verify_url` is not refused: the mailed link points at the hosted confirmation page instead. ' +
      '\n\n**`409 quota_exceeded` when the org is at its `max_end_users` limit**, counted across every app of the org. It is the one refusal ' +
      'here that is answered **before the address is looked at** — and that ordering is the point rather than an implementation detail: a ' +
      'quota checked after the existence branch would answer `202` for an address the app already knows and `409` for one it does not, which ' +
      'is precisely the enumeration oracle every other line of this route exists to close. At the quota, every registration is refused ' +
      'identically, including one that would only have re-mailed a pending account\'s link.',
  },
  {
    method: 'POST', path: '/api/client/verify-email', section: 'client-auth',
    summary: 'Spends a verification token, activates the account and answers a session.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientVerifyEmailRequest, response: clientSignInResult,
    errors: ['rate_limited', 'validation_error', 'token_spent'], transport: 'http',
    notes:
      '**The answer is a session, not a `204`** — or, as on every sign-in step, a `twoFactorChallenge` when the app requires two-factor ' +
      '(`clientSignInResult`). Somebody who has just proved they can read the mail should not be asked to type their ' +
      'password again on the next screen, and the app has an access token to carry them into it. The token is spent first and the account is ' +
      'activated second, as **two writes**: the spend is the atomic one, so a link opened twice cannot mint two sessions, but a process that ' +
      'died between them would leave a spent token on an account still `pending_verification`, whose recovery is ' +
      '`POST /api/client/resend-verification`. Spending the token also proves the address, so a later `PATCH` may return the account to ' +
      '`active` after a block. ' +
      '\n\n**One refusal for every token that does not work: `410 token_spent`** — unknown, past its twenty-four hours, or already used. ' +
      'There is one code because distinguishing them would tell a stranger whether a token ever existed, and because the recovery is the same ' +
      'in all three cases: ask for a fresh link with `POST /api/client/resend-verification`. An app rendering this refusal should offer that ' +
      'and nothing conditional on which of the three it was.',
  },
  {
    method: 'POST', path: '/api/client/resend-verification', section: 'client-auth',
    summary: 'Mails the verification link again, and answers the same whether or not the address exists.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 202,
    params: [], query: null, request: clientResendVerificationRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'not_found'], transport: 'http',
    notes:
      '**`202` in status, body and timing** for an address that names a `pending_verification` account, one that names an already-active ' +
      'account, and one that names nothing at all. A mail is sent only in the first case. This is the same discipline `POST ' +
      '/api/client/register` keeps, by the other door: an answer that varied here would undo it. `404 not_found` is the **app identifier** and ' +
      'nothing else, exactly as on `register` — the address is never the subject of a refusal. Limited per app, address and IP, so this cannot ' +
      'be used to mail somebody repeatedly.',
  },
  {
    method: 'POST', path: '/api/client/password/reset', section: 'client-auth',
    summary: 'Mails an app user a reset link, and answers the same either way.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 202,
    params: [], query: null, request: clientPasswordResetRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'not_found', 'method_not_allowed'], transport: 'http',
    notes:
      'The pair of app identifier and address is the identifier: an app user\'s address is unique only within their app. ' +
      '`403 method_not_allowed` when the app has the password method off — a reset link whose confirmation would be refused is not mailed; ' +
      'the code names the app\'s policy, not a person. ' +
      'Status, body and timing are identical for a known and an unknown address. An account with no password — one created through an ' +
      'identity provider — is mailed nothing and still answers `202`. `404 not_found` is the **app identifier**, never the address. The link ' +
      'points at the app\'s `reset_url`, or at the hosted reset page when the app has configured none.',
  },
  {
    method: 'POST', path: '/api/client/password/reset/confirm', section: 'client-auth',
    summary: 'Spends a reset token, sets the new password and answers a fresh session.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientPasswordResetConfirmRequest, response: clientSignInResult,
    errors: ['rate_limited', 'validation_error', 'token_spent', 'method_not_allowed'], transport: 'http',
    notes:
      '**A new password does not bypass the second factor**: a person with an authenticator, or in an app that requires one, gets a ' +
      '`twoFactorChallenge` instead of tokens (`clientSignInResult`), and the authenticator stays on. `403 method_not_allowed` when the app ' +
      'has the password method off. \n\n**Every refresh family of that account is revoked**, then a fresh pair is minted for the caller — a forgotten password is one of the two ' +
      'states where somebody else may be holding a live session, and the person completing the reset is the one who should keep theirs. The ' +
      'account is activated if it was still `pending_verification`: reading a mail at that address is the same proof verification asks for. ' +
      '\n\n**One refusal for every token that does not work: `410 token_spent`** — unknown, past its hour, or already used. There is one code ' +
      'because distinguishing them would tell a stranger whether a token ever existed, and the recovery is identical either way: ask for a new ' +
      'link. A replacement password under twelve characters is a `400 validation_error` naming the `new_password` field — the twelve-character ' +
      'minimum is that field\'s schema rule, and it is refused the way any other malformed field is.',
  },
  {
    method: 'POST', path: '/api/client/invitations/accept', section: 'client-auth',
    summary: 'Spends an invitation token, creates or activates the app user and answers a session.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientAcceptInvitationRequest, response: clientSignInResult,
    errors: ['rate_limited', 'validation_error', 'token_spent', 'email_taken', 'target_state_conflict', 'quota_exceeded'], transport: 'http',
    notes:
      '**An app invitation, not a team one.** `POST /api/org/invitations/accept` is the other space and answers `204`; this one answers a ' +
      'session, because the person is landing in the developer\'s app and there is no second door for them to sign in through. The role is the ' +
      'one the invitation fixed at creation, so a later change to the app\'s default role does not re-aim a link already in somebody\'s inbox, ' +
      'and the invitation **bypasses `allowed_domains`** — a developer inviting somebody by hand has already made the decision the whitelist ' +
      'automates. The answer is a `clientSignInResult`: a `twoFactorChallenge` instead of tokens when the app requires two-factor. ' +
      '`password` is required while the app\'s password method is on and refused while it is off, both as `400 validation_error` naming ' +
      'the field. \n\n**One refusal for every token that does not work: `410 token_spent`** — unknown, expired past the seven days, revoked by ' +
      'the developer, or already accepted. There is one code because telling them apart would say whether a token ever existed, and because ' +
      'the one thing the holder of a dead link can do is ask the developer for a new one, whichever of the four it was. A chosen password ' +
      'under twelve characters is part of the `400 validation_error`, naming the `password` field. `409 email_taken` is an address this app ' +
      'has acquired since the invitation was written **as an account that is already in use** — the invitation stays outstanding rather ' +
      'than being spent, so the developer can revoke it or point the person at the login. An address that registered itself and is still ' +
      '`pending_verification` is not that state: accepting sets the password the invitee just chose, activates the account and gives it the ' +
      'invitation\'s role, because reading the invitation mail proves the address the verification link was waiting on. \n\n`409 ' +
      'target_state_conflict` names `default_role` with rule `not_set` when the invitation holds no role key (it lists with `role: null`) ' +
      'and the app has no default role to fall back on: there is no access to hand the acceptor, and creating an account with none would ' +
      'be worse than saying so. A role deleted since the invitation was issued is no obstacle: the account is created holding the key and ' +
      'reaches nothing. ' +
      '\n\n**`409 quota_exceeded` when accepting would CREATE an account and the org is at its `max_end_users` limit**, counted ' +
      'across every app of the org. An invitation that names a row the developer already created, and one whose address is held by an ' +
      'unfinished self-registration, both finish an account that already counts — those are not refused, because the org is not one account ' +
      'larger afterwards. The token is not spent by the refusal: the developer can raise the limit, or delete somebody, and the same link ' +
      'still works.',
  },
  {
    method: 'POST', path: '/api/client/refresh', section: 'client-auth',
    summary: 'Rotates an app-user refresh token and mints a fresh access token.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientRefreshRequest, response: sessionTokens,
    errors: ['rate_limited', 'validation_error', 'token_expired', 'token_revoked'], transport: 'http',
    notes:
      'The account is re-proved here, not just the token: refresh is where every session eventually re-proves itself, so a user who was ' +
      'blocked or deleted loses the family here even if the proactive revoke had not landed. A family minted from a `resource`-carrying token ' +
      'exchange keeps its audience across every rotation.',
  },
  {
    method: 'POST', path: '/api/client/logout', section: 'client-auth',
    summary: 'Revokes an app-user refresh family.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 204,
    params: [], query: null, request: clientLogoutRequest, response: null,
    errors: ['rate_limited', 'validation_error'], transport: 'http',
    notes:
      '**`204`, and a token the server does not recognise gets it too** — the end state a caller asked for is the end state they get, and ' +
      'distinguishing the two would say whether a token ever existed. It answered a body until 2026-09-05, reporting what was left of the ' +
      'session at the identity provider; that belonged to the hosted login flow, where Fleetless owned the browser. The developer\'s app owns ' +
      'it now and redirects to its own provider itself, knowing which one it is. Open `/realtime` sockets for the session are closed.',
  },
  {
    method: 'POST', path: '/api/client/password/change', section: 'client-auth',
    summary: "Changes an app user's own password and answers a fresh session.",
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: passwordChangeRequest, response: sessionTokens,
    errors: [...CLIENT_GUARD, 'validation_error', 'invalid_credentials', 'target_state_conflict', 'method_not_allowed'], transport: 'http',
    notes:
      '`403 method_not_allowed` when the app has the password method off: a stored password stays stored but is not in use, so it is not ' +
      'changed either. ' +
      'The guard admits all three caller kinds, but a password belongs to an app user specifically — a developer bearer or a server key ' +
      'reaching this is `401 unauthorized`. Every other session of the account ends; the answer is the replacement pair, so the tab that made ' +
      'the change stays signed in. An app user belongs to one app, so "every session" is this app\'s. An account that has **no password** — ' +
      'an OIDC-only app user, which the schema admits — answers `409 target_state_conflict` naming the `password` field with rule `not_set`, ' +
      'not `401`: the session is live and the token is fine, it is the account that has nothing to change, and telling such a caller to sign ' +
      'in again sends them round a loop that ends here.',
  },
  {
    method: 'GET', path: '/api/client/me', section: 'client-auth',
    summary: 'Answers who the calling token is and what it is allowed to reach.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: clientIdentity,
    errors: [...CLIENT_GUARD], transport: 'http',
    notes:
      'The one route that answers for all three caller kinds — a developer bearer, an app-user bearer and a server key — which is why the ' +
      'shape names each of `developer_id`, `app_user_id` and `server_key_id` and fills exactly one. `role` is the organization role an app ' +
      'user holds, as its key and display name; it is `null` for a developer and a server key, and for an app user whose key names no role ' +
      '(the role was deleted), who signs in and reaches nothing.',
  },

  /* ------------------------------------------------ app-user two-factor */
  {
    method: 'POST', path: '/api/client/two-factor/verify', section: 'client-auth',
    summary: 'Answers a two-factor challenge with an authenticator or recovery code, and answers the session.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientTwoFactorVerifyRequest, response: sessionTokens,
    errors: ['rate_limited', 'validation_error', 'invalid_code', 'token_spent'], transport: 'http',
    notes:
      'The challenge is the one a sign-in step answered with `two_factor_required`; it lives five minutes and takes five wrong codes, after ' +
      'which it is `410 token_spent` and the sign-in starts over. A wrong code is `400 invalid_code` with `details.attempts_left`. **A code ' +
      'is accepted at most once**: the same authenticator code sent twice, even at the same moment, signs in exactly once. A recovery code is ' +
      'spent by its use and audited as `app_user.recovery_code_used`. Exactly one of `code` and `recovery_code`, or `400 validation_error`.',
  },
  {
    method: 'POST', path: '/api/client/two-factor/setup', section: 'client-auth',
    summary: 'Starts an authenticator setup and answers its secret and otpauth URL.',
    audience: 'client', auth: 'in_handler', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientTwoFactorSetupRequest, requestOptional: true, response: twoFactorSetupResponse,
    errors: ['rate_limited', 'validation_error', 'token_spent', 'unauthorized', 'target_state_conflict'], transport: 'http',
    notes:
      '**Two ways in, decided in the handler.** During sign-in the body carries the `two_factor_setup_required` challenge, and that is the ' +
      'credential; from the app\'s own account settings the app user\'s bearer is, with no challenge and an empty or missing body. Neither ' +
      'is `401 unauthorized`, and a ' +
      'dead challenge is `410 token_spent`. `409 target_state_conflict` names `two_factor` with rule `off` when the app\'s policy is `off`. ' +
      'The secret is not in use until `POST /api/client/two-factor/setup/confirm` accepts a code from it; a second call replaces a pending ' +
      'secret, and an account that already has an authenticator keeps it until the new one is confirmed.',
  },
  {
    method: 'POST', path: '/api/client/two-factor/setup/confirm', section: 'client-auth',
    summary: 'Confirms the new authenticator with a code and answers the recovery codes and a session.',
    audience: 'client', auth: 'in_handler', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientTwoFactorSetupConfirmRequest, response: clientTwoFactorSetupConfirmResponse,
    errors: ['rate_limited', 'validation_error', 'invalid_code', 'token_spent', 'unauthorized'], transport: 'http',
    notes:
      'The same two ways in as `setup`. A code that does not match the pending secret is `400 invalid_code`; no pending setup, or a dead ' +
      'challenge, is `410 token_spent`. On success the authenticator is on, ten recovery codes are issued — shown this once, any earlier set ' +
      'void — and the answer carries a session: the one the sign-in was waiting for, or, from account settings, a fresh one while every other ' +
      'session of the account ends. Audited as `app_user.two_factor_enabled`.',
  },
  {
    method: 'DELETE', path: '/api/client/two-factor', section: 'client-auth',
    summary: "Turns the signed-in app user's authenticator off.",
    audience: 'client', auth: 'developer_or_client', rateLimited: true, ownerTier: false, status: 204,
    params: [], query: null, request: clientTwoFactorDisableRequest, response: null,
    errors: [...CLIENT_GUARD, 'rate_limited', 'validation_error', 'invalid_code', 'target_state_conflict'], transport: 'http',
    notes:
      'The app user\'s own door; a developer bearer or a server key is `401 unauthorized`, because the factor is the person\'s. A current ' +
      'code proves they still hold the authenticator: a stolen session alone cannot remove it. The authenticator and every recovery code go. ' +
      '`409 target_state_conflict` names `two_factor` with rule `required` while the app requires two-factor, and with rule `off` when there ' +
      'is none to remove. Audited as `app_user.two_factor_disabled`. The developer\'s support door is `DELETE ' +
      '/api/apps/:id/users/:userId/two-factor`.',
  },

  /* ---------------------------------------- app-user sign-in through an IdP */
  {
    method: 'GET', path: '/api/client/providers', section: 'client-auth',
    summary: "Lists the app's enabled sign-in providers, so the app can draw its buttons.",
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: clientProviderListQuery, request: null, response: clientProviderListResponse,
    errors: ['validation_error', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "providers": [{ slug, name }, …] }` and **nothing else**: the issuer, the client id, the scopes and the linking policy are ' +
      'management-side facts, and this route is public. An app with no provider answers an empty array, which is the state of an app that ' +
      'offers password login alone; a **disabled** provider is not a button that refuses, it is a button that is not there. \n\n`404 ' +
      'not_found` is the app identifier and can be nothing else — the answer does not vary by person, so there is no address here to be ' +
      'silent about. **Not rate limited**, unlike the rest of the public client family: it reads back two strings of the developer\'s own ' +
      'public configuration, an app\'s login page calls it on every render, and there is nothing behind it to enumerate. The limiter on ' +
      '`start` is where the cost of this flow actually is.',
  },
  {
    method: 'GET', path: '/api/client/oidc/:slug/start', section: 'client-auth',
    summary: "Begins a federated sign-in and redirects the browser to the app's identity provider.",
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 302,
    params: [{ name: 'slug', description: 'The provider to sign in with, as listed by `GET /api/client/providers`; an unknown slug answers `404`.' }],
    query: clientOidcStartQuery, request: null, response: null,
    errors: ['rate_limited', 'validation_error', 'not_found', 'provider_disabled', 'invalid_redirect_uri', 'provider_misconfigured', 'idp_unavailable'],
    transport: 'http',
    notes:
      '**Every refusal here is JSON, answered before any redirect** — the `apiError` envelope, not the `?error=` redirect the callback uses. ' +
      'The difference is the open-redirect discipline: the callback knows a `redirect_uri` this route has already confirmed, and this route ' +
      'does not, so sending a browser anywhere on the strength of an unvalidated parameter is the attack rather than the error report. ' +
      '`400 invalid_redirect_uri` is a malformed target or an origin outside the app\'s `allowed_origins`, and it is checked **first**. ' +
      '\n\n`404 not_found` is an unknown `app_identifier` or a slug this app does not carry; `403 provider_disabled` is a slug it carries with ' +
      '`enabled` off, which is a distinction a developer\'s own page can render as "temporarily off" rather than "gone". `422 ' +
      'provider_misconfigured` and `502 idp_unavailable` are the provider\'s discovery failing the two ways the create route already ' +
      'describes. \n\n**The app runs its own PKCE against Fleetless here**, which is a second exchange independent of the one Fleetless runs ' +
      'against the identity provider: `code_challenge` binds the one-time code the callback returns to a verifier only the app\'s page holds. ' +
      '`state` comes back unchanged on the success redirect and on the error redirect alike. Rate limited per ip, because this is the ' +
      'unauthenticated door that makes Fleetless fetch a remote system.',
  },
  {
    method: 'GET', path: CLIENT_OIDC_CALLBACK_PATH, section: 'client-auth',
    summary: "Takes the identity provider's redirect and sends the browser back to the app.",
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 302,
    params: [], query: clientOidcCallbackQuery, request: null, response: null, errors: ['rate_limited'], transport: 'http',
    notes:
      '**One callback URL for every app and every provider**, and the value of `appAuthConfig.oidc_callback_url` — the string a developer ' +
      'registers at their IdP. `CLIENT_OIDC_CALLBACK_PATH` in `client-auth.ts` is the single spelling of this path; the URL is that path on ' +
      'the cloud\'s canonical public base, never a friendly alias, because the provider compares the redirect target against the one string ' +
      'it was given. ' +
      '\n\n**Rate limited per ip, generously.** The first draft left this route unlimited on the argument that the caller is an identity ' +
      'provider redirecting somebody\'s browser, so a limiter would drop real sign-ins on the strength of traffic none of those people sent. ' +
      'The cost of that argument is a `state` obtained from one `start` being replayable for the interaction\'s full ten minutes, unbounded ' +
      'and unauthenticated, with every replay driving a server-side POST to the developer\'s token endpoint and one audit row into their org ' +
      '— an amplifier against a third party. The interaction is now spent on **every** terminal outcome, refusals included, which closes ' +
      'the replay itself; the limiter is the ceiling on how fast the attempts may arrive at all. It is per ip and sized for a browser, so a ' +
      'person completing a sign-in never meets it. `429 rate_limited` is the one `apiError` this route can answer, and it is not a sign-in ' +
      'outcome — it is a refusal to begin the work, which is why it does not ride back to the app as an `?error=`. \n\nThe query is the ' +
      '**provider\'s** rather than a Fleetless shape, and `clientOidcCallbackQuery` describes it **without being strict**: `state` always, ' +
      '`code` on success, `error` and `error_description` on the provider\'s own refusal, and whatever else that provider adds \u2014 RFC 9207\'s ' +
      '`iss`, a `session_state`, a vendor field. Refusing those would refuse conforming providers, the trap `POST /mcp/oauth/register` ' +
      'documents avoiding. `state` is the required field because it is the only one Fleetless minted. ' +
      '\n\n**It lists `rate_limited` and no other code, because every sign-in outcome it has is a redirect.** Success and failure alike are ' +
      'a `302` to the app\'s own ' +
      '`redirect_uri`: `?code=…&state=…` when a session was resolved, `?error=<clientOidcErrorCode>&state=…` when it was not, so the app ' +
      'renders its own message and can bind either answer to the request it started. This route renders no page for an outcome. \n\n**The one ' +
      'exception is a `state` that resolves to no interaction** — unknown, hand-edited, or past its ten minutes. Then there is no confirmed ' +
      'redirect target to carry the answer to, and bouncing a browser to an unvalidated one is the hole the whole flow is arranged to avoid, ' +
      'so the cloud renders an HTML problem page at `400`. It is HTML ' +
      'rather than an `apiError`, which is why no code is listed: a code here would document an envelope no caller receives, and this ' +
      'manifest\'s other HTML pages (`GET /mcp/oauth/interaction/:id`, `GET /console/oauth/interaction/:id`) say their status in prose for ' +
      'the same reason.',
  },
  {
    method: 'POST', path: '/api/client/oidc/exchange', section: 'client-auth',
    summary: 'Trades the one-time code from the callback for an app-user session.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: clientOidcExchangeRequest, response: sessionTokens,
    errors: ['rate_limited', 'validation_error', 'token_spent'], transport: 'http',
    notes:
      'The second half of the app\'s own PKCE: the `code` from the callback redirect plus the `code_verifier` for the challenge `start` ' +
      'carried. Sixty seconds, single-use, and worth nothing to whoever intercepted the redirect without the verifier. \n\n**One refusal for ' +
      'every code that does not work: `410 token_spent`** — unknown, past its sixty seconds, already exchanged, or presented with a verifier ' +
      'that does not match. There is one code because this code **is a credential**: telling the four apart would say whether a given value ' +
      'ever existed, and the recovery is the same in all four — start the sign-in again. The MCP interaction routes collapse their four ' +
      'states the same way and for the same reason, and answer `interaction_expired` rather than this code — the difference is what the value ' +
      'is, not how vague the answer is: a mailed one-time code is a credential, an interaction id names a pending request, and the two ' +
      'deserve different advice on the app\'s own page.',
  },

  /* ------------------------------- the app's own MCP consent screen */
  {
    method: 'GET', path: '/api/client/mcp/interactions/:id', section: 'client-auth',
    summary: 'Reads a pending MCP authorization so the app can draw its own consent screen.',
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id, as `GET /mcp/:appIdentifier/oauth/authorize` put it into the app\'s `mcp_login_url`.' }],
    query: null, request: null, response: clientMcpInteraction,
    errors: ['interaction_expired'], transport: 'http',
    notes:
      '**The bearer is optional, which is why the credential is decided in the handler rather than by a guard.** An app renders this page ' +
      'before it knows who is at the keyboard — the client\'s claimed name, marked unverified, and the scopes it asked for — and reads the ' +
      'document again once the person has signed in. The only field that moves is `already_granted`: a grant belongs to a user, so without a ' +
      'token there is no user for it to be about and it is `false`. An app-user token for a **different** app is treated as absent rather ' +
      'than refused, for the same reason: nothing in this document is that user\'s, so there is nothing to refuse them, and a `401` would ' +
      'break the page for somebody whose browser happens to hold another app\'s session. \n\n**One code for every interaction that is not live: ' +
      '`410 interaction_expired`.** Unknown, past its ten minutes, already decided, an interaction of the central flow, or one whose ' +
      'authorize step never handed a browser to the app — one status and ' +
      'one body, so an id nobody holds cannot be told from one that ran out. **The last of those is what makes the redirect stamp a ' +
      'real gate rather than a note**: an id invented or replayed outside the flow names no interaction this route will describe, and ' +
      'a page reloading its own consent screen is a second read rather than a second redirect, so it keeps working. A `404` beside it would let a caller who did not start the flow ' +
      'ask whether somebody else\'s sign-in is in progress, which is the only question this document could be used to answer. The word is ' +
      'still `interaction_expired` rather than `token_spent`, because an interaction id names a pending request rather than a credential and ' +
      'the app\'s page owes the person the better advice: "that took too long, start again". \n\n**Not rate limited**, unlike most of the ' +
      'public client family and unlike the two decisions beside it: the id is ' +
      'unguessable and names a request the server already holds, the answer says nothing about any person, and the app\'s consent page fetches ' +
      'it on every render. There is nothing behind it to enumerate — to somebody who did not start the flow, an id that resolves and one ' +
      'that does not are equally uninformative.',
  },
  {
    method: 'POST', path: '/api/client/mcp/interactions/:id/approve', section: 'client-auth',
    summary: 'Approves a pending MCP authorization on behalf of the signed-in app user.',
    audience: 'client', auth: 'developer_or_client', rateLimited: true, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id the app read with `GET /api/client/mcp/interactions/:id`.' }],
    query: null, request: null, response: clientMcpInteractionDecisionResponse,
    errors: [...CLIENT_GUARD, 'rate_limited', 'interaction_expired', 'mcp_disabled'], transport: 'http',
    notes:
      'The person is already signed in **at the app**, by whatever means that app uses, and this is the app telling Fleetless what they ' +
      'decided. Fleetless never sees that sign-in. \n\nThe guard admits all three caller kinds and the handler ' +
      'takes one: a developer bearer or a server key reaching this is `401 unauthorized`, because a consent is a person\'s and a server key ' +
      'is not a person — the same shape `POST /api/client/password/change` has. `403 mcp_disabled` is the app\'s switch, re-read here as it is ' +
      'on every request — and it is the one refusal on this surface that names the switch, because reaching it needs an app-user session ' +
      'of that very app. \n\n**An interaction of ANOTHER app answers `410 interaction_expired`, not `403`.** An interaction of one app ' +
      'cannot be decided with a session from another — that is what stops a developer running two apps from letting one speak for the ' +
      'other — but saying so with a distinct code would tell any bearer holder that the id names a real, live interaction somewhere else, ' +
      'which is the existence answer the shared `410` exists to withhold. Unknown, expired, already decided, an interaction of the central ' +
      'flow, and one belonging to a different app are one status and one body. Approve ' +
      'and deny spend an interaction alike, so the second call gets it whichever route made the first. \n\n**Rate limited per app user, ' +
      'unlike the read.** The read is a public document about a request the server already holds; this one spends something, and a decision ' +
      'is the one thing a leaked interaction id would be worth hammering for. The limit is on the signed-in account rather than on the ip, ' +
      'because that is what the caller has had to prove. \n\n**The answer is a redirect target, not a redirect.** `redirect_to` is the MCP client\'s own callback carrying ' +
      'the authorization code, and the app\'s page sends the browser there. The app is holding that browser and Fleetless is answering its ' +
      'JSON call, so a `302` here would be a redirect on the wrong request. Approving records the grant for this user and this client, which ' +
      'is what a later `already_granted` reads back.',
  },
  {
    method: 'POST', path: '/api/client/mcp/interactions/:id/deny', section: 'client-auth',
    summary: 'Denies a pending MCP authorization on behalf of the signed-in app user.',
    audience: 'client', auth: 'developer_or_client', rateLimited: true, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The interaction id the app read with `GET /api/client/mcp/interactions/:id`.' }],
    query: null, request: null, response: clientMcpInteractionDecisionResponse,
    errors: [...CLIENT_GUARD, 'rate_limited', 'interaction_expired', 'mcp_disabled'], transport: 'http',
    notes:
      'The same route with the opposite decision, and **it answers a `redirect_to` as well** — the client\'s own callback carrying ' +
      '`error=access_denied`. A client that is refused must learn so from the place it is waiting rather than from a page nobody sent it, ' +
      'the discipline `POST /mcp/oauth/consent` already keeps. \n\n**Two routes rather than one with a `decision` field**, which is what the ' +
      'hosted consent screen has to be: there the decision arrives from a browser form, so anything that is not the Allow value must deny, ' +
      'and a missing field failing closed is a rule somebody has to keep getting right. Here the caller is the app\'s own server-side code ' +
      'and the path *is* the decision — there is no value to misread. The refusals are the approve route\'s, for the reasons stated there, ' +
      'including the limiter: **rate limited per app user**, on the signed-in account rather than the ip, because a denial spends the ' +
      'interaction exactly as an approval does and a caller holding a leaked id must not be able to burn other people\'s sign-ins in a loop.',
  },


  /* ------------------------- the app user's own list of connected clients */
  {
    method: 'GET', path: '/api/client/mcp/grants', section: 'client-auth',
    summary: 'Lists the MCP clients the signed-in app user has consented to.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: mcpConsentGrantListResponse,
    errors: [...CLIENT_GUARD], transport: 'http',
    notes:
      '**So the developer\'s app can offer a "connected apps" screen of its own**, which is the only place an end user could ever be shown ' +
      'this: Fleetless renders no page for an app\'s users, and the console is the developer\'s tool rather than their customers\'. ' +
      '\n\nThe answer is about the bearer\'s own account and takes no user id — there is no id to pass and therefore nothing to pass the ' +
      'wrong one. The guard admits all three caller kinds because it is shared, and the handler takes one: a developer bearer or a server ' +
      'key is `401 unauthorized`, the shape `POST /api/client/password/change` has, because a consent is a person\'s and a server key is not ' +
      'a person. \n\n**Every `client_name` is unverified**, on every row: dynamic registration takes no credential, so the name is text the ' +
      'client chose about itself and `client_name_verified` is the literal `false`. A screen that renders it as an identity is showing ' +
      'somebody a string an attacker picked, and this list is read long after the moment of approval, when nobody remembers what they ' +
      'clicked. **Withdrawn grants are absent**, not listed as withdrawn. \n\n**Not rate limited and not gated on the app\'s MCP switch.** ' +
      'It reads one small table for one account, and a person must be able to see and end what they agreed to even after a developer ' +
      'switches MCP off — a withdrawal door that closes with the feature is a door that is shut exactly when somebody wants it.',
  },
  {
    method: 'DELETE', path: '/api/client/mcp/grants/:clientId', section: 'client-auth',
    summary: 'Withdraws the signed-in app user\'s consent to one MCP client.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'clientId', description: 'The MCP client, as `GET /api/client/mcp/grants` reports its `client_id`. Not a uuid: the identifier dynamic registration issued, or the HTTPS URL of a Client ID Metadata Document, percent-encoded as one path segment (`encodeURIComponent`); the server decodes it once.' }],
    query: null, request: null, response: null, errors: [...CLIENT_GUARD], transport: 'http',
    notes:
      'The person\'s own door, beside the developer\'s `DELETE /api/apps/:id/users/:userId/mcp-grants/:clientId`. It acts on the bearer\'s ' +
      'own account and on no other — the path carries a client and never a subject — so there is no user for a caller to name and none to ' +
      'confuse. The shared guard admits all three caller kinds and the handler takes one: a developer bearer or a server key is `401 ' +
      'unauthorized`, because withdrawing a consent is the same person\'s act as giving it. Audited as `app_user.mcp_grant_revoked`, ' +
      'with the app user themselves as the actor. \n\n**`204` whether or not there was ' +
      'anything to withdraw.** A client id this account never approved, and one it withdrew a minute ago, both answer the end state that was ' +
      'asked for: a `404` would tell the caller which clients some account has connected, and would make the ordinary double-click a ' +
      'failure. Only a withdrawal that ended a standing agreement is audited. \n\n**It ends a session already running, at that client\'s ' +
      'very next call.** The app\'s MCP endpoint reads this table on every request and keys the check on the `client_id` the access token ' +
      'carries, so the withdrawn client is answered `401` with a challenge and has to ask this person again. The token it holds is still ' +
      'unexpired — up to fifteen minutes are left on it — and is refused anyway. Nothing else stops: this ends one client, not the ' +
      'account, which is what blocking would end.',
  },

  /* ------------------------------------------------------------- robots */
  {
    method: 'POST', path: '/api/robots', section: 'robots',
    summary: 'Creates a robot and returns its bridge token once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createRobotRequest, response: createRobotResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'quota_exceeded'], transport: 'http',
    notes:
      '`token` is the only moment the raw bridge token exists outside the caller\'s hands — the cloud stores a hash, so nothing can read it ' +
      'back and a caller who loses it rotates rather than recovers. Audited: this mints a credential that can speak for the org from anywhere, ' +
      'and the event carries no `details`, because the one interesting value here is the token. `max_robots` is checked before anything is ' +
      'created, which is only safe because robot deletion exists.',
  },
  {
    method: 'POST', path: '/api/robots/:id/token/rotate', section: 'robots',
    summary: 'Mints a new bridge token for the robot and invalidates the old one.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: robotTokenRotateResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'A robot outside the caller\'s org answers `404`, as an unknown id does. `token` is the only moment the new secret exists outside the ' +
      'caller\'s hands — the cloud stores a hash — so a caller who loses it rotates again. Audited as `robot.token_rotated`, with no `details`: the one interesting value ' +
      'here is the token. \n\n**It stops the bridge that is connected right now.** The old secret is gone the instant the hash is replaced, so ' +
      'the cloud closes that socket with `CLOSE_TOKEN_ROTATED` rather than leaving a bridge speaking on a credential nothing would accept ' +
      'again. A bridge that does not know the code reconnects and is refused at hello as `invalid_token`, which is the honest answer and ends ' +
      'the same way. **The robot is offline until somebody puts the new token on it** — this is a deliberate interruption, not a background ' +
      'rekey, and a fleet cannot be rotated without a visit to each robot.',
  },
  {
    method: 'PUT', path: '/api/robots/:id/urdf/joint-state', section: 'robots',
    summary: 'Chooses the datapoint whose joint positions move the robot\'s URDF, or clears it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: jointStatePutRequest, response: jointStatePutResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      '**What qualifies**: a datapoint of the **published** configuration whose ROS type is `sensor_msgs/msg/JointState` and which carries no ' +
      '`field` — the whole message, because positions and names arrive together and a single extracted field is half of a pose. Anything else ' +
      'is a `validation_error` naming that rule rather than a stored mapping that renders a battery reading as a robot. `{ "slug": null }` ' +
      'clears it, which is why the field is required and nullable rather than optional. \n\n**The mapping cannot outlive what it points at.** ' +
      'Every successful publish re-checks it against the new document and clears it when it no longer qualifies, recording ' +
      '`robot.joint_state_cleared` with the version that did it; a slug rename rewrites it like every other reference the editor already ' +
      'rewrites; deleting the robot takes it along. Every write through this route — a slug or `null` — is on the record too, as ' +
      '`robot.joint_state_set` with the actor and the slug, so a clear a person made is never mistaken for one a publish made. The stored ' +
      'value reads back on `GET /api/robots/:id/assets` as `joint_state_slug`, so a renderer fetches the URDF, the meshes and the mapping ' +
      'from one place.',
  },
  {
    method: 'GET', path: '/api/robots', section: 'robots',
    summary: "Lists the org's robots with their connection state and exposure counts.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: robotListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
  },
  {
    method: 'GET', path: '/api/robots/:id', section: 'robots',
    summary: 'Reads one robot with its published configuration state and live bridge state.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: robotDetailResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'A robot belonging to another org reads exactly like one that does not exist — `404`, never a `403`.',
  },
  {
    method: 'PATCH', path: '/api/robots/:id', section: 'robots',
    summary: 'Renames the robot.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: patchRobotRequest, response: patchRobotResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'Answers `{ "robot": robot }`. The lookup runs before the ' +
      'body is parsed, so a robot outside the caller\'s org answers `404` whether or not the body was also malformed. Saving the name already ' +
      'held writes nothing and records no audit event.',
  },
  {
    method: 'GET', path: '/api/robots/:id/overview-settings', section: 'robots',
    summary: "Reads what the Console's Overview of the robot shows, chosen once for the organization.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: robotOverviewSettings,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'No choice yet reads as three `null`s. A robot outside the caller\'s org answers `404`, as an unknown id does.',
  },
  {
    method: 'PATCH', path: '/api/robots/:id/overview-settings', section: 'robots',
    summary: "Changes what the Console's Overview of the robot shows, for everyone in the organization.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: patchRobotOverviewSettingsRequest, response: robotOverviewSettings,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'Answers the whole record after the write. A key present replaces its value, `null` resets it, a missing key leaves it. Lists are ' +
      'de-duplicated, the first occurrence kept. Slugs are not checked against the published configuration. The robot is looked up before ' +
      'the body is parsed, so another org\'s robot is `404` whether or not the body is also malformed.',
  },
  {
    method: 'GET', path: '/api/robots/:id/deletion-preview', section: 'robots',
    summary: 'Reports what deleting the robot would destroy, without destroying it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: robotDeletionSummary,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The same shape the delete\'s own audit event carries, computed by the same function on purpose: the confirmation dialog and the eventual ' +
      'receipt agree by construction, and any difference between them is real drift — a robot that kept recording in between — rather than two ' +
      'estimates that quietly disagree. `collection_records` counts, per app, the app collection records that go with the robot.',
  },
  {
    method: 'DELETE', path: '/api/robots/:id', section: 'robots',
    summary: 'Deletes a robot and everything it produced.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: robotDeleteQuery, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'robot_in_use', 'robot_deletion_partial'], transport: 'http',
    notes:
      'A robot outside the caller\'s org answers `404`, as an unknown id does. A full cascade — everything the robot produced ' +
      'goes, except the audit trail, which is a record of what happened and must survive the thing it happened to. An open live session is ' +
      '`409 robot_in_use` unless `?force=true` is passed, matched as the bare string so the caller has to actually say it. A cascade that ' +
      'fails partway is `500 robot_deletion_partial` with the progress, never a bare `internal_error` that would read as "nothing happened".',
  },
  {
    method: 'GET', path: '/api/robots/:id/datapoints', section: 'robots',
    summary: 'Lists the datapoints of a robot, filtered to what the caller\'s role grants.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: null, request: null, response: datapointListResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'A developer bearer sees the robot\'s whole list unfiltered; an end user sees only the slugs their role grants, a server key every slug its app does not lock, and a ' +
      'robot their app does not attach answers `404` exactly as one that does not exist.',
  },
  {
    method: 'GET', path: '/api/robots/:id/exposures', section: 'robots',
    summary: 'Lists every exposed slug of a robot with its kind — the material an app picks its locks from.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: exposureListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'Developer-only: this is what a role could be required to use and an app could lock, which is a configuration fact rather than something an end user is entitled to enumerate.',
  },
  {
    method: 'GET', path: '/api/robots/:id/datapoints/:slug', section: 'robots',
    summary: 'Reads the latest value of one datapoint.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The datapoint\'s slug from the published configuration, as listed by `GET /api/robots/:id/datapoints`.' },
    ],
    query: null, request: null, response: datapointValue,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'unknown_datapoint', 'no_data'], transport: 'http',
    notes:
      'For a client caller the grant check runs **before** any existence lookup, with no extra query on either path to time: a denied slug and ' +
      'a nonexistent one must be one answer. That is why an ungranted slug is `403 forbidden` while a granted-but-unconfigured one is ' +
      '`404 unknown_datapoint` and a configured one with no sample yet is `404 no_data` — three facts a caller who is entitled to them needs ' +
      'told apart. The plane built-in `bridge_state` answers here too, without appearing in any document.',
  },

  /* ------------------------------------------ discovery: the REST twins of the two MCP tools a session starts from */
  {
    method: 'GET', path: '/api/client/robots', section: 'robots',
    summary: 'Lists the robots the caller reaches, with bridge state and the published configuration version.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: clientRobotListResponse,
    errors: [...CLIENT_GUARD], transport: 'http',
    notes:
      '**The REST twin of the MCP action `robots.list`**, and the one robot question no robot-scoped route can answer: which robots may I name ' +
      'at all. An app user sees the robots their app attaches on which their role grants at least one slug or capability; a server key sees ' +
      'every robot its app attaches; a developer bearer sees the organisation\'s robots. Name order, id as the tiebreak. A robot on which the ' +
      'role grants nothing is absent rather than listed empty — the same answer `robots.list` gives, for the same reason: reach is a grant, ' +
      'not an attachment. Under `/api/client/` because it names no robot; every robot-scoped read stays under `/api/robots/:id/…`.',
  },
  {
    method: 'GET', path: '/api/robots/:id/datasheet', section: 'robots',
    summary: 'Describes everything the caller\'s role lets them do on one robot, with parameter schemas.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as `GET /api/client/robots` lists it.' }],
    query: null, request: null, response: mcpRobotDatasheet,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**The REST twin of the MCP action `robots.describe`**: one answer per robot — every datapoint, action, service, publisher and camera the ' +
      'role grants, each with its `input_schema` where it takes parameters, plus the two capabilities that gate whole features, ' +
      '`job_history` and `assets`. A robot with nothing published answers an empty `exposures` list, never a refusal. A robot the caller ' +
      'does not reach — not attached to their app, or attached with a role that grants nothing on it — answers `404` exactly as one that ' +
      'does not exist. The app-user datapoint and camera listings under this prefix stay; this is the one read that also names actions, ' +
      'services, publishers and capabilities, which is what an app needs before it can draw a screen.',
  },

  /* ------------------------------------------------- config (draft/publish) */
  {
    method: 'GET', path: '/api/robots/:id/config/draft', section: 'config',
    summary: "Reads the robot's configuration draft, its author text and its current issues.",
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: configDraftResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Issues are recomputed on every read and every write, so an editor never has to guess whether it may publish. `doc` is `null` for a ' +
      'draft that is valid YAML but not a Fleetless configuration — a state the format admits and the publish route refuses. `updated_by` ' +
      'names the team member who saved it last, and is `null` when nobody has, or when the cloud itself rewrote the draft.',
  },
  {
    method: 'PUT', path: '/api/robots/:id/config/draft', section: 'config',
    summary: 'Replaces the draft with the author\'s text and answers the parsed document with its issues.',
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: putConfigDraftRequest, response: configDraftResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_yaml', 'unstorable_yaml'], transport: 'http',
    notes:
      'The request carries the **text**, not a document: the author\'s comments and layout are what a restore has to give back, so the source ' +
      'is what is stored and the document is derived from it. Text that is not YAML at all is `422 invalid_yaml`, and text that parses but ' +
      'cannot be stored — an anchor cycle, say — is `422 unstorable_yaml`. A document with schema errors is still stored, because the ' +
      'draft is where a developer works; publishing is where the errors block.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/publish', section: 'config',
    summary: 'Publishes the draft as an immutable version and sends it to the robot.',
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: publishConfigResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'draft_not_a_document'], transport: 'http',
    notes:
      'A draft that is valid YAML but not a Fleetless configuration is `422 draft_not_a_document`, carrying every issue rather than the ' +
      'blocking subset — nothing about that text is publishable, so there is no subset to pick, and the warning naming the checks that could ' +
      'not run is part of reading the list correctly. A document with `severity: "error"` issues is `422 validation_error` with just those. ' +
      'The draft\'s own text travels into the version, so a restore later returns what the author wrote rather than a re-rendering of it. ' +
      'The answer carries `warnings`: every `warning` of the published document, role keys that name no role of the organization included. ' +
      'A warning never blocks a publish.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/validate', section: 'config',
    summary: 'Checks a configuration source as a save would and stores nothing.',
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: putConfigDraftRequest, response: configValidateResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_yaml', 'unstorable_yaml'], transport: 'http',
    notes:
      'The dry run CI runs on a pull request. The text goes through the same parse and the same checks as `PUT …/config/draft`, with the ' +
      'same `422 invalid_yaml` and `422 unstorable_yaml`, and the draft stays as it was. `publishable` is `true` when the text is a ' +
      'configuration and no issue is an error.',
  },
  {
    method: 'GET', path: '/api/robots/:id/config/versions', section: 'config',
    summary: 'Lists the published configuration versions of a robot with their publish times.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: configVersionsResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'Each version carries `published_by`, the team member who published it, or `null` for a version published before the cloud recorded authors or by a member who has since been removed.',
  },
  {
    method: 'GET', path: '/api/robots/:id/config/versions/:v', section: 'config',
    summary: 'Reads one published version: its document and the author text it was published from.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'v', description: 'The version number, as listed by `GET /api/robots/:id/config/versions`.' },
    ],
    query: null, request: null, response: configVersionResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'A `:v` that is not a version number and one that names no version of this robot are the same `404`; the refusal quotes what the caller actually sent.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/versions/:v/restore', section: 'config',
    summary: 'Copies a published version back into the draft, text and document both.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'v', description: 'The version number, as listed by `GET /api/robots/:id/config/versions`.' },
    ],
    query: null, request: null, response: configDraftResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**Both halves, not just the document** — a restore that put back the document alone would hand the author a configuration stripped of ' +
      'every comment they wrote, which is the loss this format exists to prevent. The answer is read off the row that was written, not off the ' +
      'version that was meant to be written. Nothing is published: the restored draft still has to be published to reach the robot.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/rename-slug', section: 'config',
    summary: 'Renames a slug in the draft and moves the app locks and the recorded history with the name.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: renameSlugRequest, response: renameSlugResponse,
    errors: [
      ...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'draft_not_a_document',
      'unknown_slug', 'reserved_slug', 'duplicate_slug', 'history_migrating', 'target_state_conflict', 'internal_error',
    ], transport: 'http',
    notes:
      'One transaction: the draft document and every app lock that lists the slug are rewritten, and the recorded history moves with ' +
      'the name without rewriting any stored sample, so a rename takes the same time however much history there is. Locks follow the ' +
      'rename: a lock that listed the old slug lists the new one as well, in every app of the organization, so a locked capability stays ' +
      'locked; the old name stays in the lock until the next `PUT /api/apps/:id/access`, and `rewritten_locks` counts the locks touched. A ' +
      'lock that would grow past the most slugs it can hold refuses the whole rename with `409 target_state_conflict` naming `to` (rule ' +
      '`lock_full`); nothing is written. Samples the robot ' +
      'still sends under the old slug until the next publish join the renamed history. The published configuration is immutable, so ' +
      '`requires_publish` says the rename is not live on the robot yet. A draft that is not a document is `409 draft_not_a_document` — the ' +
      'same word the usage preview uses for the same state. While the recorded history is being migrated the rename is refused with ' +
      '`409 history_migrating`; nothing is written, and the same request succeeds once the migration has finished.',
  },
  {
    method: 'GET', path: '/api/robots/:id/config/slug-usage/:slug', section: 'config',
    summary: 'Reports what a rename of one slug would touch, before a developer confirms it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'slug', description: 'The slug in the **draft** whose blast radius is being previewed.' },
    ],
    query: null, request: null, response: slugUsageResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'draft_not_a_document'], transport: 'http',
    notes:
      'A draft that is valid YAML but not a Fleetless document is refused rather than answered with `alert_count: 0`: the two states are ' +
      '*this slug has no alerts* and *there is no document to ask*, and a zero cannot tell them apart — it would show a smaller blast radius ' +
      'than the rename actually has. The other three counts are real whatever the draft holds, and a partial answer to a preview whose whole ' +
      'purpose is to be complete is not worth the ambiguity. `lock_count` counts the app locks the rename would extend with the new name.',
  },

  /* -------------------------------------------------------------- alerts */
  {
    method: 'GET', path: '/api/robots/:id/alerts', section: 'alerts',
    summary: "Lists a robot's alerts, the two built-ins first and then those of its published configuration, joined with their runtime state.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: alertListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**Read-only, and that is the design.** An alert used to be created, edited and deleted through this file; it is now a key in the ' +
      'published document, which is what makes every change to one versioned, comparable and revertible. The **published** version is read, ' +
      'never the draft: an alert typed but not published is evaluated by nothing, and reporting its state would claim a reading no machine has taken. ' +
      '**Two built-in alerts come first, on every robot**: `Robot offline` (`field: "online"`, `error`, fires 60 s after the connection drops, never ' +
      'for a robot that never connected) and `Low bandwidth` (`field: "low_bandwidth"`, `warning`, fires while the robot reports the mode), both on ' +
      '`bridge_state` with `built_in: true`. They are defined by the cloud, not by the configuration, so they are listed also for a robot that has ' +
      'published nothing, and no configuration can switch them off.',
  },
  {
    method: 'GET', path: '/api/org/alerts', section: 'alerts',
    summary: 'Lists every firing alert across the org, with the robot each belongs to.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: orgAlertsQuery, request: null, response: orgFiringAlertsResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      '`?state=firing` is required and is the only value accepted — refused rather than silently ignored, because a door with one answer must ' +
      'not advertise a dial. A configured alert\'s firing row whose definition has left the document, or ' +
      'has been disabled, is skipped: it can never be evaluated again, so it can never resolve, and it would otherwise sit in the overview\'s ' +
      'open-issues tile forever. The two built-in alerts on `bridge_state` (`built_in: true`) are defined by the cloud, not by the configuration: ' +
      'a firing one is listed whatever the robot has published.',
  },

  /* ------------------------------------------------- robots (introspection) */
  {
    method: 'GET', path: '/api/robots/:id/introspection', section: 'robots',
    summary: 'Reads the cached ROS graph of a robot and whether it is stale, filtered and paged when asked.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: introspectionQuery, request: null, response: introspectionResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_cursor'], transport: 'http',
    notes:
      'A robot that has never been introspected answers `200` with a **`null` body**, not a `404`: an enrichment that has not happened yet is ' +
      'not a missing resource. The response schema describes the non-null case. `stale` is true whenever the bridge is offline — the snapshot ' +
      'survives a disconnect, since a robot that has never connected is still configurable. **Without a query parameter the answer is the ' +
      'whole graph in the stored order, as before the filters existed.** Any parameter sorts each list by name and adds `total` and ' +
      '`next_cursor`; `names` adds `missing` (fleetless/fleetless issue 897). A cursor from a graph that has been replaced since answers ' +
      '`400 invalid_cursor`: start again without one. An unknown query parameter answers `400 validation_error`, where it was ignored before.',
  },
  {
    method: 'GET', path: '/api/robots/:id/introspection/summary', section: 'robots',
    summary: 'Counts the cached ROS graph of a robot per list and per namespace.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: introspectionSummaryQuery, request: null, response: introspectionSummaryResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'A robot that has never been introspected answers `200` with a **`null` body**, as `GET /api/robots/:id/introspection` does. A plain ' +
      'read of the stored graph; the robot need not be online. The entries themselves come from `GET /api/robots/:id/introspection` with ' +
      '`names` or `prefix` (fleetless/fleetless issue 897).',
  },
  {
    method: 'POST', path: '/api/robots/:id/introspection/refresh', section: 'robots',
    summary: 'Asks the robot for a fresh ROS graph, stores it and answers it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: introspectionResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'robot_offline', 'bridge_timeout'], transport: 'http',
    notes:
      '`stale` is `false` by construction here: the graph came from the robot just now. `409 robot_offline` means nothing is connected; ' +
      '`504 bridge_timeout` means something was and did not answer. Anything else is rethrown rather than turned into a tidy status.',
  },
  {
    method: 'GET', path: '/api/robots/:id/types', section: 'robots',
    summary: 'Lists the ROS message type definitions stored for the robot, filtered and paged when asked.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: typesQuery, request: null, response: typesListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_cursor'], transport: 'http',
    notes:
      'A plain read with no bridge involved — the robot need not be online. **Without a query parameter the answer is every stored ' +
      'definition, as before the filters existed.** Any parameter sorts by name and adds `total` and `next_cursor`; `names` adds `missing`; ' +
      '`fields=false` answers `{ name, kind }` per type instead of its field trees. A cursor made for another list, or malformed, answers ' +
      '`400 invalid_cursor`; an unknown query parameter answers `400 validation_error` (fleetless/fleetless issue 897).',
  },
  {
    method: 'POST', path: '/api/robots/:id/types/fetch', section: 'robots',
    summary: 'Fetches named message type definitions from the robot and stores them.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: fetchTypesRequest, response: fetchTypesResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'robot_offline', 'bridge_timeout'], transport: 'http',
    notes:
      '`unresolved` names the types the robot could not produce; it is an answer, not a failure, because a graph often references a type whose ' +
      'package is not installed. The robot lookup runs before the body is parsed, so a robot outside the caller\'s org answers `404` whether or ' +
      'not the body was also malformed.',
  },

  /* ---------------------------------------------- commands (jobs, publishers) */
  {
    method: 'GET', path: '/api/robots/:id/jobs', section: 'commands',
    summary: 'Reads the current job on every slug of the robot the caller is granted.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: null, request: null, response: robotJobsResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**At most one entry per slug, and not a history endpoint.** The first version answered every job the registry still held — six rows and ' +
      'four full result payloads after a few minutes of traffic on one robot, unbounded for a robot that has run all day. This reads the ' +
      'one-current-job-per-slug map instead. It exists because the per-slug route alone cannot cover it: a reconciled-but-unminted job, or one ' +
      'left on a slug a republish removed, has no slug-shaped door to be found through.',
  },
  {
    method: 'GET', path: '/api/robots/:id/jobs/history', section: 'commands',
    summary: 'Reads what has run on the robot, newest first, cursor-paged.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: jobRunQuery, request: null, response: jobRunListResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'capability_required', 'validation_error'], transport: 'http',
    notes:
      'Needs the `job_history` capability, and **this route is what makes that switch mean something** — it was unkeepable while nothing ' +
      'durable recorded what had run. Two residuals worth stating rather than implying away. `history` is a syntactically valid slug, and ' +
      'a static segment matches before a parameter, so a robot with a service literally slugged `history` can no longer be **read** through ' +
      '`GET /api/robots/:id/jobs/:slug`; invoking, cancelling and the listing are unaffected. And a run row names its actor by email address, ' +
      'so an end user holding this capability learns which other people have been driving the machine. `robot_id` in the query is shared with ' +
      'the org-wide read; a *different* one here is refused rather than quietly answered about the robot in the path.',
  },
  {
    method: 'POST', path: '/api/robots/:id/jobs/:slug', section: 'commands',
    summary: 'Invokes an action or calls a service on the robot.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 202,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The action or service slug from the published configuration — the cloud already knows which kind.' },
    ],
    query: null, request: invokeRequest, response: invokeOrServiceResponse,
    errors: [
      ...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'parameter_invalid',
      'robot_offline', 'busy', 'bridge_timeout', 'internal_error',
    ], transport: 'http',
    notes:
      '**One route for both kinds**, because a path segment naming the kind would demand a fact the rights model does not carry. An action answers ' +
      '`202` with an `invokeResponse` the moment the job exists; a service answers `200` with a `serviceCallResponse` once the result is in — ' +
      'two shapes, carried by one union (`invokeOrServiceResponse`) and told apart by whether `kind` or a bare `result` arrives. Parameters are checked **before** anything about the world (offline, busy): ' +
      'the same request must get the same verdict whether or not the robot happens to be reachable, or a developer testing against an offline ' +
      'robot never learns their parameters were wrong. A slug is `409 busy` while it holds a `running` job, an `unknown` one the robot has ' +
      'not accounted for yet, or an `external` goal someone else started; the refusal\'s `details.running` names that job, `state` and ' +
      '`origin` included. A service the robot reports as failed answers `502` carrying **the job\'s own error ' +
      'code**, which is an open set and not one of the codes above.',
  },
  {
    method: 'GET', path: '/api/robots/:id/jobs/:slug', section: 'commands',
    summary: 'Reads the most recent job on one slug.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The action or service slug from the published configuration.' },
    ],
    query: null, request: null, response: jobResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: '`job` is `null` when nothing has ever run on that slug — an answer, not a `404`.',
  },
  {
    method: 'POST', path: '/api/robots/:id/jobs/:slug/cancel', section: 'commands',
    summary: 'Cancels the job running on one slug.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The action slug from the published configuration; a service slug is refused.' },
    ],
    query: null, request: cancelRequest, requestOptional: true, response: jobResponse,
    errors: [
      ...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'not_cancellable', 'robot_offline',
      'cancel_rejected', 'bridge_timeout', 'unknown_slug', 'action_server_lost', 'internal_error',
    ], transport: 'http',
    notes:
      'The body is optional: a bodyless `POST` was every caller\'s shape before `job_id` existed, and absent or `job_id: null` both mean ' +
      '"cancel whatever is running". A named `job_id` that is **not** what is running cancels nothing and answers `404` — the caller named an ' +
      'id and thereby ruled the other one out. An `external` job is cancelled the same way, through its goal id. Cancelling an `unknown` job ' +
      'also cancels every external goal on its action, since one of them may be that job. A service is `422 not_cancellable`: a service call ' +
      'has no goal to cancel. Nothing running is a `200` with `job: null`. The answer waits for the bridge\'s `cancel_result`: a `200` means ' +
      'the action server accepted the cancel request, not that the goal has ended — the job\'s end arrives as its own update. Any goal ' +
      'answered `ERROR_REJECTED` makes it `409 cancel_rejected`, with every goal and its `return_code` in `details.goals`; no answer within ' +
      '`JOB_HEARTBEAT_TIMEOUT_MS` is `504 bridge_timeout`; a cancel the bridge could not send at all is `502` carrying the bridge\'s own ' +
      'code (`unknown_slug`, `action_server_lost`, `internal_error`).',
  },
  {
    method: 'POST', path: '/api/robots/:id/jobs/:slug/recover', section: 'commands',
    summary: 'Releases one held job after an Owner verifies the robot is stopped.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [
      { name: 'id', description: 'The robot uuid in the authenticated Owner\'s organization.' },
      { name: 'slug', description: 'The action slug holding the exact job named in the body.' },
    ],
    query: null, request: recoverHeldJobRequest, response: recoverHeldJobResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'invalid_uuid', 'not_found', 'validation_error', 'job_state_conflict', 'internal_error'],
    transport: 'http',
    notes: 'Use only after physically stopping or isolating the robot and checking that it cannot move. Read the held job id, then submit that exact id with a reason and `verified_stopped: true`. The assertion is a human safety check, not a sensor reading. The cloud records the Owner and reason in the audit trail and returns the job settled to `lost`. App users, server keys, other developers and support sessions cannot use this route. A connected bridge or a changed job returns `409 job_state_conflict`; a normal cancel is not recovery and never releases an uncertain job.',
  },
  {
    method: 'POST', path: '/api/robots/:id/publishers/:slug', section: 'commands',
    summary: 'Publishes one message onto a configured publisher.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 204,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The publisher slug from the published configuration.' },
    ],
    query: null, request: publishRequest, response: null,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'parameter_invalid', 'robot_offline', 'publisher_busy'], transport: 'http',
    notes:
      'Fire and forget — not a job, so there is nothing to poll and nothing to cancel. A publisher is held exclusively by one caller until it ' +
      'has been quiet long enough, and another caller meanwhile is `409 publisher_busy` with the timeout and a retry hint. Parameters are ' +
      'checked before offline and before exclusivity, the same order the invoke path uses and for the same reason. The **acquisition** is ' +
      'audited, not every message: auditing only takeovers left the single-operator case with no record of who was driving at all.',
  },

  /* ------------------------------------------------------------- cameras */
  {
    method: 'GET', path: '/api/robots/:id/cameras', section: 'cameras',
    summary: 'Lists the cameras of a robot, filtered to what the caller\'s role grants.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: null, request: null, response: cameraListResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
  },
  {
    method: 'GET', path: '/api/robots/:id/cameras/:slug/snapshot', section: 'cameras',
    summary: 'Returns the most recent snapshot frame as image bytes.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The camera slug from the published configuration, as listed by `GET /api/robots/:id/cameras`.' },
    ],
    query: null, request: null, response: null, contentType: 'image/*',
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'no_snapshot_yet'], transport: 'http',
    notes:
      'Image bytes, not JSON, so it has no response schema. `contentType` is the family rather than a type: the frame is served in **the ' +
      'mime the producer sent it as**, so which image format arrives is the camera configuration\'s answer, not this route\'s. The age, ' +
      'capture time and dimensions ride in the `x-fleetless-*` headers ' +
      '`SNAPSHOT_HEADERS` names — which a browser can only read because CORS exposes them. **Never checks whether the bridge is online**: a ' +
      'snapshot read is a pure cache read, which is what makes "the last frame, with its real age" true for free across a disconnect. There is ' +
      'nothing here to refuse, and `age_ms` carries the whole honesty story. `cache-control: no-store`, because a picture of someone\'s ' +
      'premises does not belong on disk longer than the request that fetched it.',
  },
  {
    method: 'GET', path: '/api/robots/:id/cameras/:slug/snapshot/meta', section: 'cameras',
    summary: 'Reports the age and dimensions of the latest snapshot without downloading it.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The camera slug from the published configuration, as listed by `GET /api/robots/:id/cameras`.' },
    ],
    query: null, request: null, response: snapshotMetaResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Exists so a client polling at the camera\'s own interval does not re-fetch a whole frame merely to learn whether a newer one arrived. ' +
      'Nothing captured yet is **nulls, not a `404`**: "nothing yet" is an answer.',
  },
  {
    method: 'POST', path: '/api/robots/:id/cameras/:slug/live', section: 'cameras',
    summary: 'Takes a hold on a live camera stream and returns a room token.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 201,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The camera slug from the published configuration, as listed by `GET /api/robots/:id/cameras`.' },
    ],
    query: null, request: null, response: liveSessionResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'robot_offline', 'camera_offline', 'live_unavailable'], transport: 'http',
    notes:
      'Refcounted: the first viewer starts the robot publishing and the last release stops it. No token is ever minted for an ungranted or ' +
      'offline camera — both refusals return before the hold is taken. `409 camera_offline` means the **robot itself** reported the failure; ' +
      '`502 live_unavailable` means this cloud could not start the stream. The difference matters, and it is why a failure the robot named is ' +
      'never dressed up as one this side invented. The `409` carries `details.refusal` (`cameraOfflineDetails`) and the cloud\'s fixed sentence for ' +
      'it as `message`, never the robot\'s own words. A start the robot refuses after the `201` ends the session with a `live_session` frame, ' +
      'reason `start_refused`, the same sentence as `detail` and the class as `refusal`; the next viewer of an emptied room gets a fresh try.',
  },
  {
    method: 'DELETE', path: '/api/robots/:id/cameras/:slug/live', section: 'cameras',
    summary: 'Releases a live hold, one session or all of this caller\'s.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 204,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The camera slug from the published configuration, as listed by `GET /api/robots/:id/cameras`.' },
    ],
    query: releaseLiveQuery, request: null, response: null,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '`?session_id=` releases that one hold; omitting it releases every hold this caller\'s identity has on this camera, which a client that ' +
      'lost its id — or a tab that is already closing — still needs. A malformed `session_id` is `400 invalid_uuid`, never a silent fallback ' +
      'to the blunt form, which would strand this identity\'s other tabs over a typo. A named-and-unknown id is `404`; a stale one, real and ' +
      'already ended, is idempotently `204`.',
  },

  /* -------------------------------------------------------- robots (history) */
  {
    method: 'GET', path: '/api/robots/:id/datapoints/:slug/history', section: 'robots',
    summary: 'Reads recorded samples of one datapoint, or aggregated buckets over a window.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'slug', description: 'The datapoint\'s slug from the published configuration.' },
    ],
    query: historyQuery, request: null, response: historyResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_range', 'not_recorded', 'not_aggregatable'], transport: 'http',
    notes:
      'Two answers, carried by one union (`historyResponse`): without `window` it is a `historySamplesResponse`, with one it is a ' +
      '`historyBucketsResponse`, told apart by `kind`. `window` and `agg` must be given together or not at all — one without the other is refused rather than ' +
      'defaulted, since a silently chosen aggregation is a chart that lies quietly. A range and window that would produce more buckets than ' +
      '`limit` is `400 invalid_range` computed **before** the query runs: the bucket response carries no `truncated` field, so a refusal is ' +
      'the only honest answer. `409 not_recorded` says retention is off for this slug **right now** and deliberately does not claim the table ' +
      'is empty — rows written before the switch was flipped still exist, unreadable through any route and still counting against the quota.',
  },

  /* ------------------------------------------------------ assets (URDF, meshes) */
  {
    method: 'GET', path: '/api/robots/:id/assets', section: 'assets',
    summary: "Lists the robot's synced assets and how complete its URDF is.",
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: null, request: null, response: assetListResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'capability_required'], transport: 'http',
    notes:
      'Needs the `assets` capability, refused as `403 capability_required` rather than a bare `forbidden`: the code says a capability is ' +
      'missing and the message says which, so a developer who switched the wrong toggle on is told what to switch. The capability is checked ' +
      'before existence, so a denied robot and an absent one read alike to a caller with no right to tell them apart. `urdf` reports whether a ' +
      'URDF is present and which of its mesh references have no stored asset.',
  },
  {
    method: 'GET', path: '/api/robots/:id/assets/:assetId', section: 'assets',
    summary: 'Returns one stored asset as bytes.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' },
      { name: 'assetId', description: 'The asset\'s uuid, as listed by `GET /api/robots/:id/assets`.' },
    ],
    query: null, request: null, response: null, contentType: 'application/octet-stream',
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'capability_required', 'internal_error'], transport: 'http',
    notes:
      'Bytes, so it has no response schema. **`contentType` here is the floor, not the answer**: the header carries the asset\'s own stored ' +
      'media type when that type is on the cloud\'s allow-list, and `application/octet-stream` only when it is not — an allow-list rather than ' +
      'a pass-through, because a stored type is developer-supplied and a browser will act on it. `X-Content-Type-Options: nosniff` rides along ' +
      'for the same reason. A row whose blob has vanished from object storage is a logged ' +
      '`500 internal_error`, not a `404`: the asset exists and this cloud could not read it, which is a different fact from "there is no such asset".',
  },
  {
    method: 'GET', path: '/api/robots/:id/urdf', section: 'assets',
    summary: 'Returns the robot\'s URDF with every mesh reference rewritten to a Fleetless URL.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: null, request: null, response: null, contentType: 'application/xml',
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'capability_required', 'internal_error'], transport: 'http',
    notes:
      'XML, so no response schema. **Every `filename` is rewritten, not only a resolvable `package://` one** — an absolute URL that arrived in ' +
      'a URDF from ROS graph input must never be served through untouched, because a mesh loader attaches the caller\'s bearer token to ' +
      'whatever absolute URL it is handed. Anything with no stored asset points at `GET /api/robots/:id/assets/missing` instead. A robot with ' +
      'no synced URDF is `404`.',
  },
  {
    method: 'GET', path: '/api/robots/:id/assets/missing', section: 'assets',
    summary: 'The placeholder a rewritten URDF points at for a mesh Fleetless does not hold.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 404,
    params: [{ name: 'id', description: 'The robot\'s uuid; an end user reaches it through an app that attaches it.' }],
    query: missingAssetQuery, request: null, response: null,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'capability_required', 'asset_missing'], transport: 'http',
    notes:
      '**This route has no success answer** — `404 asset_missing` naming the unresolved reference is what it exists to give, and `status` says ' +
      'so rather than declaring a `200` no caller can ever receive. `?name=` is echoed into the message and changes the sentence, never the ' +
      'outcome; it discloses nothing, since it is what the caller sent. It carries the same `assets` capability gate as the real bytes would: a ' +
      'missing-asset placeholder is not an exemption from the authorization the thing it stands in for needs.',
  },
  {
    method: 'GET', path: '/api/asset-links/missing', section: 'assets',
    summary: 'The bearer-free placeholder a *linked* URDF points at for an unresolvable mesh.',
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 404,
    params: [], query: null, request: null, response: null,
    errors: ['asset_missing'], transport: 'http',
    notes:
      '**No success answer either**, for the reason its authenticated twin has none. Unauthenticated by design and unauthenticated in fact: it ' +
      'reads nothing and reveals nothing the caller did not put in the query string itself, so there is no credential for the handler to ' +
      'verify and none is required. It sits under the signed-link prefix because that is where a linked URDF\'s references have to point.',
  },
  {
    method: 'GET', path: '/api/asset-links/:token', section: 'assets',
    summary: 'Serves one asset, or a rendered URDF, to whoever holds a signed link.',
    audience: 'client', auth: 'in_handler', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'token', description: 'The signed, time-limited link an MCP tool minted; it is the whole credential.' }],
    query: null, request: null, response: null, contentType: 'application/octet-stream',
    errors: ['not_found', 'internal_error'], transport: 'http',
    notes:
      '**The token is the authorization** — there is no route guard on purpose, and verifying it is the whole gate. An MCP session token is ' +
      'refused on REST by design, so the asset tools mint a fifteen-minute signed link instead and this spends it. The capability was checked ' +
      'at mint against the minting caller\'s own access; the residual — whoever holds the URL reads that asset until it expires — is named ' +
      'rather than closed by a second gate, which would be a different policy for one decision. Every refusal collapses into one `404` with ' +
      'one message, including a malformed id inside a validly signed token, because a link holder has no business learning which of them it ' +
      'was. A URDF served this way has **its own references minted as links**, back-dated so they expire with the parent — otherwise spending ' +
      'a link in its last second would hand out another fifteen minutes, and each of those another. **`contentType` is the floor, not the ' +
      'answer**: an asset is served in its own stored media type where that type is allow-listed and `application/octet-stream` otherwise, and ' +
      'a linked URDF is `application/xml`. `cache-control: no-store`, since the URL ' +
      'itself is the credential.',
  },
  {
    method: 'POST', path: '/api/robots/:id/assets/sync', section: 'assets',
    summary: 'Asks the robot to upload its URDF and meshes, and returns the sync id.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 202,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: assetSyncRequest, response: assetSyncResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'robot_offline', 'busy'], transport: 'http',
    notes:
      'Developer sessions only. The guard admits an end user or a server key, but only a developer session gets past the handler — and the ' +
      'body is parsed **before** that `401`, because this route has always answered a malformed body first and the order has to survive. The ' +
      'request is strict: a caller naming a source that does not exist learns so, instead of silently getting a bridge sync they did not ask ' +
      'for. A robot that has reported nothing available to sync is `404`. A second sync is `409 busy` naming the `sync_id` that is actually ' +
      'running, so the caller who pressed the button twice can pick it straight up.',
  },
  {
    method: 'GET', path: '/api/robots/:id/assets/sync/:syncId', section: 'assets',
    summary: 'Reports how far an asset sync has got.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'syncId', description: 'The sync id from `POST /api/robots/:id/assets/sync`, or from its `409 busy` refusal.' },
    ],
    query: null, request: null, response: assetSyncStatus,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Developer sessions only, like starting a sync: the guard admits three caller kinds and the handler answers `401 unauthorized` to the ' +
      'other two. A sync belonging to another robot reads exactly like one that never existed, which is why the robot is resolved first.',
  },
  {
    method: 'DELETE', path: '/api/robots/:id/assets', section: 'assets',
    summary: "Empties a robot's asset store: every URDF, mesh and texture, gone at once.",
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: assetsClearResponse,
    errors: [...CLIENT_GUARD, 'invalid_uuid', 'not_found', 'busy'], transport: 'http',
    notes:
      'The store\'s escape hatch: a full store is never a dead end, and this is the blunt third of the three answers to it — the URDF upload ' +
      'is exempt from the gate, reconcile after a sync already frees what the new URDF stopped referencing, and this route lets a developer clear ' +
      'the robot outright. Developer sessions only, like starting a sync. Removes every asset of the robot and resets its store to `0`; ' +
      "the next sync fills it again. It does not touch the bridge's availability report — `urdf_available` still answers from the connected " +
      'robot, unrelated to what this cloud happens to have stored. A clear while a sync is running is `409 busy` naming that sync\'s ' +
      'details, the same refusal starting a second sync gets, because deleting under a running upload would leave the store counter wrong.',
  },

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
      '`collection_records` and `collection_bytes` are the plan limits of the same names, `null` when the plan leaves them to the contract, and ' +
      'their usage counts the **current** records of all the org\'s apps; a write or an import that would add data past either is refused ' +
      '`409 plan_limit` naming the key, and reads continue. `collection_history_bytes` is the size of the history and only informs: nothing ' +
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

  /* ----------------------------------------------------------- org (plan) */
  {
    method: 'GET', path: '/api/org/plan', section: 'org',
    summary: "Reads the org's plan: its limits, its usage against them, its add-ons and any change already queued.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: orgPlan,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      "The one read the console's Plan & billing page, its usage and limit gauges, and every upgrade prompt and feature gate draw from — " +
      'nothing else computes `limits` or `usage` on its own. `limits` is already the effective ceiling, the catalogue row raised by ' +
      '`addons` or replaced by an operator\'s override, so a consumer never recomputes it from the catalogue. `usage` is counted fresh on ' +
      'every call, never cached. `switch` is present only for an organization still on the beta that has not yet landed on a priced plan.',
  },
  {
    method: 'POST', path: '/api/org/plan/change/prepare', section: 'org',
    summary: 'Prepares a nonbinding downward-plan decision and its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: planChangePrepareRequest, response: planChangePrepareResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'plan_limit', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required'], transport: 'http',
    notes: 'Owner only. Persists a prepared change reference and a short-lived display, without mutating the plan, pending_change, or legal acceptance. A same-key, same-input retry while undecided returns the same change_id with a fresh display. A Basic cancellation reason belongs only in the final PUT. ' +
      'A cancellation to Basic never waits for the VAT treatment; a lower paid plan names its gross, so while the account\'s VAT treatment ' +
      'is unresolved this route and the PUT answer 409 target_state_conflict with `{ field: billing.vat_id, rule: purchase_eligibility_pending }`.',
  },
  {
    method: 'PUT', path: '/api/org/plan/change', section: 'org',
    summary: "Confirms a prepared downward-plan decision with its C.4 proof.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: planChangeRequest, response: orgPlan,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'plan_limit', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required'], transport: 'http',
    notes:
      'Owner tier, and **downward only**: a prior prepare returns change_id and a displayed snapshot; this final PUT requires its confirmation_proof and the same operation_key, target_plan and keep. Only Basic permits cancellation_reason (at most 500 input characters). The reason is final idempotency metadata, not price or legal evidence. An exact replay returns the original result; a changed reason with the same key conflicts before effect. The decision and legal acceptance commit together. This route moves the org to a lower plan or cancels it outright to Basic. It never moves the org ' +
      'up — an upgrade or an add-on goes through the billing routes instead (`POST /api/billing/checkout`, `POST /api/billing/change`). ' +
      '`409 target_state_conflict` names `target_plan` with rule `not_lower` when the ' +
      'chosen plan is not below the org\'s current one; with rule `locked_basic_only` when the org is locked (`orgLock`) and the chosen ' +
      'plan is anything but Basic; and with rule `migration_basic_only` when the org is still on the beta, awaiting the switch to priced ' +
      'plans, and the chosen plan is anything but Basic — that choice is exactly what the org lands on at the switch. An owner is never ' +
      'named in `keep` and always stays, but still counts against the target plan\'s `seats`; `409 plan_limit` names `seats` when the ' +
      'owners alone already exceed it, and names whichever other limit `keep` still exceeds otherwise. `keep` is `null` when the org\'s ' +
      'current usage already fits the target plan outright and nothing is deleted; named, it lists exactly the robots, apps, app users and ' +
      'developers that stay. The choice is stored as `pending_change` and takes effect at `period_ends_at` — **everything of the chosen ' +
      'kind not named in `keep` is deleted at that instant, never before** — except a choice made while the org is locked, which takes ' +
      'effect at once, and a beta org\'s choice, which takes effect at the switch date instead. Anything created while the choice is ' +
      'pending is checked against the target plan too and, when it passes, is folded into `keep`, so exactly what the confirmation counted ' +
      'is what is actually deleted. Replacing a still-pending choice requires a new prepare and proof-bound final PUT.',
  },
  {
    method: 'GET', path: '/api/org/plan/change/decisions', section: 'org',
    summary: 'Looks up the prepared or accepted owner plan decision by operation key.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: planChangeDecisionLookupQuery, request: null, response: planChangeDecisionStatusResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'not_found'], transport: 'http',
    notes: 'Scope the operation key to the authenticated real Owner and organization. An unknown or foreign key returns 404 without disclosure. Prepared returns only change_id; accepted returns the stored original orgPlan result. No proof is returned. Console checks this before asking for a fresh display after a lost final response.',
  },
  {
    method: 'DELETE', path: '/api/org/plan/change', section: 'org',
    summary: 'Withdraws a plan change that was queued but has not taken effect yet.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'not_found'], transport: 'http',
    notes:
      'Owner tier. `404 not_found` when the org has no `pending_change` to withdraw. The org stays on its current plan, unchanged, as if ' +
      'the choice had never been made; an Owner who wants a different one prepares a new display and confirms it with a final PUT.',
  },
  {
    method: 'PATCH', path: '/api/admin/orgs/:id/plan', section: 'org',
    summary: "Changes an org's plan, add-ons, limit overrides, currency or billing period as the operator.",
    audience: 'internal', auth: 'ops', rateLimited: true, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The org\'s uuid, whose plan, add-ons or overrides the operator is changing.' }],
    query: null, request: adminPlanChangeRequest, response: orgPlan,
    errors: ['unauthorized', 'not_found', 'validation_error', 'plan_limit', 'rate_limited', 'target_state_conflict'], transport: 'http',
    notes:
      'Every public host answers `404 not_found` for every `/api/admin/*` path — this route is reachable only on the cloud\'s private ' +
      'address — and that same address answers `404` here too while `OPS_API_TOKEN` is not configured, so a door with no key behind it ' +
      'reads exactly like one nobody opened. An unknown `:id` is the same `404`. Applies at once, never queued as a `pending_change`, ' +
      'and only when the org\'s current usage fits the result: `409 plan_limit` when a lower plan, a lowered override or a removed add-on ' +
      'would leave the org over a limit — the operator never deletes an org\'s things, only the owner\'s own choice does. On success it ' +
      'also withdraws any `pending_change`, ends a beta org\'s wait for the switch and lifts a lock. Audited as `org.plan_changed` with ' +
      'the `fleetless` actor, never a developer\'s — the row names what an operator did, not who in the org asked for it. ' +
      '`409 target_state_conflict` names `currency` or `period_ends_at` with rule `billed` when the org has a billing account ' +
      'in `active` or `past_due` and the request names either field: both are fixed at the first payment and billing, not the operator, ' +
      'owns them from then on. The plan itself keeps working on a billed org — a plan, an add-on or an override the operator sets here is ' +
      'charged from the next renewal, except `enterprise` and `basic`, which the sweep cancels the billing account for instead.',
  },

  /* --- billing (2026-10-04, fleetless/fleetless#104) ----------------------
   *
   * Every route here but the webhook is owner-only (`ownerTier: true`), a
   * developer answers `403 tier_required` and `GET /api/billing`
   * is no exception — a developer reads #103's plan cards from
   * `GET /api/org/plan` instead, without the payer, payment method or
   * invoices. The routes that list `billing_unavailable` and
   * `payment_provider_unavailable` spread them from the `BILLING_OFF` and
   * `MOLLIE` constants near the top of this file.
   */
  {
    method: 'GET', path: '/api/billing', section: 'billing',
    summary: "Reads the org's billing account, payment method and invoices.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: billingView,
    errors: [...DEVELOPER_GUARD, 'tier_required'], transport: 'http',
    notes:
      '`available: false` when `MOLLIE_API_KEY` is not configured — this cloud takes no payments, and every billing route that ' +
      'charges or opens a Mollie checkout answers `503 billing_unavailable` instead of acting; plan-change prepare, resume, the details and the ' +
      'VAT-ID check need no Mollie and answer normally. `account` is `null` before the org has ever checked out; the plan ' +
      'and its limits still come from `GET /api/org/plan` (fleetless/fleetless issue 103) and are not repeated here. ' +
      'Where this cloud sells paid plans only to organizations Fleetless has unlocked, an org that is not unlocked reads ' +
      '`paid_plans: closed` there, and checkout, the decision display, the confirm of a checkout or paid change, `POST /api/billing/change`, and a plan-change ' +
      'prepare or final PUT whose target is not Basic answer `403 plan_purchase_closed`; this read, the checkout poll, cancel, ' +
      'resume, the details, the payment method, invoices and charges (their confirm included), the documents and a Basic target are never refused by it.',
  },
  {
    method: 'POST', path: '/api/billing/checkout', section: 'billing',
    summary: "Decides a company's first paid plan and returns its order summary to confirm.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 201,
    params: [], query: null, request: checkoutRequest, response: checkoutStartResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'plan_limit', 'target_state_conflict', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...MOLLIE],
    transport: 'http',
    notes:
      'Basic stays free for every payer. The start decides in this request, VIES included: a busy VIES is retried for up to 15 seconds ' +
      "before the answer. An Owner's body that parses is first saved as the org's checkout draft (`GET /api/billing/checkout-draft`), before " +
      'the paid-plans and Terms gates, whatever the start then decides. Nothing is kept for a caller who is not an Owner ' +
      '(`tier_required`), a synthetic organization (`forbidden`), a support session (`support_forbidden`), the rate limit ' +
      '(`rate_limited`) or a cloud without payments (`billing_unavailable`). ' +
      '`eligible` (201) records the pending billing account and a checkout intent, freezes the EUR quote and carries its C.4 display, ' +
      'Cache-Control: no-store: show `display.snapshot.declaration.text` directly above one button labelled `action_label`; that one ' +
      'click is `POST /api/billing/intents/:id/confirm` with the display\'s `confirmation_proof`. `vies_unavailable`, `invalid_vat_id` ' +
      'and `refused` answer 200 and nothing is stored but the draft: no intent, no account, no retry in the background; check again. ' +
      '`vies_unavailable` with `reason: vies_unavailable` carries `vies_outage`: `scope: member_state` when the VAT register of ' +
      '`country` does not answer VIES (a register VIES reports as down answers at once, not after the 15 seconds), `scope: vies` when ' +
      'VIES itself does not. ' +
      '`held` (`issuer_cutover_in_progress`) only while an issuer cutover runs, for minutes; try again. Lexware never holds a checkout: ' +
      'its contact and invoice follow the payment. Use a fresh operation_key per press; the same key and input answer 200 with the same ' +
      'intent (`payment_started` with its hosted checkout once confirmed), without another Mollie payment; changed input conflicts. ' +
      'While another first payment of the org is open, 409 target_state_conflict with `checkoutOpenDetails` (rule `checkout_open`): ' +
      'continue it at `checkout_url`. No payment or acceptance occurs at start, and the deprecated `accept_terms` confirms nothing. ' +
      'Hosted payment offers card, PayPal or Apple Pay; its return is <console>/settings/billing?checkout=<checkout_id>. Rate limited ' +
      'on billing.checkout_start. An active/past_due account uses billing/change. ' +
      '`400 validation_error` starts nothing; `details.fields` names each field: a body the schema refuses, which stores nothing, ' +
      "not even the draft (`rule` the schema's issue code, `field` its path or `body`; a missing VAT ID or Tax ID, or a US state that " +
      'is not two capital letters, is `rule: custom` with `message` `vat_id_required`, `tax_id_required` or `us_state_required`); ' +
      'a `billing.company_name` or ' +
      '`billing.address` text field that is only dashes, dots or spaces after trimming (`rule: placeholder`, one entry per field); ' +
      '`addons` sent with a plan other than Pro, even empty (`field: addons`, `rule: pro_only`); an add-on count above 0 ' +
      '(`field: addons`, `rule: retired`): add-ons are not offered any more. After `placeholder`, `pro_only` or `retired` the body\'s ' +
      'plan, cycle and billing are the draft.',
  },
  {
    method: 'GET', path: '/api/billing/checkout-draft', section: 'billing',
    summary: "Reads the checkout draft, or the org's earlier billing details, to fill the checkout page.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: checkoutDraftResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required'], transport: 'http',
    notes:
      "`draft` is the last Owner's body `POST /api/billing/checkout` received that its schema accepted and that reached the save (see that route), saved whatever it decided, and deleted once the checkout is " +
      "paid. Without one, `prefill` carries the org's earlier billing details; both are `null` for a first purchase, never both set. " +
      'A reload, a new tab or a return from Mollie fills the form from here. Reading changes nothing.',
  },
  {
    method: 'GET', path: '/api/billing/intents', section: 'billing',
    summary: 'Recovers a purchase intent by operation key or intent ID.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: purchaseIntentLookupQuery, request: null, response: purchaseIntentResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'not_found', 'target_state_conflict', ...MOLLIE], transport: 'http',
    notes:
      'Supply exactly one of operation_key or intent_id and the expected operation. Scope lookup to the authenticated owner and org; ' +
      'unknown, foreign-org or mismatched-operation intents return 404 without disclosure. Repeating a lookup after restart or lost ' +
      'response returns the same intent/payment identity and, for a paid change, its billing result. A proof is never returned here; a ' +
      'still-eligible decision needs a fresh C.4 display and explicit Owner click. A started hosted payment is read at the provider ' +
      'first: 409 target_state_conflict with `{ field: billing, rule: checkout_not_open }` when it is no longer open there (paid, ' +
      'canceled, expired or failed), and 502 payment_provider_unavailable when the provider does not answer. A `mandate_setup` whose ' +
      'payment the provider never answered also answers that 502: send its `POST /api/billing/payment-method` again with the same key. ' +
      'An `awaiting_vies` intent with `reason: vies_unavailable` carries `vies_outage` as the hourly retry last found it: ' +
      '`scope: member_state` for the VAT register of `country`, `scope: vies` for VIES itself.',
  },
  {
    method: 'POST', path: '/api/billing/intents/:id/display', section: 'billing',
    summary: 'Issues a short-lived C.4 decision display and opaque confirmation proof.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The eligible intent ID returned by checkout or billing change.' }],
    query: null, request: billingDecisionDisplayRequest, response: billingDecisionDisplayResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'not_found', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required'], transport: 'http',
    notes:
      'Owner only, Cache-Control: no-store. Cloud persists the snapshot and proof hash for an eligible current checkout or paid-change ' +
      'intent of this Owner and org. A checkout start already returns its display; this route issues one for a paid change, and a fresh ' +
      'one for an intent that is still eligible. `snapshot.declaration` carries the approved sentence of the decision\'s action ' +
      '(`text_id`, `text`) and the label of its one button (`action_label`): `Pay 34,51 € with Mollie`, `Pay 95 € and switch`, ' +
      '`Switch to Pro`, `Switch to monthly at period end`, `Schedule downgrade to Plus`, `Cancel at period end` or `Delete the rest and stay on Basic`. ' +
      'Render both as sent. ' +
      'Pending, held, refused or accepted intents cannot mint a new proof. The proof never appears in lookup, billing views or logs.',
  },
  {
    method: 'POST', path: '/api/billing/intents/:id/confirm', section: 'billing',
    summary: 'Confirms the current purchase quote exactly once.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The intent ID returned by the start or lookup response.' }],
    query: null, request: purchaseIntentConfirmRequest, response: purchaseIntentResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'not_found', 'target_state_conflict', 'plan_limit', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...MOLLIE], transport: 'http',
    notes:
      'Checkout and paid-change decisions require confirmation_proof along with the operation key, quote revision and buyer fingerprint ' +
      'shown in the persisted C.4 display. Cloud rechecks buyer, quote, selection, legal references, period and current state under the ' +
      'org lock. A spent, expired or stale proof answers 409 target_state_conflict with `{ field: confirmation_proof, rule: display_stale }` ' +
      'and changes nothing: fetch a fresh display (for a checkout, a new start with a new key) and press again; never resend the click. ' +
      'One decision, one legal acceptance and, for a charge, the hosted payment commit in this one request. An exact same-key replay ' +
      'returns the original result without another payment or acceptance. For a checkout, after 502 payment_provider_unavailable the same ' +
      'key and proof may be sent again within 50 minutes: the payment is created with the same idempotency key, so at most one exists. A ' +
      'paid change after a 502 answers charge_in_progress until the earlier charge is settled (within about an hour), then the same key ' +
      'and proof charge once more. While another first payment of ' +
      'the org is open, a checkout answers 409 target_state_conflict with `checkoutOpenDetails` (rule `checkout_open`): continue it at ' +
      '`checkout_url`. A paid change can return 409 target_state_conflict with field billing and rule charge_in_progress while an ' +
      'earlier charge is unresolved; it does not start another charge. After the Lexware issuer cutover, a paid change that charges ' +
      'something while the billing details lack a company name or a full address answers 409 target_state_conflict with ' +
      '`{ field: billing, rule: purchase_eligibility_pending }` before the proof is consumed: nothing is charged until they are complete. ' +
      'Foreign ownership answers 404 without disclosure; held cannot charge.',
  },
  {
    method: 'GET', path: '/api/billing/checkout/:id', section: 'billing',
    summary: "Reads a checkout's status, for the return page's poll.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The checkout id from a started payment\'s `payment.checkout_id`, carried on the return URL.' }],
    query: null, request: null, response: checkoutStatus,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'not_found'], transport: 'http',
    notes:
      'Calls the same `reconcilePayment(deps, molliePaymentId)` the webhook calls, so a return page that lands before the ' +
      'webhook does still sees the payment applied — this route, not the webhook, is what the dev stack and the test-mode suite rely on, ' +
      'since Mollie refuses an unreachable webhook URL. `plan` is the org\'s plan after applying, unchanged unless `purpose` ' +
      'is `upgrade` and `status` is `paid`.',
  },
  {
    method: 'POST', path: '/api/billing/vat-id/check', section: 'billing',
    summary: "Checks a VAT ID using requester-aware direct VIES.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: vatIdCheckRequest, response: vatIdCheckResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'rate_limited'], transport: 'http',
    notes: "Reports status and optional display name only; full evidence stays in protected Finance storage. valid with a missing identifier remains pending/vies_identifier_missing. unverified or unavailable remains pending without zero rating or payment. pending/vies_unavailable carries `vies_outage`: `scope: member_state` when the VAT register of `country` does not answer VIES, which answers at once when VIES reports the register as down, and `scope: vies` when VIES itself does not answer within the 15 seconds. A form check never authorizes a later charge; Cloud binds current evidence to the buyer and quote at confirmation. Rate limited on billing.vat_check.",
  },
  {
    method: 'PATCH', path: '/api/billing/details', section: 'billing',
    summary: "Edits the company's billing details; details a purchase would refuse are not saved.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: billingDetailsUpdate, response: billingView,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_read_only', 'validation_error', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      '404 not_found when no billing account exists. Send only the fields that change: company name, full address with state, Tax ID, ' +
      'VAT ID, invoice email. The merged company is decided as a checkout decides its buyer, and saved only when a purchase would ' +
      'accept it. Every purchase refusal is 409 target_state_conflict with `billingDetailsConflictDetails` and saves nothing: `{ field, rule }` ' +
      'for a field a purchase refuses (`rule` a `purchaseRefusalRule`; `field` one of `billing.kind`, `billing.vat_id`, ' +
      '`billing.tax_id`, `billing.address.state`, `billing.invoice_email`), `vat_id_invalid` at `billing.vat_id` when VIES does not ' +
      'know the VAT ID; `viesUnavailableDetails` (`field: billing.vat_id`, `rule: vies_unavailable`) when VIES did not answer within ' +
      'its 15 seconds: send the same edit again (with `reason: vies_unavailable` it carries `vies_outage`: `scope: member_state` for ' +
      'the VAT register of `country`, `scope: vies` for VIES itself); `{ field: billing, rule: buyer_changed }` when the details changed while the edit was ' +
      'decided: read `GET /api/billing` and send it again. VIES is asked when the country or the VAT ID changes, in another EU ' +
      'country; any other edit keeps a valid recorded VIES answer and needs none. While the VAT ID on file has no valid VIES answer ' +
      '(`account.vat` is null), every edit asks VIES about it again, also with the VAT ID unchanged: a valid answer is recorded and ' +
      'lifts the hold, any other answer saves the edit and leaves the hold as it is. A saved edit re-prices open due charges, updates the ' +
      'invoicing contact and invalidates quotes made for the old details. An issued invoice keeps the details it was issued with. An ' +
      'edit creates no payment, activates no plan, pays no invoice, clears no dunning and lifts no lock. A person account from before ' +
      'company-only purchases is saved without these checks; it cannot buy. ' +
      '`400 validation_error` saves nothing; `details.fields` names each field: a body the schema refuses ' +
      "(`rule` the schema's issue code, `field` its path or `body`); a sent `company_name` or `address` field that is only dashes, dots or spaces " +
      'after trimming (`rule: placeholder`, one entry per field, checked before the account is read, so before the 404); a VAT ID on a ' +
      "person's details (`field: vat_id`, `rule: company_only`); a VAT ID longer than 20 characters as sent (the schema's) or " +
      'with its country prefix added (`field: vat_id`, `rule: too_big`).',
  },
  {
    method: 'POST', path: '/api/billing/change', section: 'billing',
    summary: "Records a nonbinding paid-change intent for a plan, cycle or add-on target.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: billingChangeRequest, response: billingChangeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'plan_limit', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...MOLLIE],
    transport: 'http',
    notes:
      'The request names an absolute plan/cycle/add-on target and a fresh operation_key per selection. Start is nonbinding for every ' +
      'change, including zero-charge, scheduled and formerly immediate decreases: it neither changes the plan nor writes legal ' +
      'acceptance. The change is decided in the request and never waits: no `awaiting_vies`, and Lexware never holds it; `held` ' +
      '(`issuer_cutover_in_progress`) only while an issuer cutover runs. VIES runs only when the billing details changed since the last ' +
      'decision or the recorded VAT treatment is blocked, and a change that charges nothing never calls it. When VIES does not answer: ' +
      '409 target_state_conflict with `viesUnavailableDetails` (`field: billing.vat_id`, `rule: vies_unavailable`), nothing stored; with ' +
      '`reason: vies_unavailable` it carries `vies_outage` (`scope: member_state` for the VAT register of `country`, `scope: vies` for ' +
      'VIES itself). A ' +
      'change charging nothing while the recorded VAT treatment is unresolved: 409 target_state_conflict with `{ field: billing.vat_id, ' +
      'rule: purchase_eligibility_pending }`. An eligible Owner obtains a C.4 display (`POST /api/billing/intents/:id/display`) and ' +
      'confirms with one click on its `action_label`. Confirmation may return accepted_no_payment with charged: null and no provider ' +
      'payment or redirect, or payment_started for a charged change. Exact-key lookup recovers the accepted result. Existing ' +
      'no_account, past_due, no_valid_mandate and plan_limit conflicts remain. A later paid-change confirmation can return 409 ' +
      'target_state_conflict with field billing and rule charge_in_progress while an earlier charge is unresolved; no second charge starts.',
  },
  {
    method: 'POST', path: '/api/billing/payment-method', section: 'billing',
    summary: "Starts a payment-method change: a hosted payment of 0.00 for a new mandate.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 201,
    params: [], query: null, request: paymentMethodChangeRequest, response: checkoutResponse,
    errors: ['target_state_conflict', ...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'not_found', 'rate_limited', ...BILLING_OFF, ...MOLLIE],
    transport: 'http',
    notes:
      'The body is `{ operation_key }` only: a body that still sends `method` is 400 validation_error. A change is a 0.00 `first` ' +
      "payment on the provider's hosted page, which offers every method `payment_method_options` lists (card, PayPal and, where a " +
      'zero-amount Apple Pay payment is taken, Apple Pay); the payer chooses there, and the method paid with becomes the mandate. ' +
      'Offer the change only while `payment_method_options` is not empty. The answer is operation `mandate_setup` in ' +
      '`payment_started` with `payment.kind` hosted at once; redirect to its `checkout_url`. Nothing is quoted, so there is no ' +
      '`eligible` step, no confirmation and no VIES. It pays no invoice and clears no dunning or lock: open invoices stay open. ' +
      "When the provider reports it paid, the new mandate is the account's and every other valid mandate of the customer is " +
      'revoked; canceled, expired or failed, nothing changes. `GET /api/billing/checkout/:id` with the `checkout_id` reads the ' +
      'outcome (`purpose: payment_method`). Keep one operation_key until its payment is finished. The same key again answers 200 ' +
      'with the same `payment_started` while the payment is open. 502 payment_provider_unavailable when the provider did not ' +
      'answer: the same key again resumes, and sends the same payment again under the same idempotency key. 409 ' +
      'target_state_conflict with `{ field: billing, rule: checkout_not_open }` when the key\'s payment is finished or can no ' +
      'longer be sent: start again with a new key. A key first used for another operation, or before this route took no method, ' +
      'is a typed operation_key_reused conflict. A change stored while changes were on hold reads `held` with ' +
      '`mandate_policy_unresolved`; start again with a new key. 404 not_found when no billing account is active or past due. ' +
      'Owner only: a support session is ' +
      'answered 403 support_forbidden.',
  },
  {
    method: 'POST', path: '/api/billing/cancel', section: 'billing',
    summary: 'Rejects legacy direct cancellation after the C.4 gate is active.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 409,
    params: [], query: null, request: billingCancelRequest, requestOptional: true, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'target_state_conflict'], transport: 'http',
    notes: 'The C.4 gate rejects this legacy POST with 409 target_state_conflict before mutation, audit or mail. Console uses POST /api/org/plan/change/prepare and the proof-bound final PUT for Basic, including an optional reason there. This route cannot confirm a customer decision.',
  },
  {
    method: 'POST', path: '/api/billing/resume', section: 'billing',
    summary: 'Withdraws a scheduled cancel, keeping the current plan.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: billingView,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'not_found'], transport: 'http',
    notes: '`404 not_found` when nothing is pending — there is no scheduled cancel to withdraw. The org stays on its current plan, unchanged.',
  },
  {
    method: 'GET', path: '/api/billing/invoices/:id/pdf', section: 'billing',
    summary: "Downloads a historical Cloud invoice's original PDF.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The invoice id, from `billingInvoice.id` in `GET /api/billing`\'s `invoices`.' }],
    query: billingInvoicePdfQuery, request: null, response: null, contentType: 'application/pdf',
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'Owner-only. Omitted `kind` or `kind=invoice` returns the original PDF, rendered once with `pdfkit` when issued and stored as bytes. ' +
      '`kind=cancellation` returns `404 not_found`: Cloud has no cancellation PDFs. Cancellation documents are held in Lexware. ' +
      '`404 not_found` also covers an unknown id or one from another org. This reads historical Cloud ' +
      "invoices only: a due charge has no PDF of its own here — its eventual Lexware invoice is a document, read through " +
      '`GET /api/billing/documents/:id/file`.',
  },

  /* --- billing documents (2026-10-19, fleetless/fleetless#544) -------
   *
   * A read-only view of the Lexware vouchers issued to the org's company. Cloud resolves the org's own Lexware contact itself; the
   * contact is never supplied by the caller.
   */
  {
    method: 'GET', path: '/api/billing/documents', section: 'billing',
    summary: "Lists the org's finalized Lexware billing documents.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: billingDocumentList,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'billing_documents_unavailable', 'rate_limited'], transport: 'http',
    notes:
      "Cloud resolves the org's own Lexware contact itself; the contact is never client supplied. The list is complete (every page) " +
      'or an error — never a truncated page a caller could mistake for the whole thing: more than 10,000 documents answers ' +
      '503 list_limit_exceeded. A draft, a quotation, an order confirmation, a delivery note or a purchase voucher never appears; a ' +
      'voided document does. `complete: false` with `unsupported_count` set means a document of an unsupported type or status was ' +
      'skipped rather than listed. `available: false` when this cloud has no Lexware configured, its Lexware account failed the ' +
      "account check, or the org has no Lexware contact — then `documents` is always `[]`.",
  },
  {
    method: 'GET', path: '/api/billing/documents/:id', section: 'billing',
    summary: 'Reads one billing document, with its e-invoice profile and available files.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The Lexware voucher id from the document list.' }],
    query: null, request: null, response: billingDocumentDetail,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'billing_documents_unavailable', 'rate_limited', 'not_found'], transport: 'http',
    notes:
      '`404 not_found` for an id from another organization or a guessed id — indistinguishable from an unknown one. `NONE` is a plain ' +
      'PDF and not an e-invoice; `EN16931` (ZUGFeRD) is a PDF with the e-invoice embedded in it; `XRechnung` is an XML e-invoice with a ' +
      'PDF that is only a preview. `electronic_document_profile` is `null` for a bookkeeping voucher — it has none. A fresh list must ' +
      'still contain the id. `502 billing_documents_unavailable` with reason `unsupported_document` for an e-invoice profile this ' +
      'cloud does not know.',
  },
  {
    method: 'GET', path: '/api/billing/documents/:id/file', section: 'billing',
    summary: "Downloads one billing document's file.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The Lexware voucher id from the document list.' }],
    query: billingDocumentFileQuery, request: null, response: null, contentType: 'application/pdf',
    errors: [...DEVELOPER_GUARD, 'tier_required', 'billing_documents_unavailable', 'rate_limited', 'not_found', 'validation_error'], transport: 'http',
    notes:
      '`format=xml` answers `application/xml` for an `XRechnung` document only; every other document answers 404 for `format=xml`, ' +
      'because it has no XML to serve — a NONE document is a plain PDF and not an e-invoice, so it never has one either. ' +
      "`Cache-Control: no-store`; the bytes are streamed from Lexware and never persisted on this cloud's own side. 404 for a document " +
      'of another organization or a guessed id — indistinguishable from an unknown one. A fresh list must still contain the id, and ' +
      "the org's Lexware contact is rechecked at file time, not only when the document was first listed. `502 " +
      'billing_documents_unavailable` with reason `unsupported_document` when Lexware answers something that is not the document itself.',
  },
  {
    method: 'POST', path: '/api/billing/invoices/:id/pay', section: 'billing',
    summary: "Records an owner-confirmed payment intent for an open invoice or due charge.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 201,
    params: [{ name: 'id', description: 'The invoice id, from `billingInvoice.id`, of the open invoice to pay — or, before the issuer cutover, a due charge\'s id, from `dunning.invoice_id`.' }],
    query: null, request: invoicePayRequest, response: checkoutResponse,
    errors: ['validation_error', ...DEVELOPER_GUARD, 'tier_required', 'not_found', 'target_state_conflict', 'rate_limited', ...BILLING_OFF, ...MOLLIE],
    transport: 'http',
    notes: "The required operation_key binds the org, invoice and request; reuse with changed input is 409 target_state_conflict (purchaseConflictDetails). :id may be an issued invoice or a due charge with no number. Recheck current buyer eligibility, VIES, invoice status, owed amount and original currency before every new provider call. Invalid VAT is state invalid_vat_id with rule vat_id_invalid, without a payment. Pending/eligible/held has no redirect; after VIES recovers, the owner must confirm the current quote. An issued USD invoice remains held/legacy_usd_invoice: never convert it or call the provider anew until the integration decision resolves the conflict. Already-created payments retain recorded currency/amount and are looked up/reconciled, never replaced. Under the org lock, confirmation checks the current owed amount and returns the same payment identity on retries. invoice_not_open is a typed conflict; 404 not_found for unknown/foreign invoice. Pending itself never pays an invoice, lifts a lock or resets dunning. An invoice charged back is never retried automatically. After the issuer cutover, :id names a historical open FL-… invoice only; a due charge after the cutover answers 404 not_found here — pay it with POST /api/billing/charges/:id/pay instead.",
  },
  {
    method: 'POST', path: '/api/billing/charges/:id/pay', section: 'billing',
    summary: 'Records an owner-confirmed payment intent for a due Lexware-issuer charge.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 201,
    params: [{ name: 'id', description: 'The due charge id, from `billingCharge.id` in `GET /api/billing`\'s `charges`.' }],
    query: null, request: chargePayRequest, response: checkoutResponse,
    errors: ['validation_error', ...DEVELOPER_GUARD, 'tier_required', 'not_found', 'target_state_conflict', 'rate_limited', ...BILLING_OFF, ...MOLLIE],
    transport: 'http',
    notes:
      'The required operation_key binds the org, charge and request, exactly like POST /api/billing/invoices/:id/pay; reuse with ' +
      'changed input is 409 target_state_conflict (purchaseConflictDetails). :id is a due charge\'s own id (billingCharge.id) — never ' +
      'a historical Cloud invoice; an invoice id, an unknown id or one from another org all answer 404 not_found alike. Recheck ' +
      "current buyer eligibility, the charge's own status and the owed amount before every new provider call: a charge already paid, " +
      'cancelled or uncollectible is invoice_not_open, a typed 409 conflict. Pending/eligible/held has no redirect; after recovery ' +
      'the owner must confirm the current quote. Already-created payments retain their recorded currency/amount and are looked ' +
      'up/reconciled, never replaced. Under the org lock, confirmation checks the current owed amount and returns the same payment ' +
      'identity on retries.',
  },
  {
    method: 'POST', path: '/api/billing/mollie/webhook', section: 'billing',
    summary: "Takes Mollie's payment-changed notification and reconciles the payment.",
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null,
    errors: ['rate_limited'], transport: 'http',
    notes:
      '**The body is never trusted**: it names only a payment id (`id=tr_…`, form-encoded, Mollie\'s own shape), and this route ' +
      'does nothing with it but call `reconcilePayment(deps, molliePaymentId)` — the same function `GET /api/billing/checkout/:id` and ' +
      'the hourly sweep call — which fetches the payment from Mollie itself and applies what Mollie says, idempotently. Rate limited on ' +
      'the `billing.webhook` bucket, per ip, 600/min — generous, because this is Mollie\'s own infrastructure calling, not a browser; ' +
      'over it the answer is `429 rate_limited`, and Mollie retries the notification later. **Every other answer is `200`**, including an id this cloud does not recognise, which is logged and otherwise ignored, **except a ' +
      'processing fault, which is `500`** so Mollie retries the notification rather than this cloud losing it. `auth: \'none\'` because ' +
      'Mollie signs nothing Fleetless checks here — the payment is only ever trusted once fetched back from Mollie\'s own API with the ' +
      'configured key.',
  },

  /* ------------------------------------------------- assets (robot upload) */
  {
    method: 'POST', path: '/api/bridge/assets', section: 'assets',
    summary: 'Takes one asset file from a robot during a sync.',
    audience: 'internal', auth: 'robot_upload', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: null, response: asset,
    errors: ['unauthorized', 'rate_limited', 'validation_error', 'not_found', 'file_too_large', 'plan_limit', 'quota_exceeded', 'bad_request'], transport: 'http',
    notes:
      'The body is the **raw file bytes**, not JSON, so it has no request schema; everything about the file — its kind, its name, its sync id ' +
      'and its announced size — rides in the `x-fleetless-asset-*` headers `ASSET_UPLOAD_HEADERS` names. The credential is a short-lived ' +
      'upload token minted by `POST /api/robots/:id/assets/sync`, verified in a `preParsing` hook so a refusal precedes the work rather than ' +
      'following it: a `preHandler` would already have buffered the whole file. **One file can be at most `ASSET_FILE_MAX_BYTES`**, on every ' +
      'plan and for every kind, the URDF included: an announced size over it answers `413 file_too_large` with `max_bytes` and `size_bytes` ' +
      'before a byte is buffered; without a truthful size, a body over the limit answers the same code with the bytes that arrived as `size_bytes`, ' +
      'or with `size_bytes: null` when it ran past the server\'s body limit and nobody counted the bytes. ' +
      'Retrying does not help. A file that fits but finds the store full answers `409 plan_limit` (or `409 quota_exceeded` for an organisation ' +
      'still on the beta) carrying `store_bytes`, `used_bytes` and `size_bytes`, while the sync carries on with the next file. Rate limited per ' +
      'robot inside that same hook, which is why `rateLimited` is `false`: there is no rate-limiting preHandler registered on this route. The ' +
      'URDF itself is never refused for the store; only meshes and textures are charged against it.',
  },

  /* ------------------------------------------------------ app collections */
  {
    method: 'GET', path: '/api/apps/:id/collections', section: 'collections',
    summary: 'Lists the collections of the published schema with their binding, counts, readers and warnings.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP], query: null, request: null, response: collectionListResponse,
    errors: [...COLLECTIONS_DEVELOPER], transport: 'http',
    notes:
      "Per collection: the binding, how many records and fields it has, the roles that may read it, the size of its history and the warnings " +
      "(`no_role_access`, `unknown_role`, `history_growing`). `version` is `null` and the list empty until a schema has been published. \n\n" +
      COLLECTIONS_RIGHTS + " \n\n" + COLLECTIONS_UNKNOWN,
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/schema/draft', section: 'collections',
    summary: "Reads the app's schema draft, or the published version's text when there is no draft.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP], query: null, request: null, response: collectionsDraftResponse,
    errors: [...COLLECTIONS_DEVELOPER], transport: 'http',
    notes:
      "`source` is the text a developer edits: the saved draft; without one, the text of the published version; before the first publish, " +
      "empty. `updated_at: null` says no draft is saved. `doc` is the parsed document, `null` for empty text. \n\n" +
      "**Developers only.** The schema routes (draft, preview, publish, versions, restore) can be used by a developer and by nobody else: no app " +
      "role and no server key can be granted them, which is why none of them has a twin under `/api/client`. Rights for the records of the " +
      "collections are written in the schema itself, as `access` on each collection, and take effect when it is published.",
  },
  {
    method: 'PUT', path: '/api/apps/:id/collections/schema/draft', section: 'collections',
    summary: 'Replaces the schema draft with a whole document and answers what was found in it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP], query: null, request: putCollectionsDraftRequest, response: collectionsDraftResponse,
    errors: [...COLLECTIONS_DEVELOPER, 'validation_error'], transport: 'http',
    notes:
      "The request carries the document as YAML or JSON text. **Unlike a robot's configuration draft, a document with errors is refused**: " +
      "`400 validation_error`, with `details.fields` naming each error by its path in the document. A syntax error is refused the same way. " +
      "What is saved comes back with its warnings and information in `issues`, such as an `access` that names a role the organization does not have. " +
      "Saving the text of the published version again discards the draft, and `updated_at` is `null`.",
  },
  {
    method: 'DELETE', path: '/api/apps/:id/collections/schema/draft', section: 'collections',
    summary: 'Discards the schema draft.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [COLLECTIONS_APP], query: null, request: null, response: null,
    errors: [...COLLECTIONS_DEVELOPER], transport: 'http',
    notes: "The next `GET` of the draft answers the text of the published version again. The published version and the records are not touched.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/schema/preview', section: 'collections',
    summary: 'Computes what publishing the draft would do to the data as it is now.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP], query: null, request: null, response: collectionsSchemaPreview,
    errors: [...COLLECTIONS_DEVELOPER], transport: 'http',
    notes:
      "`effects` lists what would happen to existing records: collections removed or started again, fields removed or converted, values " +
      "dropped, defaults filled. An effect that would change nothing is not listed, so an empty list means publishing touches no data. " +
      "`access_changes` and the warnings in `issues` are information and need no confirmation. `token` stands for exactly the effects listed, on " +
      "exactly this draft text and the version in force, and is `null` when there are no effects. `source_sha256` is the hash of the draft text " +
      "that was previewed, for a publish to name even when there is no token. Nothing is written. Without a saved draft there is nothing to " +
      "preview: `404 not_found`.",
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/schema/publish', section: 'collections',
    summary: 'Publishes the draft as the next schema version.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP], query: null, request: collectionsPublishRequest, requestOptional: true, response: collectionsPublishResponse,
    errors: [...COLLECTIONS_DEVELOPER, 'validation_error', 'confirmation_required'], transport: 'http',
    notes:
      "A publish whose preview lists no effects needs no body. One with effects needs the `token` of the current preview as `confirm`; a " +
      "missing or outdated token is `409 confirmation_required` with the current preview, and its new token, in `details.preview`, and nothing is " +
      "changed. If the data changed between the preview and the publish so that the effects differ, or somebody saved the draft again, the token is " +
      "outdated and the caller confirms the new preview. To be sure that the draft published is the draft that was looked at, also when there are no " +
      "effects and so no token, send the preview's `source_sha256`: a draft with another text is not published, and the answer is " +
      "`409 confirmation_required` with the current preview. The new version, every effect on records with its revisions, and the audit entry `collection_schema.published` " +
      "are written in one transaction or not at all. Afterwards every socket with a collection subscription in the app receives " +
      "`collections_schema_published`, and subscriptions whose rights or collection are gone end. What the platform does itself, such as filling " +
      "in defaults or creating the records of a collection with one record per robot, is never refused for a plan limit.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/schema/versions', section: 'collections',
    summary: 'Lists the published schema versions, newest first.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP], query: null, request: null, response: collectionsVersionsResponse,
    errors: [...COLLECTIONS_DEVELOPER], transport: 'http',
    notes:
      "`current` is the version in force, `null` before the first publish. Each version says who published it, when, how many records or values its " +
      "effects touched and whether restoring it can also put records back (`restore_with_data`). A version that a restore published says whether that " +
      "restore also put records back (`with_data`) and, if it did, how many changes were reverted, records came back or were deleted, and records " +
      "of deleted robots stayed lost (`reverted_totals`). Versions are kept for the life of the app.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/schema/versions/:v', section: 'collections',
    summary: 'Reads one published version: its document and the text it was published from.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_VERSION], query: null, request: null, response: collectionsVersionResponse,
    errors: [...COLLECTIONS_DEVELOPER], transport: 'http',
    notes: "A `:v` that is not a positive whole number of at most nine digits and one that names no version of this app are the same `404 not_found`.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/schema/versions/:v/restore-preview', section: 'collections',
    summary: 'Computes what restoring a version would do, optionally including the records.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_VERSION], query: collectionsRestorePreviewQuery, request: null, response: collectionsRestorePreview,
    errors: [...COLLECTIONS_DEVELOPER, 'validation_error'], transport: 'http',
    notes:
      "Without `data` a restore publishes the version's document with the ordinary effects of a publish. With `data=true` it also puts records back to " +
      "their state at the version's **restore point**, the moment before the version that replaced it was published, **only in the collections the " +
      "schema difference between the current version and this one touches**; the others keep their data. `collections` deselects some of those. " +
      "`data_possible` and `data_reason` say whether that can be done at all: not when the restore point is more than 90 days old, not after an owner purged the " +
      "history it needs, not for the current version. Asking for the records when they cannot come back is `400 validation_error`. Records of robots " +
      "that were deleted since cannot come back and are counted in `robots_gone`. `token` is `null` when the restore would change no data. A `:v` " +
      "that is not a version of this app is `404 not_found`.",
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/schema/versions/:v/restore', section: 'collections',
    summary: 'Restores a version by publishing its document as a new version, optionally with its records.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_VERSION], query: null, request: collectionsRestoreRequest, requestOptional: true, response: collectionsRestoreResponse,
    errors: [...COLLECTIONS_DEVELOPER, 'validation_error', 'confirmation_required'], transport: 'http',
    notes:
      "Send the `data` and `collections` of the preview together with its `token` as `confirm`; confirmation works as for a publish, " +
      "including the `409 confirmation_required` answer with the current preview. Changes made since the restore point are reverted by new " +
      "revisions, so they stay in the history and can be restored one by one. The restore is itself a version and can be undone by restoring the " +
      "version before it. Every key of the body is optional, so a restore of the document alone needs no body. Audited as `collection_schema.restored`.",
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/history/purge-preview', section: 'collections',
    summary: 'Computes what removing the history older than a date would remove.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [COLLECTIONS_APP], query: null, request: collectionsPurgeRequest, response: collectionsPurgePreview,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      "**Owner tier**: an organization owner, not a developer and not an app user. A developer is answered `403 tier_required`. The body is the one the purge " +
      "takes; this call never removes anything. It counts the revisions older than `before` and their size, and names the schema versions whose " +
      "records could no longer be put back: those whose records could be put back today and could not afterwards, judged like `restore_with_data` of " +
      "the version list, and for the purge of one collection only the versions whose restore touches it. `before` must be in the past " +
      "(`400 validation_error`, field `before`, rule `not_in_past`), and a date that would remove nothing is refused as well (rule " +
      "`nothing_to_purge`). A support session is answered `403 support_forbidden`. Current values of records are never touched. Purging history is " +
      "not offered through MCP.",
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/history/purge', section: 'collections',
    summary: 'Removes the history older than a date, for one collection or the whole app.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [COLLECTIONS_APP], query: null, request: collectionsPurgeRequest, response: collectionsPurgeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'invalid_uuid', 'not_found', 'validation_error', 'confirmation_required'], transport: 'http',
    notes:
      "**Owner tier.** Always confirmed: the `token` of the preview goes in `confirm`, and an outdated one is `409 confirmation_required` with the " +
      "current preview. The purge is audited as `collection_history.purged` and recorded for good with the collection, independent of how long the " +
      "audit log is kept: the history of every affected record starts with a note saying who removed what, which the history answers as `purged`. " +
      "The refusals of the preview apply (`not_in_past`, `nothing_to_purge`), and a support session is answered `403 support_forbidden`.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/:c/records', section: 'collections',
    summary: 'Lists the records of a collection, filtered, searched and sorted.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY], query: collectionRecordListQuery, request: null, response: collectionRecordListResponse,
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'robot_not_attached'], transport: 'http',
    notes:
      "A developer has every right, so here `404 collection_not_found` only means that the published schema has no collection with that key. App " +
      "users and server keys use `/api/client/collections`, where `access` in the schema decides what each may do with a collection's records. " +
      "Records of a collection that belongs to robots are those of robots the app has attached; a detached robot's records are kept and hidden until " +
      "it is attached again. \n\n" +
      "`filter` is JSON text, `sort` takes up to three fields and breaks ties by `id`, `limit` is at most 500, and `next_cursor` is `null` on the last " +
      "page. `robot=<id>` finds the record of one robot in a collection with one record per robot. " +
      "`deleted=true` lists deleted records instead, newest deletion first, each with `deleted_at` and `deleted_by`, which a live record does not have. " +
      "A filter that breaks the grammar, an unknown field or a cursor that does not belong to this query is `400 validation_error` naming the path. \n\n" +
      COLLECTIONS_PAGES,
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/:c/records', section: 'collections',
    summary: 'Creates a record.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY], query: null, request: collectionRecordWrite, response: collectionRecord,
    errors: [
      ...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'required_missing', 'reference_invalid', 'robot_not_attached', 'plan_limit', 'rate_limited',
    ], transport: 'http',
    notes:
      "`values` holds the fields by key; defaults fill the fields left out. A collection that belongs to robots needs the `robot_id` of a robot the app has " +
      "attached (`400 robot_not_attached`). A collection with one record per robot never creates or deletes records through the API: they come " +
      "with the robots, and the attempt is `400 validation_error` with `rule: one_per_robot_is_automatic`. A required field with no value is " +
      "`400 required_missing`, a reference that does not hold is `400 reference_invalid`, a value taken by another record of a unique field " +
      "is `400 validation_error` with `rule: unique`. " + COLLECTIONS_RECORD_SIZE + " Over the plan's record or byte limit " +
      "the answer is `409 plan_limit`. \n\n" +
      "Writes are limited to 600 a minute for the app and 120 for one caller; above that the answer is `429 rate_limited` with `retry_after_ms` in " +
      "the details and a `Retry-After` header in seconds. Audited as `collection_record.created`.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/:c/records/:rid', section: 'collections',
    summary: 'Reads one record.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY, COLLECTIONS_RECORD], query: collectionRecordGetQuery, request: null, response: collectionRecord,
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error'], transport: 'http',
    notes:
      "A record that is deleted, of another collection or of a robot the app has not attached reads exactly like one that never existed: `404 not_found`. " +
      "Deleted records are found with `deleted=true` on the list. `expand` works as on the list: a reference field named in it holds the referenced record " +
      "instead of its id, one hop deep; a name that is not a reference field is `400 validation_error`.",
  },
  {
    method: 'PATCH', path: '/api/apps/:id/collections/:c/records/:rid', section: 'collections',
    summary: 'Changes some fields of a record.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY, COLLECTIONS_RECORD], query: null, request: collectionRecordWrite, response: collectionRecord,
    errors: [
      ...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'required_missing', 'reference_invalid', 'record_changed', 'plan_limit', 'rate_limited',
    ], transport: 'http',
    notes:
      "Only the fields sent change; `null` clears a field. With `expected_revision`, a record that has moved on is `409 record_changed` with its " +
      "current `revision` in the details, and nothing is changed. Clearing a required field is `400 required_missing`; a record whose required fields " +
      "were emptied by a schema change can still be updated in its other fields. The `robot_id` of a record never changes: sending it is " +
      "`400 validation_error`. " + COLLECTIONS_RECORD_SIZE + " An update that makes the record bigger can be refused with `409 plan_limit`; one that " +
      "makes it smaller never is. Audited as `collection_record.updated`.",
  },
  {
    method: 'DELETE', path: '/api/apps/:id/collections/:c/records/:rid', section: 'collections',
    summary: 'Deletes a record.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY, COLLECTIONS_RECORD], query: null, request: null, response: null,
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'record_referenced', 'rate_limited'], transport: 'http',
    notes:
      "A record that other records point at through a reference with `on_delete: prevent` is not deleted: `409 record_referenced`, with the collections " +
      "that point at it, among those the caller may read, and how many records each has, never their ids or values. With `on_delete: clear` those " +
      "references are cleared, each as " +
      "a revision. The record stays in the history, with all its values, and can be restored. A collection with one record per robot " +
      "refuses a delete with `400 validation_error`. Audited as `collection_record.deleted`.",
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/:c/records/:rid/history', section: 'collections',
    summary: "Reads a record's history, newest first.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY, COLLECTIONS_RECORD], query: collectionRecordHistoryQuery, request: null, response: collectionRecordHistoryResponse,
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error'], transport: 'http',
    notes:
      "Each revision names the operation, the actor, the time, the reason when the change was not an ordinary write (`schema v5`, `import`, `restore v4`) " +
      "and the fields it changed with their old and new value; a `delete` revision carries the whole record. The history also answers for a " +
      "deleted record. `purged` is set when an organization owner removed the older part of it. Page with `before_seq`. Reads are not audited. \n\n" +
      COLLECTIONS_HISTORY_PAGES,
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/:c/records/:rid/restore', section: 'collections',
    summary: 'Puts a record back to an earlier revision, or brings a deleted record back.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY, COLLECTIONS_RECORD], query: null, request: collectionRecordRestoreRequest, requestOptional: true, response: collectionRecord,
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'plan_limit', 'rate_limited'], transport: 'http',
    notes:
      "With `seq`, the record gets the values it had after that revision; without it, a deleted record comes back as it was deleted, with its id. " +
      "Fields that the schema no longer has and values that no longer validate are dropped, and a value that is now taken by another record of a " +
      "unique field is refused with `400 validation_error`. The restore is a new revision (`op: restore`), never a rewrite of the history. " +
      "Audited as `collection_record.restored`.",
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/:c/import/preview', section: 'collections',
    summary: 'Checks a file of records against a collection and answers what importing it would do.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY], query: null, request: collectionImportRequest, response: collectionImportPreview,
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'robot_not_attached', 'rate_limited'], transport: 'http',
    notes:
      "CSV (UTF-8, a header row, RFC 4180; a `json` field as JSON text) or a JSON array of objects, at most 10 MB and 50,000 rows; more is " +
      "`400 validation_error`. Nothing is written. `counts` says how many records would be unchanged, new, updated and deleted. Every problem is " +
      "listed with its row, column, value and reason, up to 1,000 of them; one invalid row, a reference that cannot be resolved, a plan limit " +
      "that would be exceeded or a deletion that a `prevent` reference blocks fails the whole import. `token` is `null` while there are errors. " +
      "In `mirror` mode, `mirror_scope: collection` means every record not in the file would be deleted: show it prominently. A `confirm` sent to " +
      "this route is ignored. " + COLLECTIONS_IMPORT_CELLS + " \n\n" + COLLECTIONS_IMPORT_LIMITS,
  },
  {
    method: 'POST', path: '/api/apps/:id/collections/:c/import', section: 'collections',
    summary: 'Imports a file of records, all or nothing, once the preview has been confirmed.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY], query: null, request: collectionImportRequest, response: collectionImportResult,
    errors: [
      ...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'robot_not_attached', 'confirmation_required', 'plan_limit', 'rate_limited',
    ], transport: 'http',
    notes:
      "The same body as the preview, with the preview's `token` as `confirm`. **Without `confirm` nothing is imported and the answer is `200` with " +
      "the preview**, the body of the preview route and not an import result. With a token that is not the one of the current preview, because the " +
      "data moved on or it belongs to another import, nothing is imported and the answer is `409 confirmation_required` with the current preview in " +
      "`details.preview`. A file with errors is never imported: its preview, with `token: null`, comes back whatever `confirm` says. The token " +
      "stands for the file and its settings, the counts, the records the import would match with their revisions and the ones a mirror would delete. " +
      "It is not single-use, so a keyless import confirmed twice creates its rows twice: look at the collection before repeating a confirmation " +
      "whose answer was lost. A confirmed import runs in one " +
      "transaction: either every row is written, with revisions whose reason is `import`, or none is. It counts as one write for the rate limit " +
      "however many rows it has, and is audited once as `collection_import.completed`. Records the import adds can take the organization over its " +
      "plan's limit: `409 plan_limit`. On a single-organization instance whose licence has lapsed (read-only administration) it is " +
      "`423 instance_read_only`; the preview is not. \n\n" + COLLECTIONS_IMPORT_LIMITS,
  },
  {
    method: 'GET', path: '/api/apps/:id/collections/:c/export', section: 'collections',
    summary: 'Downloads the records of a collection as a CSV or JSON file.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_APP, COLLECTIONS_KEY], query: collectionExportQuery, request: null, response: null, contentType: 'text/csv',
    errors: [...COLLECTIONS_DEVELOPER, 'collection_not_found', 'validation_error', 'robot_not_attached'], transport: 'http',
    notes:
      "Answers `text/csv; charset=utf-8` as an attachment, or, with `format=json`, an attachment of `application/json`: an array of objects. Either way " +
      "there is no response schema. The filter, search and sort are those of the record list, so the file holds what the list showed. The columns " +
      "are `robot` (the robot's name) first in a collection that belongs to robots, then the fields, then with `system=true` `robot_id` (robot-bound " +
      "collections), `id`, `created_at`, `created_by`, `updated_at`, `updated_by` and `revision`, where `created_by` and `updated_by` are the " +
      "actors' labels. `references` writes reference fields as ids, or as a unique field of the target, so that the file can be imported again; a " +
      "reference field whose target has no such unique field is `400 validation_error` (field `references`, rule `not_unique`). A cell that could " +
      "be read as a formula gets an apostrophe in front, which an import takes off again. Reads and exports are not audited.",
  },

  /* ---- the same collections for app users and server keys, under /api/client */
  {
    method: 'GET', path: '/api/client/collections', section: 'collections',
    summary: 'Lists the collections the caller may read, with their fields and what the caller may do with them.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: collectionDefinitionsResponse,
    errors: [...CLIENT_GUARD], transport: 'http',
    notes:
      "Everything an app needs to draw a form: for each readable collection its fields, its display template and `can`, what this caller may " +
      "do with its records. A collection the caller cannot read is absent. The caller is an app user or a server key of the app; **a developer's " +
      "bearer is answered `403 forbidden`**, because developers use `/api/apps/:id/collections`. \n\n" +
      COLLECTIONS_RIGHTS + " \n\n" + COLLECTIONS_UNKNOWN,
  },
  {
    method: 'GET', path: '/api/client/collections/:c/records', section: 'collections',
    summary: 'Lists the records of a collection the caller may read, filtered, searched and sorted.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT], query: collectionRecordListQuery, request: null, response: collectionRecordListResponse,
    errors: [...COLLECTIONS_CLIENT_COLLECTION, 'validation_error', 'robot_not_attached'], transport: 'http',
    notes:
      "The twin of `GET /api/apps/:id/collections/:c/records`, for the app the bearer belongs to. " +
      COLLECTIONS_UNKNOWN + " Records of a collection that belongs to robots are those of robots the app has attached and the caller's role " +
      "reaches; asking for another robot is `400 robot_not_attached`. With `expand`, a referenced record is embedded only when the caller may " +
      "read its collection; otherwise the field keeps the id. `deleted=true` needs the right to create, and lists each record with `deleted_at` and " +
      "`deleted_by`. \n\n" + COLLECTIONS_PAGES + " \n\n" + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'POST', path: '/api/client/collections/:c/records', section: 'collections',
    summary: 'Creates a record in a collection the caller may create in.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 201,
    params: [COLLECTIONS_KEY_CLIENT], query: null, request: collectionRecordWrite, response: collectionRecord,
    errors: [
      ...COLLECTIONS_CLIENT_COLLECTION, 'validation_error', 'required_missing', 'reference_invalid', 'robot_not_attached', 'plan_limit', 'rate_limited',
    ], transport: 'http',
    notes:
      "The twin of `POST /api/apps/:id/collections/:c/records`, with the same rules and limits. The caller needs the right to create in `access`. " +
      "An app user who sets a reference must be allowed to read the target collection, otherwise `400 reference_invalid` with the reason " +
      "`not_readable`. The record's `created_by` is the caller; it is what `own` compares later. " + COLLECTIONS_RECORD_SIZE + " \n\n" +
      COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'GET', path: '/api/client/collections/:c/records/:rid', section: 'collections',
    summary: 'Reads one record the caller may read.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT, COLLECTIONS_RECORD], query: collectionRecordGetQuery, request: null, response: collectionRecord,
    errors: [...COLLECTIONS_CLIENT, 'validation_error'], transport: 'http',
    notes:
      "A record of a robot the caller does not reach reads exactly like one that does not exist: `404 not_found`. `expand` works as on the list: " +
      "a referenced record is embedded only when the caller may read its collection, otherwise the field keeps the id; a name that is not a " +
      "reference field is `400 validation_error`. " + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'PATCH', path: '/api/client/collections/:c/records/:rid', section: 'collections',
    summary: 'Changes some fields of a record the caller may update.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT, COLLECTIONS_RECORD], query: null, request: collectionRecordWrite, response: collectionRecord,
    errors: [
      ...COLLECTIONS_CLIENT, 'validation_error', 'required_missing', 'reference_invalid', 'record_changed', 'plan_limit', 'rate_limited',
    ], transport: 'http',
    notes:
      "The twin of `PATCH /api/apps/:id/collections/:c/records/:rid`. Where `access` allows `update` for `own` records only, a record created " +
      "by someone else is `403 forbidden` for this caller. " + COLLECTIONS_RECORD_SIZE + " " + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'DELETE', path: '/api/client/collections/:c/records/:rid', section: 'collections',
    summary: 'Deletes a record the caller may delete.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 204,
    params: [COLLECTIONS_KEY_CLIENT, COLLECTIONS_RECORD], query: null, request: null, response: null,
    errors: [...COLLECTIONS_CLIENT, 'validation_error', 'record_referenced', 'rate_limited'], transport: 'http',
    notes:
      "The twin of `DELETE /api/apps/:id/collections/:c/records/:rid`. `409 record_referenced` carries counts only, and names only collections the " +
      "caller may read, so a caller learns nothing about records in collections they may not read. " + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'GET', path: '/api/client/collections/:c/records/:rid/history', section: 'collections',
    summary: "Reads the history of a record the caller may update.",
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT, COLLECTIONS_RECORD], query: collectionRecordHistoryQuery, request: null, response: collectionRecordHistoryResponse,
    errors: [...COLLECTIONS_CLIENT, 'validation_error'], transport: 'http',
    notes:
      "Whoever may update a record may read its history; the right to read alone is not enough. With `own`, that is the records the caller created. " +
      COLLECTIONS_HISTORY_PAGES + " " + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'POST', path: '/api/client/collections/:c/records/:rid/restore', section: 'collections',
    summary: 'Puts a record back to an earlier revision, or brings a deleted record back.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT, COLLECTIONS_RECORD], query: null, request: collectionRecordRestoreRequest, requestOptional: true, response: collectionRecord,
    errors: [...COLLECTIONS_CLIENT, 'validation_error', 'plan_limit', 'rate_limited'], transport: 'http',
    notes:
      "The twin of `POST /api/apps/:id/collections/:c/records/:rid/restore`. Restoring a revision of a live record needs the right to update it; " +
      "bringing a deleted record back needs the right to create. Every key of the body is optional. " + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },
  {
    method: 'POST', path: '/api/client/collections/:c/import/preview', section: 'collections',
    summary: 'Checks a file of records against a collection and answers what importing it would do.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT], query: null, request: collectionImportRequest, response: collectionImportPreview,
    errors: [...COLLECTIONS_CLIENT_COLLECTION, 'validation_error', 'robot_not_attached', 'rate_limited'], transport: 'http',
    notes:
      "The twin of `POST /api/apps/:id/collections/:c/import/preview`. **A server key only**: import and export are for developers and for the app's " +
      "server keys, so an app user is answered `403 forbidden` for any collection key, one that does not exist included, before the collection is " +
      "looked at. " + COLLECTIONS_NOT_FOR_DEVELOPERS + " \n\n" + COLLECTIONS_IMPORT_CELLS + " \n\n" + COLLECTIONS_IMPORT_LIMITS,
  },
  {
    method: 'POST', path: '/api/client/collections/:c/import', section: 'collections',
    summary: 'Imports a file of records, all or nothing, once the preview has been confirmed.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT], query: null, request: collectionImportRequest, response: collectionImportResult,
    errors: [
      ...COLLECTIONS_CLIENT_COLLECTION, 'validation_error', 'robot_not_attached', 'confirmation_required', 'plan_limit', 'rate_limited',
    ], transport: 'http',
    notes:
      "The twin of `POST /api/apps/:id/collections/:c/import`, with the same two-step confirmation: without `confirm` the answer is `200` with the " +
      "preview and nothing is imported, and the token is not single-use. **A server key only**; an app user is answered `403 forbidden` for any " +
      "collection key, one that does not exist included, before the collection is looked at. On a single-organization instance whose licence has " +
      "lapsed (read-only administration) it is `423 instance_read_only`, as the developer import is; the preview, single record writes and reads " +
      "stay allowed. " + COLLECTIONS_NOT_FOR_DEVELOPERS + " \n\n" + COLLECTIONS_IMPORT_LIMITS,
  },
  {
    method: 'GET', path: '/api/client/collections/:c/export', section: 'collections',
    summary: 'Downloads the records of a collection as a CSV or JSON file.',
    audience: 'client', auth: 'developer_or_client', rateLimited: false, ownerTier: false, status: 200,
    params: [COLLECTIONS_KEY_CLIENT], query: collectionExportQuery, request: null, response: null, contentType: 'text/csv',
    errors: [...COLLECTIONS_CLIENT_COLLECTION, 'validation_error', 'robot_not_attached'], transport: 'http',
    notes:
      "The twin of `GET /api/apps/:id/collections/:c/export`: `text/csv; charset=utf-8` as an attachment, or JSON when `format=json`. **A server key " +
      "only**; an app user is answered `403 forbidden` for any collection key, one that does not exist included, before the collection is looked at. " +
      "A server key exports the records of the robots the app has attached. " + COLLECTIONS_NOT_FOR_DEVELOPERS,
  },

  /* ------------------------------------ realtime and bridge transports */
  {
    method: 'GET', path: '/bridge', section: 'transports',
    summary: 'The robot bridge\'s WebSocket: the versioned bridge protocol, not a client-facing surface.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 101,
    params: [], query: null, request: null, response: null, errors: ['protocol_mismatch', 'invalid_token'], transport: 'websocket',
  },
  {
    method: 'GET', path: '/realtime', section: 'transports',
    summary: 'The client WebSocket: subscriptions on datapoints (the built-in bridge state included), jobs, cameras and app collections, plus full command parity with REST.',
    audience: 'client', auth: 'none', rateLimited: false, ownerTier: false, status: 101,
    params: [], query: null, request: null, response: null, errors: ['invalid_token', 'rate_limited'], transport: 'websocket',
    notes:
      'Authentication happens in the first frame, not on the upgrade. The frame types are the `realtime` schemas. ' +
      '\n\n**App collections.** `collection_subscribe` and `collection_unsubscribe` open and close a subscription to the records of one collection; ' +
      '`collection_subscribed` says that an accepted subscription is registered; `collection_event` carries `created`, `updated`, `deleted`, ' +
      '`removed` and `entered` with the whole record; `collection_subscribe_error` refuses a subscribe or ends a running subscription; ' +
      '`collections_schema_published` tells every socket with a subscription of the app that a version is in force. There is no snapshot: subscribe, ' +
      'wait for `collection_subscribed`, then list, and no change can fall between the list and the events. A developer connection names the ' +
      'app in `app_id`. A socket holds at most 50 collection subscriptions. A frame of more than 16,384 bytes closes the socket with 1009, and a ' +
      'socket that falls too far behind (more than 8 MiB in its send buffer, or more than 2,000 collection changes waiting to be delivered, as a ' +
      'bulk import into a big collection causes) is closed with 1013, "try again later": the client reconnects, subscribes, waits for `collection_subscribed` and lists again.',
  },
]
