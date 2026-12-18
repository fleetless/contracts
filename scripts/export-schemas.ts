// SPDX-License-Identifier: Apache-2.0
import {
  legalOfferListQuery, legalOfferSummary, legalOfferListResponse, legalOfferDisplayRequest, legalOfferDecisionRequest,
  legalOfferDecisionLookupQuery, legalOfferDecisionSnapshot, legalOfferDisplayResponse, legalOfferDecisionResult, legalOfferConflictDetails,
} from '../src/legal-offers.js'
import {
  journalV2ActivationCheckpointBody, journalV2ActivationCheckpoint,
  journalGenerationCheckpointBody, journalGenerationCheckpoint,
  journalFinalSealBody, journalFinalSeal,
} from '../src/journal-seals.js'
import { journalIntentV2Body, journalIntentV2 } from '../src/journal-intents.js'
import { changeDiscardResponse } from '../src/billing-change-discard.js'
import { capabilityLimits, edition, featureCapability, featureOffReason, featureWayOut, orgCapabilities } from '../src/capabilities.js'
import { addInstallationAdministratorRequest, installationAccount, installationAccountsResponse, installationAdministrator, installationAdministratorsResponse, installationModule, installationModulesResponse, installationProofOptionsResponse, installationProofRequest, installationRole, installationSession, installationSessionOptionsResponse, openInstallationSessionRequest, openInstallationSessionResponse, passkeyAssertionRequired, passkeyEnrolmentProof } from '../src/installation.js'
import { approveRegistrationRequestRequest, approveRegistrationRequestResponse, approvedRegistrationUser, instanceCounters, instanceMode, instanceResponse, instanceTier, instanceUsage, putInstanceRegistrationRequest, registrationRequest, registrationRequestListResponse, registrationRequestState } from '../src/instance.js'; import { instanceId, licenceAreaResponse, licenceFileView, licenceRefusedError, uploadLicenceRequest, uploadLicenceResponse } from '../src/installation-licence.js'; import { installationTelemetryResponse, telemetryDayOutOfRangeDetails, telemetryFailure, telemetryIntakeResponse, telemetryReport } from '../src/telemetry.js'
import { licenceBaseClaims, licenceClaims, licenceExtensionClaims, licenceFileHeader, licenceFileText, licenceRefusalReason, licenceRefusedDetails, licenceTier } from '../src/licence.js'
import { adaptivePricingResponse } from '../src/billing-adaptive-pricing.js'
import { journalMirrorAttempt, journalExportItem, journalMixedExport, journalEvidenceRef, journalAccessProof, journalReplayReceiptBody, journalReplayReceipt } from '../src/journal-restore.js'
import { journalManifestScope, journalManifestRow, journalManifestEntry, journalManifestBatch, journalDeletionManifest, journalManifestIntentProjection, journalManifestBinding } from '../src/journal-manifests.js'
/**
 * Exports every wire schema as JSON Schema into artifacts/schema/.
 *
 * They exist so a consumer that is not TypeScript can validate the wire
 * without running a TypeScript build — the robot-side bridge's own test
 * harness checks its frames against vendored copies of these files with
 * Python's `jsonschema`. A test guards that the committed artifacts match a
 * fresh export, so the artifacts can never silently go stale.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import {
  journalFirstCheckpointBody, journalFirstCheckpoint,
  journalRegistryTransitionBody, journalRegistryTransition,
  journalRegistryActivationReceiptBody, journalRegistryActivationReceipt,
} from '../src/journal-controls.js'
import { ROUTES, ROUTE_SECTIONS, type RouteEntry } from '../src/routes.js'
import {
  bridgeHello,
  cloudHelloOk,
  cloudHelloError,
  cloudPing,
  bridgePong,
  bridgeLinkMode,
  bridgeFailsafeWatchdog,
  datapointFrame,
  bridgeDatapointDropped,
  bridgeState,
  cloudConfig,
  bridgeConfigApplied,
  cloudIntrospectRequest,
  bridgeIntrospect,
  cloudTypeRequest,
  bridgeTypeDefinitions,
} from '../src/protocol.js'
import {
  snapshotHeader,
  cloudCameraStart,
  cloudCameraStop,
  bridgeCameraState,
} from '../src/protocol.js'
import {
  PROTOCOL_VERSION,
  PROTOCOL_VERSIONS,
  PROTOCOL_SUNSET_DAYS,
  LATEST_BRIDGE_VERSION,
  CLOSE_ROBOT_DELETED,
  CLOSE_TOKEN_ROTATED,
  JOB_HEARTBEAT_INTERVAL_MS,
  JOB_HEARTBEAT_TIMEOUT_MS,
  JOB_OFFLINE_GRACE_MS,
  BRIDGE_FRAME_MAX_BYTES,
} from '../src/protocol.js'
import { applyError } from '../src/common.js'
import { MCP_APP_PATHS } from '../src/mcp.js'
import {
  cameraListResponse,
  liveSessionResponse,
  snapshotMetaResponse,
} from '../src/rest.js'
import { robotConfigDoc, datapointConfig, validationIssue, configState, cameraSource, LOW_BANDWIDTH_DEFAULTS, LIVE_DEFAULTS, LIVE_BOUNDS, ROBOT_DATAPOINT_FIELDS } from '../src/config.js'
import { AUDIT_RETENTION_DAYS } from '../src/audit.js'
import { introspectionQuery, introspectionSummaryQuery, rosGraph, typeDefinition, typesQuery } from '../src/introspection.js'
import {
  robot,
  createRobotRequest,
  createRobotResponse,
  exposureCounts,
  robotListItem,
  robotListResponse,
  datapointValue,
  robotDetailResponse,
  configDraftResponse,
  publishConfigResponse,
  introspectionResponse,
  datapointListResponse,
} from '../src/rest.js'
import {
  clientAuth,
  authOk,
  authError,
  clientSubscribe,
  clientUnsubscribe,
  subscribeError,
  datapointEvent,
  resourceHealthEvent,
  orgEvent,
  orgEventSubscribe,
  orgEventUnsubscribe,
  orgEventReplay,
  orgEventDropped,
  collectionSubscribe,
  collectionSubscribed,
  collectionUnsubscribe,
  collectionEvent,
  collectionSubscribeError,
  collectionsSchemaPublished,
} from '../src/realtime.js'
import { apiError } from '../src/errors.js'
import { controllerRegisterWrite, controllerRegisterOrgResponse } from '../src/controller-register.js'
import { legalDocumentReference, legalTextReferences } from '../src/legal.js'
import { collectionsDocument } from '../src/collections.js'
import { roleCollectionRights } from '../src/collections-rights.js'
import {
  collectionActor,
  collectionRecord,
  collectionFilter,
  collectionRecordListQuery,
  collectionRecordGetQuery,
  collectionRecordListResponse,
  collectionRecordWrite,
  collectionRevision,
  collectionRecordHistoryQuery,
  collectionRecordHistoryResponse,
  collectionRecordRestoreRequest,
  collectionSummary,
  collectionListResponse,
  collectionDefinitionsResponse,
} from '../src/collections-records.js'
import { collectionsIssue } from '../src/collections-issues.js'
import {
  collectionsEffect,
  collectionsAccessChange,
  collectionsSchemaPreview,
  collectionsDraftResponse,
  putCollectionsDraftRequest,
  collectionsPublishRequest,
  collectionsPublishResponse,
  collectionsVersionSummary,
  collectionsVersionsResponse,
  collectionsVersionResponse,
  collectionsRestorePreview,
  collectionsRestorePreviewQuery,
  collectionsRestoreRequest,
  collectionsRestoreResponse,
  collectionsPurgeRequest,
  collectionsPurgePreview,
  collectionsPurgeResponse,
} from '../src/collections-schema.js'
import {
  collectionImportRequest,
  collectionImportPreview,
  collectionImportResult,
  collectionExportQuery,
} from '../src/collections-transfer.js'
import { legalAcceptanceListQuery, legalAcceptanceVersionRow, legalAcceptanceListResponse } from '../src/legal-acceptances.js'
import {
  org,
  sessionTokens,
  waitlistRequest,
  fleetlessUser,
  fleetlessUserListResponse,
  createTeamInviteRequest,
  teamInvite,
  pendingTeamInvite,
  pendingTeamInviteListResponse,
  acceptTeamInviteRequest,
  patchFleetlessUserRequest,
  tierChangeRequest,
  authMeResponse,
  patchOrgRequest,
  patchAuthMeRequest,
} from '../src/identity.js'
import { patchOrgResponse } from '../src/identity.js'
import {
  app,
  createAppRequest,
  serverKey,
  createServerKeyResponse,
} from '../src/apps.js'
import { appListResponse, appDeletionSummary, serverKeyListResponse } from '../src/apps.js'
import { feedbackRequest, feedbackResponse } from '../src/feedback.js'
import {
  clientLoginRequest,
  clientRefreshRequest,
  clientLogoutRequest,
  clientRegisterRequest,
  clientVerifyEmailRequest,
  clientResendVerificationRequest,
  clientPasswordResetRequest,
  clientPasswordResetConfirmRequest,
  clientAcceptInvitationRequest,
  clientProviderListQuery,
  clientProviderListResponse,
  clientOidcStartQuery,
  clientOidcCallbackQuery,
  clientOidcExchangeRequest,
  clientMcpInteraction,
  clientMcpInteractionDecisionResponse,
  mcpConsentGrant,
  mcpConsentGrantListResponse,
  clientIdentity,
  clientLoginCodeRequest,
  clientLoginCodeVerifyRequest,
  twoFactorChallenge,
  clientSignInResult,
  clientTwoFactorVerifyRequest,
  clientTwoFactorSetupRequest,
  clientTwoFactorSetupConfirmRequest,
  clientTwoFactorSetupConfirmResponse,
  clientTwoFactorDisableRequest,
} from '../src/client-auth.js'
import { clientRobotListItem, clientRobotListResponse } from '../src/client-robots.js'
import {
  appUser,
  appUserListResponse,
  createAppUserRequest,
  patchAppUserRequest,
  createAppInvitationRequest,
  appInvitation,
  appInvitationListResponse,
  appOidcProvider,
  appOidcProviderListResponse,
  createAppOidcProviderRequest,
  patchAppOidcProviderRequest,
  appAuthConfig,
  appSignInMethods,
  appHostedPages,
  putAppAuthRegistrationRequest,
  putAppAuthSignInRequest,
  putAppAuthUrlsRequest,
  putAppAuthMcpRequest,
  putAppAuthLookRequest,
  appMailTemplate,
  appMailTemplateListResponse,
  putAppMailTemplateRequest,
  mailTemplatePreviewRequest,
  mailTemplatePreviewResponse,
  mailTemplateProblemDetails,
  mailOutcome,
} from '../src/app-users.js'
import { auditActor, auditEvent, auditListResponse, auditQuery } from '../src/audit.js'
import {
  datapointAlertRow,
  alertListResponse,
  orgFiringAlertsResponse,
  datapointDisplay,
  putDatapointDisplayRequest,
} from '../src/alerts.js'
import { orgAlertsQuery } from '../src/alerts.js'
import { job, jobEvent } from '../src/jobs.js'
import { jobActor, jobRun, jobRunQuery, jobRunListResponse, jobRunSummaryQuery, jobRunSummary } from '../src/jobs.js'
import { actionConfig, serviceConfig, publisherConfig, parameterSpec } from '../src/config.js'
import {
  clientInvoke,
  clientCancel,
  clientPublish,
  commandResult,
  errorFrame,
} from '../src/realtime.js'
import {
  cloudInvoke,
  cloudCancel,
  bridgeCancelResult,
  cloudPublish,
  bridgeJobUpdate,
  bridgeJobLost,
  cloudJobQuery,
  bridgeJobStatus,
  bridgeAssetsAvailable,
  cloudAssetRequest,
  bridgeAssetProgress,
} from '../src/protocol.js'
import { asset, assetKind, assetListResponse, assetSyncStatus, URDF_ASSET_NAME } from '../src/assets.js'
import { missingAssetQuery } from '../src/assets.js'
import { mcpRobotDatasheet } from '../src/mcp.js'
import { ASSET_FILE_MAX_BYTES, ROBOT_ASSET_STORE_BYTES } from '../src/assets.js'
import { ASSET_UPLOAD_HEADERS, SNAPSHOT_HEADERS } from '../src/rest.js'
import { invokeRequest, invokeResponse, publishRequest, jobResponse, exposureListResponse } from '../src/rest.js'
import { invokeOrServiceResponse, historyResponse } from '../src/rest.js'
import { latencyBucket, robotLatencySeries, orgLatencyQuery, orgLatencyResponse } from '../src/rest.js'
import { orgUsageQuery, orgUsageResponse } from '../src/rest.js'
import { orgHealthQuery, patchRobotResponse, robotDeleteQuery, serviceCallResponse } from '../src/rest.js'
import { patchRobotOverviewSettingsRequest, patchRobotRequest, renameSlugRequest, robotOverviewSettings, renameSlugResponse, slugUsageResponse } from '../src/rest.js'
import { configValidateResponse } from '../src/rest.js'
import { createDeployTokenRequest, createDeployTokenResponse, deployToken, deployTokenLimitDetails, deployTokenListResponse, updateDeployTokenRequest } from '../src/deploy-tokens.js'
import { assetSyncRequest, assetSyncResponse, assetsClearResponse, urdfCompleteness } from '../src/assets.js'
import { updateAppRequest } from '../src/apps.js'
import {
  appLock,
  appAccess,
  accessWarning,
  appAccessResponse,
  effectiveRightsQuery,
  effectiveCapability,
  effectiveRobotRights,
  effectiveRightsResponse,
} from '../src/apps.js'
import {
  cancelRejectedDetails,
  confirmationRequiredDetails,
  invalidCodeDetails,
  parameterInvalidDetails,
  parameterViolation,
  recordChangedDetails,
  recordReferencedDetails,
  referenceInvalidDetails,
  requiredMissingDetails,
  roleCycleDetails,
} from '../src/errors.js'
import {
  referencePlace,
  orgRole,
  danglingReference,
  orgRoleListResponse,
  createOrgRoleRequest,
  patchOrgRoleRequest,
  roleRenamePreview,
  roleDefaultsResponse,
  putRoleDefaultsRequest,
} from '../src/org-roles.js'
import {
  passwordChangeRequest,
  refreshRequest,
  twoFactorSetupResponse,
  webauthnOptionsResponse,
  developerPasskey,
  developerTwoFactor,
  createPasskeyRequest,
  createPasskeyResponse,
  renamePasskeyRequest,
  totpConfirmRequest,
  totpConfirmResponse,
  recoveryCodesResponse,
} from '../src/identity.js'
import { busyDetails, jobState } from '../src/jobs.js'
import {
  authorizationServerMetadata,
  dynamicClientRegistrationRequest,
  dynamicClientRegistrationResponse,
  oauthRedirectResponse,
  oauthTokenRequest,
  oauthTokenResponse,
  protectedResourceMetadata,
} from '../src/oauth.js'
import { oauthAuthorizeQuery } from '../src/oauth.js'
import { supportSessionInfo, supportTokenRequest, supportTokenResponse, supportRenewFailRequest, supportRenewFailRefusal } from '../src/support.js'
import {
  cameraDescriptor,
  cancelRequest,
  recoverHeldJobRequest,
  recoverHeldJobResponse,
  configVersionResponse,
  configVersionsResponse,
  fetchTypesRequest,
  fetchTypesResponse,
  introspectionSummaryResponse,
  jointStatePutRequest,
  jointStatePutResponse,
  putConfigDraftRequest,
  rateLimitDetails,
  robotTokenRotateResponse,
  releaseLiveQuery,
  robotJobsResponse,
  typesResponse,
  typeNamesResponse,
  typesListResponse,
} from '../src/rest.js'
import {
  historyQuery,
  historySamplesResponse,
  historyBucketsResponse,
  orgQuotas,
  orgQuotaUsage,
  orgQuotaUsageCounts,
  robotDeletionSummary,
  resourceHealthState,
  resourceHealthListResponse,
} from '../src/rest.js'
import {
  planId,
  paidPlanId,
  planRobots,
  billingCycle,
  planLimits,
  planFeatures,
  planPrices,
  planCatalogueEntry,
  limitWayOut,
  meteredLimitKey,
  limitMeter,
  limitsResponse,
  planCurrency,
  orgPlanUsage,
  billingStatus,
  planChangeKeep,
  planChangeReason,
  pendingPlanChange,
  orgLockReason,
  orgLock,
  orgPlan,
  planChangeRequest,
  planChangePrepareRequest,
  planChangeDecisionLookupQuery,
  planChangeDecisionStatusResponse,
  planOverrides,
  adminPlanChangeRequest,
} from '../src/plans.js'
import {
  planLimitDetails,
  assetPlanLimitDetails,
  planRequiredDetails,
  orgLockedDetails,
  fileTooLargeDetails,
  paymentProviderUnavailableDetails,
  robotsAbovePlanMaxDetails,
  cameraOfflineDetails,
} from '../src/errors.js'
import {
  purchaseOperationKey,
  confirmationProof,
  vatTreatment,
  vatIdStatus,
  taxLine,
  billingAmounts,
  billingPreviewLine,
  billingDue,
  c4Action,
  c4Values,
  c4CheckoutValues,
  c4DeclarationShape,
  c4Display,
  stripePublishableKey,
  checkoutSessionRequest,
  checkoutSessionResponse,
  vatStatusResponse,
  robotsPreviewRequest,
  robotsPreviewResponse,
  robotsChangeRequest,
  robotsChangeResponse,
  planPreviewRequest,
  planTurnsOff,
  planPreviewResponse,
  planChangeConfirmRequest,
  planChangeConfirmResponse,
  cancelPreviewRequest,
  cancelPreviewResponse,
  billingCancelRequest,
  billingCancelResponse,
  planChangePrepareResponse,
  billingResumeRequest,
  scheduledChange,
  billingResumeResponse,
  billingPortalResponse,
  robotsRequestResponse,
  invoiceStatus,
  invoiceReason,
  billingInvoice,
  cardExpiry,
  billedTo,
  billingBanner,
  billingView,
  billingConflictRule,
  billingConflictDetails,
} from '../src/billing.js'

export const exportedSchemas = {
  'journal-manifest-scope': journalManifestScope,
  'journal-manifest-row': journalManifestRow,
  'journal-manifest-entry': journalManifestEntry,
  'journal-manifest-batch': journalManifestBatch,
  'journal-deletion-manifest': journalDeletionManifest,
  'journal-manifest-intent-projection': journalManifestIntentProjection,
  'journal-manifest-binding': journalManifestBinding,
  'journal-mirror-attempt': journalMirrorAttempt,
  'journal-export-item': journalExportItem,
  'journal-mixed-export': journalMixedExport,
  'journal-evidence-ref': journalEvidenceRef,
  'journal-access-proof': journalAccessProof,
  'journal-replay-receipt-body': journalReplayReceiptBody,
  'journal-replay-receipt': journalReplayReceipt,
  'journal-intent-v2-body': journalIntentV2Body,
  'journal-v2-activation-checkpoint-body': journalV2ActivationCheckpointBody,
  'journal-v2-activation-checkpoint': journalV2ActivationCheckpoint,
  'journal-generation-checkpoint-body': journalGenerationCheckpointBody,
  'journal-generation-checkpoint': journalGenerationCheckpoint,
  'journal-final-seal-body': journalFinalSealBody,
  'journal-final-seal': journalFinalSeal,
  'journal-intent-v2': journalIntentV2,
  'journal-first-checkpoint-body': journalFirstCheckpointBody,
  'journal-first-checkpoint': journalFirstCheckpoint,
  'journal-registry-transition-body': journalRegistryTransitionBody,
  'journal-registry-transition': journalRegistryTransition,
  'journal-registry-activation-receipt-body': journalRegistryActivationReceiptBody,
  'journal-registry-activation-receipt': journalRegistryActivationReceipt,
  'controller-register-write': controllerRegisterWrite,
  'controller-register-org-response': controllerRegisterOrgResponse,
  // The MCP server's datasheet. REST-only shapes: the bridge has no
  // MCP surface at all, so these are here for the same reason the other REST
  // responses are — "every wire schema", one map, no second place to look.
  // They replaced an earlier `mcp-tool-preview` pair when the per-slug tool
  // preview gave way to a fixed catalog.
  'mcp-robot-datasheet': mcpRobotDatasheet,
  // Assets. The three bridge<->cloud frames belong here for the reason
  // stated below: the bridge validates against these files, so a frame absent
  // from this map is a frame it cannot check. The bytes themselves never ride
  // the socket — these describe the conversation, not the payload.
  'bridge-assets-available': bridgeAssetsAvailable,
  'cloud-asset-request': cloudAssetRequest,
  'bridge-asset-progress': bridgeAssetProgress,
  asset: asset,
  'asset-list-response': assetListResponse,
  'asset-sync-status': assetSyncStatus,
  // Cameras. Every bridge<->cloud frame is validated against its
  // generated schema in both directions, so a frame missing from this map is
  // a frame the bridge cannot check.
  'snapshot-header': snapshotHeader,
  'cloud-camera-start': cloudCameraStart,
  'cloud-camera-stop': cloudCameraStop,
  'bridge-camera-state': bridgeCameraState,
  'camera-list-response': cameraListResponse,
  'live-session-response': liveSessionResponse,
  'snapshot-meta-response': snapshotMetaResponse,
  // Retention, history, quotas, camera sources.
  'camera-source': cameraSource,
  'history-query': historyQuery,
  'history-samples-response': historySamplesResponse,
  'history-buckets-response': historyBucketsResponse,
  'org-quotas': orgQuotas,
  'org-quota-usage': orgQuotaUsage,
  'org-quota-usage-counts': orgQuotaUsageCounts,
  // Deletion and the resource-health channel.
  'robot-deletion-summary': robotDeletionSummary,
  'app-deletion-summary': appDeletionSummary,
  'resource-health-state': resourceHealthState,
  'resource-health-list-response': resourceHealthListResponse,
  'resource-health-event': resourceHealthEvent,
  'bridge-hello': bridgeHello,
  'cloud-hello-ok': cloudHelloOk,
  'cloud-hello-error': cloudHelloError,
  'cloud-ping': cloudPing,
  'bridge-pong': bridgePong,
  'bridge-link-mode': bridgeLinkMode,
  'bridge-failsafe-watchdog': bridgeFailsafeWatchdog,
  'datapoint-frame': datapointFrame,
  'bridge-datapoint-dropped': bridgeDatapointDropped,
  'bridge-state': bridgeState,
  'cloud-config': cloudConfig,
  'bridge-config-applied': bridgeConfigApplied,
  // Registered on its own, unlike `parameterViolation` (embedded once, in
  // `apiError`'s array field, and not registered): `applyError` is embedded
  // in TWO schemas now — here, and in `configState.applied_errors` — the
  // same "reused, so registered" precedent `validationIssue` already sets.
  'apply-error': applyError,
  'cloud-introspect-request': cloudIntrospectRequest,
  'bridge-introspect': bridgeIntrospect,
  'cloud-type-request': cloudTypeRequest,
  'bridge-type-definitions': bridgeTypeDefinitions,
  'robot-config-doc': robotConfigDoc,
  'datapoint-config': datapointConfig,
  'validation-issue': validationIssue,
  'config-state': configState,
  'ros-graph': rosGraph,
  'type-definition': typeDefinition,
  robot: robot,
  'create-robot-request': createRobotRequest,
  'create-robot-response': createRobotResponse,
  'exposure-counts': exposureCounts,
  'robot-list-item': robotListItem,
  'robot-list-response': robotListResponse,
  'datapoint-value': datapointValue,
  'robot-detail-response': robotDetailResponse,
  'config-draft-response': configDraftResponse,
  'publish-config-response': publishConfigResponse,
  'introspection-response': introspectionResponse,
  'datapoint-list-response': datapointListResponse,
  'collections-document': collectionsDocument,
  'collection-actor': collectionActor,
  'collection-record': collectionRecord,
  'collection-filter': collectionFilter,
  'collection-record-list-query': collectionRecordListQuery,
  'collection-record-get-query': collectionRecordGetQuery,
  'collection-record-list-response': collectionRecordListResponse,
  'collection-record-write': collectionRecordWrite,
  'collection-revision': collectionRevision,
  'collection-record-history-query': collectionRecordHistoryQuery,
  'collection-record-history-response': collectionRecordHistoryResponse,
  'collection-record-restore-request': collectionRecordRestoreRequest,
  'collection-summary': collectionSummary,
  'collection-list-response': collectionListResponse,
  'collection-definitions-response': collectionDefinitionsResponse,
  'role-collection-rights': roleCollectionRights, // embedded in effective-rights-response
  'collections-issue': collectionsIssue,
  'collections-effect': collectionsEffect,
  'collections-access-change': collectionsAccessChange,
  'collections-schema-preview': collectionsSchemaPreview,
  'collections-draft-response': collectionsDraftResponse,
  'put-collections-draft-request': putCollectionsDraftRequest,
  'collections-publish-request': collectionsPublishRequest,
  'collections-publish-response': collectionsPublishResponse,
  'collections-version-summary': collectionsVersionSummary,
  'collections-versions-response': collectionsVersionsResponse,
  'collections-version-response': collectionsVersionResponse,
  'collections-restore-preview': collectionsRestorePreview,
  'collections-restore-preview-query': collectionsRestorePreviewQuery,
  'collections-restore-request': collectionsRestoreRequest,
  'collections-restore-response': collectionsRestoreResponse,
  'collections-purge-request': collectionsPurgeRequest,
  'collections-purge-preview': collectionsPurgePreview,
  'collections-purge-response': collectionsPurgeResponse,
  'collection-import-request': collectionImportRequest,
  'collection-import-preview': collectionImportPreview,
  'collection-import-result': collectionImportResult,
  'collection-export-query': collectionExportQuery,
  'client-auth': clientAuth,
  'auth-ok': authOk,
  'auth-error': authError,
  'client-subscribe': clientSubscribe,
  'client-unsubscribe': clientUnsubscribe,
  'subscribe-error': subscribeError,
  'datapoint-event': datapointEvent,
  'org-event': orgEvent,
  'org-event-subscribe': orgEventSubscribe,
  'org-event-unsubscribe': orgEventUnsubscribe,
  'org-event-replay': orgEventReplay,
  'org-event-dropped': orgEventDropped,
  'collection-subscribe': collectionSubscribe,
  'collection-subscribed': collectionSubscribed,
  'collection-unsubscribe': collectionUnsubscribe,
  'collection-event': collectionEvent,
  'collection-subscribe-error': collectionSubscribeError,
  'collections-schema-published': collectionsSchemaPublished,
  'api-error': apiError,
  org: org,
  'auth-me-response': authMeResponse,
  'patch-org-request': patchOrgRequest,
  'patch-auth-me-request': patchAuthMeRequest,
  'session-tokens': sessionTokens,
  'waitlist-request': waitlistRequest,
  'legal-document-reference': legalDocumentReference,
  'legal-text-references': legalTextReferences,
  'legal-acceptance-list-query': legalAcceptanceListQuery,
  'legal-offer-list-query': legalOfferListQuery,
  'legal-offer-summary': legalOfferSummary,
  'legal-offer-list-response': legalOfferListResponse,
  'legal-offer-display-request': legalOfferDisplayRequest,
  'legal-offer-decision-request': legalOfferDecisionRequest,
  'legal-offer-decision-lookup-query': legalOfferDecisionLookupQuery,
  'legal-offer-decision-snapshot': legalOfferDecisionSnapshot,
  'legal-offer-display-response': legalOfferDisplayResponse,
  'legal-offer-decision-result': legalOfferDecisionResult,
  'legal-offer-conflict-details': legalOfferConflictDetails,
  'legal-acceptance-version-row': legalAcceptanceVersionRow,
  'legal-acceptance-list-response': legalAcceptanceListResponse,
  // 2026-09-05 — the two identity spaces.
  'fleetless-user': fleetlessUser,
  'fleetless-user-list-response': fleetlessUserListResponse,
  'create-team-invite-request': createTeamInviteRequest,
  'team-invite': teamInvite,
  'pending-team-invite': pendingTeamInvite,
  'pending-team-invite-list-response': pendingTeamInviteListResponse,
  'accept-team-invite-request': acceptTeamInviteRequest,
  'patch-fleetless-user-request': patchFleetlessUserRequest,
  'tier-change-request': tierChangeRequest,
  // The per-app identity space. `providerSlug`, `allowedOrigin`, `emailDomain`
  // and the `appUrlTemplate` results are **not** registered on their own: each
  // is a string rule that only ever appears as a field of one of the objects
  // below, the `idpClaimMapping` precedent for a shape with no life of its own.
  'app-user': appUser,
  'app-user-list-response': appUserListResponse,
  'create-app-user-request': createAppUserRequest,
  'patch-app-user-request': patchAppUserRequest,
  'create-app-invitation-request': createAppInvitationRequest,
  'app-invitation': appInvitation,
  'app-invitation-list-response': appInvitationListResponse,
  'app-oidc-provider': appOidcProvider,
  'app-oidc-provider-list-response': appOidcProviderListResponse,
  'create-app-oidc-provider-request': createAppOidcProviderRequest,
  'patch-app-oidc-provider-request': patchAppOidcProviderRequest,
  'app-auth-config': appAuthConfig,
  'app-sign-in-methods': appSignInMethods,
  'app-hosted-pages': appHostedPages,
  'put-app-auth-registration-request': putAppAuthRegistrationRequest,
  'put-app-auth-sign-in-request': putAppAuthSignInRequest,
  'put-app-auth-urls-request': putAppAuthUrlsRequest,
  'put-app-auth-mcp-request': putAppAuthMcpRequest,
  'put-app-auth-look-request': putAppAuthLookRequest,
  'app-mail-template': appMailTemplate,
  'app-mail-template-list-response': appMailTemplateListResponse,
  'put-app-mail-template-request': putAppMailTemplateRequest,
  'mail-template-preview-request': mailTemplatePreviewRequest,
  'mail-template-preview-response': mailTemplatePreviewResponse,
  'mail-template-problem-details': mailTemplateProblemDetails,
  'mail-outcome': mailOutcome,
  app: app,
  'create-app-request': createAppRequest,
  'server-key': serverKey,
  'create-server-key-response': createServerKeyResponse,
  'client-login-request': clientLoginRequest,
  'client-refresh-request': clientRefreshRequest,
  'client-logout-request': clientLogoutRequest,
  'client-register-request': clientRegisterRequest,
  'client-verify-email-request': clientVerifyEmailRequest,
  'client-resend-verification-request': clientResendVerificationRequest,
  'client-password-reset-request': clientPasswordResetRequest,
  'client-password-reset-confirm-request': clientPasswordResetConfirmRequest,
  'client-accept-invitation-request': clientAcceptInvitationRequest,
  'client-provider-list-query': clientProviderListQuery, // GET /api/client/providers
  'client-provider-list-response': clientProviderListResponse,
  'client-oidc-start-query': clientOidcStartQuery, // GET /api/client/oidc/:slug/start
  'client-oidc-callback-query': clientOidcCallbackQuery, // GET /api/client/oidc/callback — the IdP's wire
  'client-oidc-exchange-request': clientOidcExchangeRequest,
  'client-mcp-interaction': clientMcpInteraction,
  'client-mcp-interaction-decision-response': clientMcpInteractionDecisionResponse,
  // The consent MEMORY, as both withdrawal doors list it — the developer's
  // `GET /api/apps/:id/users/:userId/mcp-grants` and the app user's own
  // `GET /api/client/mcp/grants` answer the same shape, which is one schema
  // under one name rather than two that would drift.
  'mcp-consent-grant': mcpConsentGrant,
  'mcp-consent-grant-list-response': mcpConsentGrantListResponse,
  'client-identity': clientIdentity,
  // Email-code sign-in and TOTP two-factor for app users.
  'client-login-code-request': clientLoginCodeRequest,
  'client-login-code-verify-request': clientLoginCodeVerifyRequest,
  'two-factor-challenge': twoFactorChallenge,
  'client-sign-in-result': clientSignInResult,
  'client-two-factor-verify-request': clientTwoFactorVerifyRequest,
  'client-two-factor-setup-request': clientTwoFactorSetupRequest,
  'two-factor-setup-response': twoFactorSetupResponse,
  'client-two-factor-setup-confirm-request': clientTwoFactorSetupConfirmRequest,
  'client-two-factor-setup-confirm-response': clientTwoFactorSetupConfirmResponse,
  'client-two-factor-disable-request': clientTwoFactorDisableRequest,
  // The robots an app user reaches, as `GET /api/client/robots` lists them —
  // the REST twin of `robots_list`. Its datasheet twin answers
  // `mcp-robot-datasheet`, registered above with the MCP shapes.
  'client-robot-list-item': clientRobotListItem,
  'client-robot-list-response': clientRobotListResponse,
  'audit-actor': auditActor,
  'audit-event': auditEvent,
  'audit-list-response': auditListResponse,
  'audit-query': auditQuery,
  job: job,
  'job-event': jobEvent,
  'job-actor': jobActor,
  'job-run': jobRun,
  'job-run-query': jobRunQuery,
  'job-run-summary-query': jobRunSummaryQuery,
  'job-run-list-response': jobRunListResponse,
  'job-run-summary': jobRunSummary,
  'parameter-spec': parameterSpec,
  'action-config': actionConfig,
  'service-config': serviceConfig,
  'publisher-config': publisherConfig,
  'client-invoke': clientInvoke,
  'client-cancel': clientCancel,
  'client-publish': clientPublish,
  'command-result': commandResult,
  'error-frame': errorFrame,
  'cloud-invoke': cloudInvoke,
  'cloud-cancel': cloudCancel,
  'bridge-cancel-result': bridgeCancelResult,
  'cloud-publish': cloudPublish,
  'bridge-job-update': bridgeJobUpdate,
  'bridge-job-lost': bridgeJobLost,
  'cloud-job-query': cloudJobQuery,
  'bridge-job-status': bridgeJobStatus,
  'invoke-request': invokeRequest,
  'invoke-response': invokeResponse,
  'publish-request': publishRequest,
  'job-response': jobResponse,
  'exposure-list-response': exposureListResponse,
  'latency-bucket': latencyBucket,
  'robot-latency-series': robotLatencySeries,
  'org-latency-query': orgLatencyQuery,
  'org-latency-response': orgLatencyResponse,
  'org-usage-query': orgUsageQuery,
  'org-usage-response': orgUsageResponse,
  // The console's feedback modal (2026-09-30, fleetless/fleetless#79).
  'feedback-request': feedbackRequest,
  'feedback-response': feedbackResponse,
  'patch-robot-request': patchRobotRequest,
  'robot-overview-settings': robotOverviewSettings,
  'patch-robot-overview-settings-request': patchRobotOverviewSettingsRequest,
  'rename-slug-request': renameSlugRequest,
  'rename-slug-response': renameSlugResponse,
  'slug-usage-response': slugUsageResponse,
  // Deploy tokens and the configuration dry run (fleetless/fleetless#896).
  'config-validate-response': configValidateResponse,
  'deploy-token': deployToken,
  'deploy-token-list-response': deployTokenListResponse,
  'create-deploy-token-request': createDeployTokenRequest,
  'create-deploy-token-response': createDeployTokenResponse,
  'update-deploy-token-request': updateDeployTokenRequest,
  'deploy-token-limit-details': deployTokenLimitDetails,
  // Datapoint alerts and chart display config (2026-08-28
  // the alert and datapoint modal design). `alertRowCondition`,
  // `alertSeverity` and `alertState` are not registered on their own —
  // embedded fields, the same call already made for `datapointRate`.
  'datapoint-alert-row': datapointAlertRow,
  'alert-list-response': alertListResponse,
  'org-firing-alerts-response': orgFiringAlertsResponse,
  'datapoint-display': datapointDisplay,
  'put-datapoint-display-request': putDatapointDisplayRequest,

  // The plan catalogue (2026-10-02, fleetless/fleetless#103, I-1; per robot
  // since fleetless/fleetless#1355). `PLANS` is not registered here — it is
  // not a schema, and `constants.json` stays unchanged, since the bridge
  // vendors it.
  'plan-id': planId,
  'paid-plan-id': paidPlanId,
  'plan-robots': planRobots,
  'billing-cycle': billingCycle,
  'plan-limits': planLimits,
  'plan-features': planFeatures,
  'plan-prices': planPrices,
  'plan-catalogue-entry': planCatalogueEntry,
  'limit-way-out': limitWayOut,
  'metered-limit-key': meteredLimitKey,
  'limit-meter': limitMeter,
  'limits-response': limitsResponse,

  // The organization's plan, the move to Basic, the admin route and plan
  // errors (2026-10-02, fleetless/fleetless#103, I-2 and I-3).
  'plan-currency': planCurrency,
  'org-plan-usage': orgPlanUsage,
  'billing-status': billingStatus,
  'plan-change-keep': planChangeKeep,
  'plan-change-reason': planChangeReason,
  'pending-plan-change': pendingPlanChange,
  'org-lock-reason': orgLockReason,
  'org-lock': orgLock,
  'org-plan': orgPlan,
  'plan-change-request': planChangeRequest,
  'plan-change-prepare-request': planChangePrepareRequest,
  'plan-change-decision-lookup-query': planChangeDecisionLookupQuery,
  'plan-change-decision-status-response': planChangeDecisionStatusResponse,
  'plan-overrides': planOverrides,
  'admin-plan-change-request': adminPlanChangeRequest,
  'plan-limit-details': planLimitDetails,
  'asset-plan-limit-details': assetPlanLimitDetails,
  'plan-required-details': planRequiredDetails,
  'org-locked-details': orgLockedDetails,
  edition, 'feature-way-out': featureWayOut, 'feature-off-reason': featureOffReason, 'feature-capability': featureCapability,
  'capability-limits': capabilityLimits, 'org-capabilities': orgCapabilities,
  'licence-tier': licenceTier, 'licence-base-claims': licenceBaseClaims, 'licence-extension-claims': licenceExtensionClaims,
  'licence-claims': licenceClaims, 'licence-file-header': licenceFileHeader, 'licence-file-text': licenceFileText,
  'licence-refusal-reason': licenceRefusalReason, 'licence-refused-details': licenceRefusedDetails,
  // The Installation area (fleetless/fleetless#1494).
  'installation-role': installationRole, 'installation-session-options-response': installationSessionOptionsResponse, 'open-installation-session-request': openInstallationSessionRequest, 'open-installation-session-response': openInstallationSessionResponse, 'installation-session': installationSession, 'installation-proof-options-response': installationProofOptionsResponse, 'installation-proof-request': installationProofRequest, 'passkey-assertion-required': passkeyAssertionRequired,
  'passkey-enrolment-proof': passkeyEnrolmentProof, 'installation-administrator': installationAdministrator, 'installation-administrators-response': installationAdministratorsResponse, 'add-installation-administrator-request': addInstallationAdministratorRequest, 'installation-module': installationModule, 'installation-modules-response': installationModulesResponse, 'installation-account': installationAccount, 'installation-accounts-response': installationAccountsResponse,
  'instance-id': instanceId, 'licence-file-view': licenceFileView, 'licence-area-response': licenceAreaResponse, 'upload-licence-request': uploadLicenceRequest, 'upload-licence-response': uploadLicenceResponse, 'licence-refused-error': licenceRefusedError, 'telemetry-report': telemetryReport, 'telemetry-failure': telemetryFailure, 'installation-telemetry-response': installationTelemetryResponse, 'telemetry-intake-response': telemetryIntakeResponse, 'telemetry-day-out-of-range-details': telemetryDayOutOfRangeDetails, 'instance-mode': instanceMode, 'instance-counters': instanceCounters, 'instance-usage': instanceUsage, 'instance-response': instanceResponse, 'put-instance-registration-request': putInstanceRegistrationRequest, 'instance-tier': instanceTier, 'registration-request-state': registrationRequestState, 'registration-request': registrationRequest, 'registration-request-list-response': registrationRequestListResponse, 'approve-registration-request-request': approveRegistrationRequestRequest, 'approved-registration-user': approvedRegistrationUser, 'approve-registration-request-response': approveRegistrationRequestResponse,
  'file-too-large-details': fileTooLargeDetails,
  'camera-offline-details': cameraOfflineDetails,

  // --- Billing through Stripe (fleetless/fleetless#1355) --------------------
  'purchase-operation-key': purchaseOperationKey,
  'confirmation-proof': confirmationProof,
  'vat-treatment': vatTreatment,
  'vat-id-status': vatIdStatus,
  'tax-line': taxLine,
  'billing-amounts': billingAmounts,
  'billing-preview-line': billingPreviewLine,
  'billing-due': billingDue,
  'c4-action': c4Action,
  'c4-values': c4Values,
  'c4-checkout-values': c4CheckoutValues,
  'c4-declaration': c4DeclarationShape,
  'c4-display': c4Display,
  'stripe-publishable-key': stripePublishableKey,
  'checkout-session-request': checkoutSessionRequest,
  'checkout-session-response': checkoutSessionResponse,
  'vat-status-response': vatStatusResponse,
  'robots-preview-request': robotsPreviewRequest,
  'robots-preview-response': robotsPreviewResponse,
  'robots-change-request': robotsChangeRequest,
  'robots-change-response': robotsChangeResponse,
  'plan-preview-request': planPreviewRequest,
  'plan-turns-off': planTurnsOff,
  'plan-preview-response': planPreviewResponse,
  'plan-change-confirm-request': planChangeConfirmRequest,
  'plan-change-confirm-response': planChangeConfirmResponse,
  'cancel-preview-request': cancelPreviewRequest,
  'cancel-preview-response': cancelPreviewResponse,
  'billing-cancel-request': billingCancelRequest,
  'billing-cancel-response': billingCancelResponse,
  'plan-change-prepare-response': planChangePrepareResponse,
  'billing-resume-request': billingResumeRequest,
  'scheduled-change': scheduledChange,
  'billing-resume-response': billingResumeResponse,
  'change-discard-response': changeDiscardResponse, 'adaptive-pricing-response': adaptivePricingResponse,
  'billing-portal-response': billingPortalResponse,
  'robots-request-response': robotsRequestResponse,
  'invoice-status': invoiceStatus,
  'invoice-reason': invoiceReason,
  'billing-invoice': billingInvoice,
  'card-expiry': cardExpiry,
  'billed-to': billedTo,
  'billing-banner': billingBanner,
  'billing-view': billingView,
  'billing-conflict-rule': billingConflictRule,
  'billing-conflict-details': billingConflictDetails,
  'payment-provider-unavailable-details': paymentProviderUnavailableDetails,
  'robots-above-plan-max-details': robotsAbovePlanMaxDetails,

  // --- The route manifest's referenced shapes (`src/routes.ts`) ------------
  //
  // **Registration is not a formality here: it is the guard.** A route entry
  // points at a zod object, and `schemaName` below resolves that object to the
  // artifact name the docs and the OpenAPI document link to. A schema a route
  // references and this map does not carry has no name to resolve to, so the
  // export throws rather than emitting a manifest with a hole in it. Every
  // entry below was added because a route pointed at it; the comment names
  // that route, so the next reader can tell a wire shape from a leftover.
  'refresh-request': refreshRequest, // POST /api/auth/refresh, POST /api/auth/logout
  'password-change-request': passwordChangeRequest, // POST /api/client/password/change
  // A developer's second factors (Settings › Profile › Security) and the
  // portal steps that set one up inside a sign-in.
  'webauthn-options-response': webauthnOptionsResponse, // POST /api/auth/passkeys/options, the portal's passkey option steps
  'developer-passkey': developerPasskey, // PATCH /api/auth/passkeys/:id
  'developer-two-factor': developerTwoFactor, // GET /api/auth/two-factor
  'create-passkey-request': createPasskeyRequest, // POST /api/auth/passkeys
  'create-passkey-response': createPasskeyResponse, // POST /api/auth/passkeys
  'rename-passkey-request': renamePasskeyRequest, // PATCH /api/auth/passkeys/:id
  'totp-confirm-request': totpConfirmRequest, // POST /api/auth/totp/confirm
  'totp-confirm-response': totpConfirmResponse, // POST /api/auth/totp/confirm
  'recovery-codes-response': recoveryCodesResponse, // POST /api/auth/recovery-codes, the portal's setup confirm steps
  'update-app-request': updateAppRequest, // PATCH /api/apps/:id
  'oauth-redirect-response': oauthRedirectResponse, // the portal sign-in steps (code, two-factor, passkey, setup/done), POST /console/oauth/signup/organization, POST /mcp/oauth/consent
  // **The four OAuth shapes that spent a release registered here and named by
  // no route.** The block that stood here argued they
  // were "documentation of a live wire, not leftovers" and left them
  // unreferenced on that basis — which is true of the wire and false of the
  // consequence: `openapi.json` carries a component only for what a route
  // names, so 25 fully-documented fields left the published reference with
  // nothing able to notice. The undocumented-field ratchet cannot see it by
  // construction, since it counts *gaps* and a fully documented schema leaving
  // makes its number improve. Three are now named by the routes that read
  // them; `oauthRegisterQuery`, whose one reason to exist was a per-app
  // registration parameter that shipped in the path instead, is deleted. The
  // guard that keeps this from recurring is in `test/routes.test.ts`.
  'oauth-token-request': oauthTokenRequest, // POST /mcp/oauth/token, POST /mcp/:appIdentifier/oauth/token
  'oauth-token-response': oauthTokenResponse, // POST /mcp/oauth/token
  // Support sessions (internal, Block D): an operator temporarily holding a console session for one org.
  'support-token-request': supportTokenRequest, // POST /console/support/token
  'support-token-response': supportTokenResponse, // POST /console/support/token
  'support-renew-fail-request': supportRenewFailRequest, // POST /console/support/renew/fail
  'support-renew-fail-refusal': supportRenewFailRefusal, // non-204 response from POST /console/support/renew/fail
  'support-session-info': supportSessionInfo, // embedded in support-token-response and in authMeSupportResponse, which no route names
  'dynamic-client-registration-request': dynamicClientRegistrationRequest, // POST /mcp/oauth/register, POST /mcp/:appIdentifier/oauth/register
  'dynamic-client-registration-response': dynamicClientRegistrationResponse, // POST /mcp/oauth/register
  'authorization-server-metadata': authorizationServerMetadata, // GET /.well-known/oauth-authorization-server/mcp
  'protected-resource-metadata': protectedResourceMetadata, // GET /.well-known/oauth-protected-resource/mcp
  'joint-state-put-request': jointStatePutRequest, // PUT /api/robots/:id/urdf/joint-state
  'put-config-draft-request': putConfigDraftRequest, // PUT /api/robots/:id/config/draft
  'config-versions-response': configVersionsResponse, // GET /api/robots/:id/config/versions
  'config-version-response': configVersionResponse, // GET /api/robots/:id/config/versions/:v
  'types-response': typesResponse, // GET /api/robots/:id/types
  'type-names-response': typeNamesResponse, // GET /api/robots/:id/types?fields=false
  'types-list-response': typesListResponse, // GET /api/robots/:id/types
  'types-query': typesQuery, // GET /api/robots/:id/types
  'introspection-query': introspectionQuery, // GET /api/robots/:id/introspection
  'introspection-summary-query': introspectionSummaryQuery, // GET /api/robots/:id/introspection/summary
  'introspection-summary-response': introspectionSummaryResponse, // GET /api/robots/:id/introspection/summary
  'fetch-types-request': fetchTypesRequest, // POST /api/robots/:id/types/fetch
  'fetch-types-response': fetchTypesResponse, // POST /api/robots/:id/types/fetch
  'robot-jobs-response': robotJobsResponse, // GET /api/robots/:id/jobs
  'cancel-request': cancelRequest, // POST /api/robots/:id/jobs/:slug/cancel
  'recover-held-job-request': recoverHeldJobRequest, // POST /api/robots/:id/jobs/:slug/recover
  'recover-held-job-response': recoverHeldJobResponse, // POST /api/robots/:id/jobs/:slug/recover
  'release-live-query': releaseLiveQuery, // DELETE /api/robots/:id/cameras/:slug/live
  // **Two routes answer one of two shapes, so each names a union.** Both
  // carried `response: null` while their handler demonstrably answers
  // something — which the generated reference renders as *returns nothing*,
  // the reading a `null` should be reserved for (`204`). The members stay
  // registered in their own right where they already were; the union is what
  // the route entry points at.
  'invoke-or-service-response': invokeOrServiceResponse, // POST /api/robots/:id/jobs/:slug
  'history-response': historyResponse, // GET /api/robots/:id/datapoints/:slug/history
  'asset-sync-request': assetSyncRequest, // POST /api/robots/:id/assets/sync
  'asset-sync-response': assetSyncResponse, // POST /api/robots/:id/assets/sync
  'assets-clear-response': assetsClearResponse, // DELETE /api/robots/:id/assets

  // --- Queries and envelopes the manifest names (2026-09-05 parked items) ---
  //
  // Every documented query string and every list/detail envelope the routes
  // above answer with. They were the fifteen holes the guard above describes:
  // a route pointed at each of them and `schemaName` had no name to resolve
  // to, so the export refused rather than emitting a manifest with a gap in
  // it. Comment names the route, same as the block above.
  'oauth-authorize-query': oauthAuthorizeQuery, // GET /mcp/oauth/authorize, GET /mcp/:appIdentifier/oauth/authorize
  'org-alerts-query': orgAlertsQuery, // GET /api/org/alerts
  'robot-delete-query': robotDeleteQuery, // DELETE /api/robots/:id
  'org-health-query': orgHealthQuery, // GET /api/org/health
  'missing-asset-query': missingAssetQuery, // GET /api/robots/:id/assets/missing
  'app-list-response': appListResponse, // GET /api/apps
  'server-key-list-response': serverKeyListResponse, // GET /api/apps/:id/server-keys
  'patch-org-response': patchOrgResponse, // PATCH /api/org
  'patch-robot-response': patchRobotResponse, // PATCH /api/robots/:id
  'joint-state-put-response': jointStatePutResponse, // PUT /api/robots/:id/urdf/joint-state
  'robot-token-rotate-response': robotTokenRotateResponse, // POST /api/robots/:id/token/rotate
  // The other half of `invoke-or-service-response`. `invokeResponse` was
  // already registered in its own right and this one was not, so the union
  // named a member the reference could not link to — the documented absence
  // the union comment above exists to have removed.
  'service-call-response': serviceCallResponse, // POST /api/robots/:id/jobs/:slug (the service half of the union)

  // --- Wire shapes the SDK re-exports as TypeScript types ------------------
  //
  // Not referenced by any route entry: each of these travels *inside* one of
  // the shapes above, and would have needed no artifact of its own for the
  // bridge or for OpenAPI. They are registered because `@fleetless/sdk`
  // re-exports them as types, and the generated SDK reference links each name
  // to a field table — a type a developer can import and cannot look up is the
  // documented absence this package keeps paying for.
  'job-state': jobState, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'busy-details': busyDetails, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'camera-descriptor': cameraDescriptor, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'urdf-completeness': urdfCompleteness, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'rate-limit-details': rateLimitDetails, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'parameter-invalid-details': parameterInvalidDetails, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'parameter-violation': parameterViolation, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'cancel-rejected-details': cancelRejectedDetails, // re-exported by @fleetless/sdk as a type; the generated SDK reference links here
  'invalid-code-details': invalidCodeDetails, // the details of invalid_code; re-exported by @fleetless/sdk as a type
  // The details of the app collections refusals; the SDK re-exports them as types too.
  'confirmation-required-details': confirmationRequiredDetails,
  'record-referenced-details': recordReferencedDetails,
  'record-changed-details': recordChangedDetails,
  'reference-invalid-details': referenceInvalidDetails,
  'required-missing-details': requiredMissingDetails,

  // --- Organization roles --------------------------------------------------
  //
  // Each shape the six `/api/org/roles` routes name, plus the ones that only
  // travel inside them (`reference-place`, `dangling-reference`) and the two
  // that ride an error's `details` (`role-rename-preview` on
  // `confirmation_required`, `role-cycle-details` on `role_cycle`), so the
  // reference can link every name to a field table.
  'org-role-list-response': orgRoleListResponse, // GET /api/org/roles
  'org-role': orgRole, // POST and PATCH /api/org/roles; embedded in org-role-list-response
  'dangling-reference': danglingReference, // embedded in org-role-list-response
  'reference-place': referencePlace, // embedded in dangling-reference and role-rename-preview
  'create-org-role-request': createOrgRoleRequest, // POST /api/org/roles
  'patch-org-role-request': patchOrgRoleRequest, // PATCH /api/org/roles/:key
  'role-rename-preview': roleRenamePreview, // the details of confirmation_required
  'role-cycle-details': roleCycleDetails, // the details of role_cycle
  'role-defaults-response': roleDefaultsResponse, // GET and PUT /api/org/roles/defaults
  'put-role-defaults-request': putRoleDefaultsRequest, // PUT /api/org/roles/defaults

  // --- App access and effective rights -------------------------------------
  //
  // The three `/api/apps/:id/access` and `/effective-rights` routes, with the
  // shapes that only travel inside them so the reference can link each name.
  'app-access': appAccess, // PUT /api/apps/:id/access
  'app-access-response': appAccessResponse, // GET and PUT /api/apps/:id/access
  'app-lock': appLock, // embedded in app-access and app-access-response
  'access-warning': accessWarning, // embedded in app-access-response
  'effective-rights-query': effectiveRightsQuery, // GET /api/apps/:id/effective-rights
  'effective-rights-response': effectiveRightsResponse, // GET /api/apps/:id/effective-rights
  'effective-robot-rights': effectiveRobotRights, // embedded in effective-rights-response
  'effective-capability': effectiveCapability, // embedded in effective-robot-rights
} as const

/**
 * Wire constants that are **not schemas**, exported so a non-TypeScript
 * consumer can vendor them instead of re-typing them.
 *
 * The robot-side bridge is that consumer. It cannot import this package, so
 * without this file it would carry `x-fleetless-asset-kind`,
 * `x-fleetless-asset-name`, `x-fleetless-sync-id` and `robot_description` as
 * string literals under a comment naming the TypeScript constant they were
 * copied from — the exact drift those constants exist to prevent, in the one
 * consumer that cannot prevent it. A `zod` schema cannot describe a header name
 * or a convention, which is an argument for emitting the values once, not for
 * writing them down twice.
 *
 * Kept flat and JSON-only on purpose: this file is read by `json.load` and
 * indexed by these keys, so a value here is part of the wire contract and
 * renaming a key breaks a consumer exactly as renaming a schema field would.
 */
