// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { slug, isoDateTime } from './common.js'

/**
 * Datapoint alerts and per-datapoint chart display config.
 *
 * An alert is a **state machine** (`ok ⇄ firing`), not a fire-once event: the
 * definition and the runtime state (`state`, `state_since`, `last_value`) are
 * read together, and the cloud evaluates it at ingest.
 *
 * **The definitions live in the configuration document**, except for the two
 * built-in alerts on `bridge_state`, which the cloud defines for every robot
 * (`datapointAlertRow.built_in`). The alert definition
 * is `config.ts`'s `datapointAlert`, nested under the datapoint it watches; the
 * chart bounds are `datapointChart`. They take effect on publish, not
 * immediately — in exchange, every change is versioned, comparable, revertible.
 * The runtime state stays in the database: it has no business in a versioned
 * document.
 *
 * **What is here is the read surface.** `GET /api/robots/:id/alerts` and
 * `GET /api/org/alerts` answer with the definition joined to its state — the
 * shapes below. No alert sends mail, so nothing here describes one.
 */

/**
 * `above`/`below` compare the numeric sample value (already scale/offset
 * applied by the bridge) against `threshold`. `resolve_hysteresis` (≥ 0,
 * **defaulted to 0** — plain re-cross) moves the resolve point off the
 * threshold itself: `above` resolves at `value ≤ threshold −
 * resolve_hysteresis`, mirrored for `below`. Defaulted rather than left
 * `optional` so a parsed entity never makes a consumer re-derive "absent
 * means 0" — the cloud always sends an explicit resolve point. `equals`
 * compares the raw value for equality — the shape for boolean/string
 * datapoints a threshold cannot describe (an obstacle-detected flag as
 * `equals true`) — and carries no hysteresis: equality has no direction to
 * relax.
 *
 * A discriminated union on `kind` rather than one object with optional
 * fields: an `equals` alert carrying a stray `threshold` would otherwise
 * parse silently and mean nothing, and a consumer's `switch (kind)` fails
 * `tsc` on an unhandled member instead of failing at runtime on a `never`.
 *
 * **Each member is `.strict()`, not the union's default `z.object`.** A
 * plain `z.object` strips unknown keys silently rather than refusing them —
 * so without this, `{kind: 'equals', value: true, threshold: 5}` would
 * parse successfully with `threshold` dropped on the floor, which is exactly
 * the "parse silently and mean nothing" failure the paragraph above already
 * argued against, just one layer further in.
 *
 * **`Row` distinguishes this from the document's own condition.**
 * `config.ts`'s `alertCondition` is what an author writes inside a datapoint —
 * a different shape for a different question (`fire_at`/`resolve_at` rather
 * than `kind`/`threshold`/`resolve_hysteresis`). This one is what the
 * evaluator switches on and what the read routes answer with; the cloud
 * derives it from the document (`alert-definitions.ts`'s `toRowCondition`) and
 * derives it nowhere else.
 *
 * **It was renamed for a deletion that did not happen**, and the name
 * is kept because the distinction it draws is still needed: two condition
 * shapes coexist, and only one of them is authored. Nothing is stored under
 * this shape any more — the database keeps runtime state only — so read `Row`
 * as "the derived one", not as "the persisted one".
 */
export const alertRowCondition = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('above'),
    threshold: z.number().finite(),
    resolve_hysteresis: z.number().nonnegative().default(0),
  }),
  z.strictObject({
    kind: z.literal('below'),
    threshold: z.number().finite(),
    resolve_hysteresis: z.number().nonnegative().default(0),
  }),
  z.strictObject({
    kind: z.literal('equals'),
    /** A JSON scalar, matching what a datapoint value actually is on the wire — never an object or array. */
    value: z.union([z.number(), z.string(), z.boolean()]),
  }),
])
export type AlertRowCondition = z.infer<typeof alertRowCondition>

/**
 * Assigned at creation, carried onto every `orgEventKind: 'alert'` firing
 * event verbatim (resolved events are always `info` — see
 * `orgEventKind`'s doc comment in `realtime.ts`).
 */
export const alertSeverity = z.enum(['warning', 'error'])
export type AlertSeverity = z.infer<typeof alertSeverity>

/** The two states of the alert state machine. There is no third state — an alert is never "unknown" or "pending"; it holds its last state across non-comparable samples. */
export const alertState = z.enum(['ok', 'firing'])
export type AlertState = z.infer<typeof alertState>

/**
 * One alert row, definition and runtime state together — the runtime fields
 * (`state`, `state_since`, `last_value`) are DB-held so they survive a cloud
 * restart, and are read-only from every client's point of view: nothing
 * writes them from outside the cloud's own evaluator.
 *
 * **`Row` is a name the shape outgrew**, kept only to keep it apart from
 * `config.ts`'s `datapointAlert`, which is the definition an author writes.
 * Nothing is stored in this shape: the definition of a configured alert comes
 * out of the published document, the definition of the two built-in alerts
 * on `bridge_state` (`built_in: true`) out of the cloud's code, and the
 * runtime state out of `datapoint_alert_state`; the cloud joins them per
 * request (`routes/alerts.ts`'s `toWire`).
 *
 * **There are no mail settings here.** The configuration format has no mail
 * fields, so no alert can send one, and a shape describing recipients would
 * describe a delivery path that does not exist.
 */
