// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { assetStoreRefusedDetails } from './assets.js'
import { limitWayOut, orgLockReason, PLAN_ROBOTS_MAX, planFeature, planId, planLimitKey } from './plans.js'
import { bridgeCancelResultEntry } from './protocol.js'
export { fileTooLargeDetails } from './file-too-large-details.js'
export type { FileTooLargeDetails } from './file-too-large-details.js'
export { cameraOfflineDetails } from './live-start-refusal.js'
export type { CameraOfflineDetails } from './live-start-refusal.js'

/**
 * The one error shape of the REST and realtime APIs: a stable
 * machine-readable code plus a human message; validation errors name the
 * field and the violated rule in `details`.
 */
export const apiError = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.unknown().optional(),
})
export type ApiError = z.infer<typeof apiError>

/**
 * One violated parameter rule. `details` on the envelope stays `unknown` — codes
 * are an open set, so their payloads cannot all be enumerated — but the
 * payload of `parameter_invalid` **is** pinned here, because otherwise every
 * consumer guesses: the cloud emits one shape, the SDK sniffs for two, the
 * console renders a third, and each is right in its own tests.
 *
 * `field` is the **flat key exactly as the caller sent it** — the same string
 * as the `parameterSpec.name` it violated. That is why the parameter form
 * stays flat: a refusal has to name something the caller can find in what
 * they typed, and a console can attach the error to that one input rather
 * than to the form.
 */
export const parameterViolation = z.object({
  field: z.string().min(1),
  /** Which rule failed — `min`, `max`, `enum`, `pattern`, `required`, `undeclared`. */
  rule: z.string().min(1),
  message: z.string().min(1),
})
export type ParameterViolation = z.infer<typeof parameterViolation>

/**
 * The `details` of a `parameter_invalid` refusal. Always at least one
 * violation: a refusal that names none would leave the caller with nothing to
 * fix. All violations are reported at once, not just the first — a caller
 * fixing parameters one round-trip at a time is a caller who gives up.
 */
export const parameterInvalidDetails = z.object({
  violations: z.array(parameterViolation).min(1),
})
export type ParameterInvalidDetails = z.infer<typeof parameterInvalidDetails>

/**
 * The `details` of a `cancel_rejected` refusal: every goal the cancel reached,
 * accepted ones included, each with the `CancelGoal` return code its action
 * server answered — compare `return_code` against `CANCEL_RETURN_CODES`
 * (`none`, `rejected`, `unknown_goal_id`, `goal_terminated`); it is `null`
 * when that goal's server did not answer within the bridge's bound. Always at
 * least one goal: the cloud refuses a cancel only because a goal's server
 * answered `ERROR_REJECTED`. Pinned here for the reason
 * `parameterInvalidDetails` is: a caller parses it instead of reading the
 * shape from prose.
 */
export const cancelRejectedDetails = z.object({
  goals: z.array(bridgeCancelResultEntry).min(1),
})
export type CancelRejectedDetails = z.infer<typeof cancelRejectedDetails>

/**
 * The `details` of an `invalid_code` refusal: how many wrong codes are left
 * before the code is spent. Pinned for the reason `parameterInvalidDetails`
 * is — a sign-in page parses it instead of reading the shape from prose.
 */
export const invalidCodeDetails = z.object({
  attempts_left: z.number().int().min(0).meta({
    description: 'How many more wrong codes this code or challenge takes before it is spent. `0` means the next attempt answers `410 token_spent`.',
  }),
})
export type InvalidCodeDetails = z.infer<typeof invalidCodeDetails>

/**
 * The `details` of a `409 plan_limit` refusal (2026-10-02, fleetless/fleetless#103;
 * the way out since fleetless/fleetless#1355). `history_days` is excluded from
 * `limit` — it sizes a retention window, not a quota an action can exceed.
 * `max` is the effective ceiling the refusal was checked against: the org's
 * own number (for `robots`, the robots it pays for), or — for
 * `asset_bytes_per_robot` — the org's whole pool, `robots × asset_bytes_per_robot`.
 * `plan` is the plan that refused. `lifted_by` is `nextPlanRaising` for
 * `plan` and `limit`; `way_out` is `limitWayOutFor`: what the console offers
 * an owner. Nobody raises a limit by hand.
 */
export const planLimitDetails = z.object({
  limit: planLimitKey.exclude(['history_days']).meta({ description: 'The limit the action would exceed.' }),
  used: z.number().int().nonnegative().meta({ description: 'How much of the limit the org uses now.' }),
  max: z.number().int().nonnegative().meta({
    description: 'The limit. For `robots`, the robots the org pays for; for `asset_bytes_per_robot`, the org\'s whole pool: robots × the plan\'s bytes per robot.',
  }),
  plan: planId.meta({ description: 'The plan whose limit refused.' }),
  lifted_by: z
    .object({
      plan: planId.nullable().meta({ description: 'The cheapest higher plan that raises this limit, or `null` when none does.' }),
    })
    .strict()
    .meta({ description: 'The plan that would lift the limit.' }),
  way_out: limitWayOut.nullable().meta({
    description:
      'What the console offers an owner: `add_robot` at the robot limit of Plus or Pro, `upgrade_pro` on Basic and Plus, `enterprise` on ' +
      'Pro and at 100 robots; `null` for asset storage and on Enterprise.',
  }),
})
export type PlanLimitDetails = z.infer<typeof planLimitDetails>

/**
 * `planLimitDetails` plus the three numbers `assetStoreRefusedDetails`
 * already carries, for the one refusal that answers both at once: a robot
 * asset sync refused because the **org's** pool (not a per-robot ceiling,
 * which no longer exists) has no room left. `store_bytes` and `used_bytes`
 * are the org's totals, the same pool `max` and `used` above describe; they
 * ride twice because the bridge reads these three specific keys off any
 * `409` and a consumer parsing only `assetStoreRefusedDetails` must keep
 * working unchanged.
 *
 * **The two carried-over fields are re-described, not re-typed.** Plain
 * `.extend(assetStoreRefusedDetails.shape)` would publish that schema's own
 * per-robot wording (`'The robot\'s store, in bytes.'`) on a refusal that is
 * never about one robot — so `store_bytes` and `used_bytes` get their own
 * `.meta()` here, org-wide, while keeping the exact same underlying type
 * (`.meta()` clones a schema and only replaces its registered metadata, so
 * the bridge's own parser sees the same shape it always did). `size_bytes`
 * is unchanged: the refused upload's size means the same thing in both
 * contexts.
 */
export const assetPlanLimitDetails = planLimitDetails.extend({
  ...assetStoreRefusedDetails.shape,
  store_bytes: assetStoreRefusedDetails.shape.store_bytes.meta({
    description: 'The org\'s asset pool, in bytes: `robots × asset_bytes_per_robot`.',
  }),
  used_bytes: assetStoreRefusedDetails.shape.used_bytes.meta({
    description: 'Bytes the org\'s assets occupy, across every robot, before this upload.',
  }),
})
export type AssetPlanLimitDetails = z.infer<typeof assetPlanLimitDetails>

/** The `details` of a `403 plan_required` refusal: the feature, the org's own plan, and the cheapest plan that has it (`requiredPlanFor`). */
export const planRequiredDetails = z.object({
  feature: planFeature.meta({ description: 'The feature the action needs.' }),
  plan: planId.meta({ description: 'The org\'s current plan.' }),
  required_plan: planId.meta({ description: 'The cheapest plan that has the feature.' }),
})
export type PlanRequiredDetails = z.infer<typeof planRequiredDetails>

/**
 * The `details` of a `400 robots_above_plan_max` refusal (fleetless/fleetless#1355):
 * the most Plus and Pro sell, and what was asked for.
 */
export const robotsAbovePlanMaxDetails = z.object({
  max: z.literal(PLAN_ROBOTS_MAX).meta({ description: 'The most robots Plus and Pro sell. More is Enterprise, by contract.' }),
  requested: z.number().int().meta({ description: 'The robots the request asked for.' }),
}).strict()
export type RobotsAbovePlanMaxDetails = z.infer<typeof robotsAbovePlanMaxDetails>