export const exportedConstants = {
  // So the cloud does not derive the retention window a second time.
  AUDIT_RETENTION_DAYS,

  /**
   * The protocol window, so the bridge reads the same table the cloud does
   * instead of carrying `2` as a Python literal (it did until 2026-09).
   */
  PROTOCOL_VERSION,
  PROTOCOL_VERSIONS,
  PROTOCOL_SUNSET_DAYS,
  LATEST_BRIDGE_VERSION,
  /**
   * The socket close codes the bridge has to tell apart from an ordinary
   * drop, or it has to guess them — the same argument as `ROBOT_ASSET_STORE_BYTES`
   * below. `4004` and `4005` were hand-copied Python literals until now.
   */
  CLOSE_ROBOT_DELETED,
  CLOSE_TOKEN_ROTATED,

  /**
   * The job heartbeat and offline windows (since protocol 4), so the bridge
   * reads the same numbers the cloud enforces instead of carrying them as
   * Python literals. The bridge drives its own 1 Hz timer off
   * `JOB_HEARTBEAT_INTERVAL_MS`; `JOB_HEARTBEAT_TIMEOUT_MS` and
   * `JOB_OFFLINE_GRACE_MS` are the cloud's own bounds, vendored alongside it
   * for the same reason every other number here is — one value, not two
   * that happen to agree today.
   */
  JOB_HEARTBEAT_INTERVAL_MS,
  JOB_HEARTBEAT_TIMEOUT_MS,
  JOB_OFFLINE_GRACE_MS,

  /**
   * The bound on every text frame the bridge sends (fleetless/fleetless#1222),
   * so the bridge drops, shapes or cuts against the number the cloud's margin
   * is built on instead of a Python literal.
   */
  BRIDGE_FRAME_MAX_BYTES,

  ASSET_UPLOAD_HEADERS,
  /**
   * **The store belongs here, or the bridge has to guess it.**
   *
   * The contract says "one number the cloud and the bridge both read". That is
   * immediately true for a TypeScript consumer and not for the bridge, which
   * cannot import the npm package and reads only this artifact. Exporting the
   * header name without the number leaves **a limit one side cannot read,
   * which is two numbers again.**
   */
  ROBOT_ASSET_STORE_BYTES,
  /**
   * The per-file limit, next to the store and for the same reason: the bridge
   * reads only this artifact, and a limit one side cannot read is two numbers.
   */
  ASSET_FILE_MAX_BYTES,
  SNAPSHOT_HEADERS,
  URDF_ASSET_NAME,
  /**
   * **The `assetKind` *values*, because the bridge sends them and nothing
   * guarded them.**
   *
   * `assetKind` generates no standalone artifact, `asset.schema.json` is not
   * among the schemas the bridge vendors, and none of the vendored schemas
   * constrains `kind` — so all three would live on the other side as string
   * literals with nothing to check them against. Same
   * wire, same enum, and one line refusing an unknown kind is enough to break
   * every consumer of it.
   */
  ASSET_KINDS: assetKind.options,

  /**
   * The low-bandwidth thresholds, because the bridge decides the mode and the
   * document only overrides it. Two copies of "2000 ms" would be two
   * thresholds the moment one of them moved.
   */
  LOW_BANDWIDTH_DEFAULTS,

  /**
   * The live-video defaults, for the same reason: the bridge declares its ROS
   * parameter with this number and caps its RTP packets at it when nobody
   * says otherwise.
   */
  LIVE_DEFAULTS,

  /**
   * And their bounds, so the bridge's parameter callback refuses exactly what
   * the schema refuses.
   */
  LIVE_BOUNDS,

  /**
   * The datapoint fields the bridge acts on. The bridge's own suite compares
   * what its config apply reads with this list, so a field it starts to read
   * is red there until it is listed, and then red in the cloud until a
   * publish of it is pushed. Read by a test, not by the running bridge.
   */
  ROBOT_DATAPOINT_FIELDS,
} as const

