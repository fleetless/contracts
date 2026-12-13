// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'

/**
 * Names shared by every layer: the Fleetless slug and the ROS names it is
 * deliberately decoupled from.
 *
 * They live here rather than in `protocol.ts` so the exposure model
 * (`config.ts`) and the bridge protocol can both use them without importing
 * each other.
 *
 * ## Each grammar's sentence lives beside its pattern
 *
 * A developer whose topic name was wrong used to be shown the regular
 * expression that refused it. The four `*_RULE` constants below are the
 * sentences that replace it — one per grammar rather than one per field,
 * because the message explains why the *pattern* said no, and the same pattern
 * says no for the same reason wherever it appears.
 *
 * Each is used **twice**: as the message zod itself produces, here, and as
 * `patternErrorMessage` in `config.ts`'s exported JSON Schema, which is a
 * published artifact that other tools validate against and that a person
 * reads. Either way it is a second spelling of a live rule, and an unwatched
 * second spelling drifts word for word, forever and invisibly. They are
 * therefore one constant with two readers rather than two strings that happen
 * to agree, and `config-zod-messages.test.ts` asserts the two readings are the
 * same string at every pattern position the document has.
 *
 * **They are exported because the pattern and its sentence must not be able to
 * move apart**, and the pattern is here while the schema annotation is in
 * `config.ts`. The three grammars that exist only inside a configuration
 * document — the two URL schemes and the capture-device path — are constants in
 * `config.ts` beside their own patterns, on the same rule.
 *
 * **Putting the sentence here changes no published artifact.** A `.meta()` on
 * `slug` would reach dozens of the published schemas — which is why `mapKey` in
 * `config.ts` carries the annotation and `slug` does not. A message on a
 * `.regex()` check is a different thing: zod renders no error message into JSON
 * Schema at all, so every artifact is byte-identical either way. What it does
 * reach is the sentence a *parser* produces, in every layer that parses one of
 * these names — which is the improvement, not a cost.
 */

export const SLUG_RULE = 'A name is lower-case: it starts with a letter, continues with letters and digits, and joins further words with a single underscore — `battery_voltage`. Capitals, dashes, dots, spaces, a leading digit and a doubled or trailing underscore are all refused.'

/**
 * A name: a slug for an exposed service or datapoint, a parameter name, a
 * message name. Lowercase, underscore-separated, letter-initial, 2..63
 * characters, no leading/trailing/doubled underscores.
 *
 * Names are stable and decoupled from ROS names — renaming a
 * topic on the robot must never break a client app. The reverse also holds
 * and costs more: changing a name breaks every client, role rule, app lock and MCP
 * tool name that uses it.
 */
export const slug = z
  .string()
  .min(2)
  .max(63)
  .regex(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/, SLUG_RULE)

export const ROS_NAME_RULE = 'A ROS graph name is absolute: it begins with a slash, and each segment after a slash starts with a letter or an underscore and continues with letters, digits and underscores — `/camera/image_raw`. A relative name, a trailing slash, a dash or a dot is refused.'

/**
 * A fully qualified ROS graph name: absolute, slash-separated, each segment
 * letter- or underscore-initial. Relative names are refused — the bridge
 * would have to resolve them against a namespace the cloud cannot see.
 */
export const rosName = z
  .string()
  .max(255)
  .regex(/^\/[A-Za-z_][A-Za-z0-9_]*(?:\/[A-Za-z_][A-Za-z0-9_]*)*$/, ROS_NAME_RULE)

export const ROS_TYPE_NAME_RULE = 'A ROS 2 type name has three segments: the package, then `msg`, `srv` or `action`, then the type — `sensor_msgs/msg/BatteryState`, `std_srvs/srv/Trigger`, `nav2_msgs/action/NavigateToPose`. The middle segment is the one usually left out. The package is lower-case with underscores; the type itself is letters and digits, conventionally CamelCase.'

/**
 * A ROS interface type as ROS 2 spells it: `pkg/msg/Type`, `pkg/srv/Type`,
 * `pkg/action/Type`. Introspection resolves a field tree for each of the
 * three; a message has one flat list, a service and an action have one tree
 * per part.
 */
