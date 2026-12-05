// SPDX-License-Identifier: Apache-2.0
/** The developer sign-in steps both portal flows spread: `/console/oauth` in developer-auth, `/mcp/oauth` in mcp. */
import type { ZodType } from 'zod'
import type { ErrorCode } from '../errors.js'
import { recoveryCodesResponse, twoFactorSetupResponse, webauthnOptionsResponse } from '../identity.js'
import { oauthRedirectResponse } from '../oauth.js'
import type { RouteSection, RouteEntry } from './types.js'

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
