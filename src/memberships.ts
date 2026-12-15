// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime, userAddress } from './common.js'
import { httpsLegalUrl, legalDocumentReference } from './legal.js'
import { USER_DISPLAY_NAME_MAX, orgAdminTier } from './tier.js'
import { planId } from './plans.js'

/**
 * **One account in several organisations** (fleetless/fleetless#1461).
 *
 * The account is the person: address, name and second factors. A membership
 * joins it to one organisation with a tier. A session acts in one organisation
 * at a time, the active one; switching moves the session, never the account.
 * These are the account's own routes (`/api/auth/*`): they act for the person,
 * not for an organisation, and no MCP action reaches them.
 */

/**
 * The request header that names the organisation a console page was loaded
 * for. Lower-case like every header constant here, because Node, Fastify and
 * h3 expose incoming headers lower-cased. A request whose header names
 * another organisation than the session acts in answers `409 org_switched`.
 */
export const FLEETLESS_ORG_HEADER = 'fleetless-org'

/**
 * Where a membership's organisation stands, as the organisation menu shows it.
 * `active`: usable. `locked`: locked (a plan ended above Basic's limits, or the
 * operator locked it); owners can still sign in to settle it. `ended`: its
 * contract ended, whether its retrieval period still runs or is over
 * (`retrieval_closed`), as for an organisation deleted with its only owner's
 * account, whose retrieval closes at once.
 */
export const MEMBERSHIP_ORG_STATES = ['active', 'locked', 'ended'] as const
export const membershipOrgState = z.enum(MEMBERSHIP_ORG_STATES)
export type MembershipOrgState = z.infer<typeof membershipOrgState>

/** One of the account's organisations, as `GET /api/auth/me` lists them. */
export const accountOrg = z.object({
  id: z.uuid().meta({ description: 'The organisation.' }),
  name: z.string().min(1).max(120).meta({ description: 'The organisation\'s display name.' }),
  tier: orgAdminTier.meta({ description: 'The account\'s tier in this organisation. Tiers are per membership.' }),
  plan: planId.meta({ description: 'The organisation\'s plan.' }),
  state: membershipOrgState.meta({ description: 'Whether the organisation can be used now: `active`, `locked` or `ended`.' }),
}).strict()
export type AccountOrg = z.infer<typeof accountOrg>

/**
 * `POST /api/auth/switch`: the console server moves its session into another
 * organisation of the account. The presented refresh family is revoked and a
 * new pair, bound to the target, comes back. The console's proxy never
 * forwards this route, so the tokens never reach a page.
 */
export const switchOrgRequest = z.object({
  org_id: z.uuid().meta({ description: 'The organisation to switch to. One the account is not a member of answers `404 not_found`, whether it exists or not.' }),
  refresh_token: z.string().min(1).meta({ description: 'The session\'s current refresh token. Its family is revoked by the switch.' }),
}).strict()
export type SwitchOrgRequest = z.infer<typeof switchOrgRequest>

/* ------------------------------------------------- invitations, for the invitee --
 * The team's side (`POST /api/org/invitations`) is unchanged. These are the
 * signed-in person's own invitations, to organisations they are not in yet.
 */

/** Who invited, as the invitee sees it; `null` once the inviter's account is gone. */
export const invitationInviter = z.object({
  display_name: z.string().min(1).max(USER_DISPLAY_NAME_MAX).nullable().meta({ description: 'The inviter\'s display name, or `null` when they set none.' }),
  email: userAddress.meta({ description: 'The inviter\'s address.' }),
}).strict()
export type InvitationInviter = z.infer<typeof invitationInviter>

/** One open invitation of the signed-in account. */
export const accountInvitation = z.object({
  id: z.uuid().meta({ description: 'The invitation.' }),
  org: z.object({
    id: z.uuid(),
    name: z.string().min(1).max(120),
  }).strict().meta({ description: 'The inviting organisation.' }),
  inviter: invitationInviter.nullable().meta({ description: 'Who invited, or `null` once that account is gone.' }),
  tier: orgAdminTier.meta({ description: 'The tier the membership gets on accepting.' }),
  expires_at: isoDateTime().meta({ description: 'When the invitation stops working.' }),
}).strict()
export type AccountInvitation = z.infer<typeof accountInvitation>

/** `GET /api/auth/invitations`: the signed-in account's open invitations, newest first. */
export const accountInvitationListResponse = z.object({
  invitations: z.array(accountInvitation).meta({ description: 'Open invitations only: not accepted, declined, revoked or expired.' }),
}).strict()
export type AccountInvitationListResponse = z.infer<typeof accountInvitationListResponse>

/**
 * **The new organisation's legal notice** (`POST /api/auth/orgs/notice`), in
 * the shape of C.4's declaration (`c4DeclarationShape`) plus the Privacy
 * Policy. Its DPA is required: the new organisation's owner accepts it. The
 * invitation's notice is `invitationLegalNotice`. Show `text`
 * unchanged, directly above one button labelled `action_label`; the click
 * sends the `legal_nonce` the notice came with. The words are the cloud's,
 * kept with their `text_id`.
 */
