// SPDX-License-Identifier: Apache-2.0
/**
 * The manifest's rows for one account in several organisations (fleetless/fleetless#1461): the account's own
 * routes under `/api/auth/*`, and the member read the console's Team lines need. `../routes.ts` concatenates every
 * domain's rows in the manifest's order.
 */
import {
  acceptAccountInvitationRequest,
  accountDeletionRequest,
  accountInvitationDetail,
  accountInvitationListResponse,
  createOrgRequest,
  joinedOrgResponse,
  leaveOrgRequest,
  leavePreviewResponse,
  memberAcademicResponse,
  newOrgNoticeResponse,
  switchOrgRequest,
} from '../memberships.js'
import { sessionTokens } from '../identity.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD } from './shared.js'

const ORG_PARAM = { name: 'id', description: 'An organisation of the calling account, as `GET /api/auth/me` lists it in `orgs`; any other answers `404`.' }
const INVITATION_PARAM = { name: 'id', description: 'An open invitation to the caller\'s address, as `GET /api/auth/invitations` lists it; any other answers `404`.' }

/**
 * `internal` rows: the console server calls them, and the console's proxy answers `404` for them, so a page never spends a
 * nonce, revokes a family or receives a token on its own.
 *
 * Every `/api/auth/*` row here answers `403 support_forbidden` to a support session, the GETs included: the cloud's
 * support guard refuses every `authentication` route but `GET /api/auth/me` and the support routes, because the
 * operator is not an account.
 */
