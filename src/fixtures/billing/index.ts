// SPDX-License-Identifier: Apache-2.0
/**
 * Billing fixtures: one for every billing request and answer, and
 * every state the billing page shows, all set in one world (`world.ts`). The
 * cloud's fake Stripe, the console's billing page and their tests start from
 * these instead of writing their own, so a shape change breaks them here
 * first. `BILLING_FIXTURE_CASES` pairs each fixture with the schema it must
 * parse with.
 */
import type { z } from 'zod'
import {
  addOnsChangeRequest,
  addOnsChangeResponse,
  addOnsPreviewRequest,
  addOnsPreviewResponse,
  billingCancelRequest,
  billingCancelResponse,
  billingConflictDetails,
  billingPortalResponse,
  billingResumeRequest,
  billingResumeResponse,
  billingView,
  cancelPreviewRequest,
  cancelPreviewResponse,
  checkoutSessionRequest,
  checkoutSessionResponse,
  planChangeConfirmRequest,
  planChangeConfirmResponse,
  planPreviewRequest,
  planPreviewResponse,
  robotsRequestResponse,
  vatStatusResponse,
} from '../../billing.js'
import { changeDiscardResponse } from '../../billing-change-discard.js'
import { paymentProviderUnavailableDetails, planLimitDetails } from '../../errors.js'
import { limitsResponse } from '../../plans.js'
import { orgPlan } from '../../org-plan.js'
import * as actions from './actions.js'
import * as states from './states.js'
import * as world from './world.js'

