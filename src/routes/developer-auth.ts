// SPDX-License-Identifier: Apache-2.0
/** The manifest's developer-auth rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import {
  authMeResponse,
  createPasskeyRequest,
  createPasskeyResponse,
  developerPasskey,
  developerTwoFactor,
  patchAuthMeRequest,
  refreshRequest,
  sessionTokens,
  recoveryCodesResponse,
  renamePasskeyRequest,
  totpConfirmRequest,
  totpConfirmResponse,
  twoFactorSetupResponse,
  webauthnOptionsResponse,
} from '../identity.js'
import { oauthRedirectResponse } from '../oauth.js'
import { supportRenewFailRequest, supportTokenRequest, supportTokenResponse } from '../support.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD } from './shared.js'
import { developerSignInRoutes } from './developer-sign-in.js'

/**
 * A support session meets `403 support_forbidden` on every signed-in row here but `GET /api/auth/me` and
 * `POST /api/auth/support/end`, the two the cloud's support guard lets through. Refresh and logout carry no bearer.
 */
export const developerAuthRoutes: readonly RouteEntry[] = [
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
    summary: 'Answers the calling developer, the organisation the session acts in, and every organisation of the account.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: authMeResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
  },
  {
    method: 'PATCH', path: '/api/auth/me', section: 'developer-auth',
    summary: "Changes the calling developer's own display name and nothing else.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: patchAuthMeRequest, response: authMeResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'support_forbidden'], transport: 'http',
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
    errors: [...DEVELOPER_GUARD, 'support_forbidden'], transport: 'http',
    notes:
      'What Settings › Profile › Security draws. No key material, secret or code travels here — the passkeys are names and dates, the ' +
      'authenticator is a date, the recovery codes are a count.',
  },
  {
    method: 'POST', path: '/api/auth/passkeys/options', section: 'developer-auth',
    summary: 'Answers the WebAuthn creation options for registering a passkey.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: webauthnOptionsResponse,
    errors: [...DEVELOPER_GUARD, 'support_forbidden'], transport: 'http',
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
    errors: [...DEVELOPER_GUARD, 'validation_error', 'support_forbidden'], transport: 'http',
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
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'support_forbidden'], transport: 'http',
  },
  {
    method: 'DELETE', path: '/api/auth/passkeys/:id', section: 'developer-auth',
    summary: "Removes one of the caller's passkeys.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The passkey\'s uuid, as listed by `GET /api/auth/two-factor`; another person\'s passkey answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'target_state_conflict', 'support_forbidden'], transport: 'http',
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
    errors: [...DEVELOPER_GUARD, 'support_forbidden'], transport: 'http',
    notes:
      'The secret is pending until `POST /api/auth/totp/confirm` accepts a code from it; a second call replaces a pending secret. A ' +
      'developer who already has an authenticator keeps it until the new one is confirmed, which is how `Replace…` works.',
  },
  {
    method: 'POST', path: '/api/auth/totp/confirm', section: 'developer-auth',
    summary: 'Confirms the pending authenticator with a code it shows now.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: totpConfirmRequest, response: totpConfirmResponse,
    errors: [...DEVELOPER_GUARD, 'rate_limited', 'validation_error', 'invalid_code', 'token_spent', 'support_forbidden'], transport: 'http',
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
    errors: [...DEVELOPER_GUARD, 'not_found', 'target_state_conflict', 'support_forbidden'], transport: 'http',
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
    errors: [...DEVELOPER_GUARD, 'target_state_conflict', 'support_forbidden'], transport: 'http',
    notes:
      'The codes are shown this once. `409 target_state_conflict` names `two_factor` with rule `off` when the caller has no second factor: ' +
      'recovery codes only stand in for one. Audited as `developer.recovery_codes_generated`.',
  },
]

export const consoleOauthRoutes: readonly RouteEntry[] = [
  /* ------------------------------- developer auth (the console\'s OAuth portal) */
  {
    method: 'GET', path: '/console/oauth/authorize', section: 'developer-auth',
    summary: 'Starts a console sign-in and redirects the browser to the identify card.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 302,
    params: [], query: null, request: null, response: null, errors: ['rate_limited'], transport: 'http',
    notes:
      'The authorization-code leg of the console\'s own OAuth flow: PKCE `S256` is required and `redirect_uri` must match a configured console ' +
      'callback exactly, never a prefix. Refusals use RFC 6749\'s flat `oauthError` shape, not the `apiError` envelope, so they carry none of ' +
      'the codes in this reference. A bad `redirect_uri` never redirects — until the URI is known-good, sending a browser to it is the attack; ' +
      'later errors go back to the callback as query parameters. `?prompt=create` starts at sign-up rather than sign-in. \n\n' +
      '**Limit**: 60 at once, then one a second, per network; past it the browser gets a `429` page with `Retry-After`, and nothing is written.',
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
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: sessionTokens, errors: ['rate_limited'], transport: 'http',
    notes:
      'Called by the console\'s own server, never by a browser. Refusals use RFC 6749 §5.2\'s flat `oauthError` shape — it is a token endpoint, ' +
      'and that is the dialect a caller of one expects — so it emits none of the codes in this reference but the limit\'s. Proof of possession is checked before ' +
      'the replay check, and the single-use consume is atomic, so exactly one caller ever mints. The Org Admins membership is re-read here: the ' +
      'code was minted earlier, and a user moved out in between must not get a console session. \n\n**Limit**: 5 at once, then one every ' +
      '300 ms, per presented code, whatever the network (a request without one per network); past it `429 rate_limited` (`apiError`) with `Retry-After`. Keyed by the code ' +
      'alone because every console sign-in reaches this route from the console server\'s one address.',
  },
  {
    method: 'POST', path: '/console/support/token', section: 'developer-auth',
    summary: "Exchanges an operator's one-time support grant for a console session scoped to one org.",
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: supportTokenRequest, response: supportTokenResponse, errors: ['rate_limited'], transport: 'http',
    notes:
      'Called by the console\'s own server, never by a browser — server to server only, exactly like `/console/oauth/token` beside it, and ' +
      'limited the same way: 5 at once, then one every 300 ms, per presented grant, whatever the network (a request without one per network), since every support sign-in ' +
      'reaches this route from the console server\'s one address; past it `429 rate_limited` with `Retry-After`. ' +
      '`rate_limited` is the one code in this reference it can still answer, from the limiter itself, before the route\'s own dialect ' +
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
]
