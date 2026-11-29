// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { rosName, rosTypeName } from './common.js'

/**
 * Introspection: what the connected bridge can tell the
 * cloud about the robot's ROS graph, so the console can offer a quick pick
 * instead of a blank text field.
 *
 * Introspection is an *enrichment*, never a precondition — a robot that has
 * never been connected is still fully configurable.
 */

/** One entry of the ROS graph: a name and the types announced on it. */
export const rosGraphEntry = z.object({
  name: rosName,
  types: z.array(rosTypeName).min(1),
})
export type RosGraphEntry = z.infer<typeof rosGraphEntry>

/**
 * A snapshot of the graph. `captured_at_ms` is the bridge's clock at capture
 * time, so the console can say how old the picture is.
 */
export const rosGraph = z.object({
  topics: z.array(rosGraphEntry),
  services: z.array(rosGraphEntry),
  actions: z.array(rosGraphEntry),
  captured_at_ms: z.number().int().nonnegative(),
  /**
   * How many entries of each list the bridge left out because the graph did
   * not fit `BRIDGE_FRAME_MAX_BYTES` (fleetless/fleetless#1222); absent when
   * the graph is complete. The bridge keeps first every name the applied
   * configuration references, then fills up in name order, so a validation
   * against the published config stays exact; a name that is missing may
   * still exist on the robot.
   */
  omitted: z
    .object({
      topics: z.number().int().nonnegative(),
      services: z.number().int().nonnegative(),
      actions: z.number().int().nonnegative(),
    })
    .optional()
    .meta({
      description: 'How many entries of each list the bridge left out because the graph did not fit `BRIDGE_FRAME_MAX_BYTES`; absent when the graph is complete.',
    }),
})
export type RosGraph = z.infer<typeof rosGraph>

/**
 * One field of a message type. `fields` is null for primitives and set for
 * nested messages; `array` marks sequences of whatever `type` says.
 */
export interface TypeField {
  name: string
  type: string
  array: boolean
  fields: TypeField[] | null
}

export const typeField: z.ZodType<TypeField> = z.lazy(() =>
  z.object({
    name: z.string().min(1).max(128),
    type: z.string().min(1).max(255),
    array: z.boolean(),
    fields: z.array(typeField).nullable(),
  }),
)

/**
 * A resolved type of one robot. Custom types are per robot: two robots may
 * define `custom_msgs/msg/Speed` differently and both are right.
 *
 * Messages, services and actions all appear here, because a
 * `parameterSpec.name` has to resolve against *something*, and an action has
 * no flat field list — it has a goal, a result and a feedback tree.
 *
 * **Which tree a parameter resolves against** (the rule every consumer needs
 * and none should re-derive):
 *
 * | config kind | type | parameters resolve against |
 * |---|---|---|
 * | `actionConfig`    | `pkg/action/T` | `goal`     |
 * | `serviceConfig`   | `pkg/srv/T`    | `request`  |
 * | `publisherConfig` | `pkg/msg/T`    | `fields`   |
 *
 * `result`/`feedback`/`response` are never parameter targets — nobody passes
 * a result in. They are carried so the console can show what an action will
 * report back, and so a client knows the shape of `job.result` in advance.
 *
 * The `msg` member is the flat field list a message resolves to; the other
 * two carry one tree per part.
 */
export const typeDefinition = z.discriminatedUnion('kind', [
  z.object({
    name: rosTypeName,
    kind: z.literal('msg'),
    fields: z.array(typeField),
  }),
  z.object({
    name: rosTypeName,
    kind: z.literal('srv'),
    request: z.array(typeField),
    response: z.array(typeField),
  }),
  z.object({
    name: rosTypeName,
    kind: z.literal('action'),
    goal: z.array(typeField),
    result: z.array(typeField),
    feedback: z.array(typeField),
  }),
])
export type TypeDefinition = z.infer<typeof typeDefinition>

/**
 * The tree a message template resolves against, per the table above.
 *
 * What resolves against it is a **placeholder's position in the template** —
 * the field the `${name}` sits on — and not the parameter's name.
 * `parameterSpec` has no `name`; `parameters` is a record keyed by name, and
 * the format decouples that name from the field path on purpose, so a
 * parameter survives its field moving in the tree.
 *
 * One helper so cloud, console and SDK cannot each pick a different field.
 */