/** Every billing fixture, by what it is. */
export const billingFixtures = {
  world,
  orgPlan: {
    trial: states.orgPlanTrial,
    trialEnded: states.orgPlanTrialEnded,
    core: states.orgPlanCore,
    coreAddOns: states.orgPlanCoreAddOns,
    team: states.orgPlanTeam,
    enterprise: states.orgPlanEnterprise,
    overdue: states.orgPlanOverdue,
    overdueConsoleLocked: states.orgPlanOverdueConsoleLocked,
    overdueLocked: states.orgPlanOverdueLocked,
    overdueWithoutStages: states.orgPlanOverdueWithoutStages,
    planEnded: states.orgPlanPlanEnded,
    operatorLocked: states.orgPlanOperatorLocked,
    downgradeScheduled: states.orgPlanDowngradeScheduled,
    paidPlansClosed: states.orgPlanPaidPlansClosed,
  },
  limits: {
    trial: states.limitsTrial,
    near80: states.limitsNear80,
    coreReached: states.limitsCoreReached,
    teamNear80: states.limitsTeamNear80,
    reached100: states.limitsReached100,
    selfServiceMax: states.limitsSelfServiceMax,
    enterprise: states.limitsEnterprise,
  },
  view: {
    trial: states.billingViewTrial,
    core: states.billingViewCore,
    coreAddOns: states.billingViewCoreAddOns,
    team: states.billingViewTeam,
    teamDeveloper: states.billingViewTeamDeveloper,
    enterprise: states.billingViewEnterprise,
    overdue: states.billingViewOverdue,
    overdueDeveloper: states.billingViewOverdueDeveloper,
    overdueConsoleLocked: states.billingViewOverdueConsoleLocked,
    overdueLocked: states.billingViewOverdueLocked,
    planEnded: states.billingViewPlanEnded,
    trialEnded: states.billingViewTrialEnded,
    vatUnconfirmed: states.billingViewVatUnconfirmed,
    cancelScheduled: states.billingViewCancelScheduled,
    cycleScheduled: states.billingViewCycleScheduled,
    planScheduled: states.billingViewPlanScheduled,
    addOnsScheduled: states.billingViewAddOnsScheduled,
    unavailable: states.billingViewUnavailable,
    changeWaiting: states.billingViewChangeWaiting,
    sepaChangeSettling: states.billingViewSepaChangeSettling,
    changeTakenBack: states.billingViewChangeTakenBack,
  },
  checkout: {
    request: actions.checkoutSessionRequestTeam,
    requestCore: actions.checkoutSessionRequestCore,
    response: actions.checkoutSessionResponseOk,
    consent: actions.checkoutConsentTeam,
  },
  vatStatus: {
    none: actions.vatStatusNone,
    pending: actions.vatStatusPending,
    verified: actions.vatStatusVerified,
    unverified: actions.vatStatusUnverified,
    unavailable: actions.vatStatusUnavailable,
  },
  addOns: {
    previewRequestAdd: actions.addOnsPreviewRequestAdd,
    previewRequestRemove: actions.addOnsPreviewRequestRemove,
    previewAddDe: actions.addOnsPreviewAddDe,
    previewAddReverseCharge: actions.addOnsPreviewAddReverseCharge,
    previewAddOutsideEu: actions.addOnsPreviewAddOutsideEu,
    previewRemove: actions.addOnsPreviewRemove,
    changeRequest: actions.addOnsChangeRequestAdd,
    changeRequestRemove: actions.addOnsChangeRequestRemove,
    applied: actions.addOnsChangeApplied,
    scheduled: actions.addOnsChangeScheduled,
    actionRequired: actions.addOnsChangeActionRequired,
    failed: actions.addOnsChangeFailed,
  },
  ownersRequest: {
    sent: actions.robotsRequestSent,
    alreadySent: actions.robotsRequestAlreadySent,
  },
  plan: {
    previewRequestUpgrade: actions.planPreviewRequestUpgrade,
    previewRequestDowngrade: actions.planPreviewRequestDowngrade,
    previewUpgrade: actions.planPreviewUpgrade,
    previewDowngrade: actions.planPreviewDowngrade,
    previewYearly: actions.planPreviewYearly,
    previewMonthly: actions.planPreviewMonthly,
    previewYearlyToCore: actions.planPreviewYearlyToCore,
    changeRequestUpgrade: actions.planChangeConfirmRequestUpgrade,
    changeRequestDowngrade: actions.planChangeConfirmRequestDowngrade,
    changeRequestMonthly: actions.planChangeConfirmRequestMonthly,
    applied: actions.planChangeApplied,
    scheduled: actions.planChangeScheduled,
    actionRequired: actions.planChangeActionRequired,
    failed: actions.planChangeFailed,
  },
  cancel: {
    previewRequest: actions.cancelPreviewRequestTeam,
    preview: actions.cancelPreviewTeam,
    request: actions.billingCancelRequestTeam,
    response: actions.billingCancelResponseTeam,
    resumeRequest: actions.billingResumeRequestTeam,
    resumeReleasedCancellation: actions.billingResumeReleasedCancellation,
    resumeReleasedSwitch: actions.billingResumeReleasedSwitch,
    resumeReleasedSwitchToCore: actions.billingResumeReleasedSwitchToCore,
    resumeReleasedAddOnsRemoval: actions.billingResumeReleasedAddOnsRemoval,
  },
  discard: {
    discarded: actions.changeDiscarded,
    nothingWaiting: actions.changeNothingWaiting,
  },
  portal: actions.billingPortalResponseOk,
  refusals: {
    belowInUse: actions.billingConflictBelowInUse,
    previewStale: actions.billingConflictPreviewStale,
    oneChangeAtATime: actions.billingConflictOneChangeAtATime,
    openFrom: actions.billingConflictOpenFrom,
    paymentOpen: actions.billingConflictPaymentOpen,
    noCustomer: actions.billingConflictNoCustomer,
    notSold: actions.billingConflictNotSold,
    planLimitRobotsTeam: actions.planLimitRobotsTeam,
    planLimitRobotsCore: actions.planLimitRobotsCore,
    planLimitRobotsSelfServiceMax: actions.planLimitRobotsSelfServiceMax,
    planLimitAppUsersCore: actions.planLimitAppUsersCore,
    planLimitAppsTeam: actions.planLimitAppsTeam,
    planLimitSeatsRemovalScheduled: actions.planLimitSeatsRemovalScheduled,
    planLimitAppsCoreScheduled: actions.planLimitAppsCoreScheduled,
    planLimitRobotsChangeScheduled: actions.planLimitRobotsChangeScheduled,
    stripeUnavailable: actions.stripeUnavailable,
  },
} as const

/** One fixture and the schema it must parse with. */
export interface BillingFixtureCase {
  name: string
  schema: z.ZodType
  value: unknown
}

const group = (prefix: string, schema: z.ZodType, values: Record<string, unknown>): BillingFixtureCase[] =>
  Object.entries(values).map(([name, value]) => ({ name: `${prefix}.${name}`, schema, value }))

const f = billingFixtures