export const membershipRoutes: readonly RouteEntry[] = [
  /* --------------------------------------------- the account's organisations */
  {
    method: 'POST', path: '/api/auth/switch', section: 'developer-auth',
    summary: 'Moves the calling session into another organisation of the account and mints its new token pair.',
    audience: 'internal', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: switchOrgRequest, response: sessionTokens,
    errors: [
      ...DEVELOPER_GUARD, 'validation_error', 'not_found', 'org_locked', 'contract_ended', 'retrieval_closed', 'two_factor_setup_required',
      'legal_acceptance_required', 'support_forbidden',
    ],
    transport: 'http',
    notes:
      'Answers the same token pair `POST /api/auth/refresh` does, bound to `org_id`; the presented refresh family is revoked, and the ' +
      'old organisation\'s `/realtime` sockets close with 4003 and the reason `org_switched`. An organisation the account is not a member ' +
      'of answers `404 not_found` whether it exists or not. Admission is checked as at sign-in: a locked organisation answers `403 ' +
      'org_locked`, an ended one `403 contract_ended` or, once its retrieval period is over, `403 retrieval_closed`; a second factor the ' +
      'organisation requires and the account lacks answers `403 two_factor_setup_required` (the console opens the setup, then retries); ' +
      'an owner without the current Terms answers `403 legal_acceptance_required`. No audit entry, as for a sign-in.',
  },
  {
    method: 'POST', path: '/api/auth/leave', section: 'developer-auth',
    summary: 'Ends the calling account\'s membership in one organisation.',
    audience: 'internal', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [], query: null, request: leaveOrgRequest, response: null,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'not_found', 'last_owner', 'last_membership', 'target_state_conflict', 'support_forbidden'], transport: 'http',
    notes:
      'Never deletes the account or the organisation. The only owner answers `409 last_owner`; the account\'s last membership answers ' +
      '`409 last_membership` (delete the account instead). The membership\'s sessions in that organisation end: their tokens answer ' +
      '`token_revoked`. Audited as `user.left` in the organisation left. `409 target_state_conflict` refuses a member who scheduled a ' +
      'pending plan change, as a removal does, and answers the last of the leave\'s attempts when concurrent changes keep it from ' +
      'completing (`Try again.`).',
  },
  {
    method: 'GET', path: '/api/auth/orgs/:id/leave-preview', section: 'developer-auth',
    summary: 'Answers what leaving one of the account\'s organisations would change, for the Leave dialog.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [ORG_PARAM], query: null, request: null, response: leavePreviewResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'support_forbidden'], transport: 'http',
    notes: 'Facts of that organisation and this account only; nothing about another organisation or member.',
  },
  {
    method: 'POST', path: '/api/auth/me/deletion', section: 'developer-auth',
    summary: 'Deletes the calling account, with the organisations it alone owns that the person confirmed.',
    audience: 'internal', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [], query: null, request: accountDeletionRequest, response: null,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'account_deletion_changed', 'enterprise_bound', 'target_state_conflict', 'last_owner', 'support_forbidden'], transport: 'http',
    notes:
      '`delete_orgs` must name exactly the organisations the account alone owns now: one missing, or one it no longer owns alone or is no ' +
      'longer a member of, answers `409 account_deletion_changed` and nothing changes. An Enterprise-bound one answers `409 ' +
      'enterprise_bound`, `details` naming it, and nothing changes. `409 target_state_conflict` (`Try again.`) when the re-read after ' +
      'the account is locked finds a new membership, and on the last of the deletion\'s attempts when concurrent changes keep it from ' +
      'completing. On a `single_org` instance an only owner answers `409 last_owner`. Each confirmed organisation is audited as ' +
      '`organization.deletion_confirmed`.',
  },

  /* --------------------------------------------------- New organization */
  {
    method: 'POST', path: '/api/auth/orgs/notice', section: 'developer-auth',
    summary: 'Serves the owner declaration for a new organisation and its nonce.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: newOrgNoticeResponse,
    errors: [...DEVELOPER_GUARD, 'not_found', 'signup_closed', 'rate_limited', 'support_forbidden'], transport: 'http',
    notes:
      'Refuses before the declaration where `POST /api/auth/orgs` would: `403 signup_closed` while the sign-up gate is closed, `429 ' +
      'rate_limited` after five new organisations in 24 hours. Serving a notice voids the account\'s earlier unspent one. `404` where the ' +
      'feature is off.',
  },
  {
    method: 'POST', path: '/api/auth/orgs', section: 'developer-auth',
    summary: 'Creates an organisation with the calling account as its owner, under the notice it was shown.',
    audience: 'internal', auth: 'developer', rateLimited: true, ownerTier: false, status: 201,
    params: [], query: null, request: createOrgRequest, response: joinedOrgResponse,
    errors: [...DEVELOPER_GUARD, 'validation_error', 'not_found', 'token_spent', 'signup_closed', 'rate_limited', 'support_forbidden'], transport: 'http',
    notes:
      'A missing, spent, expired or stale notice creates nothing and answers `410 token_spent`: read a fresh notice. The acceptance is ' +
      'recorded as a `registration` of the new organisation. Answers no token; the console switches into `org_id`.',
  },

  /* ------------------------------------------- invitations to the account */
  {
    method: 'GET', path: '/api/auth/invitations', section: 'developer-auth',
    summary: 'Lists the open invitations to the calling account\'s address.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: accountInvitationListResponse,
    errors: [...DEVELOPER_GUARD, 'support_forbidden'], transport: 'http',
  },
  {
    method: 'GET', path: '/api/auth/invitations/:id', section: 'developer-auth',
    summary: 'Answers one invitation with the legal notice to show before joining and its nonce.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [INVITATION_PARAM], query: null, request: null, response: accountInvitationDetail,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'support_forbidden'], transport: 'http',
    notes:
      'Each read records the notice it serves, as the invitation page records its display, and the accept spends that record\'s nonce. ' +
      'It stays a GET: the record says only what was shown, and a cross-site GET cannot read the answer, so a stray read accepts nothing.',
  },
  {
    method: 'POST', path: '/api/auth/invitations/:id/accept', section: 'developer-auth',
    summary: 'Joins the inviting organisation under the notice the person was shown.',
    audience: 'internal', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [INVITATION_PARAM], query: null, request: acceptAccountInvitationRequest, response: joinedOrgResponse,
    errors: [
      ...DEVELOPER_GUARD, 'invalid_uuid', 'validation_error', 'not_found', 'token_spent', 'already_member', 'contract_ended', 'retrieval_closed',
      'two_factor_setup_required', 'support_forbidden',
    ],
    transport: 'http',
    notes:
      'Records the acceptance as an invitation\'s, creates the membership with the invitation\'s tier and answers no token; the console ' +
      'switches into `org_id`. A spent, expired or stale notice answers `410 token_spent`. An organisation whose contract ended takes no ' +
      'new member: `403 contract_ended` or `403 retrieval_closed`. An organisation that requires two-factor, joined by an account without ' +
      'one, answers `403 two_factor_setup_required`: set one up, then accept again.',
  },
  {
    method: 'POST', path: '/api/auth/invitations/:id/decline', section: 'developer-auth',
    summary: 'Declines an invitation; the inviting organisation sees it declined.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 204,
    params: [INVITATION_PARAM], query: null, request: null, response: null,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'support_forbidden'], transport: 'http',
    notes: 'Frees the seat. The invitation shows `declined` on the team\'s list for 30 days. Audited as `user.invitation_declined` there.',
  },

  /* ----------------------------------------------------- the Team lines */
  {
    method: 'GET', path: '/api/org/users/:id/academic', section: 'users',
    summary: 'Answers one member\'s Fleetless Academic facts in this organisation, for the removal and tier-change lines.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [{ name: 'id', description: 'The member\'s uuid, as listed by `GET /api/org/users`.' }],
    query: null, request: null, response: memberAcademicResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'The owner\'s read: Owner tier, and a developer answers `403 tier_required`, because it tells who activated the grant and who made ' +
      'the choice. In a support session and on a `single_org` instance it answers as `GET /api/org/academic` does, `403 forbidden` for a ' +
      'synthetic organisation. This organisation\'s facts only; nothing about the member\'s other organisations.',
  },
]
