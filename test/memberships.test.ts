// SPDX-License-Identifier: Apache-2.0
/**
 * **One account in several organisations** (fleetless/fleetless#1461): the account's shapes and routes. Each pin
 * names the wrong outcome it stops: a read that tells one organisation about another, an address the cloud's sign-up
 * accepts that the wire refuses, a token handed to a page, an enumeration that grows without a consumer noticing.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  ERROR_CODES,
  FLEETLESS_ORG_HEADER,
  MEMBERSHIP_AUDIT_ACTIONS,
  MEMBERSHIP_ORG_STATES,
  REALTIME_CLOSE_CREDENTIAL_REVOKED,
  REALTIME_CLOSE_REASON_ORG_SWITCHED,
  TEAM_INVITE_STATES,
  USER_DISPLAY_NAME_MAX,
  acceptAccountInvitationRequest,
  accountDeletionRequest,
  accountInvitation,
  accountInvitationDetail,
  accountInvitationListResponse,
  accountOrg,
  authMeResponse,
  c4Display,
  createOrgRequest,
  declineTeamInviteRequest,
  enterpriseBoundDetails,
  fleetlessUser,
  invitationInviter,
  invitationLegalNotice,
  joinedOrgResponse,
  leaveOrgRequest,
  leavePreviewResponse,
  memberAcademicResponse,
  newOrgNoticeResponse,
  patchFleetlessUserRequest,
  pendingTeamInvite,
  pendingTeamInviteListResponse,
  switchOrgRequest,
} from '../src/index.js'
import { ROUTES as routes } from '../src/routes.js'
import { membershipRoutes } from '../src/routes/memberships.js'
import * as realtime from '../src/realtime.js'

const ORG = '11111111-4111-8111-9111-111111111111'
const OTHER = '33333333-4333-8333-9333-333333333333'
const USER = '22222222-4222-8222-9222-222222222222'
const NOW = '2026-12-13T10:00:00.000Z'

const NOTICE = {
  text_id: 'new-org-A-draft1',
  text: 'By selecting “Create organization”, you accept the Terms of Service and the Data Processing Agreement for the new organization.',
  action_label: 'Create organization',
  terms: { version: '1.5', version_date: '2026-12-13', url: 'https://fleetless.dev/terms/v1.5/' },
  dpa: { version: '1.2', version_date: '2026-12-13', url: 'https://fleetless.dev/dpa/v1.2/' },
  privacy: 'https://fleetless.dev/privacy',
}
// The B.1 invitation notice as the cloud serves it: the Terms and the Privacy Policy, no DPA.
const INVITATION_NOTICE = {
  text_id: 'invitation-B1',
  text: 'By selecting “Accept invitation”, you accept the Terms of Service. The Privacy Policy explains how we process your data.',
  action_label: 'Accept invitation',
  terms: { version: '1.5', version_date: '2026-12-13', url: 'https://fleetless.dev/terms/v1.5/' },
  privacy: 'https://fleetless.dev/privacy',
  dpa: null,
}
const INVITATION = {
  id: USER,
  org: { id: ORG, name: 'Lab' },
  inviter: { display_name: 'Ina', email: 'ina@uni-köln.de' },
  tier: 'developer',
  expires_at: NOW,
}
const FACTS = { activated_grant_ends_on: '2027-09-30', pending_application: false, made_choice: true, choice_step_pending: false }

describe('the account\'s organisations', () => {
  it('auth/me lists every membership, the active one among them, and refuses an empty list', () => {
    const me = {
      org: { id: ORG, name: 'Lab', require_two_factor: false, created_at: NOW },
      user: { id: USER, org_id: ORG, email: 'joerg@lab.example', display_name: null, tier: 'owner', two_factor: { passkeys: 0, authenticator: false }, created_at: NOW },
      orgs: [
        { id: ORG, name: 'Lab', tier: 'owner', plan: 'basic', state: 'active' },
        { id: OTHER, name: 'Spin-off', tier: 'developer', plan: 'pro', state: 'locked' },
      ],
    }
    expect(authMeResponse.safeParse(me).success).toBe(true)
    expect(authMeResponse.safeParse({ ...me, orgs: [] }).success).toBe(false)
    expect(authMeResponse.safeParse({ org: me.org, user: me.user }).success).toBe(false)
  })

  it('a membership names its tier, plan and state, and nothing else', () => {
    const row = { id: ORG, name: 'Lab', tier: 'developer', plan: 'plus', state: 'ended' }
    expect(accountOrg.safeParse(row).success).toBe(true)
    expect(accountOrg.safeParse({ ...row, state: 'deleted' }).success).toBe(false)
    expect(accountOrg.safeParse({ ...row, members: 3 }).success).toBe(false)
  })

  it('fleetlessUser.org_id is the session\'s organisation', () => {
    expect(fleetlessUser.shape.org_id.meta()?.description).toMatch(/^The organisation of this session/)
  })

  it('the descriptions say what several organisations per account change, and from which release', () => {
    expect(patchFleetlessUserRequest.shape.display_name.meta()?.description).toMatch(/From the cloud release that serves several organisations per account/)
    expect(pendingTeamInviteListResponse.shape.invitations.meta()?.description).toMatch(/declined/)
    const find = (method: string, path: string) => routes.find((r) => r.method === method && r.path === path)
    expect(find('GET', '/api/auth/me')?.summary).toMatch(/every organisation of the account/)
    expect(find('GET', '/api/org/invitations')?.summary).toMatch(/declined/)
    expect(find('DELETE', '/api/org/users/:id')?.summary).not.toMatch(/every session/)
  })

  it('a support session\'s orgs is one entry, the supported organisation', () => {
    expect(authMeResponse.shape.orgs.meta()?.description).toMatch(/A support session lists one entry, the supported organisation/)
  })

  it('the switch takes the organisation and the refresh token, and nothing else', () => {
    expect(switchOrgRequest.safeParse({ org_id: ORG, refresh_token: 'r' }).success).toBe(true)
    expect(switchOrgRequest.safeParse({ org_id: ORG }).success).toBe(false)
    expect(switchOrgRequest.safeParse({ org_id: ORG, refresh_token: 'r', user_id: USER }).success).toBe(false)
  })
})

describe('invitations to the account', () => {
  it('an invitation carries its organisation, inviter, tier and expiry; a gone inviter is null', () => {
    expect(accountInvitation.safeParse(INVITATION).success).toBe(true)
    expect(accountInvitation.safeParse({ ...INVITATION, inviter: null }).success).toBe(true)
    expect(accountInvitation.safeParse({ ...INVITATION, accept_url: 'https://auth.fleetless.dev/x' }).success).toBe(false)
  })

  it('the detail carries the invitation\'s own notice, without a DPA, and its nonce', () => {
    const detail = { invitation: INVITATION, notice: INVITATION_NOTICE, legal_nonce: 'n', expires_at: NOW }
    expect(accountInvitationDetail.safeParse(detail).success).toBe(true)
    expect(accountInvitationDetail.safeParse({ ...detail, legal_nonce: '' }).success).toBe(false)
    // The new organisation's notice names a DPA the invitee does not accept: the detail refuses it.
    expect(accountInvitationDetail.safeParse({ ...detail, notice: NOTICE }).success).toBe(false)
  })

  it('the invitation\'s notice is B.1/B.2\'s: dpa is null, and present', () => {
    expect(invitationLegalNotice.safeParse(INVITATION_NOTICE).success).toBe(true)
    const { dpa: _dpa, ...withoutDpa } = INVITATION_NOTICE
    expect(invitationLegalNotice.safeParse(withoutDpa).success).toBe(false)
    expect(invitationLegalNotice.safeParse({ ...INVITATION_NOTICE, dpa: NOTICE.dpa }).success).toBe(false)
    // Strict: a key the notice does not name is refused, not dropped.
    expect(invitationLegalNotice.safeParse({ ...INVITATION_NOTICE, dpa_url: 'x' }).success).toBe(false)
  })

  it('an address without an account declines by the link\'s token, with no sign-in', () => {
    expect(declineTeamInviteRequest.safeParse({ token: 't' }).success).toBe(true)
    expect(declineTeamInviteRequest.safeParse({ token: '' }).success).toBe(false)
    expect(declineTeamInviteRequest.safeParse({ token: 't', display_name: 'Ina' }).success).toBe(false)
    const decline = routes.find((r) => r.method === 'POST' && r.path === '/api/org/invitations/decline')
    const accept = routes.find((r) => r.method === 'POST' && r.path === '/api/org/invitations/accept')
    expect(decline).toMatchObject({ auth: 'none', audience: 'developer', status: 204, ownerTier: false, rateLimited: true, request: declineTeamInviteRequest, response: null })
    expect(decline?.errors).toEqual(['rate_limited', 'validation_error', 'token_spent'])
    for (const code of decline?.errors ?? []) expect(accept?.errors, code).toContain(code)
  })

  it('the list carries open invitations only, each in the invitation\'s shape', () => {
    expect(accountInvitationListResponse.safeParse({ invitations: [] }).success).toBe(true)
    expect(accountInvitationListResponse.safeParse({ invitations: [INVITATION, { ...INVITATION, inviter: null }] }).success).toBe(true)
    expect(accountInvitationListResponse.safeParse({ invitations: [{ ...INVITATION, tier: 'member' }] }).success).toBe(false)
    expect(accountInvitationListResponse.safeParse({ invitations: [], next_cursor: 'x' }).success).toBe(false)
    expect(accountInvitationListResponse.safeParse({}).success).toBe(false)
  })

  it('the accept takes the notice\'s nonce and nothing else, and answers the organisation without a token', () => {
    expect(acceptAccountInvitationRequest.safeParse({ legal_nonce: 'n' }).success).toBe(true)
    expect(acceptAccountInvitationRequest.safeParse({ legal_nonce: '' }).success).toBe(false)
    expect(acceptAccountInvitationRequest.safeParse({}).success).toBe(false)
    expect(acceptAccountInvitationRequest.safeParse({ legal_nonce: 'n', tier: 'owner' }).success).toBe(false)
    expect(joinedOrgResponse.safeParse({ org_id: ORG }).success).toBe(true)
    expect(joinedOrgResponse.safeParse({ org_id: 'lab' }).success).toBe(false)
    expect(joinedOrgResponse.safeParse({ org_id: ORG, access_token: 'a' }).success).toBe(false)
  })

  it('the inviter\'s name has a Fleetless user\'s bound', () => {
    expect(invitationInviter.safeParse({ display_name: 'a'.repeat(USER_DISPLAY_NAME_MAX), email: 'ina@lab.de' }).success).toBe(true)
    expect(invitationInviter.safeParse({ display_name: 'a'.repeat(USER_DISPLAY_NAME_MAX + 1), email: 'ina@lab.de' }).success).toBe(false)
  })

  it('a team invitation is pending or declined', () => {
    expect(TEAM_INVITE_STATES).toEqual(['pending', 'declined'])
    const row = { id: USER, email: 'new@example.com', tier: 'developer', expires_at: NOW }
    expect(pendingTeamInvite.safeParse({ ...row, state: 'declined' }).success).toBe(true)
    expect(pendingTeamInvite.safeParse(row).success).toBe(false)
  })
})

describe('New organization', () => {
  it('the notice carries the Privacy Policy beside C.4\'s fields, and separate Terms and DPA links', () => {
    const answer = { notice: NOTICE, legal_nonce: 'n', expires_at: NOW }
    expect(newOrgNoticeResponse.safeParse(answer).success).toBe(true)
    const { privacy: _privacy, ...withoutPrivacy } = NOTICE
    expect(newOrgNoticeResponse.safeParse({ ...answer, notice: withoutPrivacy }).success).toBe(false)
    expect(newOrgNoticeResponse.safeParse({ ...answer, notice: { ...NOTICE, dpa: { ...NOTICE.dpa, url: NOTICE.terms.url } } }).success).toBe(false)
    expect(newOrgNoticeResponse.safeParse({ ...answer, notice: { ...NOTICE, privacy: 'http://fleetless.dev/privacy' } }).success).toBe(false)
  })

  it('a notice\'s expiry takes c4Display\'s UTC-only form', () => {
    const form = (schema: z.ZodType) => {
      const { description: _description, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>
      return rest
    }
    const c4 = form(c4Display.shape.expires_at)
    expect(form(newOrgNoticeResponse.shape.expires_at)).toEqual(c4)
    expect(form(accountInvitationDetail.shape.expires_at)).toEqual(c4)
    const detail = { invitation: INVITATION, notice: INVITATION_NOTICE, legal_nonce: 'n', expires_at: '2026-12-13T11:00:00.000+01:00' }
    expect(accountInvitationDetail.safeParse(detail).success).toBe(false)
  })

  it('the new organisation\'s notice requires its DPA: null is refused', () => {
    const answer = { notice: NOTICE, legal_nonce: 'n', expires_at: NOW }
    expect(newOrgNoticeResponse.safeParse({ ...answer, notice: { ...NOTICE, dpa: null } }).success).toBe(false)
    expect(newOrgNoticeResponse.safeParse({ ...answer, notice: INVITATION_NOTICE }).success).toBe(false)
  })

  it('the create takes a name and the nonce; a blank name is refused', () => {
    expect(createOrgRequest.parse({ name: '  Lab  ', legal_nonce: 'n' }).name).toBe('Lab')
    expect(createOrgRequest.safeParse({ name: '   ', legal_nonce: 'n' }).success).toBe(false)
    expect(createOrgRequest.safeParse({ name: 'Lab' }).success).toBe(false)
  })
})

describe('leaving and deleting', () => {
  it('the deletion names each organisation once; an empty list is a valid answer', () => {
    expect(accountDeletionRequest.safeParse({ delete_orgs: [] }).success).toBe(true)
    expect(accountDeletionRequest.safeParse({ delete_orgs: [ORG, OTHER] }).success).toBe(true)
    expect(accountDeletionRequest.safeParse({ delete_orgs: [ORG, ORG] }).success).toBe(false)
    expect(accountDeletionRequest.safeParse({}).success).toBe(false)
  })

  it('leaving names one organisation, by its uuid, and nothing else', () => {
    expect(leaveOrgRequest.safeParse({ org_id: ORG }).success).toBe(true)
    expect(leaveOrgRequest.safeParse({ org_id: 'Lab' }).success).toBe(false)
    expect(leaveOrgRequest.safeParse({}).success).toBe(false)
    expect(leaveOrgRequest.safeParse({ org_id: ORG, delete_account: true }).success).toBe(false)
  })

  it('enterprise_bound names the organisation', () => {
    expect(enterpriseBoundDetails.safeParse({ org_id: ORG }).success).toBe(true)
    expect(enterpriseBoundDetails.safeParse({}).success).toBe(false)
  })
})

describe('the console lines\' two reads', () => {
  it('answer a date or null, three flags, and no field naming another organisation', () => {
    expect(memberAcademicResponse.safeParse({ academic: FACTS }).success).toBe(true)
    expect(memberAcademicResponse.safeParse({ academic: { ...FACTS, activated_grant_ends_on: null } }).success).toBe(true)
    expect(memberAcademicResponse.safeParse({ academic: { ...FACTS, activated_grant_ends_on: '2027-09-30T00:00:00Z' } }).success).toBe(false)
    expect(memberAcademicResponse.safeParse({ academic: { ...FACTS, other_org_id: OTHER } }).success).toBe(false)
    expect(memberAcademicResponse.safeParse({ academic: FACTS, orgs: [OTHER] }).success).toBe(false)
    const preview = { academic: FACTS, only_owner: true, only_member: false }
    expect(leavePreviewResponse.safeParse(preview).success).toBe(true)
    expect(leavePreviewResponse.safeParse({ ...preview, other_orgs: [] }).success).toBe(false)
    expect(Object.keys(leavePreviewResponse.shape).sort()).toEqual(['academic', 'only_member', 'only_owner'])
  })

  it('a pending plan step comes only with a choice', () => {
    expect(memberAcademicResponse.safeParse({ academic: { ...FACTS, choice_step_pending: true } }).success).toBe(true)
    expect(memberAcademicResponse.safeParse({ academic: { ...FACTS, made_choice: false, choice_step_pending: true } }).success).toBe(false)
  })
})

describe('every address field this feature adds takes sign-up\'s shape', () => {
  it('reads what sign-up accepts, and refuses what it refuses', () => {
    for (const email of ['jörg@lab.example', 'a&b@lab.de', 'ina@uni-köln.de', 'alice+lab@cs.example.edu']) {
      expect(invitationInviter.safeParse({ display_name: null, email }).success, email).toBe(true)
    }
    const long = `${'a'.repeat(64)}@${'b'.repeat(250)}.example.org`
    for (const email of ['a@b', '@lab.de', 'a@@lab.de', 'a b@lab.de', 'a@lab.de\n', '', long]) {
      expect(invitationInviter.safeParse({ display_name: null, email }).success, email).toBe(false)
    }
  })
})

describe('the enumerations', () => {
  it('snapshot: states, audit actions, header and close reason', () => {
    expect(MEMBERSHIP_ORG_STATES).toEqual(['active', 'locked', 'ended'])
    expect(MEMBERSHIP_AUDIT_ACTIONS).toEqual(['user.left', 'user.invitation_declined', 'organization.deletion_confirmed'])
    expect(FLEETLESS_ORG_HEADER).toBe('fleetless-org')
    expect([REALTIME_CLOSE_CREDENTIAL_REVOKED, REALTIME_CLOSE_REASON_ORG_SWITCHED]).toEqual([4003, 'org_switched'])
  })

  it('the 4003 close is where the realtime protocol is documented, and on /realtime\'s row', () => {
    expect([realtime.REALTIME_CLOSE_CREDENTIAL_REVOKED, realtime.REALTIME_CLOSE_REASON_ORG_SWITCHED]).toEqual([4003, 'org_switched'])
    const socket = routes.find((r) => r.method === 'GET' && r.path === '/realtime')
    expect(socket?.notes).toMatch(/4003/)
    expect(socket?.notes).toMatch(/`org_switched`/)
  })

  it('the error codes are registered before the collections', () => {
    const codes: readonly string[] = ERROR_CODES
    const added = ['already_member', 'last_membership', 'account_deletion_changed', 'enterprise_bound', 'org_switched', 'erasure_member_left', 'erasure_org_busy', 'session_changed']
    for (const code of added) expect(codes.indexOf(code), code).toBeGreaterThan(-1)
    for (const code of added) expect(codes.indexOf(code), code).toBeLessThan(codes.indexOf('record_referenced'))
    for (const code of ['rate_limited', 'token_revoked', 'token_spent']) expect(codes, code).toContain(code)
  })

  it('the erasure\'s retryable failures are never on the wire: no route lists them', () => {
    for (const code of ['erasure_member_left', 'erasure_org_busy']) {
      expect(ERROR_CODES as readonly string[], code).toContain(code)
      for (const route of routes) expect(route.errors as readonly string[], `${route.method} ${route.path}`).not.toContain(code)
    }
  })

  it('the switch\'s and the accept\'s admission refusals are shared codes the console can branch on', () => {
    const codes: readonly string[] = ERROR_CODES
    const admission = ['two_factor_setup_required', 'contract_ended', 'retrieval_closed']
    for (const code of admission) expect(codes.indexOf(code), code).toBeGreaterThan(-1)
    for (const code of admission) expect(codes.indexOf(code), code).toBeLessThan(codes.indexOf('record_referenced'))
    const find = (method: string, path: string) => routes.find((r) => r.method === method && r.path === path)
    expect(find('POST', '/api/auth/switch')?.errors).toEqual(expect.arrayContaining([...admission, 'org_locked', 'legal_acceptance_required']))
    expect(find('POST', '/api/auth/invitations/:id/accept')?.errors).toEqual(expect.arrayContaining(admission))
  })
})

describe('the routes', () => {
  const row = (method: string, path: string) => routes.find((r) => r.method === method && r.path === path)

  it('the five that spend, revoke or mint are internal: the console\'s proxy never forwards them', () => {
    for (const [method, path] of [
      ['POST', '/api/auth/switch'], ['POST', '/api/auth/invitations/:id/accept'], ['POST', '/api/auth/leave'],
      ['POST', '/api/auth/orgs'], ['POST', '/api/auth/me/deletion'],
    ] as const) {
      expect(row(method, path)?.audience, `${method} ${path}`).toBe('internal')
    }
    for (const [method, path] of [
      ['GET', '/api/auth/invitations'], ['GET', '/api/auth/invitations/:id'], ['POST', '/api/auth/invitations/:id/decline'],
      ['POST', '/api/auth/orgs/notice'], ['GET', '/api/auth/orgs/:id/leave-preview'], ['GET', '/api/org/users/:id/academic'],
    ] as const) {
      expect(row(method, path)?.audience, `${method} ${path}`).toBe('developer')
    }
  })

  it('every account route refuses a support session, the GETs included', () => {
    const account = membershipRoutes.filter((r) => r.path.startsWith('/api/auth/'))
    expect(account).toHaveLength(10)
    for (const r of account) expect(r.errors, `${r.method} ${r.path}`).toContain('support_forbidden')
  })

  it('the older account routes refuse a support session too, but its own identity and its own end', () => {
    const reached = ['GET /api/auth/me', 'POST /api/auth/support/end']
    const older = routes.filter((r) => r.path.startsWith('/api/auth/') && !membershipRoutes.includes(r))
    expect(older).toHaveLength(14)
    for (const r of older) {
      const key = `${r.method} ${r.path}`
      const refused = r.auth === 'developer' && !reached.includes(key)
      expect(r.errors.includes('support_forbidden'), key).toBe(refused)
    }
    expect(older.filter((r) => r.errors.includes('support_forbidden'))).toHaveLength(10)
  })

  it('pins ownerTier on every row: only the member\'s Academic read is the owner\'s', () => {
    expect(membershipRoutes).toHaveLength(11)
    for (const r of membershipRoutes) expect(r.ownerTier, `${r.method} ${r.path}`).toBe(r.path === '/api/org/users/:id/academic')
    expect(row('POST', '/api/org/invitations/decline')?.ownerTier).toBe(false)
  })

  it('Leave answers 204, with no body', () => {
    expect(row('POST', '/api/auth/leave')).toMatchObject({ status: 204, response: null })
  })

  it('the member\'s Academic read is the owner\'s', () => {
    const academic = row('GET', '/api/org/users/:id/academic')
    expect(academic?.ownerTier).toBe(true)
    expect(academic?.errors).toEqual(expect.arrayContaining(['tier_required', 'forbidden', 'invalid_uuid', 'not_found']))
    expect(academic?.notes).toMatch(/owner's read/)
  })

  it('names each route\'s refusals', () => {
    expect(row('POST', '/api/auth/leave')?.errors).toEqual(expect.arrayContaining(['last_owner', 'last_membership', 'target_state_conflict']))
    expect(row('POST', '/api/auth/me/deletion')?.errors).toEqual(
      expect.arrayContaining(['account_deletion_changed', 'enterprise_bound', 'target_state_conflict', 'last_owner']),
    )
    expect(row('POST', '/api/auth/orgs')?.errors).toEqual(expect.arrayContaining(['token_spent', 'rate_limited', 'signup_closed']))
    expect(row('POST', '/api/auth/invitations/:id/accept')?.errors).toEqual(expect.arrayContaining(['token_spent', 'already_member']))
    // The token's accept, for an address without an account: an ended contract takes no new member.
    expect(row('POST', '/api/org/invitations/accept')?.errors).toEqual(expect.arrayContaining(['contract_ended', 'retrieval_closed']))
    expect(row('POST', '/api/auth/orgs')?.rateLimited).toBe(true)
  })

  it('the team\'s routes name the refusals several organisations per account bring', () => {
    // Inviting a member of this organisation; email_taken stays for a cloud without multi_org.
    expect(row('POST', '/api/org/invitations')?.errors).toEqual(expect.arrayContaining(['already_member', 'email_taken']))
    expect(row('POST', '/api/org/invitations')?.notes).toMatch(/without `multi_org`/)
    // Removing yourself is a Leave: the last membership is refused, the account is never deleted.
    const remove = row('DELETE', '/api/org/users/:id')
    expect(remove?.errors).toContain('last_membership')
    expect(remove?.notes).toMatch(/never deletes the account/)
    // An ending or an Academic decision that still holds the account after the retries.
    for (const r of [remove, row('PUT', '/api/org/users/:id/tier')]) {
      expect(r?.errors, `${r?.method} ${r?.path}`).toContain('target_state_conflict')
      expect(r?.notes, `${r?.method} ${r?.path}`).toMatch(/`409 target_state_conflict` when .*an ending or an Academic decision/)
    }
  })
})
