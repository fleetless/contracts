// SPDX-License-Identifier: Apache-2.0
/** The manifest's robots rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import { clientRobotListResponse } from '../client-robots.js'
import { introspectionQuery, introspectionSummaryQuery, typesQuery } from '../introspection.js'
import { mcpRobotDatasheet } from '../mcp.js'
import {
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
  patchRobotOverviewSettingsRequest,
  patchRobotRequest,
  patchRobotResponse,
  robotOverviewSettings,
  robotTokenRotateResponse,
  jointStatePutRequest,
  jointStatePutResponse,
  robotDeleteQuery,
  robotDeletionSummary,
  robotDetailResponse,
  robotListResponse,
  typesListResponse,
} from '../rest.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD, CLIENT_GUARD } from './shared.js'

export const robotRoutes: readonly RouteEntry[] = [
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
]

export const robotIntrospectionRoutes: readonly RouteEntry[] = [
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
]

export const robotHistoryRoutes: readonly RouteEntry[] = [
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
]