export const rosTypeName = z
  .string()
  .max(255)
  .regex(/^[a-z][a-z0-9_]*\/(?:msg|srv|action)\/[A-Za-z][A-Za-z0-9]*$/, ROS_TYPE_NAME_RULE)

export const FIELD_PATH_RULE = 'A field path is dotted and lower-case, and each segment may index at most one array level — `voltage`, `pose.position.x`, `ranges[0]`. ROS 2 has no nested arrays, so a second index on one segment could name nothing that exists.'

/**
 * A path into a message: dot-separated field names, each carrying **at most
 * one** array index, e.g. `percentage`, `pose.position.x`, `ranges[0]`,
 * `poses[0].pose.position.x`. `null` in a datapoint config means *the whole
 * message*: one field or one whole topic, never several topics.
 *
 * One index per segment is not a preference but the shape of the target: ROS 2
 * IDL has `float64[]`, `float64[3]` and `float64[<=10]`, and no nested or
 * multi-dimensional arrays at all. A second index on one segment — `a[0][1]` —
 * could therefore denote nothing on any message that exists. The bridge has
 * always refused it (`sampling.py`'s `FieldPathError`, *"ROS has no nested
 * arrays"*). A grammar that said otherwise would let a hand-written or
 * AI-generated document pass the cloud and then fail at the robot as a
 * `config_applied` error — the latest and worst place to learn it.
 */
export const fieldPath = z
  .string()
  .max(255)
  .regex(/^[a-z_][a-z0-9_]*(?:\[\d+\])?(?:\.[a-z_][a-z0-9_]*(?:\[\d+\])?)*$/, FIELD_PATH_RULE)

/**
 * A unix-millisecond instant as a **query string** actually carries it, bounded
 * to years 1..9999.
 *
 * The union's input branch **is the wire** — a `z.coerce` cannot be published,
 * because zod renders the coercion's result in either `io` direction, so the
 * artifact would describe a shape a query string can never carry.
 *
 * The year bound is not decorative. `nonnegative()` alone admits instants a
 * timestamp column has no representation for, and the route answers 500 rather
 * than refusing the value. It lives here, once, because more than one query
 * needs it and a second copy would be a second policy for one decision.
 */
/**
 * A `seq` cursor as a **query string** actually carries it.
 *
 * The regex admits 19 digits, which is wider than a JavaScript number can
 * represent — `Number('9999999999999999999')` is `1e19`. That is safe, and
 * for a reason worth writing down rather than re-deriving: **zod 4's `.int()`
 * bounds the safe-integer range**, so such a value is refused here with a
 * `too_big` issue and the route answers 400. It never reaches Postgres as an
 * out-of-range `bigint`, and no extra `.max()` is needed — one that merely
 * restated `.int()` would be a second policy for one decision.
 *
 * Lives here because `auditQuery` and `jobRunQuery` had this **twice**, which
 * is how the newer copy ends up the weaker one.
 *
 * **What the published artifact does not say:** zod renders a
 * `.transform().pipe()` from its *input* branch, so the JSON Schema shows the
 * union and none of the constraints below it — a generated client reading it
 * would believe `-5` is acceptable. The runtime is the authority for this
 * field; the artifact describes only what the wire may carry.
 */
export const wireSeqCursor = z
  .union([z.string().regex(/^\d{1,19}$/), z.number().int()])
  .transform((v) => Number(v))
  .pipe(z.number().int().positive())

export const wireTimestampMs = z
  .union([z.string().regex(/^\d{1,15}$/), z.number().int()])
  .transform((v) => Number(v))
  .pipe(
    z
      .number()
      .int()
      .nonnegative()
      .refine((ms) => {
        const year = new Date(ms).getUTCFullYear()
        return Number.isFinite(year) && year >= 1 && year <= 9999
      }, 'must fall within years 1..9999'),
  )

/**
 * The pattern `z.iso.datetime()` produced up to zod 4.4: a UTC timestamp with
 * a `Z`, seconds and fractional seconds optional. Zod 4.5 made the seconds
 * mandatory, which would refuse `2026-12-04T10:00Z` on every field that
 * accepts it today and change the published JSON Schema of each. Spelled out
 * here, the accepted set is ours, not the installed zod's.
 */
const ISO_DATE_TIME = new RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29' +
    '|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))' +
    'T(?:(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z))$',
)