/**
 * Which zod rendering mode each artifact is published in. See the reasoning
 * at the `writeFileSync` below; the short version is that a schema somebody
 * validates an **incoming** document against is `input`, and a schema that
 * describes what a server **sends** is `output`.
 *
 * Everything not listed here is `output`, and listing is mandatory — the
 * check under this table refuses to export when the two sets disagree.
 *
 * **What input mode also does, named because an earlier version of this comment
 * read as if it were only about `.default()`**: it drops
 * `additionalProperties: false` as well. Of the 24 schemas the bridge vendors,
 * three still carry one.
 *
 * For an **incoming** frame that is right — the receiver strips unknown keys
 * anyway, and a schema that refuses them describes a stricter contract than
 * the code keeps. But the bridge also validates its **outgoing** frames
 * against these same copies in `test/schemas.py`, and there the relaxation
 * points the wrong way: a typo in an outgoing field name (`activejobs`) now
 * passes the vendored check and is silently dropped by zod in the cloud —
 * which is the very "documented absence" this file's own reasoning is about.
 *
 * That is a **consequence of the direction rule, not an oversight in it**: one
 * artifact cannot be both the description a receiver must accept and the
 * assertion a sender must meet. If the outgoing half turns out to be worth
 * guarding, it needs its own output-mode artifact rather than a weaker
 * classification here.
 */