/** The `details` of a `403 org_locked` refusal: why the org is locked, matching `orgLock.reason`. */
export const orgLockedDetails = z.object({
  reason: orgLockReason.meta({
    description:
      '`payment`: a payment is missing. `plan_ended`: the plan ended without a choice of what stays, over Basic\'s limits; an owner ' +
      'chooses what stays. `migration`: the org did not choose what stays when the beta ended.',
  }),
})
export type OrgLockedDetails = z.infer<typeof orgLockedDetails>

/**
 * The `details` of a `502 payment_provider_unavailable` refusal (2026-10-04,
 * fleetless/fleetless#104; Stripe since fleetless/fleetless#1355): Stripe did
 * not answer, or answered with an error, so nothing changed. A retry with the
 * same `operation_key` reuses Stripe's idempotency key and creates nothing
 * twice. `status` is Stripe's own HTTP status, `null` for a timeout.
 */
export const paymentProviderUnavailableDetails = z.object({
  provider: z.literal('stripe').meta({ description: 'The payment provider: Stripe.' }),
  status: z.number().int().nullable().meta({ description: "Stripe's own HTTP status, or `null` when the request timed out instead of answering." }),
})
export type PaymentProviderUnavailableDetails = z.infer<typeof paymentProviderUnavailableDetails>

/**
 * The `details` of a `409 confirmation_required` refusal: the preview as it is
 * now, which carries the `token` that confirms it. Sent when a publish, a
 * restore, a purge or an import would change or remove data and the request
 * brought no token, or one for data that has changed since.
 */
export const confirmationRequiredDetails = z
  .object({
    preview: z.unknown().meta({
      description:
        'The current preview of the operation, with its `token`: a `collectionsSchemaPreview` for a publish, a `collectionsRestorePreview` for a restore, a `collectionsPurgePreview` for a purge and a `collectionImportPreview` for an import. Confirm it by sending that `token` as `confirm`. A publish that names a `source_sha256` which is not the saved draft\'s, because the draft was saved again since it was previewed, is refused the same way with a preview whose `token` can be `null` (no effects, nothing to confirm): read this preview, then publish again with its `source_sha256`, and with its `token` as `confirm` when it has one.',
    }),
  })
  .strict()
export type ConfirmationRequiredDetails = z.infer<typeof confirmationRequiredDetails>

/**
 * The `details` of a `409 record_referenced` refusal. Counts only: the caller
 * may not be allowed to read the records that point here, so neither their
 * ids nor their values are told. Nor is the key of a collection the caller may
 * not read, for the reason `collection_not_found` is answered for one: the list
 * names only collections the caller may read, and it is empty when every
 * collection that points here is one they may not.
 */
export const recordReferencedDetails = z
  .object({
    references: z
      .array(
        z
          .object({
            collection: z.string().min(1).meta({ description: 'The key of a collection that has records pointing at this one.' }),
            count: z.number().int().min(1).meta({ description: 'How many records of that collection point at it.' }),
          })
          .strict(),
      )
      .meta({
        description:
          'The collections whose records reference the record, each with how many. Only collections the caller may read are named, so the list is empty when the records that point here are all in collections the caller cannot read; the refusal still stands.',
      }),
  })
  .strict()
export type RecordReferencedDetails = z.infer<typeof recordReferencedDetails>

/** The `details` of a `409 record_changed` refusal: the revision the record is at now, for the caller to read it again. */
export const recordChangedDetails = z
  .object({
    revision: z.number().int().min(1).meta({ description: 'The current revision of the record, which is not the `expected_revision` that was sent.' }),
  })
  .strict()
export type RecordChangedDetails = z.infer<typeof recordChangedDetails>

/** The `details` of a `400 reference_invalid` refusal: which reference field, and why its value was refused. */
export const referenceInvalidDetails = z
  .object({
    field: z.string().min(1).meta({ description: 'The key of the reference field.' }),
    reason: z.enum(['missing', 'other_robot', 'not_readable']).meta({
      description:
        '`missing`: no record of the target collection has that id. `other_robot`: the target belongs to another robot than the record that points at it. `not_readable`: the caller may not read the target collection.',
    }),
  })
  .strict()
export type ReferenceInvalidDetails = z.infer<typeof referenceInvalidDetails>

/** The `details` of a `400 required_missing` refusal: every required field the write would leave empty. */
export const requiredMissingDetails = z
  .object({
    fields: z.array(z.string().min(1)).min(1).meta({ description: 'The keys of the required fields that have no value.' }),
  })
  .strict()
export type RequiredMissingDetails = z.infer<typeof requiredMissingDetails>

/**
 * The `details` of a `400 role_cycle` refusal: the loop the change would have
 * made, along the `inherits` edges, as `[a, b, a]` — the first key again at
 * the end. A role that inherits from itself is `[a, a]`.
 */
export const roleCycleDetails = z.object({
  cycle: z.array(z.string()).min(2).meta({
    description: 'The keys along the loop, in order, ending with the key the loop started from: `["a", "b", "a"]`.',
  }),
})
export type RoleCycleDetails = z.infer<typeof roleCycleDetails>

/**
 * The codes in use today. The wire deliberately allows any string — this
 * list is the shared vocabulary, not a closed set, so a new refusal never
 * needs a contracts release before it can be reported honestly.
 */