export const accountLegalNotice = z.object({
  text_id: z.string().min(1).max(80).meta({ description: 'The approved text this notice shows.' }),
  text: z.string().min(1).meta({ description: 'The sentence shown directly above the button, naming the button.' }),
  action_label: z.string().min(1).max(120).meta({ description: 'The label of the one button that confirms the decision.' }),
  terms: legalDocumentReference.meta({ description: 'The Terms of Service version the text names.' }),
  dpa: legalDocumentReference.meta({ description: 'The Data Processing Agreement version the text names.' }),
  privacy: httpsLegalUrl.meta({ description: 'The Privacy Policy.' }),
}).strict().superRefine((value, ctx) => {
  if (value.terms.url === value.dpa.url) ctx.addIssue({ code: 'custom', path: ['dpa'], message: 'Terms and DPA require separate version URLs.' })
})
export type AccountLegalNotice = z.infer<typeof accountLegalNotice>

/**
 * **The invitation's legal notice**: the B.1/B.2 display the invitation page
 * shows today. It names the Terms of Service and the Privacy Policy, never the
 * DPA, so `dpa` is always `null`: a member accepts no processing agreement,
 * the organisation's owner did. Show `text` unchanged directly above one
 * button labelled `action_label` (`Accept invitation`).
 */
export const invitationLegalNotice = z.object({
  text_id: z.string().min(1).max(80).meta({ description: 'The approved text this notice shows.' }),
  text: z.string().min(1).meta({ description: 'The sentence shown directly above the button, naming the button.' }),
  action_label: z.string().min(1).max(120).meta({ description: 'The label of the one button that accepts the invitation: `Accept invitation`.' }),
  terms: legalDocumentReference.meta({ description: 'The Terms of Service version the text names.' }),
  privacy: httpsLegalUrl.meta({ description: 'The Privacy Policy.' }),
  dpa: z.null().meta({ description: 'Always `null`: the invitation\'s notice names no Data Processing Agreement.' }),
}).strict()
export type InvitationLegalNotice = z.infer<typeof invitationLegalNotice>

/** The nonce a served notice is bound to: the account's, valid ten minutes, spent by the one decision it was served for. */
export const legalNonce = z.string().min(1).max(200)

/** When a served notice's nonce stops working: UTC only, as `c4Display.expires_at`, so a page compares it with no offset to apply. */
const noticeExpiry = isoDateTime().regex(/Z$/)

/**
 * `GET /api/auth/invitations/:id`: the invitation, its notice and the notice's
 * nonce. `Join` opens the notice, and its one button is `Accept invitation`.
 */
export const accountInvitationDetail = z.object({
  invitation: accountInvitation,
  notice: invitationLegalNotice,
  legal_nonce: legalNonce,
  expires_at: noticeExpiry.meta({ description: 'When the notice\'s nonce stops working, in UTC. Read the invitation again for a fresh one.' }),
}).strict()
export type AccountInvitationDetail = z.infer<typeof accountInvitationDetail>

/**
 * `POST /api/auth/invitations/:id/accept`: joins with the notice the person saw.
 * A spent, expired or stale display answers `410 token_spent`; read the
 * invitation again. An account already in that organisation answers
 * `409 already_member`.
 */
export const acceptAccountInvitationRequest = z.object({ legal_nonce: legalNonce }).strict()
export type AcceptAccountInvitationRequest = z.infer<typeof acceptAccountInvitationRequest>

/**
 * `POST /api/org/invitations/decline`: the portal's `Decline` for an address
 * without an account. No sign-in: the link's token proves the address, as
 * for accepting. Unknown, expired and spent tokens collapse into
 * `410 token_spent`, as the accept's do.
 */
export const declineTeamInviteRequest = z.object({
  token: z.string().min(1).meta({ description: 'The opaque invitation token from the link. Unknown, expired and already-used all collapse into `410 token_spent`.' }),
}).strict()
export type DeclineTeamInviteRequest = z.infer<typeof declineTeamInviteRequest>

/** What the accept and `POST /api/auth/orgs` answer: the organisation, and no token. The console switches into it. */
export const joinedOrgResponse = z.object({ org_id: z.uuid() }).strict()
export type JoinedOrgResponse = z.infer<typeof joinedOrgResponse>

/* ------------------------------------------------------- leaving, deleting -- */

/**
 * `POST /api/auth/leave`: ends the account's membership in one organisation.
 * The last owner answers `409 last_owner`; the account's last membership
 * answers `409 last_membership` (leaving never deletes the account; that is
 * `POST /api/auth/me/deletion`).
 */
export const leaveOrgRequest = z.object({
  org_id: z.uuid().meta({ description: 'The organisation to leave.' }),
}).strict()
export type LeaveOrgRequest = z.infer<typeof leaveOrgRequest>

/**
 * `POST /api/auth/me/deletion`: deletes the account, with every
 * organisation it alone owns that the person confirmed. `delete_orgs` must be
 * exactly those organisations; a list that no longer matches answers
 * `409 account_deletion_changed` and nothing changes.
 */
