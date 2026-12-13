// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { assetFailure } from './assets.js'
import { applyError, slug } from './common.js'
import { robotConfigDoc } from './config.js'
import { rosGraph, typeDefinition } from './introspection.js'
import { jobOrigin, reportedJobState, resultOmitted } from './jobs.js'
import { rosTypeName } from './common.js'

/**
 * Bridge <-> cloud protocol, version 5.
 *
 * The version is exchanged in the hello handshake. Since 2026-09 the cloud
 * serves a **window** of versions, not one: every entry of
 * `PROTOCOL_VERSIONS` whose sunset has not passed. A version is deprecated
 * by the cloud release that supersedes it and sunset `PROTOCOL_SUNSET_DAYS`
 * later. Outside the window the cloud refuses the hello, and the refusal
 * reaches the robot's detail view as `last_hello_error`: `bridge_too_old`,
 * naming the bridge version to install, for a version below the window.
 *
 * **5 (2026-09-29):** a hard cut, not a window — protocols 2, 3 and 4 are
 * unsupported from this release on, with no sunset (André, 2026-09-29: "we
 * are still building up and need not take care"), so `PROTOCOL_VERSIONS`
 * holds one entry. The bridge tracks every goal on a published action by
 * goal id — its own and anyone else's — and reports them through
 * `job_update`, which gains a required `origin` and `goal_id`: a goal it did
 * not send arrives as `origin: 'external'` under a job id the bridge derives
 * itself. `jobState` gains `unknown`, the cloud's non-terminal "I lost sight
 * of it" (`bridge_disconnected`, `bridge_timeout`) that replaces settling
 * `lost` on a guess; `lost` is final. While connected, the cloud asks about
 * specific jobs with `job_query` and the bridge answers `job_status`. Goal
 * state is reported once per `JOB_HEARTBEAT_INTERVAL_MS`, newest only; the
 * end of a Fleetless job goes at once.
 *
 * **4 (2026-09-29):** the bridge sends a `job_update` heartbeat at
 * `JOB_HEARTBEAT_INTERVAL_MS` for every running job, whether or not the
 * action said anything new, and ends a job whose action server vanished
 * `lost` with `action_server_lost` (a terminal `job_update`; `job_lost`
 * gains an optional `error` for the same purpose). The cloud bounds
 * a protocol-4 job's silence by the heartbeat (`JOB_HEARTBEAT_TIMEOUT_MS`)
 * once it has heard from the job at all; `patience_ms` still bounds
 * acceptance, the same as before. Offline tolerance is
 * `JOB_OFFLINE_GRACE_MS` (five minutes), up from the informal one minute a
 * protocol-3 bridge got. A protocol-3 bridge sends no heartbeat and keeps
 * today's behaviour exactly: `patience_ms` alone bounds the whole running
 * job, silence included.
 *
 * **3 (2026-09-22):** the ping carries `latency_ms` and `lag_ms`, the bridge
 * sends `link_mode`, `bridge_state` gains `low_bandwidth`, and the
 * `bridge_pressure` datapoint is gone. A protocol-2 bridge is served until
 * its sunset, and the cloud's protocol-2 adapter owes it two translations on
 * the way in: it drops its pressure datapoints, and it rewrites an
 * `asset_progress` failure of kind `too_large` — a kind protocol 3 no longer
 * has — to `refused` with `details: null`, because a 2.0.0 `bridgeAssetProgress`
 * refuses the frame outright otherwise.
 *
 * **2 (2026-08-21):** `config_applied.errors` entries gained `kind` and `code`
 * beside `message`.
 */
export const PROTOCOL_VERSION = 5

/** Days between a version's deprecation and its sunset. */
export const PROTOCOL_SUNSET_DAYS = 90

export interface ProtocolVersionEntry {
  version: number
  /** The first bridge package version that speaks this protocol. */
  bridge_from: string
  /** ISO date of the cloud release that superseded it; null while current. */
  deprecated_at: string | null
}

/**
 * Every protocol version the cloud serves, oldest first. A test keeps
 * exactly one entry current and equal to `PROTOCOL_VERSION`; `test/changelog.test.ts`
 * requires some CHANGELOG section — `[Unreleased]` or a dated one — to name
 * the newest `bridge_from` together with the previous entry's `sunsetOf(...)`
 * date, so the pull request that moves this window is the one that fails
 * without saying so; and `scripts/verify-version-tag.mjs` requires a dated
 * heading for the tag being released.
 *
 * **One entry since protocol 5**, which cut 2, 3 and 4 without a sunset
 * rather than deprecating them. A version absent from the table is
 * `unsupported`, which is exactly what a cut means, so the dropped entries
 * are gone rather than kept with a past date. The changelog test's window
 * check has no previous entry to read then; its hard-cut sibling holds the
 * changelog to naming the cut instead.
 */
export const PROTOCOL_VERSIONS: readonly ProtocolVersionEntry[] = [
  { version: 5, bridge_from: '6.0.0', deprecated_at: null },
]

/** The newest bridge package. The cloud mails organisations still below it. */
export const LATEST_BRIDGE_VERSION = '6.6.4'

export interface ProtocolStatus {
  status: 'current' | 'deprecated' | 'unsupported'
  /** ISO date, or null for a current or unknown version. */
  sunset_at: string | null
}

const DAY_MS = 24 * 60 * 60 * 1000

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function sunsetOf(entry: ProtocolVersionEntry): string | null {
  if (entry.deprecated_at === null) return null
  return isoDate(new Date(Date.parse(entry.deprecated_at + 'T00:00:00Z') + PROTOCOL_SUNSET_DAYS * DAY_MS))
}

/**
 * The window rule itself: `protocolStatus` and `minimumProtocolVersion` are
 * this function over `PROTOCOL_VERSIONS`, and the cloud calls it directly.
 *
 * The table is a parameter because callers pass one with a deprecated entry —
 * tests, and any caller reasoning about a sunset. The real table has none
 * until the first bump, so a hard-coded `PROTOCOL_VERSIONS` would leave the
 * deprecated and unsupported branches unreachable.
 */
export function statusFromTable(
  table: readonly ProtocolVersionEntry[],
  version: number,
  today: Date,
): ProtocolStatus {
  const entry = table.find((candidate) => candidate.version === version)
  if (!entry) return { status: 'unsupported', sunset_at: null }
  const sunset = sunsetOf(entry)
  if (sunset === null) return { status: 'current', sunset_at: null }
  return { status: isoDate(today) < sunset ? 'deprecated' : 'unsupported', sunset_at: sunset }
}

export function protocolStatus(version: number, today: Date = new Date()): ProtocolStatus {
  return statusFromTable(PROTOCOL_VERSIONS, version, today)
}