export function parameterFieldsOf(def: TypeDefinition): TypeField[] {
  switch (def.kind) {
    case 'msg':
      return def.fields
    case 'srv':
      return def.request
    case 'action':
      return def.goal
  }
}

/**
 * Filters, pages and a summary over the stored graph and types
 * (fleetless/fleetless#897). The numbers live here so the cloud and the docs
 * read them instead of restating them.
 */
export const INTROSPECTION_LIMITS = {
  /** The most names `names` takes, on the graph and on the types. */
  namesMax: 200,
  /** The largest page a caller may ask for. */
  limitMax: 1000,
  /** MCP's page of graph entries when the caller names no `limit` (REST has none). */
  mcpGraphPage: 200,
  /** MCP's page of type definitions when the caller names no `limit` (REST has none). */
  mcpTypesPage: 20,
  /** The most namespaces a summary lists one by one; the rest are folded into `other`. */
  namespacesMax: 100,
} as const

/**
 * The parameter services every ROS 2 node carries, matched as the last
 * segment of a name with a node in front of it. Hidden with the internal
 * topics unless `include_internal` is true, which REST's default is and
 * MCP's is not.
 */
export const INTERNAL_PARAMETER_SERVICES = [
  'describe_parameters',
  'get_parameter_types',
  'get_parameters',
  'get_type_description',
  'list_parameters',
  'set_parameters',
  'set_parameters_atomically',
] as const

/** The topics every ROS 2 graph has, hidden with the parameter services. */
export const INTERNAL_TOPICS = ['/rosout', '/parameter_events'] as const

export const introspectionKind = z.enum(['topics', 'services', 'actions'])
export type IntrospectionKind = z.infer<typeof introspectionKind>

/**
 * A list as a query string carries it: one comma-separated value or the key
 * repeated, which arrives as an array. MCP sends a JSON array. ROS names and
 * type names cannot contain a comma, so the split never cuts one. Duplicates
 * are dropped. **The array branch comes first**: an MCP listing that names one
 * type per parameter takes the first, and a model should see a list.
 */
function wireList<T extends z.ZodType<string, string>>(item: T, max: number) {
  return z
    // The typed array first: it is what MCP's listing and the published input
    // schema show, with its item rule and bounds (contracts#120 review B). The
    // untyped array is repeated keys whose values may themselves be comma
    // lists (`?names=/a,/b&names=/c`): both forms combine.
    .union([z.array(item).min(1).max(max), z.array(z.string()), z.string()])
    .transform((v) => [...new Set((Array.isArray(v) ? v : [v]).flatMap((part) => part.split(',')))])
    .pipe(z.array(item).min(1).max(max))
}

/** `true` or `false`, as a query string (`"true"`) or MCP (`true`) carries it. */
const wireFlag = z.union([z.boolean(), z.enum(['true', 'false'])]).transform((v) => v === true || v === 'true')

/**
 * A page size, the shape `auditQuery.limit` has, with the number first for
 * the reason `wireList` puts the array first.
 */
const introspectionLimit = z
  .union([z.number().int().min(1).max(INTROSPECTION_LIMITS.limitMax), z.string().regex(/^\d{1,4}$/)])
  .transform((v) => Number(v))
  .pipe(z.number().int().min(1).max(INTROSPECTION_LIMITS.limitMax))

const introspectionCursor = z.string().min(1).max(2048).meta({
  description: 'The `next_cursor` of the previous page. A cursor from an older snapshot answers `400 invalid_cursor`.',
})

/**
 * The query of `GET /api/robots/:id/introspection`. Every filter is optional
 * and they combine with AND. Without any of them the route answers exactly
 * what it answered before they existed.
 */
