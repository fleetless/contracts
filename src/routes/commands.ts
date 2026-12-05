// SPDX-License-Identifier: Apache-2.0
/** The manifest's commands rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import { jobRunListResponse, jobRunQuery } from '../jobs.js'
import {
  cancelRequest,
  recoverHeldJobRequest,
  recoverHeldJobResponse,
  invokeOrServiceResponse,
  invokeRequest,
  jobResponse,
  publishRequest,
  robotJobsResponse,
} from '../rest.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD, CLIENT_GUARD } from './shared.js'

export const commandRoutes: readonly RouteEntry[] = [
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
]