const SCHEMA_IO_INPUT: readonly string[] = [
  'legal-offer-list-query', 'legal-offer-display-request', 'legal-offer-decision-request', 'legal-offer-decision-lookup-query',
  'controller-register-write',
  // --- socket frames, bridge <-> cloud -------------------------------------
  // Both directions, because both ends validate what they receive.
  'bridge-hello', 'cloud-hello-ok', 'cloud-hello-error', 'cloud-ping', 'bridge-pong', 'bridge-link-mode', 'bridge-failsafe-watchdog',
  'datapoint-frame', 'bridge-datapoint-dropped', 'bridge-state', 'cloud-config', 'bridge-config-applied', 'apply-error',
  'cloud-introspect-request', 'bridge-introspect', 'cloud-type-request', 'bridge-type-definitions',
  'cloud-camera-start', 'cloud-camera-stop', 'bridge-camera-state',
  'bridge-assets-available', 'cloud-asset-request', 'bridge-asset-progress',
  'cloud-invoke', 'cloud-cancel', 'cloud-publish', 'bridge-job-update', 'bridge-job-lost',
  'cloud-job-query', 'bridge-job-status', 'bridge-cancel-result',

  // --- socket frames, client <-> cloud -------------------------------------
  'client-auth', 'auth-ok', 'auth-error', 'client-subscribe', 'client-unsubscribe',
  'subscribe-error', 'datapoint-event', 'resource-health-event', 'job-event',
  'client-invoke', 'client-cancel', 'client-publish', 'command-result', 'error-frame',
  'org-event-subscribe', 'org-event-unsubscribe',
  // Collection subscriptions, in both directions as the frames above are.
  'collection-subscribe', 'collection-subscribed', 'collection-unsubscribe', 'collection-event', 'collection-subscribe-error',
  'collections-schema-published',

  // The licence file (fleetless/fleetless#1494): an installation validates it on arrival.
  'licence-tier', 'licence-base-claims', 'licence-extension-claims', 'licence-claims', 'licence-file-header', 'licence-file-text',
  // An answer, but one that grows: a reader must accept the fields a later server adds.
  'feature-capability', 'capability-limits', 'org-capabilities',
  // The Installation area: the requests a server reads, and the telemetry report the intake reads.
  'open-installation-session-request', 'installation-proof-request', 'passkey-enrolment-proof', 'add-installation-administrator-request', 'upload-licence-request', 'telemetry-report', 'put-instance-registration-request', 'approve-registration-request-request',

  // --- REST request bodies and queries -------------------------------------
  'create-robot-request', 'waitlist-request',
  'create-app-request',
  'create-team-invite-request', 'accept-team-invite-request',
  'patch-fleetless-user-request', 'tier-change-request',
  'client-login-request', 'client-refresh-request', 'client-logout-request',
  // The client auth API (2026-09-05). Every one is a document the server
  // validates on arrival, which is what `input` means.
  'client-register-request', 'client-verify-email-request',
  'client-resend-verification-request', 'client-password-reset-request',
  'client-password-reset-confirm-request', 'client-accept-invitation-request',
  'client-provider-list-query', 'client-oidc-start-query', 'client-oidc-callback-query',
  'client-oidc-exchange-request',
  'client-login-code-request', 'client-login-code-verify-request',
  'client-two-factor-verify-request', 'client-two-factor-setup-request',
  'client-two-factor-setup-confirm-request', 'client-two-factor-disable-request',
  // The app-user management surface.
  'create-app-user-request', 'patch-app-user-request',
  'create-app-invitation-request',
  'create-app-oidc-provider-request', 'patch-app-oidc-provider-request',
  'put-app-auth-registration-request', 'put-app-auth-urls-request', 'put-app-auth-mcp-request',
  'put-app-auth-sign-in-request', 'put-app-auth-look-request',
  'put-app-mail-template-request',
  'mail-template-preview-request',
  'history-query', 'invoke-request', 'publish-request',
  'job-run-query', 'job-run-summary-query', 'legal-acceptance-list-query',
  'org-latency-query', 'audit-query', 'org-usage-query',
  'introspection-query', 'introspection-summary-query', 'types-query',
  'patch-org-request', 'patch-auth-me-request',
  'patch-robot-request', 'patch-robot-overview-settings-request', 'rename-slug-request',
  'create-deploy-token-request', 'update-deploy-token-request',
  'put-datapoint-display-request',

  // --- Request bodies and queries the route manifest names ----------------
  'refresh-request', 'password-change-request',
  'create-passkey-request', 'rename-passkey-request', 'totp-confirm-request',
  'update-app-request',
  'create-org-role-request', 'patch-org-role-request', 'put-role-defaults-request',
  'app-access', 'app-lock', 'effective-rights-query',
  'oauth-token-request', 'dynamic-client-registration-request',
  // Support sessions (internal, Block D). The grant exchange the operator's
  // server sends: a document the console's server validates on arrival.
  'support-token-request', 'support-renew-fail-request',
  'joint-state-put-request', 'put-config-draft-request',
  'fetch-types-request', 'cancel-request', 'recover-held-job-request', 'release-live-query', 'asset-sync-request',
  // The eight documented query strings (2026-09-05). A query is a document
  // the server validates on arrival, so `input` for the same reason every
  // other `*-query` above is.
  'oauth-authorize-query', 'org-alerts-query',
  'robot-delete-query', 'org-health-query', 'missing-asset-query',
  'feedback-request',
  // The organization's plan changes (2026-10-02, fleetless/fleetless#103,
  // I-2). `plan-change-keep` travels inside both `PUT /api/org/plan/change`'s
  // body and `orgPlan.pending_change`, the same reason `robot-config-doc`
  // below is `input`: it is validated as an incoming document on the `PUT`,
  // and on the read it is only ever a readback of what was already accepted
  // there — never a response shape of its own.
  'plan-change-request', 'plan-change-prepare-request', 'plan-change-decision-lookup-query', 'admin-plan-change-request', 'plan-overrides', 'plan-change-keep',

  // Billing through Stripe (fleetless/fleetless#1355): the requests the
  // billing routes validate on arrival.
  'purchase-operation-key', 'confirmation-proof', 'plan-robots', 'checkout-session-request', 'robots-preview-request', 'robots-change-request',
  'plan-preview-request', 'plan-change-confirm-request', 'cancel-preview-request', 'billing-cancel-request', 'billing-resume-request',

  // --- shapes embedded in the above ----------------------------------------
  // A config document travels inside BOTH a draft PUT and the `cloud-config`
  // frame, so it is an accepted document on two surfaces and never a response
  // shape of its own.
  'robot-config-doc', 'datapoint-config', 'action-config', 'service-config',
  'publisher-config', 'parameter-spec', 'camera-source',
  'snapshot-header',

  // The collections document is written by an author and validated on arrival,
  // and it travels back inside the draft and version responses — the same
  // two-surface document `robot-config-doc` is.
  'collections-document',

  // What a caller sends to write or read records: the write body, the history
  // and restore requests, the list and history query strings, and the filter
  // object the server validates on arrival.
  'collection-record-write', 'collection-record-list-query', 'collection-record-get-query', 'collection-record-history-query',
  'collection-record-restore-request', 'collection-filter',

  // The schema lifecycle: the draft a developer saves, the publish and restore
  // bodies that carry a preview's token, the restore preview's query string and
  // the owner's purge request.
  'put-collections-draft-request', 'collections-publish-request', 'collections-restore-preview-query',
  'collections-restore-request', 'collections-purge-request',

  // Import and export: the file a caller uploads with its mapping, and the
  // query string that shapes a download.
  'collection-import-request', 'collection-export-query',
]