/** Every fixture of `billingFixtures` but the world and the checkout consent, with its schema. */
export const BILLING_FIXTURE_CASES: readonly BillingFixtureCase[] = [
  ...group('orgPlan', orgPlan, f.orgPlan),
  ...group('limits', limitsResponse, f.limits),
  ...group('view', billingView, f.view),
  ...group('checkout', checkoutSessionRequest, { request: f.checkout.request, requestCore: f.checkout.requestCore }),
  { name: 'checkout.response', schema: checkoutSessionResponse, value: f.checkout.response },
  ...group('vatStatus', vatStatusResponse, f.vatStatus),
  ...group('addOns', addOnsPreviewRequest, { previewRequestAdd: f.addOns.previewRequestAdd, previewRequestRemove: f.addOns.previewRequestRemove }),
  ...group('addOns', addOnsPreviewResponse, {
    previewAddDe: f.addOns.previewAddDe, previewAddReverseCharge: f.addOns.previewAddReverseCharge,
    previewAddOutsideEu: f.addOns.previewAddOutsideEu, previewRemove: f.addOns.previewRemove,
  }),
  ...group('addOns', addOnsChangeRequest, { changeRequest: f.addOns.changeRequest, changeRequestRemove: f.addOns.changeRequestRemove }),
  ...group('addOns', addOnsChangeResponse, {
    applied: f.addOns.applied, scheduled: f.addOns.scheduled, actionRequired: f.addOns.actionRequired, failed: f.addOns.failed,
  }),
  ...group('ownersRequest', robotsRequestResponse, f.ownersRequest),
  ...group('plan', planPreviewRequest, { previewRequestUpgrade: f.plan.previewRequestUpgrade, previewRequestDowngrade: f.plan.previewRequestDowngrade }),
  ...group('plan', planPreviewResponse, {
    previewUpgrade: f.plan.previewUpgrade, previewDowngrade: f.plan.previewDowngrade, previewYearly: f.plan.previewYearly, previewMonthly: f.plan.previewMonthly,
    previewYearlyToCore: f.plan.previewYearlyToCore,
  }),
  ...group('plan', planChangeConfirmRequest, {
    changeRequestUpgrade: f.plan.changeRequestUpgrade, changeRequestDowngrade: f.plan.changeRequestDowngrade, changeRequestMonthly: f.plan.changeRequestMonthly,
  }),
  ...group('plan', planChangeConfirmResponse, {
    applied: f.plan.applied, scheduled: f.plan.scheduled, actionRequired: f.plan.actionRequired, failed: f.plan.failed,
  }),
  { name: 'cancel.previewRequest', schema: cancelPreviewRequest, value: f.cancel.previewRequest },
  { name: 'cancel.preview', schema: cancelPreviewResponse, value: f.cancel.preview },
  { name: 'cancel.request', schema: billingCancelRequest, value: f.cancel.request },
  { name: 'cancel.response', schema: billingCancelResponse, value: f.cancel.response },
  { name: 'cancel.resumeRequest', schema: billingResumeRequest, value: f.cancel.resumeRequest },
  ...group('cancel', billingResumeResponse, {
    resumeReleasedCancellation: f.cancel.resumeReleasedCancellation, resumeReleasedSwitch: f.cancel.resumeReleasedSwitch,
    resumeReleasedSwitchToCore: f.cancel.resumeReleasedSwitchToCore, resumeReleasedAddOnsRemoval: f.cancel.resumeReleasedAddOnsRemoval,
  }),
  ...group('discard', changeDiscardResponse, { discarded: f.discard.discarded, nothingWaiting: f.discard.nothingWaiting }),
  { name: 'portal', schema: billingPortalResponse, value: f.portal },
  ...group('refusals', billingConflictDetails, {
    belowInUse: f.refusals.belowInUse, previewStale: f.refusals.previewStale, oneChangeAtATime: f.refusals.oneChangeAtATime, openFrom: f.refusals.openFrom,
    noCustomer: f.refusals.noCustomer, notSold: f.refusals.notSold,
  }),
  ...group('refusals', planLimitDetails, {
    planLimitRobotsTeam: f.refusals.planLimitRobotsTeam, planLimitRobotsCore: f.refusals.planLimitRobotsCore,
    planLimitRobotsSelfServiceMax: f.refusals.planLimitRobotsSelfServiceMax, planLimitAppUsersCore: f.refusals.planLimitAppUsersCore, planLimitAppsTeam: f.refusals.planLimitAppsTeam,
    planLimitSeatsRemovalScheduled: f.refusals.planLimitSeatsRemovalScheduled, planLimitAppsCoreScheduled: f.refusals.planLimitAppsCoreScheduled,
    planLimitRobotsChangeScheduled: f.refusals.planLimitRobotsChangeScheduled,
  }),
  { name: 'refusals.stripeUnavailable', schema: paymentProviderUnavailableDetails, value: f.refusals.stripeUnavailable },
]

export { fixtureDisplay } from './actions.js'