/** The lowest version still inside its window today. */
export function minimumProtocolVersion(today: Date = new Date()): number {
  const alive = PROTOCOL_VERSIONS.filter((entry) => statusFromTable(PROTOCOL_VERSIONS, entry.version, today).status !== 'unsupported')
  return alive[0]?.version ?? PROTOCOL_VERSION
}

/**
 * The bridge socket close code for "this robot no longer exists".
 *
 * Deliberately distinct from the auth failures: a deleted robot must **stop**,
 * and a token that was valid a second ago is indistinguishable from one that
 * was revoked unless the cloud says which. Without its own code the bridge
 * reconnects forever against a robot that will never come back — a permanent
 * load on the cloud, and a robot on someone's shelf whose logs say nothing
 * more informative than "connection closed".
 */
export const CLOSE_ROBOT_DELETED = 4004

/**
 * The bridge socket close code for "the token you connected with is gone".
 *
 * The cloud closes a robot's live socket with this after the robot's token was
 * rotated. A 4.0.0 bridge reads it the way it reads `invalid_token` — stop,
 * exit 2 — because the secret it holds is no longer a secret anyone accepts,
 * and no amount of reconnecting produces the new one. A 3.x bridge does not
 * know the code, reconnects, and is refused at hello; that ends the same way,
 * one round trip later.
 *
 * Its own code rather than `CLOSE_ROBOT_DELETED`, which would tell an operator
 * their robot had been deleted when it very much still exists.
 */
export const CLOSE_TOKEN_ROTATED = 4005

/**
 * How long a command waits for its answer when the caller names no patience
 * of its own.
 *
 * 15 s, stated once here rather than once in the cloud and once in the bridge.
 * Two constants that happen to match are not one number: neither side can be
 * told otherwise for a single call, and when they drift nobody can say whose
 * deadline a caller hit.
 *
 * A caller who knows their robot's work takes longer says so per call.
 */
export const DEFAULT_PATIENCE_MS = 15_000

/**
 * The longest patience a caller may ask for.
 *
 * A waiting REST request is a held-open connection, so an unbounded
 * `patience_ms` is a way to pin the cloud's sockets open. Two minutes is long
 * enough for the robot work this API is meant for (a planner, a docking
 * manoeuvre, an arm trajectory) and short enough that a thousand of them is
 * still a bounded amount of cloud.
 *
 * Raising it is a conversation about rate limiting, not a one-line change
 * here.
 */
export const MAX_PATIENCE_MS = 120_000

/**
 * The shortest patience a caller may ask for.
 *
 * A floor exists because **impatience reaches the robot**. A `patience_ms` of
 * 1 on an action makes the bridge report `goal_timeout` and then issue a
 * *corrective cancel* against a goal the action server accepts a moment later
 * — so a caller who asks for an unreachable deadline does not merely get an
 * error, they cause a cancellation on the machine.
 *
 * One second, because it has to be longer than a goal-acceptance round trip on
 * a healthy robot and shorter than any wait a human would call patient. It is
 * a guard against a number that cannot be satisfied, not a policy about how
 * long work takes — `MAX_PATIENCE_MS` is the end that bounds the platform,
 * this end bounds what the caller can do to the robot.
 */
export const MIN_PATIENCE_MS = 1_000

/**
 * How often the bridge reports goal state: one `job_update` per active goal
 * on a published action — its own and external ones — carrying the newest
 * state and feedback, whether or not the action said anything new. Whatever
 * happened in between is dropped, so an action that sends feedback at 100 Hz
 * costs one frame a second; the end of a Fleetless job is the exception and
 * goes at once. One second: often enough that `JOB_HEARTBEAT_TIMEOUT_MS`
 * can be a small multiple of it and still absorb a missed beat or two, rare
 * enough that it costs nothing next to the datapoint traffic a busy robot
 * already sends.
 */
export const JOB_HEARTBEAT_INTERVAL_MS = 1_000

/**
 * How long a running job may go without a `job_update` — heartbeat or real
 * progress, either counts — before the cloud marks it `unknown` with
 * `bridge_timeout`, once the bridge is connected. Five heartbeats: enough
 * slack for an ordinary scheduling jitter, small next to `patience_ms`
 * because it does not have to cover the acceptance gap too. `patience_ms`
 * bounds only the time from `invoke` to the *first* update; every rearm after
 * that uses this constant instead.
 *
 * `unknown`, not `lost`: silence is the cloud's guess, not the bridge's
 * statement. The cloud then asks with `job_query`, and asks again after the
 * same interval for as long as no `job_status` answers and the bridge stays
 * connected.
 */
export const JOB_HEARTBEAT_TIMEOUT_MS = 5_000

/**
 * How long a running job survives its robot going offline before the cloud
 * marks it `unknown` with `bridge_disconnected`. Five minutes: long enough
 * that an ordinary Wi-Fi dead zone — the case this constant exists for —
 * never touches a job, since a robot with no safety layer of its own
 * (§ Fleetless is not a safety layer) keeps driving through one and the
 * result the cloud is waiting for is often still coming. Past it the job is
 * still not given up: `unknown` keeps the slug occupied until the
 * reconnecting bridge says how the job stands. A robot connected the whole
 * time never reaches this bound at all: while online, silence is
 * `JOB_HEARTBEAT_TIMEOUT_MS`'s question, never this one's.
 */
export const JOB_OFFLINE_GRACE_MS = 300_000

/** Re-exported so consumers keep importing wire names from one place. */
export { slug } from './common.js'

/**
 * One job the bridge still has, as reported in the handshake.
 *
 * It carries the **slug and the state**, not only the id, because the cloud's
 * reconciliation needs both and had neither. Reading `active_job_ids` as bare
 * uuids, a restarted cloud could only ask "is this job still alive?" for jobs
 * it already knew about — not what the robot is doing, not whether a
 * `running` job had actually finished while the cloud was down, and nothing
 * at all about a job it never recorded because it crashed between minting the
 * id and writing the row.
 *
 * `state` is the bridge's own current answer, not a history. A bridge that
 * has a terminal result still in hand reports it here and the cloud writes it
 * down, instead of publishing `lost` over a job that in fact succeeded.
 * Never `unknown`: that is the cloud's word for not having heard, and a
 * bridge listing a job has, by definition, something to say about it — the
 * schema refuses it.
 *
 * Only the bridge's own jobs, never an external goal: this entry carries no
 * `origin`, and a cloud adopting an external goal from it would take it for
 * its own. An active external goal is reported by the next `job_update`
 * tick, with its origin.
 */
export const activeJob = z.object({
  job_id: z.uuid(),
  slug,
  state: reportedJobState,
})
export type ActiveJob = z.infer<typeof activeJob>

