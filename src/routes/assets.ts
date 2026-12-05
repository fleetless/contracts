// SPDX-License-Identifier: Apache-2.0
/** The manifest's assets rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import { asset, assetListResponse, assetsClearResponse, assetSyncRequest, assetSyncResponse, assetSyncStatus, missingAssetQuery } from '../assets.js'
import type { RouteEntry } from './types.js'
import { CLIENT_GUARD } from './shared.js'

export const assetRoutes: readonly RouteEntry[] = [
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
]

export const assetUploadRoutes: readonly RouteEntry[] = [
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
]
