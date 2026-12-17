// SPDX-License-Identifier: Apache-2.0
/** The manifest's apps rows for an app's OIDC providers, auth configuration and mails, kept apart from `apps.ts` so that each file stays under the module size limit. */
import {
  appAuthConfig,
  appMailTemplate,
  appMailTemplateListResponse,
  appOidcProvider,
  appOidcProviderListResponse,
  createAppOidcProviderRequest,
  mailOutcome,
  mailTemplatePreviewRequest,
  mailTemplatePreviewResponse,
  patchAppOidcProviderRequest,
  putAppAuthLookRequest,
  putAppAuthMcpRequest,
  putAppAuthRegistrationRequest,
  putAppAuthSignInRequest,
  putAppAuthUrlsRequest,
  putAppMailTemplateRequest,
} from '../app-users.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD } from './shared.js'

export const appAuthRoutes: readonly RouteEntry[] = [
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
    errors: [...DEVELOPER_GUARD, 'plan_required', 'invalid_uuid', 'validation_error', 'not_found', 'duplicate_slug', 'provider_misconfigured', 'idp_unavailable'],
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
      'secret goes in here and comes back out of nothing**: not this answer, not the read, not an audit detail. `403 plan_required` (`planRequiredDetails`, feature `app_oidc`) below Team.',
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
    errors: [...DEVELOPER_GUARD, 'plan_required', 'invalid_uuid', 'validation_error', 'not_found', 'provider_misconfigured', 'idp_unavailable'], transport: 'http',
    notes:
      '**`slug` is not in the body and offering it is a `400 validation_error`** naming the field, because the request is strict: the slug is ' +
      'in the path and is what `app_user_identities` rows are keyed by, so a rename would orphan every linked account. An answer that ignored ' +
      'it silently is the failure `updateAppRequest` was made strict to avoid. \n\n**`client_secret` absent means keep the stored one**, so a ' +
      'routine scope edit need not put the secret back on the wire. Changing the issuer re-runs discovery, which is why this route carries the ' +
      'same `422 provider_misconfigured` and `502 idp_unavailable` the create does — and identities linked under the old issuer keep their ' +
      '`(provider, subject)` key rather than being re-resolved. `409 duplicate_slug` is absent because the one field that could collide cannot ' +
      'be written here. Turning `enabled` off keeps the row and its linked identities: the provider disappears from ' +
      '`GET /api/client/providers` and a start answers `provider_disabled`. `403 plan_required` (`planRequiredDetails`, feature `app_oidc`) below Team.',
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
    errors: [...DEVELOPER_GUARD, 'plan_required', 'invalid_uuid', 'validation_error', 'not_found', 'unsupported_media_type', 'rate_limited', 'logo_draw_unavailable'],
    transport: 'http',
    notes:
      'The body is the **raw image**, not JSON, so it has no request schema: `Content-Type` is one of `HOSTED_LOGO_TYPES` (`image/png`, ' +
      '`image/svg+xml`) and anything else is `415 unsupported_media_type`. At most `HOSTED_LOGO_MAX_BYTES` (512 KB); a larger body, or one ' +
      'that is not the image its type names, is `400 validation_error`. A new logo replaces the stored one. The hosted pages load it from ' +
      '`hosted_logo_url` as an image only, and the cloud serves an SVG sandboxed, so a script inside one never runs. \n\n**Each upload is ' +
      'also drawn once**, into the small picture the app\'s mails show, and a logo that cannot be drawn is `400 validation_error`. Drawing ' +
      'costs the server, so uploads are limited per organization: five at once, then one a minute, answering `429 rate_limited` with ' +
      '`retry_after_ms`. When too many logos already wait to be drawn on the server, or the drawing itself fails, the answer is ' +
      '`503 logo_draw_unavailable`: nothing was stored, the logo in place stays, and retrying shortly may work. `403 plan_required` (`planRequiredDetails`, feature `hosted_logo`) below Team.',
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
]
