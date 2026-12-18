// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { edition } from './capabilities.js'
import { isoDateTime } from './common.js'

/**
 * **The Installation area** (fleetless/fleetless#1494): its session, its
 * administrators, its modules and the accounts a role can be granted to.
 *
 * The area belongs to the installation, not to an organization. Its routes
 * take a session of their own, opened with a passkey, and an account reaches
 * them only with an instance role. They are not in `ROUTES`;
 * `INSTALLATION_ROUTES` lists them.
 */

/**
 * The refusals of the Installation area, all of them in `ERROR_CODES`:
 *
 * - `passkey_required`: `403` from `POST /api/installation/session/options` and the proof's options, where the account has
 *   no passkey and only a passkey opens the area; `409` from `POST /api/installation/administrators`, where the account
 *   the role would go to has none and adds one in its profile first.
 * - `proof_required`: `403`, a change needs the passkey again because the last proof is older than ten minutes.
 *   `details.proof_valid_until` says when it ran out. Prove with `POST /api/installation/session/proof/options` and
 *   `POST /api/installation/session/proof`, then send the change again.
 * - `last_admin`: `409`, the change would leave the installation without an `admin`. From
 *   `DELETE /api/installation/administrators/:account_id`, from `DELETE /api/org/users/:id` for the last one, and from a
 *   plan change whose choice drops them. The host can always grant the role again.
 * - `passkey_assertion_required`: `403`, an account that holds an instance role and has a passkey changes its passkeys
 *   only after signing with one of them (`passkeyAssertionRequired`).
 * - `passkey_reset_required`: `403`, an account that holds an instance role lost every passkey it had. It adds a new one
 *   only once the host allows it; no browser request helps.
 */
export const INSTALLATION_ERROR_CODES = ['passkey_required', 'proof_required', 'last_admin', 'passkey_assertion_required', 'passkey_reset_required'] as const
export type InstallationErrorCode = (typeof INSTALLATION_ERROR_CODES)[number]

/**
 * How a route of the area is reached. `developer`: the console's session, and
 * only to open the area's session. `installation`: the area's own session, as
 * `Authorization: Bearer flis_…`. Any other bearer gets the unknown-route `404`
 * there.
 */
export type InstallationRouteAuth = 'developer' | 'installation'

/** An instance role: `admin` on every installation; our cloud also has `finance` and `support`. */
export const installationRole = z.string().regex(/^[a-z][a-z_]{1,31}$/).meta({
  description: 'An instance role. Every installation has `admin`; our cloud also has `finance` and `support`.',
})
export type InstallationRole = z.infer<typeof installationRole>

const webauthnRequestOptions = z.record(z.string(), z.unknown()).meta({
  description:
    'The `PublicKeyCredentialRequestOptionsJSON` to pass to the browser as it is. User verification is required, and only the account\'s ' +
    'own passkeys are allowed. Its challenge works once and expires after five minutes.',
})

const webauthnAssertion = z.record(z.string(), z.unknown()).meta({
  description: 'The browser\'s `AuthenticationResponseJSON`, as `@simplewebauthn/browser` returns it.',
})

const accountRef = z.object({
  id: z.uuid(),
  email: z.string(),
  display_name: z.string().nullable(),
})

/** `POST /api/installation/session/options` */
export const installationSessionOptionsResponse = z.object({
  challenge_id: z.uuid(),
  options: webauthnRequestOptions,
})
export type InstallationSessionOptionsResponse = z.infer<typeof installationSessionOptionsResponse>

/** `POST /api/installation/session` */
export const openInstallationSessionRequest = z.object({
  challenge_id: z.uuid(),
  credential: webauthnAssertion,
}).strict()
export type OpenInstallationSessionRequest = z.infer<typeof openInstallationSessionRequest>

/**
 * **A change to the passkeys of an account that holds an instance role and
 * has a passkey.** `POST /api/auth/passkeys/options`, `POST /api/auth/passkeys`
 * and `DELETE /api/auth/passkeys/:id` refuse with `403
 * passkey_assertion_required` and this body until the account signs with a
 * passkey it has (for a removal, the one it removes counts). Pass `options` to
 * the browser and send its answer as `passkeyEnrolmentProof`, the body of the
 * same `POST /api/auth/passkeys/options` or `DELETE`. A challenge serves the
 * step it was issued for and no other.
 *
 * An account that had a passkey while holding a role and has none left gets
 * `403 passkey_reset_required`, without `details`, from both adding routes and
 * from the sign-in's setup step, until the host allows a new passkey.
 */
