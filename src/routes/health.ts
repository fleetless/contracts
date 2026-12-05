// SPDX-License-Identifier: Apache-2.0
/** The manifest's health rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import type { RouteEntry } from './types.js'

export const healthRoutes: readonly RouteEntry[] = [
  /* ------------------------------------------------------------- health */
  {
    method: 'GET', path: '/healthz', section: 'health',
    summary: 'Reports whether the database, the object store and LiveKit answered a probe.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'Answers `{ ok, dependencies: { database }, environment, version, commit }` on the hosted service, and `{ ok, dependencies: { database } }` ' +
      'on an Enterprise instance, whose release would tell a stranger which fixes it lacks — a cloud-local shape, not a wire contract, so ' +
      'nothing here pins it. `ok` is true when the database, the object store and LiveKit all answered; ' +
      'only the database is named, the other two are logged when their state changes. The probes run at most once every 5 seconds, ' +
      'and concurrent requests share one round, so the route needs no limit. ' +
      'The status is always `200`: each dependency is probed independently and a failure is reported in the body rather than thrown, because ' +
      '`/healthz` must never itself be a reason the process looks down. Read `ok`, not the status code.',
  },
]