/**
 * The other half, listed rather than inferred. Responses, and the entities
 * that only ever appear inside one — output mode is the correct description
 * here, because a response schema states what the server **will send**, with
 * every default already applied.
 */
const SCHEMA_IO_OUTPUT: readonly string[] = [
  'legal-offer-summary', 'legal-offer-list-response', 'legal-offer-decision-snapshot',
  'legal-offer-display-response', 'legal-offer-decision-result', 'legal-offer-conflict-details',
  'journal-manifest-scope', 'journal-manifest-row', 'journal-manifest-entry', 'journal-manifest-batch',
  'journal-deletion-manifest', 'journal-manifest-intent-projection', 'journal-manifest-binding',
  'journal-mirror-attempt',
  'journal-export-item', 'journal-mixed-export',
  'journal-evidence-ref', 'journal-access-proof', 'journal-replay-receipt-body', 'journal-replay-receipt',
  'journal-v2-activation-checkpoint-body', 'journal-v2-activation-checkpoint',
  'journal-generation-checkpoint-body', 'journal-generation-checkpoint',
  'journal-final-seal-body', 'journal-final-seal',
  'journal-intent-v2-body', 'journal-intent-v2',
  'journal-first-checkpoint-body', 'journal-first-checkpoint',
  'journal-registry-transition-body', 'journal-registry-transition',
  'journal-registry-activation-receipt-body', 'journal-registry-activation-receipt',
  'controller-register-org-response',
  'mcp-robot-datasheet', 'asset', 'asset-list-response', 'asset-sync-status',
  'camera-list-response', 'live-session-response', 'snapshot-meta-response',
  'history-samples-response', 'history-buckets-response', 'org-quotas', 'org-quota-usage',
  'org-quota-usage-counts',
  'robot-deletion-summary', 'app-deletion-summary', 'resource-health-state', 'resource-health-list-response',
  'validation-issue', 'config-state', 'ros-graph', 'type-definition', 'robot',
  'create-robot-response', 'exposure-counts', 'robot-list-item', 'robot-list-response', 'datapoint-value',
  'robot-detail-response', 'config-draft-response', 'publish-config-response',
  'introspection-response', 'datapoint-list-response', 'api-error', 'org',
  'session-tokens', 'app', 'server-key',
  'legal-document-reference', 'legal-text-references', 'legal-acceptance-version-row', 'legal-acceptance-list-response',
  'webauthn-options-response', 'developer-passkey', 'developer-two-factor', 'create-passkey-response',
  'totp-confirm-response', 'recovery-codes-response',
  'fleetless-user', 'fleetless-user-list-response', 'team-invite',
  'pending-team-invite', 'pending-team-invite-list-response',
  'app-user', 'app-user-list-response', 'app-invitation',
  'app-invitation-list-response', 'app-oidc-provider',
  'app-oidc-provider-list-response', 'app-auth-config', 'app-sign-in-methods', 'app-hosted-pages',
  'app-mail-template', 'app-mail-template-list-response',
  'mail-template-preview-response', 'mail-template-problem-details',
  'mail-outcome',
  'client-provider-list-response', 'client-mcp-interaction',
  'client-mcp-interaction-decision-response',
  'mcp-consent-grant', 'mcp-consent-grant-list-response',
  'create-server-key-response', 'client-identity', 'audit-actor',
  'two-factor-challenge', 'client-sign-in-result', 'two-factor-setup-response',
  'client-two-factor-setup-confirm-response',
  'client-robot-list-item', 'client-robot-list-response',
  'audit-event', 'audit-list-response', 'job', 'invoke-response', 'job-response', 'recover-held-job-response',
  'exposure-list-response', 'job-actor', 'job-run', 'job-run-list-response',
  'job-run-summary', 'latency-bucket', 'robot-latency-series', 'org-latency-response',
  'org-event', 'org-event-replay', 'org-event-dropped', 'org-usage-response',
  'auth-me-response', 'rename-slug-response', 'slug-usage-response',
  'config-validate-response', 'deploy-token', 'deploy-token-list-response', 'create-deploy-token-response', 'deploy-token-limit-details',
  'datapoint-alert-row', 'alert-list-response', 'org-firing-alerts-response', 'datapoint-display',

  // --- Responses the route manifest names ---------------------------------
  'oauth-redirect-response', 'oauth-token-response', 'support-token-response', 'support-renew-fail-refusal', 'dynamic-client-registration-response',
  'authorization-server-metadata', 'protected-resource-metadata',
  'config-versions-response', 'config-version-response', 'types-response', 'fetch-types-response',
  'type-names-response', 'types-list-response', 'introspection-summary-response',
  'robot-jobs-response', 'asset-sync-response', 'assets-clear-response',
  'invoke-or-service-response', 'history-response',
  'app-list-response', 'server-key-list-response',
  'patch-org-response', 'patch-robot-response', 'robot-overview-settings',
  'joint-state-put-response', 'robot-token-rotate-response', 'service-call-response',

  // --- Embedded shapes the SDK re-exports as types -------------------------
  // Every one of these appears only inside a response, which is what makes
  // `output` the correct description: the artifact states what the server will
  // send, with defaults already applied.
  'job-state', 'busy-details', 'camera-descriptor', 'urdf-completeness',
  'rate-limit-details', 'parameter-invalid-details', 'parameter-violation',
  'cancel-rejected-details', 'invalid-code-details',
  // Organization roles: answers, the places inside them, and two error details.
  'org-role-list-response', 'org-role', 'dangling-reference', 'reference-place',
  'role-rename-preview', 'role-cycle-details', 'role-defaults-response',
  // App access: the answers, and the shapes inside them.
  'app-access-response', 'access-warning', 'effective-rights-response', 'effective-robot-rights', 'effective-capability',
  // Embedded in support-token-response, and in authMeSupportResponse, which
  // no route names: what the server sends, never a document it validates.
  'support-session-info',

  // --- Responses the route manifest names (2026-09-30) ---------------------
  'feedback-response',

  // --- The plan catalogue (2026-10-02, fleetless/fleetless#103, I-1) -------
  'plan-id', 'paid-plan-id', 'billing-cycle', 'plan-limits', 'plan-features', 'plan-prices', 'plan-catalogue-entry',
  'limit-way-out', 'metered-limit-key', 'limit-meter', 'limits-response',
  // What an installation can do, and why a licence file was refused (fleetless/fleetless#1494).
  'edition', 'feature-way-out', 'feature-off-reason', 'licence-refusal-reason', 'licence-refused-details',

  // --- The organization's plan, plan changes, the admin route and plan
  // errors (2026-10-02, fleetless/fleetless#103, I-2 and I-3). Every one of
  // these is read off `GET /api/org/plan` or rides an `apiError.details`
  // the server sends — a document somebody receives, never one the server
  // validates on arrival.
  'plan-currency', 'org-plan-usage', 'billing-status', 'plan-change-reason', 'pending-plan-change',
  'org-lock-reason', 'org-lock', 'org-plan', 'plan-change-decision-status-response', 'plan-limit-details', 'asset-plan-limit-details', 'plan-required-details',
  'org-locked-details',

  // --- The per-file asset limit (2026-10-03, fleetless/fleetless#136) ------
  // Rides an `apiError.details` the server sends, never one it validates.
  'file-too-large-details',

  // --- A refused live start (2026-11-26, fleetless/fleetless#1126) ---------
  // The `details` of a `409 camera_offline`, sent, never received.
  'camera-offline-details',

  // --- Billing through Stripe (fleetless/fleetless#1355) --------------------
  // The billing routes' answers and the `details` of their refusals —
  // documents the server sends.
  'vat-treatment', 'vat-id-status', 'tax-line', 'billing-amounts', 'billing-preview-line', 'billing-due',
  'c4-action', 'c4-values', 'c4-checkout-values', 'c4-declaration', 'c4-display', 'stripe-publishable-key',
  'checkout-session-response', 'vat-status-response', 'robots-preview-response', 'robots-change-response', 'plan-turns-off',
  'plan-preview-response', 'plan-change-confirm-response', 'cancel-preview-response', 'billing-cancel-response',
  'plan-change-prepare-response', 'billing-portal-response', 'robots-request-response', 'invoice-status', 'invoice-reason', 'billing-invoice', 'card-expiry', 'scheduled-change',
  'billing-resume-response', 'change-discard-response', 'adaptive-pricing-response',
  'billed-to', 'billing-banner', 'billing-view', 'billing-conflict-rule', 'billing-conflict-details',
  'payment-provider-unavailable-details', 'robots-above-plan-max-details',

  // --- Collection records --------------------------------------------------
  // Documents the server sends: a record and the actor inside it, a page of
  // records, a record's history, the collection overview and the definitions.
  'collection-actor', 'collection-record', 'collection-record-list-response', 'collection-revision',
  'collection-record-history-response', 'collection-summary', 'collection-list-response',
  'collection-definitions-response',
  // Inside effective-rights-response.
  'role-collection-rights',

  // --- The collections schema lifecycle ------------------------------------
  // Documents the server sends: findings about a document, the effects of a
  // change on data, the previews (each with the token that confirms it), the
  // draft, the versions and what a publish, restore or purge did.
  'collections-issue', 'collections-effect', 'collections-access-change', 'collections-schema-preview',
  'collections-draft-response', 'collections-publish-response', 'collections-version-summary',
  'collections-versions-response', 'collections-version-response', 'collections-restore-preview',
  'collections-restore-response', 'collections-purge-preview', 'collections-purge-response',

  // --- Import and export ---------------------------------------------------
  // What the server answers to an import: the preview with its token and the
  // result of the confirmed import.
  'collection-import-preview', 'collection-import-result',

  // --- Details of the app collections refusals -----------------------------
  // Embedded in an error the server sends; never a document it validates.
  'confirmation-required-details', 'record-referenced-details', 'record-changed-details',
  'reference-invalid-details', 'required-missing-details',

  // --- The Installation area (fleetless/fleetless#1494) --------------------
  // Answers the server sends, and the refusal whose body carries a challenge.
  'installation-role', 'installation-session-options-response', 'open-installation-session-response', 'installation-session',
  'installation-proof-options-response', 'passkey-assertion-required', 'installation-administrator',
  'installation-administrators-response', 'installation-module', 'installation-modules-response',
  'installation-account', 'installation-accounts-response',
  'instance-id', 'licence-file-view', 'licence-area-response', 'upload-licence-response', 'licence-refused-error', 'telemetry-failure', 'installation-telemetry-response', 'telemetry-intake-response', 'telemetry-day-out-of-range-details', 'instance-mode', 'instance-counters', 'instance-usage', 'instance-tier', 'registration-request-state', 'instance-response', 'registration-request', 'registration-request-list-response', 'approved-registration-user', 'approve-registration-request-response',
]