/** First frame a bridge sends after the socket opens. */
export const bridgeHello = z.object({
  type: z.literal('hello'),
  protocol_version: z.number().int().positive(),
  token: z.string().min(1),
  bridge_version: z.string().min(1),
  /**
   * Every job this bridge still knows about, right now.
   *
   * A reconnect and a restart look **identical** on the wire — same token,
   * same version, same frame — so the bridge enumerates what it still has:
   * its live jobs, and after a restart every job whose goal it recognised
   * again from its persisted job-to-goal mapping. A job the cloud holds
   * `running` or `unknown` that is *not* named here is "not known to the
   * bridge"; it becomes `lost` (`job_unknown_to_bridge`) only once the
   * bridge's goal reports show its action free of goals it cannot
   * attribute — one of those may be that very job — and at once for a
   * service job, which has no goals to look at.
   *
   * Defaulted, so a bridge that sends no such field still parses; no jobs
   * and no report both mean the same thing to the cloud: nothing to keep
   * alive.
   */
  active_jobs: z.array(activeJob).max(500).default([]),
})
export type BridgeHello = z.infer<typeof bridgeHello>

/**
 * Cloud accepts the bridge: the robot is online from here on.
 *
 * `protocol` and `bridge` are optional so that a bridge parsing `hello_ok`
 * strictly still parses one from an older cloud. `status` here is never
 * `unsupported`: an unsupported version gets `hello_error`, not this frame.
 */
export const cloudHelloOk = z.object({
  type: z.literal('hello_ok'),
  robot_id: z.uuid(),
  protocol: z
    .object({
      status: z.enum(['current', 'deprecated']).meta({
        description: '`current` or `deprecated` — never `unsupported`, which is a `hello_error`.',
      }),
      sunset_at: z.iso.date().nullable().meta({
        description: 'ISO date a deprecated version stops being served; `null` when current.',
      }),
    })
    .optional()
    .meta({ description: "The cloud's verdict on the announced protocol version; absent from an older cloud." }),
  bridge: z
    .object({
      latest_version: z.string().min(1).meta({
        description: "The newest published fleetless-bridge package version, for the bridge's own upgrade hint.",
      }),
    })
    .optional()
    .meta({ description: 'What the cloud knows about bridge packages; absent from an older cloud.' }),
})
export type CloudHelloOk = z.infer<typeof cloudHelloOk>

/** Cloud refuses the bridge (bad token, incompatible protocol, ...). */
export const cloudHelloError = z.object({
  type: z.literal('hello_error'),
  code: z.string().min(1),
  message: z.string().min(1),
})
export type CloudHelloError = z.infer<typeof cloudHelloError>

/**
 * One datapoint sample. `timestamp_ms` is the capture time at the bridge —
 * never the receive time — so clients compute age themselves.
 *
 * Which is exactly why `backfill` has to be on the frame. A replayed sample
 * carries the capture time it had during the outage, so a cloud that measures
 * lag from every arriving frame reads a two-hour disconnect as two hours of
 * lag the moment the bridge reconnects — and reports a healthy link as the
 * worst one it has ever seen. Only the bridge knows which frames came out of
 * its buffer, so only the bridge can say.
 */
export const datapointFrame = z.object({
  type: z.literal('datapoint'),
  slug,
  value: z.unknown(),
  timestamp_ms: z.number().int().nonnegative(),
  backfill: z.boolean().optional().meta({ description: 'true when the sample was captured while the bridge was disconnected and is being replayed after the reconnect. The cloud keeps such a sample out of its lag measure; absent means live.' }),
})
export type DatapointFrame = z.infer<typeof datapointFrame>

/**
 * The bridge dropped a datapoint value because its `datapoint` frame would
 * have exceeded `BRIDGE_FRAME_MAX_BYTES` (fleetless/fleetless#1222).
 *
 * A value that large is a whole message — a map, a point cloud, an image —
 * exposed without a `field`. Sending it would close the robot's socket (the
 * cloud refuses a frame over 2 MiB with 1009), and the bridge would reconnect
 * into the same value. So the value is a gap, and this frame says so: at most
 * once a minute per slug and source (live or buffered) while its values stay
 * too large, and again right after a value that fit or after a reconnect, on
 * the telemetry tier, never behind buffered history. The cloud shows it as
 * the datapoint's resource health (`state: 'too_large'`) when the dropped
 * value is the newest it has heard of, until a value captured after it
 * arrives (fleetless/fleetless#1301).
 *
 * Always sent; an older cloud ignores a frame type it does not know.
 * `reason` is an enum of one so a later reason is additive.
 */
export const bridgeDatapointDropped = z.object({
  type: z.literal('datapoint_dropped'),
  slug,
  reason: z.enum(['too_large']),
  /** The size of the frame that was not sent, in bytes. */
  bytes: z.number().int().positive(),
  /** `BRIDGE_FRAME_MAX_BYTES` as the bridge applied it. */
  limit_bytes: z.number().int().positive(),
  /** Bridge capture time of the dropped sample, like `datapointFrame.timestamp_ms`. */
  timestamp_ms: z.number().int().nonnegative(),
})
export type BridgeDatapointDropped = z.infer<typeof bridgeDatapointDropped>

/**
 * Latency probe, cloud → bridge. The cloud sends its own clock in `ts_ms`;
 * the bridge echoes it back untouched and the cloud derives the round-trip
 * latency shown as `bridge_state.latency_ms`.
 *
 * Sent every `pingIntervalMs`; the bridge answers with `pong`. Since protocol
 * 3 it also carries what the cloud measured about this link, so the bridge
 * can decide on its low-bandwidth mode with an end-to-end number: the
 * round trip of the last pong, and the datapoint lag — the median over the
 * last five seconds of (receive time − `timestamp_ms`) minus the minimum of
 * the last ten minutes, which cancels the robot's clock offset. `null` until
 * the cloud has a sample. A protocol-2 bridge reads only `ts_ms`.
 */
export const cloudPing = z.object({
  type: z.literal('ping'),
  ts_ms: z.number().int().nonnegative(),
  latency_ms: z.number().nonnegative().nullable().meta({ description: 'Round trip of the last pong in milliseconds; null before the first.' }),
  lag_ms: z.number().nonnegative().nullable().meta({ description: 'Datapoint lag over the link: median of the last five seconds minus the ten-minute minimum, in milliseconds; null until a sample exists, and null again whenever no live sample arrived in the last five seconds, because a stale median would be a lie.' }),
})
export type CloudPing = z.infer<typeof cloudPing>

/** Immediate bridge answer to a `CloudPing`, `ts_ms` echoed unchanged. */
export const bridgePong = z.object({
  type: z.literal('pong'),
  ts_ms: z.number().int().nonnegative(),
})
export type BridgePong = z.infer<typeof bridgePong>

/**
 * The bridge's low-bandwidth mode changed. Sent on every transition and once
 * after `hello_ok`, at tier 0 like the pong: the cloud folds it into
 * `bridge_state.low_bandwidth`, and a frame that waited behind bulk would
 * describe a state that is already over.
 */