export const accountDeletionRequest = z.object({
  delete_orgs: z.array(z.uuid()).max(1000).refine((ids) => new Set(ids).size === ids.length, { message: 'Each organisation once.' }).meta({
    description: 'The organisations the account alone owns, confirmed for deletion with it. Empty when there are none.',
  }),
}).strict()
export type AccountDeletionRequest = z.infer<typeof accountDeletionRequest>

/* ---------------------------------------------------------- New organization -- */

/** `POST /api/auth/orgs/notice`: the owner declaration for a new organisation, and its nonce. */
export const newOrgNoticeResponse = z.object({
  notice: accountLegalNotice,
  legal_nonce: legalNonce,
  expires_at: noticeExpiry.meta({ description: 'When the nonce stops working, in UTC. Read a fresh notice after it.' }),
}).strict()
export type NewOrgNoticeResponse = z.infer<typeof newOrgNoticeResponse>

/**
 * `POST /api/auth/orgs`: creates an organisation with the caller as its owner.
 * At most five in 24 hours per account (`429 rate_limited`); a spent, expired
 * or stale notice answers `410 token_spent` and creates nothing.
 */
export const createOrgRequest = z.object({
  name: z.string().trim().min(1).max(120).meta({ description: 'The new organisation\'s display name.' }),
  legal_nonce: legalNonce.meta({ description: 'The nonce of the notice the person saw.' }),
}).strict()
export type CreateOrgRequest = z.infer<typeof createOrgRequest>

/* --------------------------------------------------- the console lines' reads -- */

/**
 * One organisation's Academic facts about one account, for the console's
 * lines before a `Leave`, a removal or a tier change. Never a fact of another
 * organisation.
 */
export const membershipAcademicFacts = z.object({
  activated_grant_ends_on: z.iso.date().nullable().meta({
    description: 'The last day of the organisation\'s running Academic grant when this account activated it; otherwise `null`.',
  }),
  pending_application: z.boolean().meta({ description: 'Whether the account has a pending Academic application in this organisation.' }),
  made_choice: z.boolean().meta({ description: 'Whether the account made the organisation\'s stored choice of what stays after Academic.' }),
  choice_step_pending: z.boolean().meta({
    description: 'Whether that choice waits on an ended grant\'s pending plan step. Only with `made_choice`: then nobody can choose again.',
  }),
}).strict().refine((value) => value.made_choice || !value.choice_step_pending, { message: 'choice_step_pending needs made_choice.', path: ['choice_step_pending'] })
export type MembershipAcademicFacts = z.infer<typeof membershipAcademicFacts>

/** `GET /api/org/users/:id/academic`: a member's facts in the active organisation. */
export const memberAcademicResponse = z.object({ academic: membershipAcademicFacts }).strict()
export type MemberAcademicResponse = z.infer<typeof memberAcademicResponse>

/** `GET /api/auth/orgs/:id/leave-preview`: the signed-in account's own facts in one of its organisations. */
export const leavePreviewResponse = z.object({
  academic: membershipAcademicFacts,
  only_owner: z.boolean().meta({ description: 'Whether the account is the organisation\'s only owner.' }),
  only_member: z.boolean().meta({ description: 'Whether the account is the organisation\'s only member.' }),
}).strict()
export type LeavePreviewResponse = z.infer<typeof leavePreviewResponse>

/* ------------------------------------------------------------- vocabularies -- */

/** `details` of `409 enterprise_bound`: the organisation that blocks the account's deletion. */
export const enterpriseBoundDetails = z.object({
  org_id: z.uuid().meta({ description: 'The Enterprise-bound organisation the account alone owns.' }),
}).strict()
export type EnterpriseBoundDetails = z.infer<typeof enterpriseBoundDetails>


/**
 * Close code of a `/realtime` socket (`realtime.ts`) whose credential stopped counting: its
 * refresh family was revoked, its key rotated, its membership ended. The close
 * reason says which. Sign in again, or refresh, before reconnecting.
 */
export const REALTIME_CLOSE_CREDENTIAL_REVOKED = 4003
/**
 * The 4003 reason when the console's session moved to another organisation
 * (fleetless/fleetless#1461). Distinct from a membership end: the tab fetches
 * its fresh session first and reconnects in the organisation it now acts in.
 */
export const REALTIME_CLOSE_REASON_ORG_SWITCHED = 'org_switched'

/**
 * Audit actions this feature adds. `user.left`: a member left (or removed
 * themselves). `user.invitation_declined`: the invitee declined. Both in the
 * inviting or left organisation's log. `organization.deletion_confirmed`: an
 * organisation confirmed for deletion with its only owner's account.
 */
export const MEMBERSHIP_AUDIT_ACTIONS = ['user.left', 'user.invitation_declined', 'organization.deletion_confirmed'] as const
export type MembershipAuditAction = (typeof MEMBERSHIP_AUDIT_ACTIONS)[number]

/**
 * A Team invitation's state. `pending`: open. `declined`: the invitee
 * declined; the seat is free and the row shows for 30 days.
 */
export const TEAM_INVITE_STATES = ['pending', 'declined'] as const
export const teamInviteState = z.enum(TEAM_INVITE_STATES)
export type TeamInviteState = z.infer<typeof teamInviteState>
