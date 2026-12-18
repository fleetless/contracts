// SPDX-License-Identifier: Apache-2.0
/**
 * **The route manifest: every HTTP route the cloud registers, declared once.**
 *
 * The cloud's `test/route-manifest.test.ts` boots the server and asserts set
 * equality with this list in both directions, so a route cannot be added,
 * renamed or removed without a row in `src/routes/` moving with it.
 * `scripts/export-schemas.ts` writes it to `artifacts/routes.json` (schemas
 * resolved to artifact names) and derives `artifacts/openapi.json` from it;
 * the docs site renders its route and field tables from those two files.
 *
 * `OAUTH_PATHS` (`oauth.ts`) was the precedent: nine paths declared once so
 * two repositories could not spell them differently. Its `idpStart` entry
 * named a route the cloud had deleted, and nothing noticed for months. This
 * list exists so that cannot happen again — and the cloud test is the half
 * that makes it true.
 *
 * **What an entry does not prove.** `errors` is hand-written: the codes a
 * route is known to answer, read from its handler, the service it calls and
 * the helpers they share. Nothing checks that each code is still reachable,
 * and a code the route stopped emitting stays listed until a reader
 * notices. A runtime tally across the suite was considered and rejected: a
 * code no test provokes would look identical to one the route cannot emit.
 *
 * `audience` is who the documentation addresses; `auth` is the mechanism,
 * and the cloud test checks it against the registered guards exactly
 * (`preHandler` names, `preParsing` names, an anonymous rate limiter).
 *
 * **The rows live by domain**, in `routes/<domain>.ts`, and `ROUTES` spreads
 * them in the manifest's order, which `routes.json` keeps. A domain whose rows
 * are not contiguous exports one array per run, so a new row goes into the run
 * beside it and the order stays where it was.
 */
import type { RouteEntry, RouteSection } from './routes/types.js'
import { MCP_APP } from './routes/shared.js'
import { HOSTED_APP_ROUTES } from './routes/hosted-app-pages.js'
import { healthRoutes } from './routes/health.js'
import { developerAuthRoutes, consoleOauthRoutes } from './routes/developer-auth.js'
import { portalPageRoutes, clientAuthRoutes } from './routes/client-auth.js'
import { orgRoutes, orgFleetRoutes, orgPlanRoutes } from './routes/org.js'
import { appRoutes } from './routes/apps.js'
import { appAuthRoutes } from './routes/app-auth.js'
import { teamRoutes } from './routes/team.js'
import { mcpOauthRoutes, mcpEndpointRoutes } from './routes/mcp.js'
import { robotRoutes, robotIntrospectionRoutes, robotHistoryRoutes } from './routes/robots.js'
import { configRoutes } from './routes/config.js'
import { alertRoutes } from './routes/alerts.js'
import { commandRoutes } from './routes/commands.js'
import { cameraRoutes } from './routes/cameras.js'
import { assetRoutes, assetUploadRoutes } from './routes/assets.js'
import { billingRoutes } from './routes/billing.js'
import { collectionRoutes } from './routes/collections.js'
import { transportRoutes } from './routes/transports.js'
import { telemetryRoutes } from './routes/telemetry.js'

export type { RouteMethod, RouteAudience, RouteAuth, RouteTransport, RouteSection, RouteParam, RouteEntry } from './routes/types.js'
export { developerSignInRoutes } from './routes/developer-sign-in.js'

export const ROUTE_SECTIONS: readonly { readonly id: RouteSection; readonly title: string }[] = [
  { id: 'health', title: 'Health' },
  { id: 'developer-auth', title: 'Developer auth' },
  { id: 'client-auth', title: 'App-user (client) auth' },
  { id: 'org', title: 'Org' },
  { id: 'billing', title: 'Billing' },
  { id: 'users', title: 'Team' },
  { id: 'apps', title: 'Apps' },
  { id: 'collections', title: 'App collections' },
  { id: 'robots', title: 'Robots' },
  { id: 'config', title: 'Configuration (draft/publish)' },
  { id: 'alerts', title: 'Alerts' },
  { id: 'commands', title: 'Commands (jobs, publishers)' },
  { id: 'cameras', title: 'Cameras' },
  { id: 'assets', title: 'Assets (URDF, meshes)' },
  { id: 'mcp', title: 'MCP' },
  { id: 'transports', title: 'Realtime and bridge transports' },
  { id: 'telemetry', title: 'Telemetry' },
]

/** The routes that verify a credential inside the handler; `auth: 'in_handler'` is refused elsewhere. */
export const IN_HANDLER_ROUTES: readonly string[] = [
  // The old support bearer must reach the flow transaction after a newer
  // generation wins; a generic current-generation guard would hide that race.
  'POST /console/support/renew/fail',
  'POST /mcp',
  // The per-app endpoint, all three verbs: the bearer decides which app user
  // is calling, and the path names none of that. Built from `MCP_APP` so the
  // list cannot drift from the rows.
  `POST ${MCP_APP.endpoint}`,
  `GET ${MCP_APP.endpoint}`,
  `DELETE ${MCP_APP.endpoint}`,
  // The one route whose bearer is **optional**: it answers the same document
  // with or without one, and only `already_granted` moves.
  'GET /api/client/mcp/interactions/:id',
  // Two-factor setup: during sign-in the challenge in the body is the
  // credential, from the app's account settings the app user's bearer is.
  // Either one, decided in the handler.
  'POST /api/client/two-factor/setup',
  'POST /api/client/two-factor/setup/confirm',
  'GET /api/asset-links/missing',
  'GET /api/asset-links/:token',
]

export const ROUTES: readonly RouteEntry[] = [
  ...healthRoutes,
  ...developerAuthRoutes,
  ...portalPageRoutes,
  ...orgRoutes,
  ...appRoutes,
  ...appAuthRoutes,
  ...teamRoutes,
  ...mcpOauthRoutes,
  ...consoleOauthRoutes,
  /* --------------------------------- the Fleetless-hosted app pages */
  ...HOSTED_APP_ROUTES,
  ...mcpEndpointRoutes,
  ...clientAuthRoutes,
  ...robotRoutes,
  ...configRoutes,
  ...alertRoutes,
  ...robotIntrospectionRoutes,
  ...commandRoutes,
  ...cameraRoutes,
  ...robotHistoryRoutes,
  ...assetRoutes,
  ...orgFleetRoutes,
  ...orgPlanRoutes,
  ...billingRoutes,
  ...assetUploadRoutes,
  ...collectionRoutes,
  ...transportRoutes,
  ...telemetryRoutes,
]
