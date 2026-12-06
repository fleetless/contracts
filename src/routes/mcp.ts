// SPDX-License-Identifier: Apache-2.0
/** The manifest's mcp rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import {
  authorizationServerMetadata,
  dynamicClientRegistrationRequest,
  dynamicClientRegistrationResponse,
  oauthAuthorizeQuery,
  oauthRedirectResponse,
  oauthTokenRequest,
  oauthTokenResponse,
  protectedResourceMetadata,
} from '../oauth.js'
import type { RouteEntry } from './types.js'
import { MCP_APP, APP_IDENTIFIER } from './shared.js'
import { developerSignInRoutes } from './developer-sign-in.js'

export const mcpOauthRoutes: readonly RouteEntry[] = [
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
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 302,
    params: [], query: oauthAuthorizeQuery, request: null, response: null, errors: ['rate_limited'], transport: 'http',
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
      'answered in the handler, apart from the route\'s own limit below. \n\n`redirect_uri` is matched exactly. ' +
      'The loopback-port wildcard of RFC 8252 §7.3 applies to the central client, whose URIs are configured ahead of time, and to a ' +
      'metadata-document client, whose static document cannot name the port a native client binds: a loopback `http` URI there may differ ' +
      'from a listed one in its port only. A client that registered itself seconds ago can name the port it bound, so it gets no wildcard. ' +
      'Nothing about the person is decided here — the next card asks for an email address, or a passkey, and the steps ' +
      'after it resolve the account; this route knows only the client. \n\n**Limit**: 60 authorize requests at once, then one a second, per network, before anything is read or written. Past it a browser gets a ' +
      '`429` page and any other caller `429 rate_limited`, both with `Retry-After`; nothing redirects.',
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
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: oauthTokenRequest, response: oauthTokenResponse,
    errors: ['rate_limited'], transport: 'http',
    notes:
      '`authorization_code` mints an `mcp_session` access token bound to the central resource and a refresh token; `refresh_token` rotates that pair, ' +
      'and the presented refresh token is consumed — a second presentation revokes the session, as on `/api/auth/refresh`. The refresh token lives ninety days ' +
      'from its last use and is bound to the `client_id` it was issued to. A refresh re-reads the Fleetless user, so a removed account cannot refresh. ' +
      'Refusals are RFC 6749 §5.2\'s `oauthError`, so this route emits none of the codes in this reference but the limit\'s. The code is single-use, PKCE-verified, and its ' +
      '`resource` must match the audience it was authorized for; a `resource` on a refresh must match the session\'s audience, and is checked before the token is consumed. ' +
      '\n\n**Limit**: 5 requests at once, then one every 300 ms, per presented code or refresh token, whatever the network: a hosted client exchanges and refreshes for all of its users from its own servers. A request with neither counts per network. Past it the answer is `429 rate_limited` in the `apiError` envelope with `Retry-After`, the one refusal here that is not an `oauthError`, as at `register`.',
  },
]

export const mcpEndpointRoutes: readonly RouteEntry[] = [
  /* ---------------------------------------------------- mcp (the endpoint) */
  {
    method: 'POST', path: '/mcp', section: 'mcp',
    summary: 'The central MCP endpoint: a stateless Streamable HTTP transport carrying the robot and console tool catalogs.',
    audience: 'client', auth: 'in_handler', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null,
    errors: ['unauthorized', 'forbidden', 'rate_limited'], transport: 'http',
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
      'survives the call. \n\n**Limit**, shared with every app\'s endpoint: 60 requests at once, then one every 250 ms, per unexpired ' +
      'credential this cloud signed (by its subject, whatever the network, so the users of one hosted client do not share a budget). ' +
      'A request without one, an expired token included, meets no limit here: the header and the signature alone answer it `401`. ' +
      'Past the limit the answer is `429 rate_limited` with `details.retry_after_ms` and `Retry-After`, before anything is read from the database.',
  },


  /* --------------------------------------------- mcp (one app's own server) */
  {
    method: 'POST', path: MCP_APP.endpoint, section: 'mcp',
    summary: "One app's MCP endpoint: the same stateless Streamable HTTP transport, carrying that app's robots.",
    audience: 'client', auth: 'in_handler', rateLimited: true, ownerTier: false, status: 200,
    params: [APP_IDENTIFIER], query: null, request: null, response: null,
    errors: ['not_found', 'unauthorized', 'forbidden', 'rate_limited'], transport: 'http',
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
      'an account that is `blocked` or still `pending_verification`, or a foreign `Origin`. \n\n**Limit**: the central endpoint\'s, ' +
      'in the same buckets, so one person\'s central and app sessions share one budget. A request without an unexpired credential this ' +
      'cloud signed, an expired token included, counts per network here: 120 at once, then one every 50 ms, since this endpoint reads ' +
      'the app before the bearer. `429 rate_limited` past either.',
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
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 302,
    params: [APP_IDENTIFIER], query: oauthAuthorizeQuery, request: null, response: null,
    errors: ['not_found', 'rate_limited'], transport: 'http',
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
      'under `/api/client/mcp/interactions/:id`. \n\n**Limit**: the central authorize\'s, per network and route; past it `429 rate_limited`, ' +
      'and a `429` page for a browser.',
  },
  {
    method: 'POST', path: MCP_APP.token, section: 'mcp',
    summary: "Exchanges one app's MCP authorization code for an access token.",
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [APP_IDENTIFIER], query: null, request: oauthTokenRequest, response: oauthTokenResponse,
    errors: ['rate_limited'], transport: 'http',
    notes:
      '`authorization_code`, PKCE-verified and single-use, and `refresh_token`, which rotates the pair the exchange minted; the refresh token lives ninety days from its last use, is bound to its client and to this app, and a refresh re-reads the app user\'s status and their standing consent to the client, so a block or a withdrawn consent ends the session at its next refresh at the latest. ' +
      '**The `aud` is this app\'s endpoint URL on the canonical public base**, and the code\'s `resource` must match ' +
      'it — that is the whole of what stops a token minted for one app being spent at another\'s endpoint. \n\n**Every refusal is RFC 6749 ' +
      '§5.2\'s `oauthError`, so this route emits none of the codes in this reference but the limit\'s — including the ones about the app.** An unknown ' +
      'identifier and a switched-off app are `invalid_client` here, not the `404` and `403` the authorize route beside it answers. The ' +
      'difference is who reads the answer: authorize is walked by a browser and its refusal is read by a person, while this endpoint is ' +
      'called by a client\'s own code in the middle of a flow, and handing that code an envelope its OAuth library cannot parse turns a clean ' +
      'refusal into an unexplained crash. \n\n**Limit**: the central token endpoint\'s, per presented grant (per network for a request with none); `429 ' +
      'rate_limited` with `Retry-After` past it, which a client reads by its status.',
  },
]
