// SPDX-License-Identifier: Apache-2.0
/** The manifest's health rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import type { RouteEntry } from './types.js'

export const healthRoutes: readonly RouteEntry[] = [
  /* ------------------------------------------------------------- health */
  {
    method: 'GET', path: '/healthz', section: 'health',
    summary: 'Reports whether the database, the object store and LiveKit each answered a probe.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'Answers `{ ok, dependencies: { database, storage, liveKit } }` — a cloud-local shape, not a wire contract, so nothing here pins it. ' +
      'The status is always `200`: each dependency is probed independently and a failure is reported in the body rather than thrown, because ' +
      '`/healthz` must never itself be a reason the process looks down. Read `ok`, not the status code.',
  },
]