export const bridgeLinkMode = z.object({
  type: z.literal('link_mode'),
  low_bandwidth: z.boolean().meta({ description: 'Whether the mode is active after this transition.' }),
  reason: z.enum(['lag', 'dwell', 'forced', 'recovered']).meta({ description: '`lag`: the cloud-measured lag crossed the threshold; `dwell`: the bridge-measured queue dwell did; `forced`: `mode: on` or `off`; `recovered`: both measures stayed at or below the exit threshold.' }),
  at_ms: z.number().int().nonnegative().meta({ description: 'Bridge time of the transition, epoch milliseconds.' }),
})
export type BridgeLinkMode = z.infer<typeof bridgeLinkMode>

/** Why the bridge's failsafe watchdog failed; one list for the frame and `bridge_state`. */
export const failsafeWatchdogReason = z.enum(['self_test', 'late_fire', 'not_alive', 'crashed'])
export type FailsafeWatchdogReason = z.infer<typeof failsafeWatchdogReason>

/**
 * The state of the bridge's failsafe watchdog, the one that publishes a
 * publisher's `failsafe` message when a client falls silent. Sent once after
 * `hello_ok` and on every change, at tier 0 like `link_mode`: the cloud folds
 * it into `bridge_state.failsafe`. While the state is `failed` the bridge
 * takes no publishes; a failsafe it cannot promise on time is not one.
 */
export const bridgeFailsafeWatchdog = z.object({
  type: z.literal('failsafe_watchdog'),
  state: z.enum(['ok', 'failed']).meta({ description: '`ok`: the watchdog passed its self-test, got its publishers ready and holds its bound, and the bridge takes publishes; `failed`: it does not, and the bridge refuses every publish until it recovers.' }),
  reason: failsafeWatchdogReason.nullable().meta({ description: 'Why the state is `failed`; `null` with `ok`. `self_test`: the failsafe process did not start, did not answer its self-test, did not get its publishers ready within 20 s, or its start-up self-test ran past the 10 ms bound (only then with `lateness_ms`); `late_fire`: a failsafe went out more than 10 ms after its deadline (with `lateness_ms`); `not_alive`: a second without a word from the failsafe process; `crashed`: the process ended, or it reported two errors within 60 s.' }),
  lateness_ms: z.number().nonnegative().nullable().meta({ description: 'The lateness that decided the state, in milliseconds after the deadline: with `ok` the self-test\'s it passed; with `failed` the self-test\'s that ran late, or the late failsafe\'s. `null` for `not_alive`, `crashed`, and a `self_test` whose process did not start, did not answer or did not get its publishers ready.' }),
  at_ms: z.number().int().nonnegative().meta({ description: 'Bridge time of the state change, epoch milliseconds.' }),
})
export type BridgeFailsafeWatchdog = z.infer<typeof bridgeFailsafeWatchdog>

/**
 * The published configuration, cloud → bridge — the bridge applies the
 * published version. Sent right after `hello_ok` and again on every publish,
 * so a bridge never has to ask.
 *
 * `version: 0` with an empty document means *nothing published yet* — a fresh
 * robot, not an error.
 */
/**
 * Cloud → bridge: the configuration to apply.
 *
 * **`doc` is the whole of it.** Camera credentials travel inline in
 * `doc.cameras[].source`, per `config.ts`'s `cameraCredentials` — there is no
 * side channel any more. That was a deliberate, recorded trade-off: a
 * password here is in every published version, and those are immutable. The
 * bound on that decision is elsewhere and load-bearing — the publish audit
 * event and the org event stream must not carry the document body.
 *
 * **The bridge does not persist configuration.** It holds this frame in
 * memory and is sent it again on every reconnect, and that is the only thing
 * keeping camera passwords off the robot's disk. The retired side channel
 * carried this warning with an escape hatch attached — cache the config, just
 * exclude the `credentials` field. There is no such field now: the secrets are
 * inside `doc`, so caching the configuration caches the passwords, with
 * nothing left to leave out. The warning survives its own mechanism, narrower
 * and harder to satisfy than when it was written.
 */
export const cloudConfig = z.object({
  type: z.literal('config'),
  version: z.number().int().nonnegative(),
  doc: robotConfigDoc,
})
export type CloudConfig = z.infer<typeof cloudConfig>

/**
 * What the bridge made of it. A single unusable entry must never stop the
 * others: the bridge applies what it can, reports the rest per slug, and
 * sets `ok: false`. The console shows this as "published v2 · applied v1".
 */
export const bridgeConfigApplied = z.object({
  type: z.literal('config_applied'),
  version: z.number().int().nonnegative(),
  ok: z.boolean(),
  errors: z.array(applyError),
})
export type BridgeConfigApplied = z.infer<typeof bridgeConfigApplied>

/**
 * Commands, cloud → bridge. The **cloud** mints the
 * `job_id` before the bridge is asked to do anything, so a job exists —
 * and can be reported `lost` — even if the answer never comes back.
 */
export const cloudInvoke = z.object({
  type: z.literal('invoke'),
  job_id: z.uuid(),
  slug,
  /**
   * Already validated against the configuration's parameter rules; the bridge
   * validates structurally.
   *
   * **Flat, keyed by parameter name** — `{"target_x": 1}`. The key is a key of
   * the entry's `parameters` mapping, not a path into the message. The two are
   * deliberately decoupled: a parameter keeps its name when the field it fills
   * moves in the message tree, which is the same reason a slug is not a topic
   * name.
   *
   * Three things follow: the key a caller sends is the key a rule names, so a
   * `parameter_invalid` reports something the caller can find; a UI binds one
   * input per parameter; and a position the template does not mark with
   * `${…}` cannot be set by any caller at all, structurally — the value has
   * nowhere to go.
   *
   * The bridge substitutes these values into the entry's `message` template
   * at its placeholder positions. It no longer unflattens a dotted path;
   * there is no dotted path to unflatten.
   */
  params: z.record(z.string(), z.unknown()),
  /**
   * How long this one call is worth waiting for, already resolved by the
   * cloud — the caller's `invokeRequest.patience_ms`, or
   * `DEFAULT_PATIENCE_MS` when they named none.
   *
   * **Required here, optional at REST**, deliberately. At the REST edge an
   * absent value is a caller who did not care and gets the default. By the
   * time the frame is on this socket somebody has decided, and the bridge
   * must never be in the position of picking a number the cloud is already
   * counting against. Two independent constants that happen to match give up
   * at the same moment by accident, with no way to tell whose deadline a
   * caller actually hit.
   */
  patience_ms: z.number().int().min(MIN_PATIENCE_MS).max(MAX_PATIENCE_MS),
})
export type CloudInvoke = z.infer<typeof cloudInvoke>