export const introspectionQuery = z
  .object({
    prefix: z
      .string()
      .max(256)
      .transform((v) => (v.length > 1 && v.endsWith('/') ? v.slice(0, -1) : v))
      .pipe(rosName)
      .meta({
        description: 'A ROS namespace. An entry matches when its name equals it or continues it after a `/`, so `/arm` matches `/arm/joint_states` but not `/arm2/joint_states`. A trailing `/` is ignored.',
      })
      .optional(),
    kinds: wireList(introspectionKind, 3)
      .meta({ description: 'Only these lists: `topics`, `services`, `actions`, comma-separated or repeated.' })
      .optional(),
    names: wireList(rosName, INTROSPECTION_LIMITS.namesMax)
      .meta({
        description: `Exact names, 1 to ${INTROSPECTION_LIMITS.namesMax}, comma-separated or repeated. The answer adds \`missing\`: the names in none of the selected lists. A name asked for here is shown even when internal entries are hidden.`,
      })
      .optional(),
    type: rosTypeName.meta({ description: 'An exact type name, `sensor_msgs/msg/Image`. An entry matches when its `types` contain it.' }).optional(),
    include_internal: wireFlag
      .meta({
        description: 'Whether the parameter services every node carries and `/rosout` and `/parameter_events` are listed. Default `true`.',
      })
      .optional(),
    limit: introspectionLimit
      .meta({ description: `The most entries a page holds, 1 to ${INTROSPECTION_LIMITS.limitMax}. Without it, every match. Topics come first, then services, then actions, each sorted by name.` })
      .optional(),
    cursor: introspectionCursor.optional(),
  })
  .strict()
export type IntrospectionQuery = z.infer<typeof introspectionQuery>

/** The query of `GET /api/robots/:id/introspection/summary`. */
export const introspectionSummaryQuery = z
  .object({
    include_internal: wireFlag
      .meta({ description: 'Whether the internal entries are counted. Default `true`; `internal_hidden` counts what was left out.' })
      .optional(),
  })
  .strict()
export type IntrospectionSummaryQuery = z.infer<typeof introspectionSummaryQuery>

/** The query of `GET /api/robots/:id/types`. Without any of it, the route answers what it always has. */
export const typesQuery = z
  .object({
    names: wireList(rosTypeName, INTROSPECTION_LIMITS.namesMax)
      .meta({
        description: `Exact type names, 1 to ${INTROSPECTION_LIMITS.namesMax}, comma-separated or repeated. The answer adds \`missing\`: the names with no stored definition.`,
      })
      .optional(),
    prefix: z
      .string()
      .min(1)
      .max(255)
      .meta({ description: 'Only type names that start with it: a package such as `sensor_msgs/` or `control_msgs/action/`.' })
      .optional(),
    fields: wireFlag
      .meta({ description: 'Default `true`. `false` answers each type as its `name` and `kind` only, without its field trees.' })
      .optional(),
    limit: introspectionLimit
      .meta({ description: `The most definitions a page holds, 1 to ${INTROSPECTION_LIMITS.limitMax}, sorted by name. Without it, every match.` })
      .optional(),
    cursor: z.string().min(1).max(2048).meta({ description: 'The `next_cursor` of the previous page.' }).optional(),
  })
  .strict()
export type TypesQuery = z.infer<typeof typesQuery>

/**
 * A type as `fields=false` lists it: what it is called and what it is, without
 * its trees. **Strict**, so a full definition never parses as one: inside
 * `typesListResponse` a stripping object would accept a broken definitions
 * body as names and kinds and drop its trees in silence (contracts#120
 * review B).
 */
export const typeHeader = z.strictObject({
  name: rosTypeName.meta({ description: 'The type name, `pkg/msg/Type`, `pkg/srv/Type` or `pkg/action/Type`.' }),
  kind: z.enum(['msg', 'srv', 'action']).meta({ description: 'Whether it is a message, a service or an action, as in `typeDefinition`.' }),
})
export type TypeHeader = z.infer<typeof typeHeader>

/** Entries per list, after the internal ones were left out or not. */
export const introspectionCounts = z.object({
  topics: z.number().int().nonnegative().meta({ description: 'Topics counted.' }),
  services: z.number().int().nonnegative().meta({ description: 'Services counted.' }),
  actions: z.number().int().nonnegative().meta({ description: 'Actions counted.' }),
})
export type IntrospectionCounts = z.infer<typeof introspectionCounts>
