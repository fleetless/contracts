// SPDX-License-Identifier: Apache-2.0
/** The manifest's app-user (client) auth rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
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
} from '../client-auth.js'
import { passwordChangeRequest, sessionTokens, twoFactorSetupResponse, waitlistRequest } from '../identity.js'
import type { RouteEntry } from './types.js'
import { CLIENT_GUARD } from './shared.js'

export const portalPageRoutes: readonly RouteEntry[] = [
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
]

export const clientAuthRoutes: readonly RouteEntry[] = [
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
      'The argon2 verify is paid unconditionally, including for an unknown app identifier, and on an app every attempt runs the same ' +
      'database statements in the same order. An address with no account has a failure budget of its own, as an account has, kept under ' +
      'a keyed hash of the address, never the address: each count reads only its own address\'s or account\'s attempts, so other attempts ' +
      'add no work to it, and neither the response time nor what an attempt writes is an oracle either. ' +
      '\n\n**A pause per account**: ten wrong passwords in an hour, or thirty in a day, from any network, pause ' +
      'the account\'s password sign-in until the hour holds fewer than ten and the day fewer than thirty, or a reset or password change ends ' +
      'it. Meanwhile every password, the right one too, gets the same `401 invalid_credentials`. Emailed codes and identity providers stay open. ' +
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
      'offers password login alone; a **disabled** provider is not a button that refuses, it is a button that is not there, and below Team ' +
      '(feature `app_oidc`) the array is empty whatever each provider\'s flag says. \n\n`404 ' +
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
      '`enabled` off, or any slug it carries while the org is below Team (feature `app_oidc`), which is a distinction a developer\'s own page can ' +
      'render as "temporarily off" rather than "gone". `422 ' +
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
]