export const passkeyAssertionRequired = z.object({
  code: z.literal('passkey_assertion_required'),
  message: z.string(),
  details: z.object({ challenge_id: z.uuid(), options: webauthnRequestOptions }),
})
export type PasskeyAssertionRequired = z.infer<typeof passkeyAssertionRequired>

/** The body of `POST /api/auth/passkeys/options` or `DELETE /api/auth/passkeys/:id` after a `passkey_assertion_required`. */
export const passkeyEnrolmentProof = z.object({
  challenge_id: z.uuid(),
  credential: webauthnAssertion,
}).strict()
export type PasskeyEnrolmentProof = z.infer<typeof passkeyEnrolmentProof>

/** The session as the area reads it: whose it is, its roles, and when each of its three limits runs out. */
export const installationSession = z.object({
  account: accountRef,
  roles: z.array(installationRole),
  opened_at: isoDateTime(),
  expires_at: isoDateTime().meta({ description: '12 hours after `opened_at`.' }),
  idle_expires_at: isoDateTime().meta({ description: '30 minutes after the last use.' }),
  last_proof_at: isoDateTime(),
  proof_valid_until: isoDateTime().meta({ description: '10 minutes after `last_proof_at`. A change after it answers `403 proof_required`.' }),
  grants_from_host_only: z.boolean().meta({ description: 'Whether roles are granted and removed only by the command on the host, never in a browser.' }),
})
export type InstallationSession = z.infer<typeof installationSession>

/** `POST /api/installation/session`: the secret comes once and never again. */
export const openInstallationSessionResponse = z.object({
  token: z.string().meta({
    description: 'The session\'s secret, `flis_…`. Keep it in a cookie of the area\'s host. The server stores only its hash.',
  }),
  session: installationSession,
})
export type OpenInstallationSessionResponse = z.infer<typeof openInstallationSessionResponse>

/** `POST /api/installation/session/proof/options` */
export const installationProofOptionsResponse = z.object({ options: webauthnRequestOptions })
export type InstallationProofOptionsResponse = z.infer<typeof installationProofOptionsResponse>

/** `POST /api/installation/session/proof` */
export const installationProofRequest = z.object({ credential: webauthnAssertion }).strict()
export type InstallationProofRequest = z.infer<typeof installationProofRequest>

/** One row of the administrators: a person and one of their roles. */
export const installationAdministrator = z.object({
  account: accountRef,
  role: installationRole,
  has_passkey: z.boolean().meta({ description: 'Whether the person can open the area at all.' }),
  granted_at: isoDateTime(),
  granted_via: z.enum(['browser', 'host', 'setup']).meta({
    description: '`browser`: by `granted_by`; `host`: by the command on the host; `setup`: the founding owner, at setup.',
  }),
  granted_by: accountRef.nullable(),
  last_use_at: isoDateTime().nullable().meta({ description: 'The last use of an area session, `null` for never.' }),
})
export type InstallationAdministrator = z.infer<typeof installationAdministrator>

/** `GET /api/installation/administrators` */
export const installationAdministratorsResponse = z.object({
  administrators: z.array(installationAdministrator),
  grants_from_host_only: z.boolean(),
})
export type InstallationAdministratorsResponse = z.infer<typeof installationAdministratorsResponse>

/**
 * `POST /api/installation/administrators`: grants `admin` to the account with
 * this address. `409 passkey_required` when that account has no passkey: a
 * passkey is what opens the area, so it adds one first. The host grants
 * without one.
 */
export const addInstallationAdministratorRequest = z.object({ email: z.string().trim().min(3).max(320) }).strict()
export type AddInstallationAdministratorRequest = z.infer<typeof addInstallationAdministratorRequest>

/** One module of the installation. A client chooses its own words for why a module is on or off. */
export const installationModule = z.object({
  name: z.string().meta({ description: 'The module\'s name; `core` is the core itself, always on. An open list.' }),
  scope: z.enum(['organisation', 'instance']),
  state: z.enum(['on', 'off']),
})
export type InstallationModule = z.infer<typeof installationModule>

