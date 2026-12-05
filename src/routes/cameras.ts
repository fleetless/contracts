// SPDX-License-Identifier: Apache-2.0
/** The manifest's cameras rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import { cameraListResponse, liveSessionResponse, releaseLiveQuery, snapshotMetaResponse } from '../rest.js'
import type { RouteEntry } from './types.js'
import { CLIENT_GUARD } from './shared.js'

export const cameraRoutes: readonly RouteEntry[] = [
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
]
