// SPDX-License-Identifier: Apache-2.0
/** The manifest's team rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import {
  acceptTeamInviteRequest,
  createTeamInviteRequest,
  fleetlessUser,
  fleetlessUserListResponse,
  patchFleetlessUserRequest,
  patchOrgRequest,
  patchOrgResponse,
  pendingTeamInviteListResponse,
  teamInvite,
  tierChangeRequest,
} from '../identity.js'
import { declineTeamInviteRequest } from '../memberships.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD } from './shared.js'

export const teamRoutes: readonly RouteEntry[] = [
  /* ------------------------------------------- the team and its invites */
  {
    method: 'GET', path: '/api/org/users', section: 'users',
    summary: "Lists the organisation's Fleetless users — the team who reach the console.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: fleetlessUserListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      '**Fleetless users, not an app\'s users.** The two identity spaces are separate and nothing joins them, so an app\'s users are listed ' +
      'per app and never appear here. There is nothing to narrow by: the group filter this route used to take described a model with no ' +
      'successor, and every Fleetless user of the org is in this answer.',
  },
  {
    method: 'GET', path: '/api/org/users/:id', section: 'users',
    summary: 'Reads one Fleetless user of the org.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: fleetlessUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
  },
  {
    method: 'POST', path: '/api/org/invitations', section: 'users',
    summary: 'Invites an address onto the team and returns the accept link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 201,
    params: [], query: null, request: createTeamInviteRequest, response: teamInvite,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error', 'already_member', 'email_taken', 'plan_limit', 'forbidden', 'support_forbidden', 'support_read_only', 'legal_acceptance_required'], transport: 'http',
    notes:
      '**A Fleetless user, not an app user.** Inviting somebody into an app is `POST /api/apps/:id/invitations` and is a different link into ' +
      'a different space. `tier` is required, because "I did not think about it" and "I meant developer" must not be the same request on the ' +
      'field that decides who can remove whom. **Inviting an Owner is Owner-only** — an invitation carrying `tier: "owner"` is a promotion ' +
      'with an extra step, since the response hands back the `accept_url`. `ownerTier` is `false` here because the gate is on that value, not ' +
      'on the route: any team member may invite a developer. **This collection sits beside `/api/org/users`, not under it**: an invitation is ' +
      'not a user yet, and the old spelling put a literal `invitations` where `GET /api/org/users/:id` expects a uuid — reachable only because ' +
      'a router ranks a static segment above a parametric one. **An address already a member of this organisation** answers `409 ' +
      'already_member`. From the cloud release that serves several organisations per account, an account in ' +
      'another organisation is invited like any address; `409 email_taken` stays listed because a cloud without `multi_org` still ' +
      'answers it for an address another organisation holds.',
  },
  {
    method: 'GET', path: '/api/org/invitations', section: 'users',
    summary: 'Lists the org\'s pending team invitations, and those declined in the last 30 days, without their tokens.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: pendingTeamInviteListResponse,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'No `accept_url` is in this listing, and that omission is the point: it exists so an admin can spot a backdoor invitation planted for an ' +
      'address they merely control, not so anyone can re-read a link.',
  },
  {
    method: 'DELETE', path: '/api/org/invitations/:id', section: 'users',
    summary: 'Revokes a pending invitation so its link stops resolving.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The invitation\'s uuid, as listed by `GET /api/org/invitations`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'An invitation that was already accepted is not pending and answers `404`, the same answer one that never existed gets.',
  },
  {
    method: 'POST', path: '/api/org/invitations/:id/reissue', section: 'users',
    summary: 'Mints a fresh token onto the same invitation and returns the new accept link.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The invitation\'s uuid, as listed by `GET /api/org/invitations`.' }],
    query: null, request: null, response: teamInvite,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'rate_limited'], transport: 'http',
    notes:
      'The old link stops resolving the instant this returns — the row is looked up by token hash and the previous hash is gone. Two live ' +
      'links to one invitation would reopen the door the listing\'s missing `accept_url` closes. Limited server-side to once a minute per ' +
      'invitation, answering `429 rate_limited` with `retry_after_ms`; a disabled button is a hint, this is the limit. Re-issuing an ' +
      'owner-tier invitation needs Owner tier, exactly as creating one does.',
  },
  {
    method: 'POST', path: '/api/org/invitations/accept', section: 'users',
    summary: 'Spends an invitation token and creates the account it was addressed to.',
    audience: 'developer', auth: 'none', rateLimited: true, ownerTier: false, status: 204,
    params: [], query: null, request: acceptTeamInviteRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'token_spent', 'contract_ended', 'retrieval_closed', 'email_taken'], transport: 'http',
    notes:
      '**`204`, not a session.** The console signs in through its own OAuth portal, so a session minted here would be a second credential door ' +
      'for one account — and every security property would then have to be right in two places. **No password**: the mailed link proves the ' +
      'address, so accepting needs no code either, and the new member signs in by emailed code from then on. When the organisation requires ' +
      'two-factor, the member sets one up at their first sign-in. Unknown, expired and already-accepted tokens collapse into `410 token_spent`. ' +
      'An organisation whose contract has ended takes no new member: `403 contract_ended` while its retrieval period runs, ' +
      '`403 retrieval_closed` after it. A browser form post gets the rendered "you\'re in" page instead.',
  },
  {
    method: 'POST', path: '/api/org/invitations/decline', section: 'users',
    summary: 'Declines an invitation by its token, for an address without an account.',
    audience: 'developer', auth: 'none', rateLimited: true, ownerTier: false, status: 204,
    params: [], query: null, request: declineTeamInviteRequest, response: null,
    errors: ['rate_limited', 'validation_error', 'token_spent'], transport: 'http',
    notes:
      'The portal\'s `Decline`: **no sign-in**, because the mailed link\'s token proves the address, as for accepting. Frees the seat; the ' +
      'invitation shows `declined` on the team\'s list for 30 days, audited as `user.invitation_declined`. Unknown, expired and spent ' +
      'tokens collapse into `410 token_spent`, as the accept\'s do. A signed-in account declines with ' +
      '`POST /api/auth/invitations/:id/decline` instead.',
  },
  {
    method: 'GET', path: '/accept-invite/:token', section: 'users',
    summary: 'Serves the invitation card a mailed accept link opens.',
    audience: 'internal', auth: 'none', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'token', description: 'The opaque invitation token from the mailed link; it is never sent as a query parameter.' }],
    query: null, request: null, response: null, errors: [], transport: 'http',
    notes:
      'HTML, served by the cloud from the auth portal origin; the form on it posts to `POST /api/org/invitations/accept`. **The GET spends ' +
      'nothing** — a mail scanner opening the link must not accept the invitation — only the form\'s POST does. An unknown, spent or ' +
      'expired token renders the "link no longer valid" page at `410`, which says to ask the organisation for a new invitation: the person ' +
      'holding a dead link cannot re-issue it.',
  },
  {
    method: 'PATCH', path: '/api/org/users/:id', section: 'users',
    summary: "Changes a team member's display name.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: patchFleetlessUserRequest, response: fleetlessUser,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error'], transport: 'http',
    notes:
      'Nothing here has a consequence a PATCH body cannot carry: the tier is its own route, because it is owner-only and has a last-owner ' +
      'guard, and the address is immutable. The audit event records which fields were addressed, never their values.',
  },
  {
    method: 'DELETE', path: '/api/org/users/:id', section: 'users',
    summary: 'Removes a team member from the org and ends their sessions in it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'last_owner', 'last_membership', 'target_state_conflict'],
    transport: 'http',
    notes:
      'Sessions are revoked before the membership ends: a still-existing member with a dead session is recoverable by retrying, a removed ' +
      'member whose old token still works is not. From the cloud release that serves several organisations per account, only the sessions ' +
      'in this org end, and the member\'s other memberships stay. Any team invitation still outstanding for that address is expired too — a ' +
      'link mailed before the removal is a standing re-admission ticket. **App accounts sharing the address are untouched**, in this org and ' +
      'in every other: they are separate identities in a separate space, and removing a colleague must not delete a customer. Removing an ' +
      'Owner needs Owner tier, and removing the last one is `409 last_owner`. **Removing yourself is a `Leave`** (`POST /api/auth/leave`): ' +
      'it ends your membership here and never deletes the account, and on the account\'s last membership it answers `409 last_membership`. ' +
      '`409 target_state_conflict` when the member scheduled a pending plan change (rule `pending_plan_change`), or when an ending or an ' +
      'Academic decision still holds the account after the cloud\'s retries: the membership stays, its sessions ended as above, and the ' +
      'request may be sent again.',
  },
  {
    method: 'PUT', path: '/api/org/users/:id/tier', section: 'users',
    summary: 'Promotes or demotes a team member between Owner and developer tier.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: tierChangeRequest, response: fleetlessUser,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'validation_error', 'last_owner', 'target_state_conflict'],
    transport: 'http',
    notes:
      'Owner tier, unconditionally — this is the route the whole owner-exclusive list is about. A uuid that is not a Fleetless user of this ' +
      'org answers `404 not_found`, the same as one that does not exist anywhere. Demoting the last Owner is `409 last_owner`, decided ' +
      'by a row lock inside the writing transaction rather than by a read beforehand. `409 target_state_conflict` when an ending or an ' +
      'Academic decision still holds the account after the cloud\'s retries: nothing changed, and the request may be sent again. Setting ' +
      'the tier already held changes nothing and writes no audit event. No session is revoked: a tier is re-read from the row on every ' +
      'request, so no issued token carries a stale copy of it.',
  },

  {
    method: 'DELETE', path: '/api/org/users/:id/two-factor', section: 'users',
    summary: "Removes a team member's passkeys, authenticator and recovery codes and ends their sessions.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 204,
    params: [{ name: 'id', description: 'The Fleetless user\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'invalid_uuid', 'not_found', 'target_state_conflict'], transport: 'http',
    notes:
      'Owner tier: the door for a member who lost every second factor and every recovery code. Every session of the member ends, and when ' +
      'the organisation requires two-factor they set one up again at their next sign-in. **An owner cannot reset their own** — `409 ' +
      'target_state_conflict` naming `user_id` with rule `self`; Settings › Profile is where they change it. A member with no second factor ' +
      'answers `204` too. Audited as `developer.two_factor_reset`, naming the owner who did it.',
  },

  {
    method: 'PATCH', path: '/api/org', section: 'org',
    summary: 'Renames the org, requires two-factor for its members, or both.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: patchOrgRequest, response: patchOrgResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'validation_error'], transport: 'http',
    notes:
      'Answers `{ "org": org }`. Owner tier, and the gate runs ' +
      'before the body is looked at, so a malformed patch and a forbidden one answer the same way — `403 tier_required` for a developer, ' +
      'whichever field they sent. An empty body is `400 validation_error`. Writing the values already held writes ' +
      'nothing and records no audit event. \n\n`require_two_factor` on signs nobody out: each member without a passkey or authenticator ' +
      'sets one up at their next sign-in, before any session exists, on the console and the central MCP endpoint alike. Server keys and ' +
      'robot bridges are not people and are not affected. Audited as `org.two_factor_required_changed`.',
  },
]