/**
 * Cancel — the bridge must issue a real ROS goal cancel.
 *
 * `slug` stays, and stays required: it is how the bridge finds the tracker,
 * and it is what a cancel with no id means.
 *
 * `job_id` is what makes a cancel say *which* job. Without it a cancel
 * arriving a moment after one job ended and another began on the
 * same slug stops the **new** one — the caller asked to stop something that
 * had already finished and stopped a machine that had just started moving.
 * That is not a race anybody had to lose: the caller knew the id, and the
 * wire had nowhere to put it.
 *
 * `null` keeps today's meaning and must be read as exactly that: *cancel
 * every goal active on this slug's action*. It is a real request — an
 * operator hitting stop wants the robot stopped, not a lecture about job
 * identity — and it stays available for that.
 *
 * A `job_id` the bridge holds (its own job, or an external goal's derived
 * id) cancels that goal alone. A `job_id` it does not hold is how the cloud
 * cancels an `unknown` job: the bridge cancels every **external** goal
 * active on the slug's action, since one of them may be that job, and never
 * one of its own jobs, which the caller did not name.
 *
 * `request_id` correlates the bridge's `cancel_result`, which carries each
 * goal's `CancelGoal` return code; the cloud answers its caller only from
 * that.
 *
 * `own_only` (fleetless#84) limits a cancel to a job the bridge started
 * itself and holds. `true`: the bridge cancels the named job only if it is
 * its own; a `job_id` it does not hold, or holds as an external goal,
 * cancels **nothing** and is answered `goals: []`. The cloud sets it on the
 * cancels it sends on its own — a republish's reset and that reset's resend
 * at the next hello — so a republish never stops a goal Fleetless did not
 * start. A user's cancel never sets it: only an explicit cancel may reach
 * external goals. Absent means `false`, today's meaning. `true` needs a
 * `job_id`: the bridge refuses `own_only: true` with `job_id: null` as
 * unusable. Bridges before 6.1.0 ignore the key.
 */
export const cloudCancel = z.object({
  type: z.literal('cancel'),
  request_id: z.string().min(1).max(64),
  slug,
  job_id: z.uuid().nullable(),
  own_only: z.boolean().optional(),
})
export type CloudCancel = z.infer<typeof cloudCancel>

/**
 * The ROS 2 `action_msgs/srv/CancelGoal` return codes: `0` `ERROR_NONE` (the
 * server accepted the cancel request), `1` `ERROR_REJECTED` (it refused),
 * `2` `ERROR_UNKNOWN_GOAL_ID`, `3` `ERROR_GOAL_TERMINATED` (the goal had
 * already ended). An accepted request is not an ended goal: whether the goal
 * ends, and how, is what the action's status reports afterwards, and reaches
 * the cloud as the goal's `job_update`.
 */
export const CANCEL_RETURN_CODES = { none: 0, rejected: 1, unknown_goal_id: 2, goal_terminated: 3 } as const
export const cancelReturnCode = z.number().int().min(0).max(3)
export type CancelReturnCode = z.infer<typeof cancelReturnCode>

/** One goal a `cancel` reached, and what its action server answered. */
export const bridgeCancelResultEntry = z.object({
  /** The job the goal belongs to — the bridge's own, or an external goal's derived id. */
  job_id: z.uuid(),
  /** The ROS 2 goal id the cancel was sent for. */
  goal_id: z.string().min(1),
  /** `null` when the action server did not answer the cancel request within the bridge's own bound. */
  return_code: cancelReturnCode.nullable(),
})
export type BridgeCancelResultEntry = z.infer<typeof bridgeCancelResultEntry>

/**
 * The bridge's answer to a `cancel`, once every goal it sent a cancel request
 * for has answered — or `error` when it could not ask. `goals` is empty when
 * nothing matched (a `job_id` the bridge does not hold, with no external goal
 * on the action; or nothing active on the slug): the cancel reached nothing,
 * which is an answer, not a failure.
 *
 * A goal whose server did not answer the cancel request within the bridge's
 * own bound is listed with `return_code: null`, not left out.
 *
 * The cloud reports `return_code` `1` (`ERROR_REJECTED`) to the caller as a
 * refusal (`cancel_rejected`), never as success, and writes the audit event
 * of a cancel of an external goal from this frame, return code included.
 */
export const bridgeCancelResult = z.object({
  type: z.literal('cancel_result'),
  request_id: z.string().min(1).max(64),
  slug,
  goals: z.array(bridgeCancelResultEntry),
  /** Set when the bridge could not send the cancel at all (no such slug, a service, the server gone). */
  error: z.object({ code: z.string().min(1), message: z.string().min(1) }).nullable(),
})
export type BridgeCancelResult = z.infer<typeof bridgeCancelResult>

export const cloudPublish = z.object({
  type: z.literal('publish'),
  slug,
  /**
   * Flat and keyed by parameter name, exactly like `cloudInvoke.params` — a
   * publisher declares parameters and takes the same validation, so it takes
   * the same shape.
   *
   * This is *not* the shape of `publisherConfig.failsafe.message`, which is a
   * complete ROS message template. The failsafe is authored once against the
   * type, sent by the bridge with no caller present, and refused outright if
   * it contains a placeholder — there would be nobody to fill it.
   */
  message: z.record(z.string(), z.unknown()),
})
export type CloudPublish = z.infer<typeof cloudPublish>

/**
 * Progress on a job, bridge → cloud. `timestamp_ms` is capture time, so a
 * burst delivered late after a reconnect is visibly late.
 *
 * Since protocol 5 this frame reports **every goal active on a published
 * action**, not only the ones the bridge sent. A goal the bridge cannot
 * attribute to a job of its own arrives with `origin: 'external'` and a
 * `job_id` the bridge derives from robot, slug and goal id, the same id on
 * every report of that goal — the cloud mints an external job the first time
 * it sees one and never recomputes the id itself. `goal_id` is the ROS 2
 * goal id, so a cancel can name the goal; `null` for a service job, which
 * has no goal.
 *
 * Sent once per `JOB_HEARTBEAT_INTERVAL_MS` per active goal, newest state
 * only. The end of a Fleetless job is sent at once; an external goal's end at
 * the next tick, and an external goal that started and ended between two
 * ticks is never reported at all.
 */
export const bridgeJobUpdate = z.object({
  type: z.literal('job_update'),
  job_id: z.uuid(),
  slug,
  /** Never `unknown`: that is the cloud's word for not having heard. */
  state: reportedJobState,
  origin: jobOrigin,
  /** The ROS 2 goal id; `null` for a service job, which has no goal. */
  goal_id: z.string().min(1).nullable(),
  feedback: z.unknown().nullable(),
  progress: z.number().min(0).max(1).nullable(),
  result: z.unknown().nullable(),
  /** The robot had a result and did not send it (`too_large`), or did not keep it across a restart (`not_kept`); `result` is `null`. See `resultOmitted`. */
  result_omitted: resultOmitted.optional(),
  /** Same shape as `job.error`, `details` included — see `jobs.ts`. */
  error: z
    .object({ code: z.string().min(1), message: z.string().min(1), details: z.unknown().optional() })
    .nullable(),
  timestamp_ms: z.number().int().nonnegative(),
})
export type BridgeJobUpdate = z.infer<typeof bridgeJobUpdate>