const INPUT = new Set(SCHEMA_IO_INPUT)
export const schemaIo = (name: string): 'input' | 'output' => (INPUT.has(name) ? 'input' : 'output')

/**
 * **Zod's check names, which JSON Schema has no format for.** Since zod 4.6 a
 * string check writes its own name into `format`: `.startsWith('/')` renders
 * `"format": "starts_with"` beside the `pattern` that already carries the
 * rule. JSON Schema defines no such format, and ajv with `ajv-formats` refuses
 * to compile a schema naming one (`unknown format "starts_with"`). So the
 * artifacts carry the pattern alone, as zod 4.4 wrote them.
 */
const CHECK_FORMATS = new Set(['starts_with', 'ends_with', 'includes', 'lowercase', 'uppercase'])

/**
 * Every artifact's JSON Schema, and every test that compares one with a fresh
 * render, goes through here.
 */
export function renderSchema(schema: z.ZodType, io: 'input' | 'output'): Record<string, unknown> {
  return z.toJSONSchema(schema, {
    io,
    override: ({ jsonSchema }) => {
      if (typeof jsonSchema.format === 'string' && CHECK_FORMATS.has(jsonSchema.format)) delete jsonSchema.format
    },
  }) as Record<string, unknown>
}

/**
 * **Every schema must be classified, and this is why that is code and not a
 * note.** An unlisted schema falling back to a default is exactly how this
 * class survived four releases: the wrong mode was never *chosen* for any of
 * them, it was inherited in silence. So both lists are checked against the
 * export in both directions — a new schema, a renamed one, or one classified
 * twice all stop the export rather than shipping a quietly wrong artifact.
 */
{
  const known = Object.keys(exportedSchemas)
  const classified = [...SCHEMA_IO_INPUT, ...SCHEMA_IO_OUTPUT]
  const missing = known.filter((n) => !classified.includes(n))
  const stale = classified.filter((n) => !known.includes(n))
  const twice = SCHEMA_IO_INPUT.filter((n) => SCHEMA_IO_OUTPUT.includes(n))
  const problems = [
    missing.length ? `not classified as input or output: ${missing.join(', ')}` : '',
    stale.length ? `classified but no longer exported: ${stale.join(', ')}` : '',
    twice.length ? `classified as both: ${twice.join(', ')}` : '',
  ].filter(Boolean)
  if (problems.length) {
    throw new Error(`SCHEMA_IO is out of step with exportedSchemas —\n  ${problems.join('\n  ')}`)
  }
}