export const datapointAlertRow = z.object({
  id: z.uuid(),
  robot_id: z.uuid(),
  slug,
  name: z.string().min(1).max(120),
  enabled: z.boolean(),
  severity: alertSeverity,
  condition: alertRowCondition,
  state: alertState,
  /** `null` only until the first evaluation writes a state; every alert is created `ok`, so in practice this is set from creation onward. */
  state_since: isoDateTime().nullable(),
  /**
   * The value at the alert's last state transition — written only when the
   * alert fires or resolves, never on a per-sample basis. This is a
   * deliberate cost trade, not an oversight: a per-sample write would turn
   * every accepted sample into a DB write regardless of whether anything
   * changed, which is exactly the hot-path cost the evaluator avoids
   * everywhere else. It follows that this is NOT "the datapoint's current
   * value" — for that, read the live snapshot (`datapointValue`, or the
   * realtime datapoint stream), never this field. `null` before the
   * alert's first transition, and returns to `null` when a `PATCH`
   * replaces `condition` wholesale — the old value was judged against the
   * old condition, and the store resets runtime state in that same write
   * rather than let it survive a condition change it no longer means
   * anything against.
   */
  last_value: z.unknown().nullable(),
  created_at: isoDateTime(),
  /**
   * `true` for the two alerts every robot has without any configuration, on
   * the built-in datapoint `bridge_state`: `robot_offline` ("Robot offline",
   * `error`, fires 60 s after the connection drops, never for a robot that
   * never connected) and `low_bandwidth` ("Low bandwidth", `warning`, fires
   * while the robot reports the mode). They cannot be switched off or tuned,
   * and no configuration can shadow them: `bridge_state` is a reserved slug.
   * Defaulted so a row from a cloud older than the field reads as a
   * configured alert.
   */
  built_in: z.boolean().default(false).meta({
    description: '`true` for the two alerts every robot has without configuration, on the built-in datapoint `bridge_state`: `robot_offline` (`error`, fires 60 s after the connection drops, never for a robot that never connected) and `low_bandwidth` (`warning`, fires while the robot reports the mode). They cannot be switched off or tuned. A row from a cloud older than this field reads as `false`, a configured alert.',
  }),
  /**
   * The field of the datapoint's value the condition reads: `online` or
   * `low_bandwidth` of `bridge_state` for the built-ins. `null` for a
   * configured alert, whose field is the datapoint's own (its `field` in the
   * configuration). Defaulted to `null` for a row from an older cloud.
   */
  field: z.string().min(1).nullable().default(null).meta({
    description: 'The field of the datapoint\'s value the condition reads: `online` or `low_bandwidth` of `bridge_state` for a built-in alert. `null` for a configured alert, which reads the datapoint\'s own `field` from the configuration, and for a row from a cloud older than this field.',
  }),
})
export type DatapointAlertRow = z.infer<typeof datapointAlertRow>

/** `GET /api/robots/:id/alerts`. */
export const alertListResponse = z.object({
  alerts: z.array(datapointAlertRow),
})
export type AlertListResponse = z.infer<typeof alertListResponse>

/**
 * `GET /api/org/alerts?state=firing` — feeds the overview's "open issues"
 * tile and the fleet grid's per-robot badge. Org-scoped and
 * cross-robot, so each entry carries `robot_name` alongside the alert: the
 * overview has no robot context of its own to join against.
 */
export const orgFiringAlertsResponse = z.object({
  alerts: z.array(datapointAlertRow.extend({ robot_name: z.string().min(1).max(63) })),
})
export type OrgFiringAlertsResponse = z.infer<typeof orgFiringAlertsResponse>

/**
 * The query of `GET /api/org/alerts`: only the firing set is served.
 *
 * A schema for a one-value parameter looks like ceremony, and it is not: the
 * route **refuses** anything else rather than ignoring it, so the single
 * accepted value is a contract a caller can read off the parameter table
 * instead of discovering as a `400`.
 */
export const orgAlertsQuery = z
  .object({
    state: z.literal('firing').meta({
      description: 'Required, and the only accepted value — this endpoint lists the alerts that are firing now. Anything else, the parameter\'s absence included, is `400 validation_error`: a door with one answer must not advertise a dial.',
    }),
  })
  .meta({ description: 'The query of `GET /api/org/alerts`. One required parameter with one accepted value.' })
export type OrgAlertsQuery = z.infer<typeof orgAlertsQuery>

/**
 * `GET /api/robots/:id/datapoints/:slug/display` — chart display config from
 * the modal's Chart tab. `robot_id`/`slug` live in the path, not
 * the body; there is exactly one row per `(robot_id, slug)`, so there is
 * nothing to list or identify beyond the path itself.
 *
 * `null` means auto-scale — the uPlot chart's default — not "unset versus
 * zero": a bound of literal `0` is a real, common y-axis floor and must
 * round-trip as `0`, not fall back to auto because it was falsy.
 */
export const datapointDisplay = z.object({
  y_min: z.number().finite().nullable(),
  y_max: z.number().finite().nullable(),
})
export type DatapointDisplay = z.infer<typeof datapointDisplay>

/**
 * `PUT /api/robots/:id/datapoints/:slug/display` — applies immediately,
 * never published, never sent to the bridge. Same shape as
 * `datapointDisplay`, kept as its own type per house convention (`put*Request`
 * beside the entity it writes) so the two can diverge if the read side ever
 * grows a field the write side should not accept.
 */
export const putDatapointDisplayRequest = z
  .object({
    y_min: z.number().finite().nullable(),
    y_max: z.number().finite().nullable(),
  })
  .strict()
export type PutDatapointDisplayRequest = z.infer<typeof putDatapointDisplayRequest>