export const ERROR_CODES = [
  // Core.
  'not_found',
  'validation_error',
  'bad_request',
  'unknown_datapoint',
  'invalid_token',
  'protocol_mismatch',
  /**
   * The cloud's `hello_error` for a bridge whose `protocol_version` is below
   * every version it serves — since protocol 5, anything below 5. Its message
   * names the bridge release to install (`LATEST_BRIDGE_VERSION`, 6.0.0 at
   * the cut), because "too old" alone leaves an operator guessing how far to
   * upgrade. Distinct from `protocol_mismatch`, the generic refusal for a
   * version the cloud cannot place: this one says which way the gap runs and
   * what closes it. Reaches the robot's detail view as `last_hello_error`.
   */
  'bridge_too_old',
  'invalid_frame',
  // Configuration.
  'duplicate_slug',
  'reserved_slug',
  /**
   * `POST /api/robots/:id/config/rename-slug`'s `from` names nothing in the
   * draft — distinct from `unknown_datapoint`, which is a read against a
   * *published* config; a rename only ever inspects the draft.
   */
  'unknown_slug',
  'unknown_field_path',
  /**
   * A warning, not a refusal (fleetless/fleetless#1222): a datapoint exposes a
   * whole `nav_msgs/msg/OccupancyGrid`, `sensor_msgs/msg/PointCloud2`,
   * `sensor_msgs/msg/Image` or `sensor_msgs/msg/CompressedImage` without
   * `field`. Such a value is usually larger than `BRIDGE_FRAME_MAX_BYTES`,
   * and one over it is dropped. Decided by type name alone: a 100×100 grid
   * fits.
   */
  'datapoint_large_message',
  'unknown_type',
  'unknown_topic',
  'invalid_rate',
  'invalid_range',
  'config_conflict',
  // Reading.
  'no_data',
  // Talking to the robot.
  'robot_offline',
  /**
   * The cloud has heard nothing — heartbeat or real progress — from a
   * running job for longer than it tolerates while the bridge is connected:
   * `patience_ms` until the first report, `JOB_HEARTBEAT_TIMEOUT_MS` after
   * it. `job.error.code` on `unknown`, not `lost`: silence is the cloud's
   * guess, so it asks the bridge with `job_query` and the answer resolves the
   * job — running again clears this code, an end replaces it.
   */
  'bridge_timeout',
  // Identity and rights. `forbidden` is deliberately the answer both
  // for "your role does not grant this" and for "there is no such slug":
  // rights are the only filter, and a caller must not be able to map
  // the configuration of an app they have no rights in.
  'unauthorized',
  'forbidden',
  'invalid_credentials',
  'token_expired',
  /**
   * `401`: the session's credential no longer counts: its refresh family was
   * revoked, its `token_version` bumped, or (fleetless/fleetless#1461) the
   * membership in the token's organisation ended. An access token answers it
   * too once its membership has ended, not only a refresh. Sign in again.
   */
  'token_revoked',
  /* `invite_expired` and `invite_used` were removed on 2026-09-05 — same
   * reasoning and evidence as `not_a_member`: a `grep` across contracts, cloud,
   * sdk, console and bridge found only their own entries here and one test
   * asserting those entries existed. Nothing has ever emitted either.
   *
   * They were written for `POST /api/client/invitations/accept`, to tell an
   * expired invitation from an already-accepted one. That route answers `410
   * token_spent` to both, and to an unknown token and a revoked one as well —
   * see that code's own entry for why. Keeping two codes for a distinction the
   * wire deliberately refuses to make is the third failure mode in this
   * project's list: a documented refusal no caller can receive, which a reader
   * would reasonably branch on. */
  /**
   * The address is already taken — **globally, across every org**.
   *
   * A Fleetless user's email is globally unique: one address is exactly one
   * account, and this code means *somebody, somewhere already has this
   * address*. There is no per-org reading of it. From the cloud release that
   * serves several organisations per account (fleetless/fleetless#1461) an
   * account in another organisation is invited like any address, so a team
   * invitation no longer answers it; a member of the inviting organisation is
   * `409 already_member`. A cloud without `multi_org` still answers it there.
   *
   * It stays an answer to a *write* an authenticated caller made — signing up,
   * inviting or creating — never to a login, which may not say whether an
   * address exists. The app-user surface has the same split: creating a user
   * through the developer-authenticated route may answer `email_taken`, while
   * `POST /api/client/register` answers `202` either way. On an app user the
   * code means *this app already has this address*, since app-user email is
   * unique per app rather than globally.
   */
  'email_taken',
  'identifier_taken',
  'weak_password',
  /* `not_a_member` is gone. It had no producer anywhere, and its vocabulary was
   * a deleted model's — "member" of an app's pool, in a platform whose access is
   * an assignment. A code that nothing emits, whose noun no longer exists, is a
   * refusal a consumer must still branch on and can never receive. The refusals
   * that do the work are `forbidden` (silent about existence) and
   * `tier_required` (about the caller's own tier). */
  /**
   * The account itself is blocked — distinct from `forbidden` on purpose: it
   * tells the account holder something about *their own* account, and reveals
   * nothing about any other principal or about what exists.
   *
   * **It has no producer today.** No user table carries a `status` column, and
   * removing a user's assignments is what withdraws access instead. The cloud
   * still has code paths shaped to carry this refusal, but nothing constructs
   * one, so no caller can receive it.
   *
   * Kept, like `mcp_disabled` and for the same reason: the reserved shape is
   * the point, and a code removed from the vocabulary is a code the next
   * producer re-invents differently. But **do not list it as a refusal of any
   * route** — that would document an answer no caller can receive.
   */
  'account_blocked',
  // The command path.
  /** One job per action slug; the refusal carries what is running. */
  'busy',
  /** A parameter failed its declared rule; details name the field and the rule. */
  'parameter_invalid',
  /**
   * The action server refused a cancel request — `CancelGoal` answered
   * `ERROR_REJECTED` (the bridge's `cancel_result`). The caller's cancel is
   * refused with this code, never reported as success; `details.goals` carry
   * each goal's `job_id`, `goal_id` and `return_code`. Whether the goal ends
   * anyway is what its `job_update` says afterwards.
   */
  'cancel_rejected',
  /**
   * `Job.error.code` on `lost` when a terminal goal status was observed but
   * its result could not be recovered within the bounded wait, or when the
   * bridge or cloud establishes loss without a more specific cause. The
   * message says which path occurred. Distinct from `action_server_lost`
   * (server disappearance before terminal status) and
   * `job_unknown_to_bridge` (confirmed not-known job).
   */
  'job_lost',
  /**
   * `Job.error.code` on `lost` after an org Owner explicitly verifies the
   * robot is physically stopped and releases one held job. This records a
   * human safety assertion, not a bridge statement or a timer decision.
   */
  'operator_verified_stopped',
  /**
   * The bridge confirms it does not know this job after reconciliation,
   * rather than merely omitting it from `hello.active_jobs`. For an action,
   * no goal the bridge cannot attribute is active on the job's action any
   * more, so none of them can be it. A `job.error.code` on `lost`, final:
   * how an `unknown` job the bridge has no word about ends. A service job,
   * which has no goals to look at, gets it as soon as the bridge does not
   * know it; so does a job whose
   * persisted goal the action server no longer knows (its result expired).
   * Distinct from `job_lost`, which needs no more specific cause, and from
   * `bridge_disconnected`/`bridge_timeout`, the cloud's guesses that make
   * a job `unknown` in the first place.
   */
  'job_unknown_to_bridge',
  /**
   * The robot's action server vanished before reporting terminal status —
   * the bridge's own liveness check found `server_is_ready()` false for
   * three seconds straight and
   * gave up waiting for it to come back. A `job.error.code` on `lost`: the
   * outcome the goal actually reached is unknown, so `lost` — not `failed` —
   * is the honest state, and this code says why.
   */
  'action_server_lost',
  /** The action ended with a ROS status other than succeeded; `job.error.code` on `failed`. */
  'action_failed',
  /** The action server rejected the goal outright; `job.error.code` on `failed`. */
  'goal_rejected',
  /** Sending the goal to the action server itself raised; `job.error.code` on `failed`. */
  'goal_send_failed',
  /** Asking the action server for its result raised; `job.error.code` on `failed`. */
  'result_failed',
  /** A goal accepted after its own timeout could not then be cancelled; `job.error.code` on `lost`. */
  'goal_uncontrollable',
  /**
   * The robot stayed offline for longer than `JOB_OFFLINE_GRACE_MS` while a
   * job was running. `job.error.code` on `unknown`, not `lost`: the cloud
   * does not know how the job stands, and the reconnecting bridge's
   * `hello.active_jobs` resolves it — running again clears this code, an end
   * replaces it, and a job the bridge does not know becomes `lost` with
   * `job_unknown_to_bridge`.
   */
  'bridge_disconnected',
  /**
   * The job's action or service no longer exists in the published
   * configuration — a republish invalidated it while it was running.
   * `job.error.code` on `cancelled`.
   */
  'config_changed',
  /** Another user holds this publisher and has not been quiet long enough. */
  'publisher_busy',
  /** A well-formed realtime frame this server does not know — the socket stays open. */
  'unknown_command',
  /**
   * The slug exists and is granted, but has nothing to observe — a publisher
   * has no job and no stream. Distinct from `unknown_datapoint` on purpose:
   * answering "no such slug" about one the caller was granted is a lie, and
   * it sends them looking for a configuration mistake that is not there.
   */
  'not_subscribable',
  // Cameras.
  /**
   * The robot is connected but this camera is not publishing. On `POST
   * .../live` it means the robot refused the current attempt to start:
   * `details` is `cameraOfflineDetails` (`refusal`), and the message is the
   * cloud's fixed sentence for it, never the robot's own words.
   */
  'camera_offline',
  /**
   * Nothing has been captured yet. An answer, not a failure: a camera
   * configured a moment ago has no frame, and serving an older one from a
   * different camera — or none, silently — would both be worse.
   */
  'no_snapshot_yet',
  /** Live cannot start: no media server, no token, or the bridge refused. */
  'live_unavailable',
  /**
   * The slug exists and is granted, but is not the kind this verb addresses —
   * subscribing to a datapoint with an action helper, calling a service
   * helper on an action. Answering instead of falling silent is the point:
   * silence is also what an idle slug looks like, so it tells the caller
   * nothing.
   */
  'wrong_kind',
  // Retention and history.
  /**
   * The slug exists and is granted, but is configured live-only, so there is
   * no history to return. An empty array would be indistinguishable from a
   * recorded datapoint that happens to have no samples in the range, and the
   * two need completely different actions from the developer: one is "turn
   * recording on", the other is "look at a different window".
   */
  'not_recorded',
  /**
   * `min`/`max`/`avg` was asked of a value that is not a number, and no
   * numeric `field` was named. Refusing beats coercing: an average of
   * booleans or strings is a number that means nothing, and it would be
   * charted as confidently as a real one.
   */
  'not_aggregatable',
  /**
   * An org quota is exhausted. The message names **which** one —
   * "quota exceeded" without saying which is a dead end for whoever has to
   * act on it. Recording stops; live values keep flowing, because a storage
   * limit is not a reason to take a robot away from its operator.
   */
  'quota_exceeded',
  /**
   * A named credential cannot be deleted because cameras still reference it.
   * Refusing beats deleting: a shared credential typically serves several
   * cameras across several robots, so a blind rotation is exactly how one of
   * them silently stops working — on a robot the developer had forgotten
   * about. The details carry `used_by`, so the answer names what to fix
   * rather than only what went wrong.
   */
  'credential_in_use',
  /**
   * An action goal was never accepted — no server answered within the
   * bridge's patience. Distinct from `failed`, which
   * means the robot tried: nothing tried here. It exists so a slug whose ROS
   * server is absent cannot stay wedged forever with the platform reporting
   * a machine as busy doing something it never started.
   */
  'goal_timeout',
  // Deletion.
  /**
   * A robot cannot be deleted while a live session is open. Refusing beats
   * deleting for the same reason `credential_in_use` does: the session
   * belongs to somebody who is watching right now, and taking it away
   * without a word is indistinguishable from a crash. `?force=true` says
   * "yes, I know" — the caller has to say it, rather than the platform
   * deciding for them.
   */
  'robot_in_use',
  /**
   * A deletion destroyed some of a robot and then failed. The robot still
   * exists and is **not intact**; retrying the delete is the way out.
   *
   * It exists because the alternative is a generic `internal_error`, which
   * says "nothing happened" — and a caller who reads that goes looking for a
   * transient glitch. What it can hide is configuration, drafts, types and
   * hundreds of thousands of rows already gone, the robot still listed, and no
   * audit event. A failure that cannot be told apart from a no-op is how that
   * state stays invisible.
   */
  'robot_deletion_partial',
  // Addressing.
  /**
   * The bridge will not queue another job: its queue is full.
   *
   * The queue was **unbounded**, which is not the same as generous — it is a
   * robot that accepts a thousand goals it will never reach, reports every
   * one of them as queued, and runs out of memory rather than saying no. A
   * bound turns that into an answer the caller can act on, which is the whole
   * of the difference.
   *
   * It rides on **`job.error.details`** as `jobQueueFullDetails`, not on an
   * `apiError` envelope — and that distinction is load-bearing. A full queue
   * is discovered by the *bridge*, after the cloud has already answered the
   * invoke with a minted job, so it can never be the refusal of the call. It
   * reaches the caller as the job's terminal failure.
   *
   * The numbers ride with it for the reason `publisher_busy` carries
   * `retry_after_ms`: a refusal that names a state and no action leaves the
   * caller to busy-loop.
   */
  'job_queue_full',
  /**
   * An id in the path or body is not a uuid at all.
   *
   * **Path and query only.** A malformed uuid in a *body* is caught by the
   * body schema first and answers `validation_error` — the same mistake under
   * two codes, split by where the id sat. Stated here rather than promised
   * away: a consumer branching on `invalid_uuid` must not expect it for a body
   * field. Unifying the two would mean refusing before schema validation on
   * every route that takes an id.
   *
   * Distinct from `not_found`, which was the answer for both and made a
   * **typo indistinguishable from a deletion**. A developer whose client
   * concatenated a template variable wrong got a clean `404` and went looking
   * for a robot they had never lost. It says nothing about existence — it is
   * refused before any lookup — so it leaks nothing that `not_found` did not.
   */
  'invalid_uuid',
  /**
   * A paging `cursor` the server cannot continue from: malformed, made for
   * another list, or from a stored ROS graph that has been replaced since
   * (fleetless/fleetless#897). The answer is to start again without one; a
   * page that silently continued over a new graph would skip or repeat
   * entries without saying so.
   */
  'invalid_cursor',
  // Identity, and the limit that has to exist before it.
  /**
   * Too many attempts. The details carry `retry_after_ms` (`Retry-After` in
   * seconds), as `publisher_busy` does: a refusal that names a state and no
   * action leaves the caller to busy-loop, which on *this* code is the attack.
   *
   * It must be answerable **before** any password verification. A limiter that
   * refuses after argon2 has run has not removed the denial of service, it has
   * only added a message to it — and that is invisible to every test that
   * checks the status code, which is why the gate measures the *cost* of a
   * refusal and not merely its shape.
   */
  'rate_limited',
  /**
   * The caller's **tier** is insufficient — an org Member reaching for what
   * only an Owner may do. Distinct from `forbidden`, which stays deliberately
   * silent about existence: this one says nothing about the target
   * either, only about the caller's own role, which they can already read.
   *
   * Without it, "ask an owner to do this" and "you have the wrong id" are the
   * same answer, and only one of them is worth acting on.
   */
  'tier_required',
  /**
   * A password reset or invitation token has been spent, or has expired.
   * Deliberately one code for both: distinguishing them tells a stranger
   * whether a token ever existed, and the recovery is identical either way —
   * ask for a new link.
   *
   * The same code answers an emailed sign-in code that is spent, expired or
   * out of attempts, and a two-factor challenge past its five minutes: the
   * recovery is the same — ask for a new code, or start the sign-in again.
   */
  'token_spent',
  // The command path, continued.
  /**
   * A **service call** was dispatched and never returned. Distinct from
   * `goal_timeout`, which means an action goal was never *accepted* — nothing
   * tried there; here the robot was asked and stopped answering.
   *
   * It exists because the bridge previously bounded a hung service with
   * nothing at all: `_invoke_service` took no patience, so the caller got
   * `bridge_timeout` from the cloud while the job stayed `running` forever on
   * both sides and the slug busy for good. rclpy's
   * `Client.remove_pending_request` abandons the pending future cheaply, so
   * unlike the action path this one can guarantee the callback never fires
   * late.
   */
  'service_timeout',
  // The asset store.
  /**
   * A URDF references a mesh the store does not have. Distinct from
   * `not_found` on the URDF itself: the URDF is present and readable, and the
   * thing to fix is a sync that came back incomplete, not a missing robot.
   *
   * It exists because the alternative is a renderer drawing a robot with
   * missing limbs and no explanation — a failure that surfaces far from its
   * cause, in somebody else's application.
   */
  'asset_missing',
  // The hosted authorization server.
  //
  // **This comment was wrong in its first form and a teammate followed it
  // faithfully into a conformance bug.** It said these were "management-side
  // codes only" and then listed two whose only producer is the dynamic client
  // registration endpoint,
  // which is an OAuth endpoint. Read literally — correctly — that instructs
  // you to answer a *standard* client with an `apiError` body it cannot parse.
  //
  // The rule is unchanged and the placement of these two was the error: the
  // OAuth endpoints answer in RFC 6749's own error shape, always, including
  // their policy refusals. The Fleetless reason rides along in
  // `oauthError.fleetless_code`, so `error` stays what a standard client reads
  // and the distinction between "not opted in" and "ceiling full" survives.
  //
  // These codes therefore appear in BOTH places by design: as the value of
  // `fleetless_code` inside an RFC envelope at the registration endpoint
  // (`/mcp/oauth/register` today), and as an ordinary `apiError` code at the
  // developer-facing management routes.
  //
  // Every code below has a producer. An enum value with no producer is a
  // refusal a caller can never receive and a consumer must still branch on.
  /**
   * The app has not opted in to dynamic client registration. A normal app has
   * no reason to accept self-registering clients, so the flag is off by
   * default and this is the answer — distinct from `forbidden`, because it
   * tells the *developer* something actionable about their own app rather
   * than telling a stranger what exists.
   */
  'dynamic_registration_disabled',
  /**
   * The per-app ceiling on dynamically-registered clients is reached. Carries
   * both numbers for the same reason `job_queue_full` does.
   */
  'client_limit_reached',
  /**
   * The organization already holds `DEPLOY_TOKEN_LIMIT` live deploy tokens
   * (fleetless/fleetless#896). `details` is `deployTokenLimitDetails`
   * (`{ limit, count }`), after `client_limit_reached`. Revoking one frees a
   * place; a revoked token never counts.
   */
  'deploy_token_limit_reached',
  /**
   * A live deploy token of the organization already has this name
   * (fleetless/fleetless#896). Names identify a token in the audit and the
   * configuration history, so two live ones may not share one; a revoked
   * token's name is free again.
   */
  'deploy_token_name_taken',
  /**
   * The developer's IdP could not be reached or its discovery document could
   * not be read. Distinct from `server_error` on purpose — the fault is in a
   * system Fleetless does not run, and the developer is the only one who can
   * fix it.
   */
  'idp_unavailable',
  // The MCP server, and a THIRD dialect on the same process.
  //
  // The correction above is about two dialects; there are now three, and the
  // MCP endpoint speaks the one that is neither. **Inside the protocol** —
  // once a request is a JSON-RPC message — `/mcp/<app>` answers **JSON-RPC
  // errors**, never `apiError` and never `oauthError`. An MCP client is a
  // general-purpose implementation of somebody else's specification, and a
  // body it cannot parse is indistinguishable from a broken server.
  //
  // **The claim is narrower than it first reads.** The five refusals that happen
  // *before* a bearer token is read — unknown app or MCP off (`404`), no or
  // bad token (`401`), foreign `Origin` (`403`), `GET`/`DELETE` (`405`),
  // malformed body (`400`) — are plain HTTP and answer `apiError`, exactly as
  // every other route does. That is deliberate and it is safe: what a
  // conforming MCP client reads at that layer is the RFC 6750
  // `WWW-Authenticate` **header**, which is correct and present, not the body.
  //
  // So the rule is about the JSON-RPC layer, and the transport layer below it
  // is ordinary HTTP. Stating it as "never `apiError` anywhere" was the
  // kind of tidy sentence that is easier to remember than the truth — and
  // this file has now produced two of those about itself.
  //
  // So the two codes below appear at the **management** routes only — the
  // console asking about an app or a role. Nothing in `/mcp/<app>` produces
  // them, and if one ever seems to belong there, the answer is a JSON-RPC
  // error whose message says the same thing.
  /**
   * **This app does not serve an MCP endpoint** — `appAuthConfig.mcp_enabled`
   * is off. `403` from the app's whole OAuth surface, not merely from its tool
   * calls, and re-read on every request rather than cached off a token, so
   * turning it off bites at the next call.
   *
   * **It has had a switch, lost it, and has one again, which is why the
   * history is worth keeping.** It was reserved for a per-app `mcp_enabled`
   * flag; the central-MCP cut deleted the per-app `/mcp/<identifier>` endpoint
   * that flag gated, and 2026-08-29 removed the field itself from `app`, so
   * the code stood for a year with nothing able to produce it. The
   * per-app endpoint is back, with the switch on `appAuthConfig` rather than on
   * `app`, and this is its refusal again.
   *
   * The lesson that survives is about the year in between: an enum member with
   * no producer is not harmless, because a reader arriving at it takes it for
   * a live refusal. Say which it is, and say when it changes.
   *
   * **It has one producer already, ahead of the gate it describes**: `POST
   * /mcp` answers it to an `mcp_session` token whose subject is an app user,
   * because the central endpoint serves the team only. No client can hold such
   * a token yet — only a test mints one — and the `appAuthConfig.mcp_enabled`
   * gate arrives with the per-app endpoint.
   *
   * `tool_not_available` below still has no producer — `grep` finds it nowhere
   * in the cloud's source. Named as unproduced, for the same reason.
   */
  'mcp_disabled',
  /**
   * A tool the caller cannot use on this robot — because the role grants
   * neither the slug it needs nor the capability behind it.
   *
   * **Deliberately one code for both**: to a developer holding the console,
   * the role's datasheet (`mcpRobotDatasheet`) already lists every exposure
   * the role does grant, so a second code would split an outcome nobody acts
   * on differently. To anyone else the two must be indistinguishable anyway,
   * because rights are the only filter.
   */
  'tool_not_available',
  // Capabilities.
  /**
   * An app-wide **capability** the caller's role does not grant — today
   * `assets` (`GET /api/robots/:id/assets` and the URDF/by-id byte routes)
   * and `job_history` (`GET /api/robots/:id/jobs/history`). The message
   * names which one.
   *
   * **Distinct from `forbidden`, and the distinction is the point.**
   * `forbidden` is deliberately silent about existence, because roles are the
   * only filter and a slug the caller cannot use must be indistinguishable
   * from a slug that is not there. A capability is not a slug: it is a
   * switch in the console that the developer owns, and the caller reaching
   * this refusal has already been proven to reach the robot. Answering
   * `forbidden` there tells a developer only that they may not — not which
   * toggle to flip — and a promise the console makes is exactly what these
   * capabilities have historically failed to keep.
   *
   * Both capability gates answer with this code. One decision with two codes
   * would make a client branch on which route it called.
   */
  'capability_required',
  // Org-central identity.
  /**
   * **An org must keep at least one Owner**, so the last one is neither
   * deletable nor demotable. 409, on both `DELETE /api/org/users/:id` and
   * `PATCH /api/org/users/:id/tier`.
   *
   * A code the server sends must be in this list, or a consumer switching
   * exhaustively over `ERROR_CODES` cannot handle it. Nothing compares the two
   * automatically, because the cloud's error helper takes a bare string.
   *
   * Deliberately not `forbidden` or `tier_required`: an Owner reaching this
   * has every permission the act needs. The refusal is about the org's
   * remaining state, and the remedy — promote somebody first — is nothing the
   * caller could infer from a silence about existence.
   */
  'last_owner',
  /* `role_name_taken`, `role_in_use` and `last_role` are gone with the per-app
   * role routes they answered; organization roles bring their own refusals. */
  // Organization roles.
  /**
   * `400`: the change would make a role inherit from itself, directly or
   * through other roles. Nothing was written. `details` is `roleCycleDetails`,
   * the loop as `[a, b, a]`.
   *
   * Raised when a role is created or its `inherits` changes. Renaming and
   * deleting a role are never refused for the roles that depend on it: what is
   * left dangling turns into a warning.
   */
  'role_cycle',
  /**
   * `409`: the organization already has a role with that key, on a create or on
   * a rename to a key that is in use. Nothing was written; pick another key.
   */
  'role_key_taken',
  /**
   * `409`: the call changes many places at once and has to be confirmed with
   * the token of its current preview. `details` is that preview, with the
   * token in its `confirm` field; repeat the same request with `confirm` set
   * to it and the call applies. The shape of the preview belongs to the call
   * that answers it: for renaming an organization role with
   * `update_references` it is `roleRenamePreview`.
   *
   * App collections use the code for a publish, a restore, a purge and an
   * import that would change or remove data and brought no token. There
   * `details` is `confirmationRequiredDetails`: `{ preview }`, the current
   * preview of the operation, whose `token` is sent back as `confirm`. The
   * answer is not "someone else got there first" but "this is exactly what
   * would happen now, say yes to it".
   *
   * A token fits the effects its preview lists and nothing else. When
   * anything those effects cover has changed since, the call answers a new
   * preview instead of applying on a stale token, so what is applied is always
   * what the caller was shown.
   */
  'confirmation_required',
  // OIDC federation.
  /**
   * **The target is in a state that refuses the operation** — not the caller's
   * rights, not the target's existence, but *what the target currently is*.
   * 409.
   *
   * It exists because refusals of this shape were riding a `400
   * validation_error` with a `rule` string: the body is well-formed and names a
   * real target whose *state* is the obstacle. A `400` said "you sent something
   * invalid" for a request that was nothing of the kind, and a bare `rule`
   * string on the validation envelope is not a code a consumer can switch on.
   *
   * Its producers in the two-space model are the ones about an app or an
   * account rather than about a caller — for example a password change on an
   * app user who has no password at all, an OIDC-only account, where the
   * session is live and it is the target's state that refuses.
   *
   * **A tier change aimed at somebody who is not a Fleetless user of this org
   * was listed here and stopped being a producer at the cut.** That refusal
   * had one implementation, the Org Admins membership check; without it `PUT
   * /api/org/users/:id/tier` scopes through `scopedUser` and answers `404
   * not_found`. Left in place, the sentence documented a 409 no caller could
   * receive.
   *
   * Deliberately not `forbidden` (which is silent about existence and about
   * the target) and not `tier_required` (which is about the caller's own
   * rank): a caller reaching this has the rights and named a real thing — the
   * obstacle is the target's state, and the remedy is to change that state or
   * pick a different target, neither of which a silence would reveal.
   *
   */
  'target_state_conflict',
  /**
   * A held-job recovery cannot release the named job: its state changed, the
   * bridge reconnected, or the id no longer matches. The Owner must read the
   * current job and connection state before deciding whether to try again.
   */
  'job_state_conflict',
  // 2026-09-04 — the public site (closed beta).
  /**
   * `403` from the portal's sign-up pages while `SIGNUP_MODE=closed`. Not
   * `forbidden`: nothing about the caller is refused, the door is closed for
   * everyone. The message names the waiting list.
   */
  'signup_closed',

  // Emitted by the cloud, catalogued late.
  //
  // Every one of the five below has had a live producer for some time; what
  // they never had was an entry here. **Each was confirmed by grepping the
  // cloud for its own string before being written down** — the producer named
  // in each comment is a file that was read, not one that was assumed.
  //
  // The type checker is *not* what surfaced them, and that is worth saying.
  // `RouteEntry.errors` is typed `ErrorCode[]`, so it refuses a code an entry
  // *names* — but only one of these five (`wrong_browser`) is named by any entry
  // in the commit that added them. The other four would have stayed
  // uncatalogued had nobody gone looking. The difference matters to whoever adds
  // the sixth: neither the type nor a pass over the route entries is a census of
  // what the cloud actually sends.
  //
  // They are listed in one block, with their producer named, rather than filed
  // by the release that introduced each — the honest record is *when this list
  // learned about them*, not when the cloud started sending them.
  /**
   * `409` from the configuration routes: the draft parses as YAML but its root
   * is not a mapping — a list, a scalar, or an empty document. Distinct from
   * `validation_error`, which is about a field inside a document that *is* one.
   * Produced by the configuration draft route.
   */
  'draft_not_a_document',
  /**
   * `500`. The cloud's own last-resort answer when a handler throws something
   * it has no mapping for, and the code the realtime socket sends for the same
   * state. It says nothing about the request, deliberately: a caller cannot act
   * on it beyond retrying, and the detail belongs in the server's log rather
   * than in a body a stranger receives. Produced by the server's own error
   * handler and by the realtime socket.
   */
  'internal_error',
  /**
   * `422` from `POST /api/robots/:id/jobs/:slug/cancel`: the job exists and the
   * caller may address it, but it is in a state that has nothing left to
   * cancel — already settled, or of a kind that does not support cancellation.
   * Produced by the command layer and mapped onto the job routes.
   */
  'not_cancellable',
  /**
   * `415`. The request carried a body in a media type the route does not read.
   * It is the cloud-wide answer from the content-type parser, not one route's:
   * a caller reaching it never got as far as validation, which is why this is
   * not a `validation_error`. Produced by the server itself.
   */
  'unsupported_media_type',
  /**
   * `401` from the multi-step browser flows — console sign-up, and the MCP
   * consent screen. The step being finished was started in a *different*
   * browser: the per-interaction proof cookie is missing or does not match the
   * hash recorded on the interaction row.
   *
   * **The impersonation interstitial it also named is deleted** with the rest
   * of the app OAuth flow. The rule that outlives it: this defence goes on
   * every verb that *renders* the step, not only on the one that
   * completes it.
   *
   * Deliberately not `invalid_token` or `unauthorized`: nothing about the
   * caller's credential is being refused, and the remedy is specific and
   * actionable — start the flow again in this browser. Produced by both
   * hosted authorization flows.
   */
  'wrong_browser',
  /**
   * `422` from `PUT /api/robots/:id/config/draft`: the text the author sent is
   * not YAML at all. The parser's own message travels in `details`.
   *
   * **Catalogued in the same round as the two below it were found, and by the
   * same means: reading the producer.** Both this and `unstorable_yaml` have
   * been on the wire since the config editor shipped, as route-local string
   * literals inside a perfectly ordinary `apiError` envelope — which is exactly
   * why nothing noticed. The envelope validates; only the *code* was absent
   * from the one list a client can match against, so a caller branching on
   * `ERROR_CODES` fell through to its unknown-error arm for the single most
   * common refusal an editor produces — a documented absence on the codes list
   * itself. Produced by the configuration draft route.
   */
  'invalid_yaml',
  /**
   * `422` from the same route, for the other half: the text *is* YAML and
   * cannot be stored — an anchor cycle, or anything else that parses into a
   * value with no JSON representation.
   *
   * Two codes rather than one, because the two say different things to whoever
   * typed the text: the first means "this is not YAML", the second means "this
   * is YAML I cannot keep". Produced by the configuration draft route.
   */
  'unstorable_yaml',

  // 2026-09-05 — app-user auth (two identity spaces, the JSON client API).
  //
  // **What is honest here and what is not, in one place.** The client auth
  // family answers `202` for `register`, `resend-verification` and
  // `password/reset` whether or not the address exists, and answers one
  // `invalid_credentials` for a wrong password, a `blocked` account and an
  // unverified one. The codes below are the exceptions, and each is an
  // exception for the same reason: it describes the **app's policy or
  // configuration**, which the developer set and which reveals nothing about
  // whether a particular person has an account.
  /**
   * `403` from `POST /api/client/register`: this app has `self_registration`
   * off, so nobody may create an account without an invitation. Not
   * `forbidden` — nothing about the caller is refused, the door is closed for
   * everyone — and honest for the reason above: a stranger learns the app's
   * policy, not who is in it. Also the reason an unknown federated identity is
   * turned away at an OIDC callback, where it travels as
   * `clientOidcErrorCode` rather than as an `apiError`: one switch, one
   * decision, whichever door somebody arrives at.
   */
  'registration_closed',
  /**
   * `403` from `POST /api/client/register`: the address is outside the app's
   * `allowed_domains`. Same standing as `registration_closed` — it is about
   * the domain the caller typed, which they already know, and about a list the
   * developer configured. **An invitation always bypasses it**, so this is
   * never the answer to accepting one.
   */
  'domain_not_allowed',
  /**
   * The address has not been confirmed, and something that is not a login
   * needs it to have been.
   *
   * **Never the answer to `POST /api/client/login`**, which refuses a
   * `pending_verification` account with the same `invalid_credentials` a wrong
   * password gets — that is the whole of the enumeration discipline, and a
   * code that leaked the distinction there would undo it. Its producer is the
   * federated path: an identity provider that asserts an address without
   * `email_verified` never produces or links an account, and the app is told
   * why so it can say "confirm your address with your provider first".
   */
  'email_unverified',
  /**
   * `403`: the request's `Origin` is not one of the app's `allowed_origins`.
   * The same list is the CORS allow-list and the OIDC `redirect_uri` check, so
   * this is the refusal for both — a browser sees a failed preflight, and a
   * start request naming an unlisted redirect target sees this code with no
   * redirect, because until the target is confirmed there is nowhere trusted
   * to bounce a browser to.
   */
  'origin_not_allowed',
  /**
   * `422` from the mail-template PUT and preview: the Liquid template does not
   * render. `details` is a `mailTemplateProblemDetails` naming **which of the
   * three parts** failed and the renderer's own message — an error that did not
   * say which part leaves the developer re-reading all three.
   *
   * Liquid runs in strict mode, so an unknown variable is one of these rather
   * than an empty string in a mail somebody already received. A template that
   * renders at save time and fails at send time falls back to the Fleetless
   * default and writes an audit event; nothing on the wire can promise that a
   * template which rendered once will render for every recipient.
   */
  'template_invalid',
  /**
   * The named OIDC provider exists on this app and is turned off. Distinct
   * from `not_found`, which is what an unknown slug gets: `enabled` is a
   * switch the developer flipped, and a disabled provider keeps its row and
   * its linked identities, so telling the two apart is what lets a developer's
   * page say "that button is temporarily off" rather than "that provider was
   * deleted". It reaches an app user as a `clientOidcErrorCode` of the same
   * name, redirected to the app rather than rendered here.
   */
  'provider_disabled',
  /**
   * `422`: the provider's own configuration cannot complete a sign-in, and
   * only the **developer** can fix it. Discovery answered something that is
   * not an OIDC discovery document, the issuer in it disagrees with the
   * configured one, or one of the three endpoints it publishes
   * (`authorization_endpoint`, `token_endpoint`, `jwks_uri`) is not an http(s)
   * URL. Every one of those is decided by the discovery step, which is what
   * lets `POST`/`PATCH` refuse the provider at the form.
   *
   * **Two failures that sound like this one and are not**, listed because an
   * earlier draft of this text claimed them: a JWKS carrying no key that can
   * verify the token reaches the app as `claims_incomplete`, and a client
   * secret the token endpoint rejects reaches it as `exchange_failed`. Both are
   * decided in the middle of a sign-in, against a document that was fine when
   * the provider was stored, so neither can be a create-time refusal — and
   * naming them here sent a developer looking up a code their logs would never
   * show. The `reason` behind `claims_incomplete` is in the cloud's log.
   *
   * Distinct from `idp_unavailable`, which is the same fault line drawn one
   * step earlier: there the provider could not be **reached**, and retrying may
   * work; here it answered and the answer was unusable, so retrying will do
   * the same thing until somebody changes the configuration. Collapsing the
   * two would tell a developer to wait when the fix is theirs to make.
   *
   * Distinct from `validation_error` for the same reason `invalid_redirect_uri`
   * is: the shape of what the developer typed was fine, and what failed is a
   * fact about a remote system that no request-body check could have caught.
   * `POST` and `PATCH` on `/api/apps/:id/oidc-providers` run discovery before
   * storing a row, so the refusal arrives while the developer is looking at
   * the form rather than at an app user's failed sign-in a week later.
   *
   * It reaches an app user as a `clientOidcErrorCode` of the same name,
   * redirected to the app rather than rendered here.
   */
  'provider_misconfigured',
  /**
   * A redirect URI that is not usable: malformed, or an origin the app has not
   * listed. Refused **flat, with no redirect** — sending a browser to an
   * unconfirmed target is the attack this check exists to prevent, so an
   * open-redirect attempt cannot be reported by redirecting.
   *
   * It was a `validation_error` with rule `invalid_redirect_uri` on the deleted
   * app-level OAuth client routes. Promoted to a code of its own because a
   * bare `rule` string on the validation envelope is not something a consumer
   * can switch on, and this is a refusal a developer's own login page has to
   * branch on.
   */
  'invalid_redirect_uri',
  /**
   * `410`: an interaction is past its window. OIDC interactions live ten
   * minutes, the one-time code sixty seconds, and an MCP interaction ten
   * minutes.
   *
   * Deliberately **not** `token_spent`, and the difference is what the value
   * IS rather than how many states the answer covers. `token_spent` is the one
   * answer to a mailed credential that does not work; this is the one answer to
   * an interaction that is no longer live. **The MCP interaction routes collapse
   * unknown, expired, already-decided and not-this-surface into this single
   * code**, exactly as `token_spent` collapses its four — an id nobody holds
   * must not be distinguishable from one that ran out, or a caller who did not
   * start the flow learns whether somebody else's sign-in is in progress. What
   * survives the collapse is the word: an app's page can say "that took too
   * long, start again" rather than "that link is invalid", which is the right
   * advice for the state a person is actually in.
   */
  'interaction_expired',
  // 2026-09-30 — email codes and two-factor.
  /**
   * `400`: a six-digit code, an authenticator code or a recovery code that
   * does not match. `details` is `invalidCodeDetails`: how many attempts the
   * emailed code has left, so the page can say so. At zero the code is spent
   * and the next answer is `410 token_spent`. Distinct from
   * `invalid_credentials`, which is about a password and says nothing about
   * attempts.
   */
  'invalid_code',
  /**
   * `403`: the app does not offer this sign-in method — a password login, a
   * password reset or a password change on a code-only app, or a code request
   * on a password-only one. It names the app's policy, never a person, so it
   * is no enumeration oracle.
   */
  'method_not_allowed',
  // 2026-10-02 — plans (#103).
  /**
   * `409`: the action would push the org past one of its plan's limits —
   * a seat, a robot, an app, an app user, this month's live video, or the
   * org's asset storage pool (its robots × the plan's bytes per robot). Answered **before anything is written**, so a
   * refused create or invite never leaves a half-made row behind. `details`
   * is `planLimitDetails` (or `assetPlanLimitDetails` for an asset-storage
   * refusal): which limit, how much is used, the ceiling, the plan that
   * refused, the plan that would lift it, and the way out the console
   * offers an owner (`add_robot`, `upgrade_pro`, `enterprise`, or none).
   * The existing `quota_exceeded` protection ceiling is still checked, and
   * only after this one: it exists to stop runaway consumption, not to tell
   * a developer what their plan allows.
   *
   * At an OIDC callback the same refusal reaches the app as the
   * `clientOidcErrorCode` of the same name, redirected rather than answered
   * as JSON.
   */
  'plan_limit',
  /**
   * `403`: the feature the caller reached for is not on the org's plan — an
   * app's MCP endpoint, two-factor for a developer, a two-factor requirement
   * for the org, an app's OIDC federation, a hosted logo, the audit export
   * or deploy tokens. `details` is `planRequiredDetails`:
   * the feature, the org's own plan, and the cheapest plan that has it, so
   * the console can offer the upgrade in the same breath as the refusal.
   */
  'plan_required',
  /**
   * `403`: the org is locked. Every sign-in and every token refresh is
   * refused, except an owner's, so an owner can still sign in and settle
   * it; the sign-in pages render this refusal. A bridge's `hello` is
   * refused with this code as well. Nothing is deleted while an org is
   * locked. `details` is `orgLockedDetails`, naming why — a missing
   * payment, or the platform's own move off the beta.
   */
  'org_locked',
  // 2026-10-03 — the per-file asset limit (#136).
  /**
   * `413`: one asset file is larger than `ASSET_FILE_MAX_BYTES`. Refused on
   * the announced size before the body is read, for every kind including the
   * URDF, otherwise on the bytes that arrived, or by the body limit when the
   * body ran past it. `details` is
   * `fileTooLargeDetails`. Not a store or plan limit, on any plan; retrying
   * does not help, only a smaller file does.
   */
  'file_too_large',

  // 2026-10-04 — billing (#104); through Stripe since fleetless/fleetless#1355.
  /**
   * `503`: this cloud sells nothing through Stripe: no Stripe key is
   * configured, or Stripe refuses the key (account restricted, key revoked).
   * The checkout session, robots and plan changes, the portal and cancel
   * answer it; `GET /api/billing` answers `200` with `available: false`
   * instead, so a caller can render "billing is off" without parsing an
   * error. Running subscriptions keep their state. Retrying does not help
   * until the key works.
   */
  'billing_unavailable',
  /** `503`: legal offer storage is unavailable; no successful decision is asserted. Recover using the operation-key lookup before retrying. No details payload. */
  'legal_offer_unavailable',
  /**
   * `502`: Stripe did not answer, or answered with an error, so nothing was
   * charged and nothing changed. `details` is `paymentProviderUnavailableDetails`:
   * Stripe's own HTTP status, or `null` for a timeout. Distinct from
   * `billing_unavailable`, which is this cloud's configuration. Retrying with
   * the same `operation_key` reuses the idempotency key and charges nothing twice.
   */
  'payment_provider_unavailable',
  /**
   * `413`: the request body is larger than the route takes. Answered by the
   * console's own server for `POST /api/billing/checkout/session` on the
   * console's origin, which it forwards to the cloud
   * (fleetless/fleetless#1474), for a body above 16 KiB, before the body is
   * read whole and before the cloud is called. Nothing changed; retrying the
   * same body does not help.
   */
  'payload_too_large',
  /**
   * `502`: the cloud did not answer. Answered by the console's own server on
   * the console's origin, for the two routes it forwards to the cloud
   * (fleetless/fleetless#1474), when the cloud did not answer within 15 s.
   * A retry may succeed; the checkout's `operation_key` makes it safe.
   */
  'cloud_unreachable',

  // 2026-10-05 — the datapoint series key (#185).
  /**
   * `409`: a slug rename was refused because the robot's recorded history is
   * being migrated to a new storage layout. The refusal is temporary and
   * nothing was written: the same request succeeds once the migration has
   * finished. Retry later; nothing in the request needs to change.
   */
  'history_migrating',

  // 2026-10-28 — support sessions (Block D, internal operator impersonation).
  /**
   * `403`: a support session in `read` mode reached a route classified as
   * `administration`, `robot_operation` or `robot_upload`, or sent a realtime
   * control frame. The route's operation class decides, not its HTTP method:
   * a read-classified POST may be allowed and a robot-operation GET refused.
   * Routes classified as `read` remain available in either session mode.
   *
   * Distinct from `forbidden`, which is silent about existence and about a
   * caller's role: this is about the **session's mode**, not about what the
   * underlying role would otherwise permit — the same support session would
   * answer normally to the identical request once switched to `edit`.
   * Produced by the cloud's support-session policy guard on the developer
   * HTTP surface and by the realtime socket, for the control frames it
   * refuses the same way.
   */
  'support_read_only',
  /**
   * `403`: a route classified as `authentication`, `license_recovery` or
   * `system_operation`, or an unclassified route, is unavailable to support
   * sessions in either mode. The explicit exceptions are `GET /api/auth/me`
   * and `POST /api/auth/support/end`. These operation classes cover the
   * session's own sign-in/account surface, instance licence recovery and
   * system endpoints. Also refused in either mode: the routes whose effect is
   * a customer declaration or reaches Stripe (the checkout session, the
   * robots and plan previews and changes, cancel and its preview, resume,
   * the Customer Portal, the developer's robots request, a move to Basic and
   * its withdrawal, the legal offers' display and decisions, the
   * organization's deletion), the Owner-only reads of those declarations,
   * recovering a robot's job, and starting a live camera. Also refused, where
   * the request decides it: an Owner invite and its reissue (every invite while the cloud's Terms gate is on),
   * purging collection history, and the controller register. Edit mode
   * otherwise carries the organisation Owner's rights, including member
   * administration other than inviting an Owner, and credential rotation.
   *
   * Distinct from `support_read_only`, which is about a session's mode on a
   * route it could otherwise reach: this is a route no support session
   * reaches regardless of mode. Produced by the cloud's support-session
   * policy guard on the developer HTTP surface.
   */
  'support_forbidden',

  // 2026-11-14 — a layout for every mail (fleetless/fleetless#1155). Before the
  // collections, whose codes a test holds to be the last of the list.
  /**
   * `503` from `PUT /api/apps/:id/auth-config/logo`: the cloud could not draw
   * the small picture of the logo that mails show, for a reason that is the
   * server's and not the file's. Either too many logos already wait to be
   * drawn on this server, or the drawing itself failed. Nothing was stored,
   * the logo in place stays, and retrying shortly may work. No details
   * payload.
   *
   * One code for both: the caller's remedy is the same, and which of the two
   * it was belongs in the server's log. A logo that cannot be drawn because
   * of what is in it is `400 validation_error`, never this. Not `busy`,
   * which is the command path's one-job-per-slug refusal with its
   * `busyDetails`; not `internal_error`, which is the `500` of a handler
   * that threw something unmapped.
   */
  'logo_draw_unavailable',

  // 2026-11-17 — open beta (fleetless/fleetless#1163). Before the collections,
  // whose codes a test holds to be the last of the list.
  /**
   * `403`: this cloud sells paid plans only to organizations Fleetless has
   * unlocked for them, and this one is not unlocked. Answered by the routes
   * that start, display or confirm a paid purchase or a paid change, and by a
   * plan change whose target is not Basic. Not `forbidden`: nothing about the
   * caller's role is refused, the Owner of this organization gets the same
   * answer. The message names the address to write to. `GET /api/org/plan`
   * says it in advance: `paid_plans` is `closed` exactly when these routes
   * answer this. Retrying does not help until the organization is unlocked.
   */
  'plan_purchase_closed',

  // 2026-11-29 — a refusal the cloud already answered without a code here (fleetless/fleetless#1291, André's
  // decision). Before the collections, whose codes a test holds to be the last. An instance's own 423 is not a
  // public code; public clients tolerate codes they do not know.
  /**
   * `403`: an Owner of this organization must accept the current Terms before
   * this request: a customer order (the checkout start, an intent's display
   * and confirm, a paid change), a plan change, or inviting another Owner.
   * Answered only where the cloud's Terms gate is on, before anything is
   * decided or charged. The checkout still keeps a body
   * its schema accepts as the draft, so the form is there after the Terms.
   * Not `forbidden`: it is the organization's acceptance that is missing, not
   * the caller's right; on the billing and plan-change routes every caller
   * gets it, before `tier_required`, until an Owner accepts the current Terms;
   * on the invite only an Owner inviting another Owner, after `tier_required`.
   * Accept the
   * Terms in the console, then send the request again. No details payload.
   */
  'legal_acceptance_required',

  // 2026-12-02 — Stripe billing (fleetless/fleetless#1355). Before the collections, whose codes a test holds to be the last.
  /**
   * `400`: a robots field of a billing request (`robots` of the checkout
   * session, `quantity` of a robots preview or change) asks for more than
   * `PLAN_ROBOTS_MAX` robots. Plus and Pro stop at 100; more is Enterprise, by
   * contract. Answered in place of `validation_error` for that field, before
   * Stripe is called. `details` is `robotsAbovePlanMaxDetails`.
   */
  'robots_above_plan_max',

  // 2026-12-13 — one account in several organisations (fleetless/fleetless#1461). Before the collections.
  /** `409`: the invited address is already a member of this organisation. No details. */
  'already_member',
  /** `409`: leaving or removing yourself would end the account's last membership; delete the account instead. Nothing changed. No details. */
  'last_membership',
  /** `409`: the organisations to delete with the account changed since the dialog read them; confirm again. Nothing changed. No details. */
  'account_deletion_changed',
  /** `409`: an organisation the account alone owns is under an Enterprise contract and cannot be deleted with it. `details` is `enterpriseBoundDetails`. */
  'enterprise_bound',
  /** `409`: the request's `fleetless-org` header (`FLEETLESS_ORG_HEADER`) names another organisation than the session acts in; another tab switched. Reload. No details. */
  'org_switched',
  /** Never on the wire: an organisation's deletion found a member whose account has its home there; the retry deletes it. */
  'erasure_member_left',
  /** Never on the wire: an organisation's erasure found the organisation's row held while an account's home moved; the retry erases it. */
  'erasure_org_busy',
  /** `409`: the console server's session changed under the request (its `fleetless-session` header names another); the cloud was not called. No details. */
  'session_changed',
  /**
   * `403`: the organisation requires two-factor and the account has none yet.
   * Answered by `POST /api/auth/switch` and the invitation's accept; the
   * console opens Settings › Profile's two-factor setup, then retries. No
   * details.
   */
  'two_factor_setup_required',
  /**
   * `403`: the organisation's contract has ended and its retrieval period
   * runs: its owner can still retrieve the data export. Answered where a
   * sign-in would be refused, the switch and the invitation's accept among
   * them. The cloud answered this string before contracts named it. No
   * details.
   */
  'contract_ended',
  /**
   * `403`: the organisation's contract has ended and its retrieval period is
   * over. Answered where a sign-in would be refused, the switch and the
   * invitation's accept among them. The cloud answered this string before
   * contracts named it. No details.
   */
  'retrieval_closed',

  // 2026-11-04 — app collections.
  /**
   * `409`: the record cannot be deleted, or an import cannot delete it,
   * because other records point at it through a reference whose `on_delete` is
   * `prevent`. `details` is `recordReferencedDetails`: the collections that
   * reference it, among those the caller may read, and how many records each
   * has, never their ids or values.
   */
  'record_referenced',
  /**
   * `409`: a write sent an `expected_revision` and the record is at another
   * revision now. Nothing was changed. `details` is `recordChangedDetails`:
   * the current revision; read the record again and decide.
   */
  'record_changed',
  /**
   * `404`: the app has no published collection with that key. A caller who has
   * no right at all on a collection gets the same answer, so that the key of a
   * collection they may not touch is not told; a caller with some right, but
   * not the one this request needs, gets `403 forbidden` instead. Also the
   * code of a refused `collection_subscribe`.
   */
  'collection_not_found',
  /**
   * Realtime only, no HTTP status: a `collection_subscribe_error` frame that
   * ends a subscription because a publish removed its collection from the
   * schema.
   */
  'collection_removed',
  /**
   * `400`: a reference field points at something it may not: a record that
   * does not exist, one of another robot, or one in a collection the caller
   * may not read. `details` is `referenceInvalidDetails`: the field and the
   * reason.
   */
  'reference_invalid',
  /**
   * `400`: a create leaves a required field empty, or an update clears one.
   * `details` is `requiredMissingDetails`: every such field, not only the
   * first. A record whose required fields were emptied by a schema change can
   * still be updated in its other fields; it is the write that breaks the
   * rule that is refused.
   */
  'required_missing',
  /**
   * `400`: the request names a robot that the app does not have attached, or
   * that the caller cannot reach, for example the `robot_id` of a new record, a
   * `robot` filter or a `collection_subscribe`. Over realtime it also ends a
   * subscription whose robot was detached. A detached robot's records are kept
   * and stay hidden until it is attached again.
   */
  'robot_not_attached',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]