/**
 * **The frames the bridge SENDS, published a second time in output mode.**
 *
 * These files are **not** a second contract. The contract is the input-mode
 * artifact next door, and it is right: it describes what a receiver accepts,
 * and the receivers here strip unknown keys rather than refusing them.
 *
 * This set exists because the io split *removed* something. Input mode drops
 * `additionalProperties: false`, and the bridge's own test harness uses the
 * vendored copies to check its **outgoing** frames — where a relaxed schema
 * points the wrong way. It matters because every outgoing message on that side
 * is a hand-typed dict literal
 *
 *     json.dumps({"type": "hello", "protocol_version": …, "active_jobs": […]})
 *
 * with string keys and therefore **no static protection whatsoever** against a
 * typo — unlike an attribute on a dataclass, which would raise. `activejobs`
 * would pass a relaxed vendored check and then be silently dropped by zod in
 * the cloud: exactly the "documented absence" this whole class is about, on
 * the sending side.
 *
 * So: input mode for what a receiver must accept, output mode for what a
 * sender must produce. One artifact cannot be both, which is why there are
 * two rather than a weaker classification in `SCHEMA_IO`. Output mode also
 * marks `.default()` fields `required` here, and for an assertion about a
 * sender that is correct — the bridge does populate them, and this is where
 * that is claimed.
 *
 * **Only the bridge vendors these, and only its harness reads them.** They
 * never reach the wire and no consumer generates from them.
 */
export const BRIDGE_SENT_SCHEMAS: readonly string[] = [
  'bridge-hello', 'bridge-pong', 'bridge-link-mode', 'bridge-failsafe-watchdog', 'bridge-config-applied', 'bridge-introspect',
  'bridge-type-definitions', 'datapoint-frame', 'bridge-datapoint-dropped', 'bridge-job-update', 'bridge-job-lost', 'bridge-job-status',
  'bridge-cancel-result', 'snapshot-header', 'bridge-camera-state', 'bridge-assets-available', 'bridge-asset-progress',
]

/**
 * The same discipline as `SCHEMA_IO`'s check, for the same reason. A name here
 * that is not an exported socket frame classified as `input` is either a typo
 * or a schema that changed direction — and both should stop the export rather
 * than write a file nobody notices is wrong.
 */
{
  const known = Object.keys(exportedSchemas)
  const problems = BRIDGE_SENT_SCHEMAS.flatMap((n) =>
    !known.includes(n) ? [`${n}: not exported at all`]
    : schemaIo(n) !== 'input' ? [`${n}: classified as output, so it is not a frame a receiver validates`]
    : [],
  )
  if (problems.length) {
    throw new Error(`BRIDGE_SENT_SCHEMAS is out of step —\n  ${problems.join('\n  ')}`)
  }
}

/**
 * **The route manifest, rendered.** `src/routes.ts` declares every route once
 * and points at zod objects; the two functions below turn that into the two
 * artifacts the documentation site reads — `routes.json`, which is the manifest
 * with each schema resolved to its artifact name, and `openapi.json`, which is
 * the public half of it as an OpenAPI 3.1 document.
 *
 * They live in the export script rather than in `src/` on purpose: resolving a
 * schema to a *name* is only possible where the name/schema map is, and that map
 * is this file. `src/routes.ts` therefore never has to know what anything is
 * called, which is what keeps a rename from having two places to be wrong.
 */

/**
 * Artifact name of a schema object, by identity. A schema registered under
 * two names is a registration error — the artifact a route points at would
 * be a coin toss — so the map refuses to build.
 */
const nameOf = new Map<unknown, string>()
for (const [name, schema] of Object.entries(exportedSchemas)) {
  const seen = nameOf.get(schema)
  if (seen !== undefined) throw new Error(`schema exported twice: as ${seen} and as ${name}`)
  nameOf.set(schema, name)
}
function schemaName(schema: unknown, where: string): string {
  const name = nameOf.get(schema)
  if (name === undefined) {
    throw new Error(
      `${where}: schema is not registered in exportedSchemas — register it (and classify it in SCHEMA_IO_INPUT if it is a request or query)`,
    )
  }
  return name
}

export interface RouteArtifactEntry {
  method: string
  path: string
  section: string
  summary: string
  audience: string
  auth: string
  rateLimited: boolean
  ownerTier: boolean
  status: number
  params: { name: string; description: string }[]
  query: string | null
  request: string | null
  requestOptional?: true
  response: string | null
  contentType?: string
  errors: string[]
  transport: string
  notes?: string
}

export function routesArtifact(): { sections: typeof ROUTE_SECTIONS; routes: RouteArtifactEntry[] } {
  return {
    sections: ROUTE_SECTIONS,
    routes: ROUTES.map((r) => {
      const where = `${r.method} ${r.path}`
      // Built in two halves so the optional `requestOptional` can be inserted
      // where it belongs, between `request` and `response`. Assigning it
      // afterwards would append it past `transport` — a key set on an object it
      // is not already on goes to the end — and `routes.json`'s key order is
      // part of what the documentation reads.
      const entry: RouteArtifactEntry = {
        method: r.method,
        path: r.path,
        section: r.section,
        summary: r.summary,
        audience: r.audience,
        auth: r.auth,
        rateLimited: r.rateLimited,
        ownerTier: r.ownerTier,
        status: r.status,
        params: r.params.map((p) => ({ name: p.name, description: p.description })),
        query: r.query === null ? null : schemaName(r.query, `${where} query`),
        request: r.request === null ? null : schemaName(r.request, `${where} request`),
        ...(r.requestOptional === true ? { requestOptional: true as const } : {}),
        response: r.response === null ? null : schemaName(r.response, `${where} response`),
        // Same reason `requestOptional` is spread in above rather than assigned
        // afterwards: `routes.json`'s key order is part of what the
        // documentation site reads, and a key set on an object it is not
        // already on goes to the end.
        ...(r.contentType !== undefined ? { contentType: r.contentType } : {}),
        errors: [...r.errors],
        transport: r.transport,
      }
      if (r.notes !== undefined) entry.notes = r.notes
      return entry
    }),
  }
}

const SECURITY: Record<Exclude<RouteEntry['auth'], 'in_handler'>, object[]> = {
  developer: [{ developerSession: [] }],
  developer_or_client: [{ developerSession: [] }, { clientToken: [] }, { serverKey: [] }],
  // fleetless/fleetless#896: the four configuration routes a CI job reaches.
  developer_or_deploy_token: [{ developerSession: [] }, { deployToken: [] }],
  none: [],
  robot_upload: [],
  // 2026-10-02 — plans (#103). The operator bearer token, never reachable
  // through a public host; see `RouteAuth`'s own doc comment.
  ops: [{ opsToken: [] }],
}

/**
 * Every scheme any `RouteAuth` or in-handler credential could name — a
 * superset of what actually ends up in a document. `openApiDocument()`
 * writes only the entries `referencedSchemes` collected from the operations
 * it wrote, so a scheme whose only route never got an operation (`opsToken`,
 * today, since `ops` is `audience: 'internal'`) is not advertised to a reader
 * the document says nothing else about.
 */
const ALL_SECURITY_SCHEMES: Record<string, object> = {
  developerSession: { type: 'http', scheme: 'bearer', description: 'A developer session token from the console login.' },
  supportSession: { type: 'http', scheme: 'bearer', description: 'The original Console support-session bearer, bound to the pending renewal flow.' },
  clientToken: { type: 'http', scheme: 'bearer', description: 'An end-user token from the client login or the hosted login.' },
  serverKey: { type: 'http', scheme: 'bearer', description: 'An app server key (`flk_…`).' },
  deployToken: { type: 'http', scheme: 'bearer', description: 'A deploy token (`fld_…`): the configuration of the robots it names, nothing else.' },
  opsToken: { type: 'http', scheme: 'bearer', description: 'An operator bearer token (`OPS_API_TOKEN`); never reachable through a public host.' },
}

/**
 * **`auth: 'in_handler'` covers distinct credentials, not one**, so a single
 * blanket entry in `SECURITY` was wrong: it said `security: []` — *this route
 * needs no authentication* — about `POST /mcp`, which needs an OAuth access
 * token and answers `401` with a `WWW-Authenticate` challenge without one.
 *
 * `POST /mcp`'s bearer is an OAuth access token, which `clientToken` already
 * describes. The two asset-link routes carry their signed token **in the
 * path**, and OpenAPI has no security scheme for that — `apiKey` covers a
 * header, a query parameter or a cookie, and nothing else — so `[]` plus a
 * sentence at the top of the operation description is the honest form. It is
 * the one case where an empty list is a statement rather than an oversight,
 * which is why it is written here beside the other two rather than inherited.
 *
 * Console's support-renewal failure route needs the original support bearer
 * even after another flow has won its generation. Its handler validates that
 * bearer and the PKCE proof before the generation-fenced transaction.
 *
 * Keyed by `METHOD /path`, and a test holds its keys to `IN_HANDLER_ROUTES`:
 * a further in-handler route added without a decision here would otherwise
 * inherit the same silent `[]` this comment exists to have removed.
 */
const MCP_APP = MCP_APP_PATHS(':appIdentifier')

export const IN_HANDLER_SECURITY: Record<string, object[]> = {
  'POST /console/support/renew/fail': [{ supportSession: [] }],
  'POST /mcp': [{ clientToken: [] }],
  // The per-app endpoint's three verbs carry the same OAuth access token, and
  // the two that answer `405` carry it too: the app, its switch and the bearer
  // are all checked before the transport is reached, so a caller without one
  // gets the `401` challenge rather than the method refusal.
  [`POST ${MCP_APP.endpoint}`]: [{ clientToken: [] }],
  [`GET ${MCP_APP.endpoint}`]: [{ clientToken: [] }],
  [`DELETE ${MCP_APP.endpoint}`]: [{ clientToken: [] }],
  // **The one optional bearer in the manifest**, and OpenAPI spells optional as
  // "this scheme, or nothing": the empty requirement object is the second
  // alternative. Written as two entries rather than `[]`, which would say the
  // token is never read — it is, and `already_granted` is what it changes.
  'GET /api/client/mcp/interactions/:id': [{ clientToken: [] }, {}],
  // Two-factor setup takes either the sign-in challenge in the body or the
  // app user's bearer: the same "this scheme, or nothing" spelling, since the
  // challenge is not a scheme OpenAPI can name.
  'POST /api/client/two-factor/setup': [{ clientToken: [] }, {}],
  'POST /api/client/two-factor/setup/confirm': [{ clientToken: [] }, {}],
  'GET /api/asset-links/:token': [],
  'GET /api/asset-links/missing': [],
}