/**
 * The bridge's own, definite statement **while connected** that it no longer
 * knows these jobs — an action server that vanished mid-goal, a goal the
 * server no longer knows — where the honest answer is "I lost this" rather
 * than a state. The cloud settles each named job `lost`, final.
 *
 * Only the bridge says `lost` now. The cloud's own guesses — offline past
 * `JOB_OFFLINE_GRACE_MS`, silent past `JOB_HEARTBEAT_TIMEOUT_MS` — make a
 * job `unknown` instead, and a restart is answered by `hello.active_jobs`.
 *
 * **`error` is optional and, when present, applies to every job named in
 * `job_ids`.** A vanished action server is discovered once, by the bridge's
 * own liveness check on that one action, so a frame naming several jobs at
 * once always shares the same cause. Without `error`, the cloud settles each
 * job `lost` with the generic `job_lost` error code; explicit causes are kept.
 */
export const bridgeJobLost = z.object({
  type: z.literal('job_lost'),
  job_ids: z.array(z.uuid()),
  error: z.object({ code: z.string().min(1), message: z.string().min(1) }).optional(),
})
export type BridgeJobLost = z.infer<typeof bridgeJobLost>

/**
 * The cloud asks the bridge how specific jobs stand, while connected;
 * `request_id` correlates the `job_status` answer.
 *
 * Sent for a job that went `unknown` with `bridge_timeout`: the bridge is
 * connected but the cloud has not heard about the job, so it asks instead of
 * guessing. Unanswered within `JOB_HEARTBEAT_TIMEOUT_MS`, the job stays
 * `unknown` and the cloud asks again after the same interval.
 */
export const cloudJobQuery = z.object({
  type: z.literal('job_query'),
  request_id: z.string().min(1).max(64),
  job_ids: z.array(z.uuid()).min(1),
})
export type CloudJobQuery = z.infer<typeof cloudJobQuery>

/**
 * One job the bridge recognises, in a `job_status` answer: its state, feedback,
 * progress, result and error, as a `job_update` would carry them. No `slug`,
 * `origin`, `goal_id` or `timestamp_ms` — the cloud asked about a job it
 * already holds, so it knows the first three, and the answer is current.
 */
export const bridgeJobStatusEntry = z.object({
  job_id: z.uuid(),
  /** Never `unknown` — the bridge only ever states a definite fact about a job it recognises. */
  state: reportedJobState,
  feedback: z.unknown().nullable(),
  progress: z.number().min(0).max(1).nullable(),
  result: z.unknown().nullable(),
  /** The robot had a result and did not send it (`too_large`), or did not keep it across a restart (`not_kept`); `result` is `null`. See `resultOmitted`. */
  result_omitted: resultOmitted.optional(),
  /** Same shape as `job.error`, `details` included — see `jobs.ts`. */
  error: z
    .object({ code: z.string().min(1), message: z.string().min(1), details: z.unknown().optional() })
    .nullable(),
})
export type BridgeJobStatusEntry = z.infer<typeof bridgeJobStatusEntry>

/**
 * The bridge's answer to a `job_query`. Every queried id lands in exactly
 * one of the two lists.
 *
 * `unknown_job_ids` is an answer, not a failure — the same stance
 * `type_definitions.unresolved` takes. It names the queried jobs the bridge
 * does not recognise at all; the cloud settles one `lost` with
 * `job_unknown_to_bridge` once no goal the bridge cannot attribute is active
 * on its action (one of those may be that very job), and at once for a
 * service job.
 */
export const bridgeJobStatus = z.object({
  type: z.literal('job_status'),
  request_id: z.string().min(1).max(64),
  jobs: z.array(bridgeJobStatusEntry),
  unknown_job_ids: z.array(z.uuid()),
})
export type BridgeJobStatus = z.infer<typeof bridgeJobStatus>

/** Cloud asks for a fresh ROS graph; `request_id` correlates the answer. */
export const cloudIntrospectRequest = z.object({
  type: z.literal('introspect_request'),
  request_id: z.string().min(1).max(64),
})
export type CloudIntrospectRequest = z.infer<typeof cloudIntrospectRequest>

/** The graph snapshot, bridge → cloud. */
export const bridgeIntrospect = z.object({
  type: z.literal('introspect'),
  request_id: z.string().min(1).max(64),
  graph: rosGraph,
})
export type BridgeIntrospect = z.infer<typeof bridgeIntrospect>

/**
 * Field trees are fetched on demand, not shipped with the graph: a robot with
 * hundreds of topics would otherwise push hundreds of kilobytes on every
 * refresh, for types nobody opened.
 */
export const cloudTypeRequest = z.object({
  type: z.literal('type_request'),
  request_id: z.string().min(1).max(64),
  type_names: z.array(rosTypeName).min(1).max(50),
})
export type CloudTypeRequest = z.infer<typeof cloudTypeRequest>

/**
 * The resolved definitions. Names the bridge cannot resolve in its sourced
 * workspace are listed in `unresolved` — an unknown type is an answer, not a
 * failed frame.
 */
export const bridgeTypeDefinitions = z.object({
  type: z.literal('type_definitions'),
  request_id: z.string().min(1).max(64),
  definitions: z.array(typeDefinition),
  unresolved: z.array(z.string()),
})
export type BridgeTypeDefinitions = z.infer<typeof bridgeTypeDefinitions>

/**
 * The built-in `bridge_state` datapoint every robot has: connection status
 * plus latency, the basis for offline-aware client UIs.
 *
 * `online` and `latency_ms` are cloud-observed (the socket, the pong);
 * `low_bandwidth` is bridge-reported through `link_mode` and `false` for a
 * bridge that never sends one. `failsafe` is bridge-reported through
 * `failsafe_watchdog`: `null` until a bridge states it, so also from a bridge
 * that never does. `failsafe_reason` and `failsafe_lateness_ms` say why it
 * failed, for a console to put in words; `null` unless `failsafe` is
 * `failed`, and cleared with it.
 */
