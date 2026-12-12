// SPDX-License-Identifier: Apache-2.0
/**
 * Billing fixtures (fleetless/fleetless#1355): one for every billing request
 * and answer, and every state the billing page shows, all set in one
 * world (`world.ts`). The cloud's fake Stripe, the console's billing page and
 * their tests start from these instead of writing their own, so a shape
 * change breaks them here first. `BILLING_FIXTURE_CASES` pairs each fixture
 * with the schema it must parse with.
 */
import type { z } from 'zod'
import {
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
  planChangePrepareResponse,
  planPreviewRequest,
  planPreviewResponse,
  robotsChangeRequest,
  robotsChangeResponse,
  robotsPreviewRequest,
  robotsPreviewResponse,
  robotsRequestResponse,
  vatStatusResponse,
} from '../../billing.js'
import { changeDiscardResponse } from '../../billing-change-discard.js'
import { paymentProviderUnavailableDetails, planLimitDetails, robotsAbovePlanMaxDetails } from '../../errors.js'
import { limitsResponse, orgPlan } from '../../plans.js'
import * as actions from './actions.js'
import * as states from './states.js'
import * as world from './world.js'

/** Every billing fixture, by what it is. */
export const billingFixtures = {
  world,
  orgPlan: {
    basic: states.orgPlanBasic,
    plus: states.orgPlanPlus,
    pro: states.orgPlanPro,
    academic: states.orgPlanAcademic,
    academicLocked: states.orgPlanAcademicLocked,
    pastDue: states.orgPlanPastDue,
    locked: states.orgPlanLocked,
    planEnded: states.orgPlanPlanEnded,
    cancelScheduled: states.orgPlanCancelScheduled,
    paidPlansClosed: states.orgPlanPaidPlansClosed,
  },
  limits: {
    basic: states.limitsBasic,
    near80: states.limitsNear80,
    proNear80: states.limitsProNear80,
    plusAppsReached: states.limitsPlusAppsReached,
    reached100: states.limitsReached100,
    robotsAtPlanMax: states.limitsRobotsAtPlanMax,
  },
  view: {
    basic: states.billingViewBasic,
    plus: states.billingViewPlus,
    pro: states.billingViewPro,
    proDeveloper: states.billingViewProDeveloper,
    pastDue: states.billingViewPastDue,
    pastDueDeveloper: states.billingViewPastDueDeveloper,
    locked: states.billingViewLocked,
    planEnded: states.billingViewPlanEnded,
    academicLocked: states.billingViewAcademicLocked,
    vatUnconfirmed: states.billingViewVatUnconfirmed,
    vatUnconfirmedWithinBasic: states.billingViewVatUnconfirmedWithinBasic,
    cancelScheduled: states.billingViewCancelScheduled,
    cycleScheduled: states.billingViewCycleScheduled,
    unavailable: states.billingViewUnavailable,
    changeWaiting: states.billingViewChangeWaiting,
    sepaChangeSettling: states.billingViewSepaChangeSettling,
  },
  checkout: {
    request: actions.checkoutSessionRequestPro,
    response: actions.checkoutSessionResponseOk,
    consent: actions.checkoutConsentPro,
  },
  vatStatus: {
    none: actions.vatStatusNone,
    pending: actions.vatStatusPending,
    verified: actions.vatStatusVerified,
    unverified: actions.vatStatusUnverified,
    unavailable: actions.vatStatusUnavailable,
  },
  robots: {
    previewRequestAdd: actions.robotsPreviewRequestAdd,
    previewRequestRemove: actions.robotsPreviewRequestRemove,
    previewAddDe: actions.robotsPreviewAddDe,
    previewAddReverseCharge: actions.robotsPreviewAddReverseCharge,
    previewAddOutsideEu: actions.robotsPreviewAddOutsideEu,
    previewRemove: actions.robotsPreviewRemove,
    changeRequest: actions.robotsChangeRequestAdd,
    applied: actions.robotsChangeApplied,
    actionRequired: actions.robotsChangeActionRequired,
    failed: actions.robotsChangeFailed,
    requestSent: actions.robotsRequestSent,
    requestAlreadySent: actions.robotsRequestAlreadySent,
  },
  plan: {
    previewRequestUpgrade: actions.planPreviewRequestUpgrade,
    previewRequestDowngrade: actions.planPreviewRequestDowngrade,
    previewUpgrade: actions.planPreviewUpgrade,
    previewDowngrade: actions.planPreviewDowngrade,
    previewYearly: actions.planPreviewYearly,
    previewMonthly: actions.planPreviewMonthly,
    changeRequestUpgrade: actions.planChangeConfirmRequestUpgrade,
    changeRequestMonthly: actions.planChangeConfirmRequestMonthly,
    applied: actions.planChangeApplied,
    scheduled: actions.planChangeScheduled,
    actionRequired: actions.planChangeActionRequired,
    failed: actions.planChangeFailed,
    prepareKeepBasic: actions.planChangePrepareKeepBasic,
  },
  cancel: {
    previewRequest: actions.cancelPreviewRequestPro,
    previewRequestWithinBasic: actions.cancelPreviewRequestWithinBasic,
    preview: actions.cancelPreviewPro,
    previewWithinBasic: actions.cancelPreviewWithinBasic,
    request: actions.billingCancelRequestPro,
    response: actions.billingCancelResponsePro,
    resumeRequest: actions.billingResumeRequestPro,
    resumeReleasedCancellation: actions.billingResumeReleasedCancellation,
    resumeReleasedSwitch: actions.billingResumeReleasedSwitch,
  },
  discard: {
    discarded: actions.changeDiscarded,
    nothingWaiting: actions.changeNothingWaiting,
  },
  portal: actions.billingPortalResponseOk,
  refusals: {
    belowRobotsInUse: actions.billingConflictBelowRobotsInUse,
    previewStale: actions.billingConflictPreviewStale,
    oneChangeAtATime: actions.billingConflictOneChangeAtATime,
    noCustomer: actions.billingConflictNoCustomer,
    robotsAbovePlanMax: actions.robotsAbovePlanMax,
    planLimitRobots: actions.planLimitRobots,
    planLimitAppUsersPlus: actions.planLimitAppUsersPlus,
    planLimitSeatsPro: actions.planLimitSeatsPro,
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
  { name: 'checkout.request', schema: checkoutSessionRequest, value: f.checkout.request },
  { name: 'checkout.response', schema: checkoutSessionResponse, value: f.checkout.response },
  ...group('vatStatus', vatStatusResponse, f.vatStatus),
  ...group('robots', robotsPreviewRequest, { previewRequestAdd: f.robots.previewRequestAdd, previewRequestRemove: f.robots.previewRequestRemove }),
  ...group('robots', robotsPreviewResponse, {
    previewAddDe: f.robots.previewAddDe, previewAddReverseCharge: f.robots.previewAddReverseCharge,
    previewAddOutsideEu: f.robots.previewAddOutsideEu, previewRemove: f.robots.previewRemove,
  }),
  { name: 'robots.changeRequest', schema: robotsChangeRequest, value: f.robots.changeRequest },
  ...group('robots', robotsChangeResponse, { applied: f.robots.applied, actionRequired: f.robots.actionRequired, failed: f.robots.failed }),
  ...group('robots', robotsRequestResponse, { requestSent: f.robots.requestSent, requestAlreadySent: f.robots.requestAlreadySent }),
  ...group('plan', planPreviewRequest, { previewRequestUpgrade: f.plan.previewRequestUpgrade, previewRequestDowngrade: f.plan.previewRequestDowngrade }),
  ...group('plan', planPreviewResponse, {
    previewUpgrade: f.plan.previewUpgrade, previewDowngrade: f.plan.previewDowngrade, previewYearly: f.plan.previewYearly, previewMonthly: f.plan.previewMonthly,
  }),
  ...group('plan', planChangeConfirmRequest, { changeRequestUpgrade: f.plan.changeRequestUpgrade, changeRequestMonthly: f.plan.changeRequestMonthly }),
  ...group('plan', planChangeConfirmResponse, {
    applied: f.plan.applied, scheduled: f.plan.scheduled, actionRequired: f.plan.actionRequired, failed: f.plan.failed,
  }),
  { name: 'plan.prepareKeepBasic', schema: planChangePrepareResponse, value: f.plan.prepareKeepBasic },
  ...group('cancel', cancelPreviewRequest, { previewRequest: f.cancel.previewRequest, previewRequestWithinBasic: f.cancel.previewRequestWithinBasic }),
  ...group('cancel', cancelPreviewResponse, { preview: f.cancel.preview, previewWithinBasic: f.cancel.previewWithinBasic }),
  { name: 'cancel.request', schema: billingCancelRequest, value: f.cancel.request },
  { name: 'cancel.response', schema: billingCancelResponse, value: f.cancel.response },
  { name: 'cancel.resumeRequest', schema: billingResumeRequest, value: f.cancel.resumeRequest },
  ...group('cancel', billingResumeResponse, {
    resumeReleasedCancellation: f.cancel.resumeReleasedCancellation, resumeReleasedSwitch: f.cancel.resumeReleasedSwitch,
  }),
  ...group('discard', changeDiscardResponse, { discarded: f.discard.discarded, nothingWaiting: f.discard.nothingWaiting }),
  { name: 'portal', schema: billingPortalResponse, value: f.portal },
  ...group('refusals', billingConflictDetails, {
    belowRobotsInUse: f.refusals.belowRobotsInUse, previewStale: f.refusals.previewStale, oneChangeAtATime: f.refusals.oneChangeAtATime,
    noCustomer: f.refusals.noCustomer,
  }),
  { name: 'refusals.robotsAbovePlanMax', schema: robotsAbovePlanMaxDetails, value: f.refusals.robotsAbovePlanMax },
  ...group('refusals', planLimitDetails, {
    planLimitRobots: f.refusals.planLimitRobots, planLimitAppUsersPlus: f.refusals.planLimitAppUsersPlus, planLimitSeatsPro: f.refusals.planLimitSeatsPro,
  }),
  { name: 'refusals.stripeUnavailable', schema: paymentProviderUnavailableDetails, value: f.refusals.stripeUnavailable },
]

export { fixtureDisplay } from './actions.js'