/** The sentence prepended to the description of an operation whose credential is a path segment. */
const PATH_TOKEN_NOTE = 'The signed token in the path is the credential; no other authentication applies.'

/**
 * **A component and every definition it hides underneath it.**
 *
 * `z.toJSONSchema` extracts a recursive sub-schema into the document's own
 * `$defs` and points at it with `#/$defs/<name>` — a pointer that is correct in
 * a standalone JSON Schema file and **dangling in an OpenAPI document**, where
 * the document root is the whole API and `$defs` is not one of its members. Two
 * components hit this (`types-response` and `fetch-types-response`, both
 * carrying the recursive `typeDefinition`), and the result was fourteen
 * `$ref`s to `#/$defs/__schema0`, which resolves to nothing at all: a tool
 * reading the document either errors or silently treats the field as untyped.
 *
 * So each `$defs` entry is hoisted to a component of its own, named
 * `<component>--<defName>`, and every pointer to it is rewritten. The name is
 * prefixed rather than used bare because zod's generated names are positional
 * (`__schema0`) — two components would otherwise collide on one, and the later
 * hoist would silently win.
 *
 * The rewrite walks the whole value, the hoisted definitions included: a
 * recursive definition refers to *itself* through the same pointer, so
 * rewriting only the parent would leave the inner one dangling and look fixed
 * from the outside.
 */
/**
 * **The editor's keywords, which OpenAPI has no idea what to do with.**
 *
 * `src/config.ts` annotates the config document with `defaultSnippets`,
 * `patternErrorMessage` and `enumDescriptions` so the console's Monaco YAML
 * editor can offer a snippet, explain a failed pattern in words, and gloss an
 * enum member. Those are `monaco-yaml`/`vscode-json-languageservice` vendor
 * keywords: they belong in `artifacts/schema/*.json`, which is the file the
 * editor loads, and nowhere near a document a client generator reads.
 *
 * JSON Schema says an unknown keyword is ignored, so nothing *breaks* — but
 * 122 of them travelled into `openapi.json` as noise a reader has to learn is
 * not part of the API, and one (`defaultSnippets`) carries whole example
 * documents. So they are stripped **here and only here**: the per-file write
 * path below renders straight from zod and keeps every one.
 *
 * Recursive, because they sit on nested properties rather than at the root,
 * and applied after the `$defs` hoist so a hoisted definition is stripped too.
 */
const EDITOR_KEYWORDS = ['defaultSnippets', 'patternErrorMessage', 'enumDescriptions', 'markdownDescription', 'markdownEnumDescriptions']
function stripEditorKeywords<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripEditorKeywords) as unknown as T
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([k]) => !EDITOR_KEYWORDS.includes(k))
      .map(([k, v]) => [k, stripEditorKeywords(v)]),
  ) as unknown as T
}

function componentSchemasRaw(name: string): Record<string, Record<string, unknown>> {
  const schema = exportedSchemas[name as keyof typeof exportedSchemas]
  const { $schema: _dropped, $defs, ...rest } = renderSchema(schema, schemaIo(name))
  const defs = ($defs as Record<string, unknown> | undefined) ?? {}
  const rename = new Map(Object.keys(defs).map((d) => [`#/$defs/${d}`, `#/components/schemas/${name}--${d}`]))
  const rewrite = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(rewrite)
    if (value === null || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        k === '$ref' && typeof v === 'string' && rename.has(v) ? rename.get(v)! : rewrite(v),
      ]),
    )
  }
  const out: Record<string, Record<string, unknown>> = { [name]: rewrite(rest) as Record<string, unknown> }
  for (const [defName, def] of Object.entries(defs)) out[`${name}--${defName}`] = rewrite(def) as Record<string, unknown>
  return out
}

/** The same components, with the editor-only keywords removed — what OpenAPI gets. */
function componentSchemas(name: string): Record<string, Record<string, unknown>> {
  return stripEditorKeywords(componentSchemasRaw(name))
}

/** The component itself, for the one caller that reads a query schema's own `properties`. */
function componentSchema(name: string): Record<string, unknown> {
  return componentSchemas(name)[name]!
}

/**
 * The unstripped render of one component, exported for the test that proves the
 * strip is scoped to OpenAPI. Nothing in the export path calls it: the per-file
 * artifacts are written straight from `z.toJSONSchema` below, not from here.
 */
export function componentSchemaRaw(name: string): Record<string, unknown> {
  return componentSchemasRaw(name)[name]!
}

export function openApiDocument(): Record<string, any> {
  const artifact = routesArtifact()
  const paths: Record<string, Record<string, unknown>> = {}
  const components: Record<string, unknown> = { 'api-error': componentSchema('api-error') }
  // Every scheme name a written operation's `security` actually carries —
  // `opsToken` is a real entry in `ALL_SECURITY_SCHEMES` below because `ops`
  // is a real `RouteAuth` value, but its only route is `audience: 'internal'`
  // and this loop's own `continue` above never writes an operation for one.
  // A document that advertised the scheme anyway would be naming a credential
  // for a surface the document otherwise says nothing about at all.
  const referencedSchemes = new Set<string>()
  for (const r of artifact.routes) {
    if (r.audience === 'internal' || r.transport !== 'http') continue
    const path = r.path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, '{$1}')
    const parameters: object[] = r.params.map((p) => ({ name: p.name, in: 'path', required: true, description: p.description, schema: { type: 'string' } }))
    if (r.query !== null) {
      const q = componentSchema(r.query)
      const required = new Set((q.required as string[] | undefined) ?? [])
      for (const [name, schema] of Object.entries((q.properties as Record<string, unknown>) ?? {})) {
        parameters.push({ name, in: 'query', required: required.has(name), schema })
      }
      // **The query schema itself is deliberately NOT registered as a
      // component.** Its properties are inlined into the parameters above, so
      // nothing in the document ever `$ref`s it — registering it produced
      // fifteen components (seven queries plus the definitions hoisted with
      // them) that no pointer reaches, which is exactly the shape of a
      // dangling name a reader cannot tell from a real one.
    }
    const security = r.auth === 'in_handler' ? IN_HANDLER_SECURITY[`${r.method} ${r.path}`] ?? [] : SECURITY[r.auth as Exclude<RouteEntry['auth'], 'in_handler'>]
    for (const alt of security) for (const name of Object.keys(alt)) referencedSchemes.add(name)
    const operation: Record<string, unknown> = {
      operationId: `${r.method.toLowerCase()}_${r.path.replace(/^\//, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/_+$/, '')}`,
      summary: r.summary,
      tags: [r.section],
      security,
      parameters,
      responses: {
        // **`status` is not always a success.** Two routes exist to refuse —
        // the missing-asset placeholders, whose whole job is to say
        // `404 asset_missing` about a reference nothing resolves — and calling
        // that "Success." in a generated document would state something no
        // caller can ever observe. `routes.ts` declares the status the handler
        // actually answers; this says which of the two kinds it is.
        [String(r.status)]:
          r.status >= 400
            ? { description: 'The only answer this route gives; see the error codes below.' }
            : r.contentType !== undefined
              // **A route that answers bytes has no response schema, and
              // `{ description: 'Success.' }` alone reads as "no body".** Five
              // routes are in that position — the audit CSV, a camera frame,
              // two asset downloads and the URDF — so the media type the
              // manifest declares becomes the response's `content` key. The
              // schema is the OpenAPI spelling for "opaque bytes"; `text/csv`
              // is text, the other four are binary.
              ? { description: 'Success.', content: { [r.contentType]: { schema: r.contentType === 'text/csv' ? { type: 'string' } : { type: 'string', format: 'binary' } } } }
              : r.response === null
                ? { description: 'Success.' }
                : { description: 'Success.', content: { 'application/json': { schema: { $ref: `#/components/schemas/${r.response}` } } } },
        default: {
          description: `An error envelope. Codes this route is known to answer: ${r.errors.map((c) => `\`${c}\``).join(', ') || 'none listed'}.`,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/api-error' } } },
        },
      },
    }
    // The path-token sentence leads, because it is the fact that changes what a
    // reader does: `security: []` on these two says "no scheme applies", and
    // without this it reads as "no credential needed" — the opposite.
    const pathToken = r.auth === 'in_handler' && (IN_HANDLER_SECURITY[`${r.method} ${r.path}`]?.length ?? 0) === 0
    const description = pathToken ? (r.notes === undefined ? PATH_TOKEN_NOTE : `${PATH_TOKEN_NOTE} ${r.notes}`) : r.notes
    if (description !== undefined) operation.description = description
    if (r.request !== null) {
      // A route whose handler reads `request.body ?? {}` accepts a missing body,
      // and `required: true` would document a refusal it does not make.
      operation.requestBody = {
        required: r.requestOptional !== true,
        content: { 'application/json': { schema: { $ref: `#/components/schemas/${r.request}` } } },
      }
      Object.assign(components, componentSchemas(r.request))
    }
    if (r.response !== null) Object.assign(components, componentSchemas(r.response))
    ;(paths[path] ??= {})[r.method.toLowerCase()] = operation
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Fleetless API',
      version: '1',
      description:
        'Generated from the route manifest the cloud is tested against. Request and response shapes are the same JSON Schemas the platform validates with.',
    },
    servers: [{ url: 'https://api.fleetless.dev' }],
    tags: artifact.sections.map((s) => ({ name: s.id, description: s.title })),
    paths,
    components: {
      securitySchemes: Object.fromEntries(Object.entries(ALL_SECURITY_SCHEMES).filter(([name]) => referencedSchemes.has(name))),
      // Code point, not `localeCompare`: that one's ordering depends on the
      // host's ICU data, so the same source could emit two different documents
      // on two machines and the staleness guard would call one of them stale.
      schemas: Object.fromEntries(Object.entries(components).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))),
    },
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const dir = join(import.meta.dirname, '..', 'artifacts', 'schema')
  mkdirSync(dir, { recursive: true })
  for (const [name, schema] of Object.entries(exportedSchemas)) {
    // **Per-schema `io` mode.** Emitting every artifact in zod's *output* mode
    // is the tempting default and it is wrong for half of them.
    //
    // Output mode describes what a value looks like **after** parsing, so a
    // `.default()`ed field is marked `required` — the artifact said a config
    // frame must carry `cameras`, while `robotConfigDoc` promises the opposite
    // and the bridge's runtime keeps that promise. It reaches the handshake
    // itself: `bridgeHello.active_jobs` is `.default([])`, and published as
    // `required` the bridge's own vendored copy would disagree with the
    // contract about a **documented absence** — latent for a bridge that always
    // sends the key, real for any other implementation.
    //
    // The blanket switch was never the fix, and measuring it is what showed
    // why: input mode across all 113 schemas is the correct description for a
    // frame a receiver must accept and **the wrong one for a response**, where
    // output mode states what the server will actually send. Relaxing those
    // would be a different lie in the other direction.
    //
    // So the mode is decided per schema, by direction, and the direction is
    // not a judgement call — it follows from who validates the document:
    //
    //   input   every socket frame, in both directions, because for each one
    //           there is a receiver that validates it against this artifact
    //           (which is the reason these files exist at all); every REST
    //           request body and query; and every shape embedded in one.
    //   output  every REST response, and every entity that only ever appears
    //           inside one.
    //
    // `SCHEMA_IO` below carries that decision for all 113, and the
    // exhaustiveness check underneath makes it structural rather than a note:
    // a schema added without a classification fails the export instead of
    // quietly inheriting output mode, which is exactly how this class survived
    // four releases.
    writeFileSync(join(dir, `${name}.schema.json`), JSON.stringify(renderSchema(schema, schemaIo(name)), null, 2) + '\n')
    console.log(`wrote ${name}.schema.json`)
  }
  const outgoingDir = join(import.meta.dirname, '..', 'artifacts', 'schema-outgoing')
  mkdirSync(outgoingDir, { recursive: true })
  for (const name of BRIDGE_SENT_SCHEMAS) {
    const schema = exportedSchemas[name as keyof typeof exportedSchemas]
    writeFileSync(join(outgoingDir, `${name}.schema.json`), JSON.stringify(renderSchema(schema, 'output'), null, 2) + '\n')
  }
  console.log(`wrote ${BRIDGE_SENT_SCHEMAS.length} outgoing (output-mode) schemas`)
  const constantsPath = join(import.meta.dirname, '..', 'artifacts', 'constants.json')
  writeFileSync(constantsPath, JSON.stringify(exportedConstants, null, 2) + '\n')
  console.log('wrote constants.json')

  writeFileSync(join(import.meta.dirname, '..', 'artifacts', 'routes.json'), JSON.stringify(routesArtifact(), null, 2) + '\n')
  console.log(`wrote routes.json (${ROUTES.length} routes)`)
  writeFileSync(join(import.meta.dirname, '..', 'artifacts', 'openapi.json'), JSON.stringify(openApiDocument(), null, 2) + '\n')
  console.log('wrote openapi.json')
}