export const bridgeState = z.object({
  online: z.boolean(),
  latency_ms: z.number().nonnegative().nullable(),
  low_bandwidth: z.boolean().meta({ description: 'Whether the bridge is in its low-bandwidth mode: datapoints capped, cameras reduced or stopped. Bridge-reported.' }),
  health_reason: z.enum(['job_query_unanswered']).nullable().optional().meta({ description: 'Cloud-observed connection health: `job_query_unanswered` after a bridge ignores held-job queries; `null` on an ordinary connect or disconnect. Optional for older observations.' }),
  failsafe: z.enum(['ok', 'failed']).nullable().optional().meta({ description: 'The bridge\'s failsafe watchdog: `failed` while the bridge takes no publishes because it cannot promise a failsafe on time; `null` until the bridge states it. Bridge-reported. Optional for older observations.' }),
  failsafe_reason: failsafeWatchdogReason.nullable().optional().meta({ description: 'Why `failsafe` is `failed`, as the bridge stated it: `self_test`, `late_fire`, `not_alive` or `crashed`; `null` otherwise. Bridge-reported. Optional for older observations.' }),
  failsafe_lateness_ms: z.number().nonnegative().nullable().optional().meta({ description: 'The lateness that made `failsafe` `failed`, in milliseconds after the deadline, where the bridge knows it (`late_fire`, and a `self_test` that ran late); `null` otherwise. Bridge-reported. Optional for older observations.' }),
})
export type BridgeState = z.infer<typeof bridgeState>

/* ------------------------------------------------------------------------
 * Cameras.
 */

/**
 * The header of a **binary** snapshot frame, bridge → cloud.
 *
 * A snapshot frame is laid out as:
 *
 *   [4-byte big-endian header length][UTF-8 JSON header][image bytes]
 *
 * Binary rather than base64 in a text frame, because base64 costs a third of
 * the robot's upstream for nothing. Self-contained rather than a JSON frame
 * followed by a binary one, because that pairing would depend on frame
 * ordering, and ordering across a socket is not something to lean on.
 *
 * `timestamp_ms` is the bridge's **capture** time, which is what lets every
 * consumer state a snapshot's true age. A picture that lies about when it was
 * taken is as bad as a job that reads "running" when nobody knows.
 */
/**
 * The largest a snapshot frame — header and image bytes together — may be on
 * the `/bridge` socket.
 *
 * This is a **byte** bound and not a pixel one, deliberately. A camera's
 * `width`/`height` govern the *live* stream, which travels through LiveKit
 * and never touches this socket, so capping resolution to protect the socket
 * would cost live quality to solve a snapshot problem.
 *
 * The bound exists because exceeding it is not a dropped frame: `ws` enforces
 * its payload limit before the frame is ever delivered and closes the
 * connection with 1009 — taking datapoints, jobs, commands and configuration
 * down with it. The bridge would then reconnect, receive the same
 * configuration, capture the same frame and be closed again: a robot that
 * will not stay online, from a configuration the platform accepted. The margin
 * is thinner than it looks — a 4K JPEG of real camera content lands around
 * 2.2 MiB, and 1080p on a noisy scene comes within half of this number.
 *
 * **The bridge must degrade rather than exceed it** — lower JPEG quality, then
 * downscale, and if it still does not fit, skip the frame and say so. A missing
 * snapshot is a gap, and a gap is an honest answer; a closed socket is not.
 */
export const SNAPSHOT_MAX_BYTES = 1_572_864 // 1.5 MiB, against a 2 MiB socket ceiling

/**
 * The largest a **text** frame from the bridge may be on the `/bridge`
 * socket: the serialised UTF-8 bytes of the whole frame (fleetless/fleetless#1222).
 *
 * The same 2 MiB ceiling `SNAPSHOT_MAX_BYTES` keeps its margin to, and the
 * same failure: the cloud's `ws` enforces `MAX_WS_PAYLOAD_BYTES` before the
 * frame is delivered and closes the robot's connection with 1009. The bridge
 * reconnects, produces the same frame — a whole map as a datapoint, an
 * action's map as its result, a huge graph — and is closed again: a robot
 * that will not stay online, from a configuration the platform accepted.
 *
 * So the bridge never sends a text frame over this. A datapoint value over it
 * is dropped and reported (`bridgeDatapointDropped`); a job frame drops its
 * feedback, then its result (`resultOmitted`); an introspection graph is cut
 * to fit (`rosGraph.omitted`); any other frame is not sent and logged. Its own
 * constant rather than `SNAPSHOT_MAX_BYTES`, so either can move alone.
 */
export const BRIDGE_FRAME_MAX_BYTES = 1_572_864 // 1.5 MiB, against a 2 MiB socket ceiling

export const snapshotHeader = z.object({
  type: z.literal('snapshot'),
  slug,
  /** `image/jpeg` in practice; stated so nothing has to sniff the bytes. */
  mime: z.string().min(1).max(64),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  timestamp_ms: z.number().int().nonnegative(),
})
export type SnapshotHeader = z.infer<typeof snapshotHeader>

/**
 * Cloud → bridge: start publishing this camera live.
 *
 * The **cloud** mints the room and the publisher token, for the same reason
 * it mints a `job_id` before asking anything: the side that owns the
 * refcount must own the identity of the stream, or a robot could end up
 * publishing into a room nobody is watching.
 */
export const cloudCameraStart = z.object({
  type: z.literal('camera_start'),
  slug,
  url: z.string().min(1),
  room: z.string().min(1),
  token: z.string().min(1),
  /**
   * Names **this attempt**, and is echoed in the `camera_state` that answers
   * it.
   *
   * `camera_state.cause` says what kind of event a frame is; a cause is not a
   * correlation, and this is the other half. Start a camera, have it fail
   * slowly, start it again: the first attempt's failure arrives while
   * the second is in flight, matches on slug, and resolves the attempt it
   * knows nothing about. The viewer is then told the running stream failed,
   * for a reason belonging to an attempt that is already over.
   */
  request_id: z.string().min(1).max(64),
})
export type CloudCameraStart = z.infer<typeof cloudCameraStart>

/** Cloud → bridge: the last viewer left; stop publishing. */
/**
 * Assets: the bridge **reports availability and transfers nothing** until
 * asked.
 *
 * **The bytes never travel on this socket.** A frame is capped at 2 MiB and a
 * single mesh exceeds that routinely; raising the cap amplifies an
 * unauthenticated path. So the socket carries the *conversation* — what exists,
 * transfer this, here is how far I got — and the bytes go over HTTP with the
 * robot's own credential.
 *
 * That split is the whole design: a 40 MB mesh cannot stall the frames that
 * keep a robot answerable, and a failed upload cannot take the control channel
 * down with it.
 */
export const bridgeAssetsAvailable = z.object({
  type: z.literal('assets_available'),
  /** Whether `/robot_description` (or the configured source) yielded a URDF. */
  urdf: z.boolean(),
  /**
   * Every `package://` URI the URDF references, verbatim and unresolved —
   * including the ones this bridge cannot find in its workspace. Reporting
   * only the resolvable ones would make an incomplete workspace look like a
   * complete robot, and the cloud would have nothing to show as missing.
   */
  meshes: z.array(z.string().min(1)),
})
export type BridgeAssetsAvailable = z.infer<typeof bridgeAssetsAvailable>

