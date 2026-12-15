// SPDX-License-Identifier: Apache-2.0
/** The per-app MCP paths and the guards' refusals, which rows in several domain files share. */
import type { ErrorCode } from '../errors.js'
import { MCP_APP_PATHS } from '../mcp.js'
import type { RouteParam } from './types.js'

/**
 * **The per-app MCP paths as the manifest spells them**, built by the same
 * function the cloud, the console and the reverse proxy call — with the
 * display parameter `:appIdentifier` where a real identifier goes.
 *
 * The rows in `src/routes/` take their `path` from this object rather than
 * from a string literal, which is the discipline `CLIENT_OIDC_CALLBACK_PATH`
 * established: a path an MCP client **discovers** cannot be allowed to be
 * spelled twice, and `MCP_APP_PATHS` is where it is spelled.
 * `test/routes.test.ts` pins the literal characters, because a row compared
 * only against the constant it was built from is two references to one string
 * agreeing with themselves.
 */
const MCP_APP = MCP_APP_PATHS(':appIdentifier')

/** The one path parameter every per-app MCP route takes, described once rather than eight times. */
const APP_IDENTIFIER: RouteParam = {
  name: 'appIdentifier',
  description:
    "The app's public identifier — `app.identifier`, what the console prints beside its copy button. It is not a secret: it appears in this path, in both metadata documents, and in the URL an app user pastes into their AI tool.",
}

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
 *
 * **`409 org_switched` is not here either**, though the guard sends it: only to
 * a request carrying the `fleetless-org` header (`FLEETLESS_ORG_HEADER`), when
 * the header names another organisation than the session acts in, because
 * another tab switched it (fleetless/fleetless#1461). The console's pages send
 * that header and no other caller does, so listing the code on every row would
 * document a refusal most callers cannot receive.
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
 * (fleetless/fleetless#1355): `BILLING_OFF` is no working Stripe key,
 * `STRIPE` is Stripe itself not answering. Every billing route that calls
 * Stripe lists them; a route that only reads the mirror lists neither.
 */
const BILLING_OFF = ['billing_unavailable'] as const satisfies readonly ErrorCode[]
const STRIPE = ['payment_provider_unavailable'] as const satisfies readonly ErrorCode[]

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

export { MCP_APP, APP_IDENTIFIER, DEVELOPER_GUARD, DEPLOY_TOKEN_GUARD, DEPLOY_TOKEN_ID, BILLING_OFF, STRIPE, CLIENT_GUARD }