/**
 * A UTC timestamp field: the schema `z.iso.datetime()` builds, with the
 * pattern above, so it keeps `format: date-time` in the JSON Schema and accepts
 * what it always accepted, whichever zod 4 is installed. Fields with a fixed
 * precision keep `z.iso.datetime({ precision })`, which no zod release has
 * changed.
 *
 * `z.iso.datetime()` takes no `pattern` parameter, so the definition is written
 * out with `z.iso.datetime()`'s own defaults; the schema reads `pattern` from
 * it as every string format does. `test/iso-date-time.test.ts` holds the
 * accepted set and the emitted JSON Schema still.
 */
export function isoDateTime(): z.ZodISODateTime {
  return new z.ZodISODateTime({
    type: 'string',
    format: 'datetime',
    check: 'string_format',
    offset: false,
    local: false,
    precision: null,
    pattern: ISO_DATE_TIME,
  })
}

/**
 * A Fleetless user's address in the shape the cloud's sign-up accepts (`local@domain.tld`: no whitespace, one `@`, a
 * dot in the domain), at most 320 characters. `z.email()` is ASCII-only and would refuse the cloud's own answer for an
 * owner such as `jörg@lab.example` or `ina@uni-köln.de`.
 */
export const userAddress = z.string().max(320).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)

/**
 * Which kind of exposure failed to apply. Known at every one of the bridge's five apply call sites.
 *
 * Lives here, not in `protocol.ts`, for the same reason `slug` and friends
 * do: `config.ts`'s `configState.applied_errors` is the REST shape the
 * console reads this same error through, and `protocol.ts` already imports
 * from `config.ts`
 * (`credentialRef`, `robotConfigDoc`) — so `config.ts` importing back from
 * `protocol.ts` would be a cycle. One definition, reachable from both
 * without either importing the other.
 *
 * `low_bandwidth` is not an exposure kind — it names the `low_bandwidth`
 * top-level section instead, for when that section itself fails to resolve
 * (e.g. a lone `exit_lag_ms` above the effective `enter_lag_ms`) rather than
 * any one datapoint, action, service, publisher or camera. An `applyError`
 * of this kind always carries `slug: 'low_bandwidth'`, the section's own
 * name — never `*`, which stays reserved for a whole exposure kind failing
 * before any of its individual slugs were reached.
 */
export const applyErrorKind = z.enum([
  'datapoint',
  'action',
  'service',
  'publisher',
  'camera',
  'low_bandwidth',
])
export type ApplyErrorKind = z.infer<typeof applyErrorKind>

/**
 * One thing that did not apply — carried on the wire by
 * `protocol.ts`'s `bridgeConfigApplied.errors` and read back by the console
 * through `config.ts`'s `configState.applied_errors`. **One definition**:
 * `configState` used to declare its own narrower `{ slug, message }` copy,
 * which silently stripped `kind`, `code` and `details` on every read —
 * exactly the shape of bug this file's own module comment warns about,
 * found only once the plan's console task tried to render the fields that
 * were never there.
 *
 * `slug` is the exposure's slug, or `*` when a whole kind failed before any
 * individual slug was reached (`client.py`'s `_apply_or_report` catch) — which
 * means something different from every other error: not "this slug is wrong"
 * but "this kind was not applied at all and its slugs are in an unknown state".
 *
 * **`code` is a bounded string and not a `z.enum`, deliberately**, following
 * `cloudHelloError.code`. An enum would make every future bridge
 * classification a protocol change on both sides; a string lets the bridge
 * learn to classify without the cloud being taught first, and the cloud renders
 * what it knows and passes the rest through. The codes the bridge produces
 * today are `field_path_invalid`, `whole_kind_failed` and `unknown`.
 *
 * `details` carries whatever a classifier has to add. **Nothing redacts it**:
 * the call site is responsible, the rule `auditEvent.details` states, without
 * that field's one exception for a cancellation reason the owner typed.
 */
export const applyError = z.object({
  slug: z.string(),
  kind: applyErrorKind,
  code: z.string().min(1).max(40),
  message: z.string().min(1),
  details: z.record(z.string(), z.unknown()).optional(),
})
export type ApplyError = z.infer<typeof applyError>