/**
 * The explicit request that starts a transfer — nothing moves without it.
 *
 * The upload credential is minted per sync and travels here rather than being
 * derived from the robot token: it is scoped to one robot's assets and one
 * sync, so a bridge cannot be talked into uploading somewhere else, and an
 * expired one fails a sync instead of failing a robot.
 */
export const cloudAssetRequest = z.object({
  type: z.literal('asset_request'),
  sync_id: z.uuid(),
  upload_url: z.url(),
  token: z.string().min(1),
  /** Which URIs to send. Empty means the URDF only. */
  meshes: z.array(z.string().min(1)),
})
export type CloudAssetRequest = z.infer<typeof cloudAssetRequest>

/**
 * How far a sync got, and — required, not optional — what it could not do.
 *
 * `failed` carries the URIs that did not resolve. A sync that quietly drops
 * three meshes and reports success moves the failure into somebody else's
 * renderer, where it appears as a robot with missing limbs and no cause.
 */
export const bridgeAssetProgress = z.object({
  type: z.literal('asset_progress'),
  sync_id: z.uuid(),
  done: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  /**
   * **Each entry says why** — see `assetFailure` in `assets.ts` for the three
   * kinds and why one word is not enough. The bound is `assets.ts`'s too: a
   * single `.dae` can carry tens of thousands of unresolvable internal
   * references, which is enough to push this frame past
   * `MAX_WS_PAYLOAD_BYTES`. That limit is enforced **before** delivery, so the
   * outcome is not a dropped frame but the robot's own socket closed mid-sync
   * by a file in its workspace. A producer at its own ceiling reports **one**
   * `refused` entry naming the file, not one per reference.
   */
  failed: z.array(assetFailure).max(1000),
  /**
   * Three values, because a boolean `finished` had nowhere to put a refusal.
   *
   * A second `asset_request` arriving while one is in flight has to be
   * answered with something. The bridge's guard is a backstop — the cloud owns
   * sync lifecycle and refuses a concurrent one first — but a backstop that
   * answers with silence is a backstop nobody can debug, and the alternative
   * on the table was to report every requested URI in `failed`. That would
   * have made `failed` mean two different things at once — *could not be
   * resolved* and *was never attempted* — one field carrying two facts, each
   * overwriting the other.
   *
   * So: `running` while work is happening, `finished` when the bridge will
   * send no more for this sync, `refused_busy` when it never started because
   * another sync was in flight. `failed` keeps its single meaning.
   */
  state: z.enum(['running', 'finished', 'refused_busy']),
})
export type BridgeAssetProgress = z.infer<typeof bridgeAssetProgress>

export const cloudCameraStop = z.object({
  type: z.literal('camera_stop'),
  slug,
  /** Names this stop, echoed by the `camera_state` that answers it — see `cloudCameraStart.request_id`. */
  request_id: z.string().min(1).max(64),
})
export type CloudCameraStop = z.infer<typeof cloudCameraStop>

/**
 * What the bridge made of it. `publishing: false` with an `error` is how a
 * camera that cannot start says so — the cloud must not leave a viewer
 * watching a black rectangle while believing the stream is live.
 */
export const bridgeCameraState = z.object({
  type: z.literal('camera_state'),
  slug,
  publishing: z.boolean(),
  error: z.object({ code: z.string().min(1), message: z.string().min(1) }).nullable(),
  /**
   * Why this frame was sent.
   *
   * Without it, `{publishing: false, error: null}` is sent for **three
   * different things** — an answer to `camera_stop`, a stream stopped by a
   * configuration change, and a source that recovered — and the cloud can only
   * tell them apart by remembering what it saw before. A cause derived from
   * remembered state is a guess.
   *
   * `'command'`       this frame answers a `camera_start` / `camera_stop`.
   * `'source'`        unsolicited: the source's own health changed, whether or
   *                   not anybody is watching. This is the frame that makes a
   *                   wrong password visible without a viewer.
   * `'config_change'` a configuration change stopped this stream. Not a
   *                   failure, and it must not be logged as one.
   * `'live_lost'`     publishing ended unexpectedly after it had started.
   *
   * It does **not** answer "which attempt is this?" — `request_id` beside it
   * does. `cause` says what kind of event this is; correlation is a separate
   * fact, and giving one field both jobs would be the same mistake again.
   *
   * Required, not optional: an absent cause would default to whatever reading
   * the receiver happens to assume, and every frame's sender knows its own
   * reason.
   */
  cause: z.enum(['command', 'source', 'config_change', 'live_lost']),
  /**
   * When the **robot** observed this state — bridge capture time, never
   * receive time, the same discipline `timestamp_ms` follows for samples.
   *
   * It exists because a cloud that stamps `resourceHealthState.changed_at_ms`
   * with its own clock dates every **restatement** to the moment it restarted
   * — a restatement is by definition an old state re-sent into an empty map.
   * That destroys exactly what `changed_at_ms` is for: a page that loads late
   * must be able to tell a failure from a minute ago from one from yesterday.
   *
   * On a restatement this carries **when the state was first observed**, not
   * when the frame was sent. A bridge that re-states a failure it has held for
   * an hour says so.
   */
  observed_at_ms: z.number().int().nonnegative(),
  /**
   * Which request this frame answers, or `null` when it answers none.
   *
   * `null` is not a gap and must not be treated as one: a `cause: 'source'`
   * frame — the unsolicited health report that makes a wrong password visible
   * with nobody watching — answers no request by definition, and so does a
   * `config_change` stop. Those are the majority of frames on a healthy
   * system.
   *
   * A frame with `cause: 'command'` carries the `request_id` of the
   * `camera_start` or `camera_stop` it answers. **The cloud resolves a
   * pending attempt only on a matching id**, and drops a `command` frame
   * whose id it no longer recognises rather than applying it to whatever is
   * pending — a late answer to a cancelled attempt is stale, not current.
   *
   * **The pairing rule is not in this schema, deliberately.** "Non-null iff
   * `cause === 'command'`" is a cross-field constraint; a zod `.refine()`
   * would express it at runtime and then **disappear** from the generated
   * JSON Schema, which is what a non-TypeScript bridge validates against. The
   * cloud would reject frames the bridge had validated as correct — the same
   * artifact-versus-runtime divergence that `.default()` publishing as
   * `required` produces, pointing the other way. The rule is enforced
   * where the correlation is used, in the cloud's bridge frame handler, and
   * stated here so nobody has to derive it from that code.
   */
  request_id: z.string().min(1).max(64).nullable(),
})
export type BridgeCameraState = z.infer<typeof bridgeCameraState>
