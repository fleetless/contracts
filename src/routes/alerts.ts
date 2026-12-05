// SPDX-License-Identifier: Apache-2.0
/** The manifest's alerts rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import { alertListResponse, orgAlertsQuery, orgFiringAlertsResponse } from '../alerts.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD } from './shared.js'

export const alertRoutes: readonly RouteEntry[] = [
  /* -------------------------------------------------------------- alerts */
  {
    method: 'GET', path: '/api/robots/:id/alerts', section: 'alerts',
    summary: "Lists a robot's alerts, the two built-ins first and then those of its published configuration, joined with their runtime state.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: alertListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**Read-only, and that is the design.** An alert used to be created, edited and deleted through this file; it is now a key in the ' +
      'published document, which is what makes every change to one versioned, comparable and revertible. The **published** version is read, ' +
      'never the draft: an alert typed but not published is evaluated by nothing, and reporting its state would claim a reading no machine has taken. ' +
      '**Two built-in alerts come first, on every robot**: `Robot offline` (`field: "online"`, `error`, fires 60 s after the connection drops, never ' +
      'for a robot that never connected) and `Low bandwidth` (`field: "low_bandwidth"`, `warning`, fires while the robot reports the mode), both on ' +
      '`bridge_state` with `built_in: true`. They are defined by the cloud, not by the configuration, so they are listed also for a robot that has ' +
      'published nothing, and no configuration can switch them off.',
  },
  {
    method: 'GET', path: '/api/org/alerts', section: 'alerts',
    summary: 'Lists every firing alert across the org, with the robot each belongs to.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: orgAlertsQuery, request: null, response: orgFiringAlertsResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error'], transport: 'http',
    notes:
      '`?state=firing` is required and is the only value accepted — refused rather than silently ignored, because a door with one answer must ' +
      'not advertise a dial. A configured alert\'s firing row whose definition has left the document, or ' +
      'has been disabled, is skipped: it can never be evaluated again, so it can never resolve, and it would otherwise sit in the overview\'s ' +
      'open-issues tile forever. The two built-in alerts on `bridge_state` (`built_in: true`) are defined by the cloud, not by the configuration: ' +
      'a firing one is listed whatever the robot has published.',
  },
]