/**
 * `GET /api/installation/modules`: the modules, and what the installation runs
 * as, which the reasons for each state follow.
 */
export const installationModulesResponse = z.object({
  modules: z.array(installationModule),
  edition: edition.meta({ description: 'What the installation runs as, as `GET /api/org/capabilities` names it.' }),
  tier: z.object({ id: z.string().min(1), name: z.string().min(1) }).nullable().meta({
    description: 'The tier of the license in effect; `null` without one, and always `null` in our cloud, where each organization has its own.',
  }),
  license: z.object({
    ends_at: isoDateTime().meta({
      description: 'When the base license ends or ended. Exclusive: the last day is the calendar day of the instant just before it, in Europe/Berlin.',
    }),
    test: z.boolean().meta({ description: 'Whether it was issued for testing.' }),
  }).nullable().meta({ description: 'The installation\'s base license, after its end too; `null` when it never had one, and always `null` in our cloud.' }),
})
export type InstallationModulesResponse = z.infer<typeof installationModulesResponse>

/** An account of the installation, as the dialog that grants a role lists it. */
export const installationAccount = z.object({
  id: z.uuid(),
  email: z.string(),
  display_name: z.string().nullable(),
  has_passkey: z.boolean().meta({ description: 'A role can be granted in the browser only to an account with a passkey.' }),
})
export type InstallationAccount = z.infer<typeof installationAccount>

/** `GET /api/installation/accounts`: every account of the installation. Absent where roles are granted from the host only. */
export const installationAccountsResponse = z.object({ accounts: z.array(installationAccount) })
export type InstallationAccountsResponse = z.infer<typeof installationAccountsResponse>

/** A route of the area. */
export interface InstallationRoute {
  readonly method: 'GET' | 'POST' | 'DELETE'
  readonly path: string
  readonly auth: InstallationRouteAuth
  /** The roles that may call it; empty for the two `developer` routes, which only open a session. */
  readonly roles: readonly string[] | 'any'
  /** A change: it needs a proof not older than ten minutes. */
  readonly change: boolean
  /** A rate limiter runs after the guard: the routes of a passkey ceremony. */
  readonly rateLimited: boolean
  readonly status: number
}

/**
 * The routes of the area. `GET /api/installation/accounts` exists only where
 * roles can be granted in the browser, `GET /api/installation/telemetry`
 * only where the installation is self-hosted.
 */
export const INSTALLATION_ROUTES = [
  { method: 'POST', path: '/api/installation/session/options', auth: 'developer', roles: [], change: false, rateLimited: true, status: 200 },
  { method: 'POST', path: '/api/installation/session', auth: 'developer', roles: [], change: false, rateLimited: true, status: 201 },
  { method: 'GET', path: '/api/installation/session', auth: 'installation', roles: 'any', change: false, rateLimited: false, status: 200 },
  { method: 'DELETE', path: '/api/installation/session', auth: 'installation', roles: 'any', change: false, rateLimited: false, status: 204 },
  { method: 'POST', path: '/api/installation/session/proof/options', auth: 'installation', roles: 'any', change: false, rateLimited: true, status: 200 },
  { method: 'POST', path: '/api/installation/session/proof', auth: 'installation', roles: 'any', change: false, rateLimited: true, status: 200 },
  { method: 'GET', path: '/api/installation/administrators', auth: 'installation', roles: 'any', change: false, rateLimited: false, status: 200 },
  { method: 'POST', path: '/api/installation/administrators', auth: 'installation', roles: ['admin'], change: true, rateLimited: false, status: 201 },
  { method: 'DELETE', path: '/api/installation/administrators/:account_id', auth: 'installation', roles: ['admin'], change: true, rateLimited: false, status: 204 },
  { method: 'GET', path: '/api/installation/modules', auth: 'installation', roles: 'any', change: false, rateLimited: false, status: 200 },
  { method: 'GET', path: '/api/installation/accounts', auth: 'installation', roles: ['admin'], change: false, rateLimited: false, status: 200 },
  { method: 'GET', path: '/api/installation/telemetry', auth: 'installation', roles: ['admin'], change: false, rateLimited: false, status: 200 },
] as const satisfies readonly InstallationRoute[]
