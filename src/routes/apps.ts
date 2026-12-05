// SPDX-License-Identifier: Apache-2.0
/** The manifest's apps rows up to an app's MCP clients; `app-auth.ts` holds the rest. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import {
  appAccess,
  appAccessResponse,
  appListResponse,
  appDeletionSummary,
  createAppRequest,
  createServerKeyResponse,
  app as appSchema,
  effectiveRightsQuery,
  effectiveRightsResponse,
  serverKeyListResponse,
  updateAppRequest,
} from '../apps.js'
import { mcpConsentGrantListResponse } from '../client-auth.js'
import {
  appInvitation,
  appInvitationListResponse,
  appUser,
  appUserListResponse,
  createAppInvitationRequest,
  createAppUserRequest,
  mailOutcome,
  patchAppUserRequest,
} from '../app-users.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD } from './shared.js'

export const appRoutes: readonly RouteEntry[] = [
  /* --------------------------------------------------------------- apps */
  {
    method: 'POST', path: '/api/apps', section: 'apps',
    summary: 'Creates an app, optionally attaching robots to it at the same time.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createAppRequest, response: appSchema,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'identifier_taken', 'quota_exceeded'], transport: 'http',
    notes:
      'Every robot id is checked before anything is created, so a bad one never leaves a robotless app to clean up. The identifier `mcp` is ' +
      'reserved by the central MCP server and refused as a `validation_error`. An app belongs to the org and to nothing inside it: the group ' +
      'an app used to be created in, and the `409 target_state_conflict` that refused the Org Admins one, are both gone with the group model. ' +
      'A new app has no default role: `default_role` is `null` until `PUT /api/apps/:id/access` sets one.',
  },
  {
    method: 'GET', path: '/api/apps', section: 'apps',
    summary: "Lists every app in the caller's org.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: appListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes: 'Answers `{ "apps": [app, …] }` — the whole org, unpaged; an org\'s app count is bounded by quota.',
  },
  {
    method: 'GET', path: '/api/apps/:id', section: 'apps',
    summary: 'Reads one app of the org, with its robots and default role.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appSchema,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An app belonging to another org reads exactly like one that does not exist — `404`, never a `403`. `default_role` is the key as stored, ' +
      'or `null` when the app has none; a key that names no role is shown as it is, and `GET /api/apps/:id/access` warns about it.',
  },
  {
    method: 'PATCH', path: '/api/apps/:id', section: 'apps',
    summary: "Changes an app's name or its attached robots.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: updateAppRequest, response: appSchema,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'The default role is not set here: `PUT /api/apps/:id/access` replaces it together with the locks, and a body that names ' +
      'a default role, by id or by key, is `400 validation_error`. ' +
      'Changing the robot set closes every live subscription the app\'s users hold, since a robot they were using may no longer be reachable.',
  },
  {
    method: 'GET', path: '/api/apps/:id/deletion-preview', section: 'apps',
    summary: 'Reports what deleting the app would destroy, without destroying it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appDeletionSummary,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The same shape the delete\'s own audit event carries, computed by the same function on purpose: the confirmation dialog and the eventual ' +
      'receipt agree by construction, and any difference between them is real drift rather than two estimates that quietly disagree. \n\n' +
      '**No `force` parameter, unlike the robot pair this is modelled on.** A robot\'s open live session is a single nameable state whose ' +
      'interruption is its own hazard, which is why that route makes the caller pass `force` explicitly. An app has no equivalent state to ' +
      'force past, and inventing one would be a guess wearing a guard\'s clothes — this preview is the guard.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id', section: 'apps',
    summary: 'Deletes an app and everything it produced.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An app outside the caller\'s org answers `404`, as an unknown id does. A full cascade — its users, server keys, ' +
      'invitations, OIDC provider configuration, mail templates, and collections with their records and history all go, recorded once as ' +
      '`app.deleted` carrying an `appDeletionSummary`. ' +
      'Its robots and the organization\'s roles are untouched: they belong to the org, not to the app. \n\n**No `force` parameter** — see ' +
      '`GET /api/apps/:id/deletion-preview`.',
  },
  {
    method: 'POST', path: '/api/apps/:id/server-keys', section: 'apps',
    summary: 'Mints a server key for the app and returns the raw secret once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: createServerKeyResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'A server key carries full app rights and outlives its creator\'s removal. The body is `{ "name": string }`, too ' +
      'trivial to be a contract shape. `key` is the only moment the raw secret exists outside the caller\'s hands — it is never in a ' +
      'listing, never in an audit event, and cannot be read back.',
  },
  {
    method: 'GET', path: '/api/apps/:id/server-keys', section: 'apps',
    summary: "Lists the app's server keys as metadata, never the secrets.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: serverKeyListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "server_keys": [serverKey, …] }`. `serverKey` names the five fields it carries rather than spreading the stored row — that ' +
      'is what keeps this listing from becoming a second place a credential leaves the cloud.',
  },
  {
    method: 'POST', path: '/api/apps/:id/server-keys/:keyId/rotate', section: 'apps',
    summary: 'Replaces a server key\'s secret in place and returns the new one once.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' },
      { name: 'keyId', description: 'The server key\'s uuid, from `GET /api/apps/:id/server-keys`; a key of another app answers `404`.' },
    ],
    query: null, request: null, response: createServerKeyResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The old secret is refused from this call on, and any `/realtime` socket that authenticated with ' +
      'it is closed — rotation is what a developer reaches for when a key has leaked, and the holder of that socket is exactly who they are ' +
      'rotating against.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/server-keys/:keyId', section: 'apps',
    summary: 'Revokes a server key and closes every socket holding it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [
      { name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' },
      { name: 'keyId', description: 'The server key\'s uuid, from `GET /api/apps/:id/server-keys`; a key of another app answers `404`.' },
    ],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'The key stops working at once. Minting, rotating and revoking all decide who may speak for the whole app.',
  },

  {
    method: 'GET', path: '/api/apps/:id/access', section: 'apps',
    summary: "Reads what an app locks and which role its users get by default, with what is out of step in it.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appAccessResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An app can only lock, never extend: roles decide who may use what, and a lock takes capabilities away from every user and server key of ' +
      'the app, whatever their role. `warnings` lists what the access names that does not exist as written, such as a default role that ' +
      'is no role or a lock on a slug the robot does not have. None of it is an error. `revision` identifies the access as it stands: ' +
      'send it back with the next `PUT` and a write composed from a stale read is refused.',
  },
  {
    method: 'PUT', path: '/api/apps/:id/access', section: 'apps',
    summary: "Replaces what an app locks and which role its users get by default.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: appAccess, response: appAccessResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'A full replacement: the body is exactly what the app has afterwards, so a lock that is not in it is lifted. A default role that is no ' +
      'role, a lock on a slug the robot does not have and a lock on a robot the app does not attach are accepted and come back as ' +
      '`warnings`. A change that can narrow rights re-checks the live subscriptions of the app\'s users at once. \n\n**Send the `revision` you ' +
      'read.** The access can change under a caller without a write of its own: a slug rename adds the new name to every lock that lists the ' +
      'old one, and detaching a robot drops its lock. A body composed before such a change would lift the lock it added, so a `revision` that ' +
      'is no longer the stored one is `409 target_state_conflict` naming `revision` (rule `stale`), and nothing is written, audited or ' +
      'announced; read the access again and compose the body anew. Left out, the body replaces whatever is stored, as before: the last ' +
      'writer wins. A `revision` that is not a revision is `400 validation_error`.',
  },
  {
    method: 'GET', path: '/api/apps/:id/effective-rights', section: 'apps',
    summary: 'Shows what one role, or one app user, may use on each robot the app attaches.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: effectiveRightsQuery, request: null, response: effectiveRightsResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found'], transport: 'http',
    notes:
      'Name exactly one of `role` and `user`; both or neither is `400 validation_error`. Per attached robot, every capability is listed with ' +
      'whether it is granted, the requirement, where that came from (the entry, rule n of `access.rules`, or the organization default), the ' +
      'inherited role that satisfied it and whether the app locks it; the datasheet is the one an MCP session of that role would get. ' +
      'Only the published configuration counts: a robot with nothing published has no exposures, and its `assets` and `job_history` follow ' +
      'the organization defaults. `reachable` says whether a session of the role reaches the robot at all; a robot it does not reach is ' +
      'still listed, with every capability that explains why. A role that is no role is not an error; it answers `role_known: false` with ' +
      'nothing granted, and so does a user who is not `active`. A user of another app answers `404`. `collections` says what the role may do ' +
      'with the records of each collection of the latest published schema: read, create, and update and delete for every record, only the ' +
      'role\'s own, or none; it is empty when the app has no published schema.',
  },


  /* -------------------------------------- the app's users and invitations */
  {
    method: 'GET', path: '/api/apps/:id/users', section: 'apps',
    summary: "Lists the app's users — the developer's own customers, not the Fleetless team.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appUserListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "users": [appUser, …] }`. **A different identity space from `GET /api/org/users`**, and nothing joins the two: an app user ' +
      'belongs to exactly one app, their address is unique per app rather than globally, and the same address may exist as unrelated accounts ' +
      'in several apps of one org. No password hash, no token and no provider secret appears here — `appUser` names the fields it carries ' +
      'rather than spreading the stored row. An account that holds no role key lists with `role: null`; it reaches nothing until ' +
      '`PATCH /api/apps/:id/users/:userId` gives it one.',
  },
  {
    method: 'POST', path: '/api/apps/:id/users', section: 'apps',
    summary: 'Creates an app user directly, without an invitation or a self-registration.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: createAppUserRequest, response: appUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'email_taken', 'target_state_conflict', 'quota_exceeded'], transport: 'http',
    notes:
      'The developer-authenticated door into the app\'s user table, and the one place `409 email_taken` is an honest answer about an app user: ' +
      'the caller is authenticated into this app already, so telling them the address is taken discloses nothing they could not read from the ' +
      'listing beside it. `POST /api/client/register` answers `202` to the same fact, because there the caller is a stranger. `404 not_found` ' +
      'is the app. The `role` is a key of the organization\'s roles: a malformed one is `400 validation_error`, and a well-formed one is stored ' +
      'as given even when it names no role, which grants nothing and shows up under `dangling` of `GET /api/org/roles`. **The password policy ' +
      'answers `400 validation_error`**, not a code of its own: the ' +
      'twelve-character minimum is the `password` field\'s schema rule, and every route that takes a password refuses a ' +
      'short one exactly the way it refuses any other malformed field. An account created here is `active` immediately: a developer entering ' +
      'somebody by hand has made the decision the verification mail automates, and its address counts as proven. `409 target_state_conflict` ' +
      'names `default_role` with rule `not_set` when `role` is absent and the app has no default role — there would be no role to give the ' +
      'user, so nothing is created. \n\n**`409 quota_exceeded` when the org holds as ' +
      'many app users as `max_end_users` allows**, counted across every app of the org — the same number `GET /api/org/quotas` reports as ' +
      '`usage.max_end_users`, since the same address in two apps is two accounts. `details` carries `{ quota, limit }`, as every count quota\'s ' +
      'refusal does. The check is at **creation** only: an existing user signs in, is patched and is deleted at the quota exactly as under it, ' +
      'because a protection limit that also froze the accounts already made would be an outage rather than a limit.',
  },
  {
    method: 'GET', path: '/api/apps/:id/users/:userId', section: 'apps',
    summary: 'Reads one user of the app.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: appUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'A user of another app, or of another org, reads exactly like one that does not exist — `404`, never a `403`.',
  },
  {
    method: 'PATCH', path: '/api/apps/:id/users/:userId', section: 'apps',
    summary: "Changes an app user's display name, role or status.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: patchAppUserRequest, response: appUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'The address is immutable: it is half of what identifies the account within the app, and a rewrite would silently move every token and ' +
      'invitation addressed to the old one. Setting `status` to `blocked` ends every session the user holds and closes their live ' +
      '`/realtime` subscriptions — blocking somebody who keeps a working socket is not blocking them. Moving them back to `active` mints ' +
      'nothing; they log in again. \n\n**`active` is a way out of `blocked` and out of nothing else.** An account still ' +
      '`pending_verification` answers `409 target_state_conflict` naming `status` with rule `unverified`: activating it would let somebody ' +
      'who typed an address they do not own log in without ever spending the mailed token. Unblocking restores the status the account had — ' +
      '`active` for one whose address was proven, `pending_verification` for one blocked before it ever verified. A write that names the ' +
      'status the account already holds changes nothing and mints no event, so it does not end the sessions a re-sent form would otherwise ' +
      'have killed. A `role` is stored as given, as creation does: a malformed key is `400 validation_error`, one that names no role grants ' +
      'nothing, and the same key the user already holds changes nothing. A changed role is applied to the user\'s open subscriptions at once, ' +
      'and those the new role no longer allows end.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/users/:userId', section: 'apps',
    summary: 'Deletes an app user and ends every session they hold.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Sessions are revoked before the row goes, for the reason `DELETE /api/org/users/:id` states: a live user with a dead session is ' +
      'recoverable by retrying, a deleted user whose token still works is not. Outstanding invitations and unspent tokens for that address are ' +
      'expired with it — a link mailed before the deletion is a standing re-admission ticket. **Nothing outside this app is touched**: a ' +
      'Fleetless user sharing the address keeps their console account, and an account with the same address in a sibling app is a different ' +
      'person as far as this platform is concerned.',
  },
  {
    method: 'POST', path: '/api/apps/:id/users/:userId/reset-password', section: 'apps',
    summary: "Mails an app user a password-reset link on the developer's behalf.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 202,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: mailOutcome,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'target_state_conflict', 'method_not_allowed'], transport: 'http',
    notes:
      'The support door beside `POST /api/client/password/reset`, refused like it with `403 method_not_allowed` while the app has the ' +
      'password method off: the same one-hour token and the same link, triggered by a developer for a ' +
      'user who asked them rather than the form. **No enumeration discipline applies** — the caller is authenticated into the app and can read ' +
      'the user list — so this one answers what actually happened: `{ "mail": mailStatus }`, where `not_configured` is a deployment without a ' +
      'mailer and `failed` is the state worth somebody\'s attention. The link points at the app\'s `reset_url`, or at the hosted reset page ' +
      'when the app has configured none. `409 target_state_conflict` names `password` with rule ' +
      '`not_set` for an account that has none — an OIDC-only app user, whom a reset link would hand a second, quieter door — and `status` ' +
      'with rule `blocked` for a blocked one, since `POST /api/client/password/reset` mails a blocked account nothing and the two doors may ' +
      'not disagree. Setting the password directly is deliberately not offered; a developer who could would hold their customers\' ' +
      'credentials.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/users/:userId/two-factor', section: 'apps',
    summary: "Removes an app user's authenticator and recovery codes and ends every session they hold.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The support door for a person who lost their authenticator and their recovery codes. The authenticator and every recovery code go, ' +
      'and so does every session of the account — whoever held one may be the reason for the reset. **A user with no second factor answers ' +
      '`204` too**: that is the end state being asked for. When the app requires two-factor, the person sets it up again at their next ' +
      'sign-in, before any session exists. Audited as `app_user.two_factor_reset`.',
  },
  /* ---------------------------- the MCP clients one app user has connected */
  {
    method: 'GET', path: '/api/apps/:id/users/:userId/mcp-grants', section: 'apps',
    summary: 'Lists the MCP clients one app user has consented to.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' }],
    query: null, request: null, response: mcpConsentGrantListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'A consent is remembered so that a later authorization can skip the app\'s own screen, and a client\'s registration lapsing does not ' +
      'end it — so a person who approved something once had no way back and neither did the developer supporting them. This is the reading ' +
      'half of that door. \n\n**Every name here is a claim the client made about itself.** Dynamic registration takes no credential, so ' +
      '`client_name` is attacker-chosen text, unverified on every row, and `client_name_verified` is the literal `false`; a console that renders it as an ' +
      'identity is rendering a string somebody picked. **Withdrawn grants are absent** rather than listed as withdrawn: the question is what ' +
      'is connected now. \n\nThe user is scoped to the app and the app to the org, so a user of a sibling app and one that does not exist ' +
      'read identically — `404`, never a `403`. **A developer sees which clients their customer connected and nothing those clients did**: ' +
      'this route reads the consent table alone, and no scope, token or session of the person appears in it, because the authorization ' +
      'server issues no scopes at all.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/users/:userId/mcp-grants/:clientId', section: 'apps',
    summary: 'Withdraws one app user\'s consent to an MCP client, on the developer\'s behalf.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [
      { name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' },
      { name: 'userId', description: 'The app user\'s uuid, from `GET /api/apps/:id/users`; a user of another app answers `404`.' },
      { name: 'clientId', description: 'The MCP client, as `GET /api/apps/:id/users/:userId/mcp-grants` reports its `client_id`. Not a uuid: the identifier dynamic registration issued, or the HTTPS URL of a Client ID Metadata Document, percent-encoded as one path segment (`encodeURIComponent`); the server decodes it once.' },
    ],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The support door beside `DELETE /api/client/mcp/grants/:clientId`, which is the same act by the person themselves. Audited as ' +
      '`app_user.mcp_grant_revoked`, whose `details` carry the client id and the app\'s uuid — and nothing else, in particular no token and ' +
      'no name the client chose for itself. \n\n**`204` whether or not there was anything to withdraw**, so a ' +
      'double-clicked button and a client id no grant names both land on the end state the caller asked for. The alternative — `404` for a ' +
      'client this user never approved — would make the route an oracle for which clients somebody has connected, answered before the ' +
      'listing beside it was read; and it would turn the ordinary retry into a refusal. Only a withdrawal that actually ended a standing ' +
      'agreement writes an audit event, so the log counts consents ended rather than buttons pressed. **`404` is still the app and the ' +
      'user**, which are the two things the caller must own. \n\n**It ends a session already running, at that client\'s very next call.** ' +
      'The app\'s MCP endpoint reads this table on every request, beside the account checks it already makes, so a withdrawn client is ' +
      'answered `401` with the `WWW-Authenticate` challenge that sends it back to the consent screen. The refusal is keyed on the ' +
      '`client_id` the access token carries, so it bites at the next call rather than at the next token: that token is still unexpired — ' +
      'up to fifteen minutes are left on it — and is refused anyway. Only this client stops. The person\'s other clients and their own use ' +
      'of the app are untouched, which is the difference from blocking the account (`PATCH /api/apps/:id/users/:userId`).',
  },

  {
    method: 'GET', path: '/api/apps/:id/invitations', section: 'apps',
    summary: "Lists the app's outstanding invitations, without their tokens.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: null, response: appInvitationListResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Answers `{ "invitations": [pendingAppInvitation, …] }` — pending only, since an accepted invitation is history rather than something to ' +
      'revoke. **No `accept_url`**, the rule the team listing already keeps: this list exists so a developer can see what is outstanding and ' +
      'withdraw it, and neither needs the token, while a list that carried it would turn every screenshot and browser-history entry of that ' +
      'page into a live credential for somebody else\'s account. `mail` is omitted too — it described what happened at creation time, and ' +
      're-serving it invites a reader to take it as current. An invitation that holds no role key and whose app has no default role lists ' +
      'with `role: null`; accepting or reissuing it is `409 target_state_conflict` naming `default_role`.',
  },
  {
    method: 'POST', path: '/api/apps/:id/invitations', section: 'apps',
    summary: 'Invites an address into the app with a role, and optionally mails the link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }],
    query: null, request: createAppInvitationRequest, response: appInvitation,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'email_taken', 'target_state_conflict', 'rate_limited'],
    transport: 'http',
    notes:
      '**An app user, not a team member.** `POST /api/org/invitations` is the other space and leads to the console; this link leads into the ' +
      'developer\'s own app. The role is resolved and stored now, so a later change to `default_role` does not re-aim a link already sent. ' +
      'An invitation **always bypasses `allowed_domains`**. \n\nThe answer carries `accept_url`: the app\'s `invite_url` with the token in it, ' +
      'or the Fleetless-hosted invitation page when the app has configured none — so mailing it is never refused for a missing URL. ' +
      '`409 target_state_conflict` names `default_role` with rule `not_set` when `role` is absent and the app has no default role: an invitation ' +
      'that names no role has nothing to hand its acceptor, so it is refused here rather than at the acceptance a week later. A `role` that ' +
      'names no role is accepted and grants nothing; a malformed key is `400 validation_error`. `409 ' +
      'email_taken` is an address the app already has as a user; `404 not_found` is the app. ' +
      '\n\nCreating shares the reissue route\'s ceiling of **five invitation mails a minute per app**, answering `429 rate_limited` with ' +
      '`retry_after_ms`: re-creating an invitation for one address replaces it and mails again, so a limit that bound only reissue would be ' +
      'a limit on the wrong door.',
  },
  {
    method: 'POST', path: '/api/apps/:id/invitations/:invId/reissue', section: 'apps',
    summary: 'Mints a fresh token onto the same invitation and returns the new link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'invId', description: 'The invitation\'s uuid, from `GET /api/apps/:id/invitations`; an invitation of another app answers `404`.' }],
    query: null, request: null, response: appInvitation,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'target_state_conflict', 'rate_limited'], transport: 'http',
    notes:
      'The old link stops resolving the instant this returns: the row is found by token hash and the previous hash is gone. Two live links to ' +
      'one invitation would reopen the door the listing\'s missing `accept_url` closes. \n\n**The answer carries a new `id`.** The old row ' +
      'is revoked and a fresh one takes its place, so a caller holding the previous `id` gets `404` from its next revoke or reissue: re-read ' +
      'the listing after this call rather than keeping the id you sent. The new invitation holds the same role, and the seven days start ' +
      'again. An invitation that holds no role key and whose app has no default role is refused with `409 target_state_conflict` naming ' +
      '`default_role` (rule `not_set`) before the old link is revoked: set the default role, or revoke it and invite again. \n\nLimited server-side to **five ' +
      'reissues a minute per app** — shared with `POST /api/apps/:id/invitations`, since both mint a link and mail it — answering `429 ' +
      'rate_limited` with `retry_after_ms`. A disabled button is a hint, this is the limit. An invitation that has already been accepted is ' +
      'not pending and answers `404`.',
  },
  {
    method: 'DELETE', path: '/api/apps/:id/invitations/:invId', section: 'apps',
    summary: 'Revokes a pending invitation so its link stops resolving.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The app\'s uuid, as returned by `POST /api/apps` or listed by `GET /api/apps`.' }, { name: 'invId', description: 'The invitation\'s uuid, from `GET /api/apps/:id/invitations`; an invitation of another app answers `404`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'An invitation that was already accepted is not pending and answers `404`, the same answer one that never existed gets — the account it ' +
      'created is a user now, and deleting that is `DELETE /api/apps/:id/users/:userId`. A revoked token answers `410 token_spent` at ' +
      '`POST /api/client/invitations/accept`, the same answer one that expired or never existed gets — the developer withdrew it deliberately, ' +
      'and an answer saying so would tell whoever still holds the link that it was once real.',
  },
]
