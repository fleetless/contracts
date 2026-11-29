// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  ERROR_CODES,
  INTERNAL_PARAMETER_SERVICES,
  INTERNAL_TOPICS,
  INTROSPECTION_LIMITS,
  introspectionQuery,
  introspectionResponse,
  introspectionSummaryQuery,
  introspectionSummaryResponse,
  ROUTES,
  typeNamesResponse,
  typesListResponse,
  typesQuery,
  typesResponse,
} from '../src/index.js'

// fleetless/fleetless#897: filters, pages and a summary over the stored graph
// and types. A REST query string and an MCP argument object both parse here.

const GRAPH = { topics: [{ name: '/arm/joint_states', types: ['sensor_msgs/msg/JointState'] }], services: [], actions: [], captured_at_ms: 1 }

describe('introspectionQuery', () => {
  it('takes a comma list, repeated keys and a JSON array alike, and drops duplicates', () => {
    expect(introspectionQuery.parse({ names: '/a,/b,/a' }).names).toEqual(['/a', '/b'])
    expect(introspectionQuery.parse({ names: ['/a', '/b'] }).names).toEqual(['/a', '/b'])
    expect(introspectionQuery.parse({ kinds: 'topics,actions' }).kinds).toEqual(['topics', 'actions'])
  })

  it('combines repeated keys with comma lists in them', () => {
    expect(introspectionQuery.parse({ names: ['/a,/b', '/c'] }).names).toEqual(['/a', '/b', '/c'])
  })

  it('publishes the list item rule and the bounds in its input schema, as MCP lists them', () => {
    const schema = z.toJSONSchema(introspectionQuery, { target: 'draft-7', io: 'input', unrepresentable: 'any' }) as {
      properties: Record<string, { anyOf: Array<Record<string, unknown>> }>
    }
    expect(schema.properties.kinds!.anyOf[0]).toMatchObject({ type: 'array', minItems: 1, maxItems: 3, items: { enum: ['topics', 'services', 'actions'] } })
    expect(schema.properties.names!.anyOf[0]).toMatchObject({ type: 'array', minItems: 1, maxItems: INTROSPECTION_LIMITS.namesMax })
    expect(schema.properties.limit!.anyOf[0]).toMatchObject({ type: 'integer', minimum: 1, maximum: INTROSPECTION_LIMITS.limitMax })
  })

  it('reads a flag as the query string or MCP sends it', () => {
    expect(introspectionQuery.parse({ include_internal: 'false' }).include_internal).toBe(false)
    expect(introspectionQuery.parse({ include_internal: true }).include_internal).toBe(true)
    expect(introspectionQuery.safeParse({ include_internal: 'yes' }).success).toBe(false)
  })

  it('reads a limit as digits or a number, within 1 to the maximum', () => {
    expect(introspectionQuery.parse({ limit: '25' }).limit).toBe(25)
    expect(introspectionQuery.parse({ limit: 25 }).limit).toBe(25)
    expect(introspectionQuery.safeParse({ limit: '0' }).success).toBe(false)
    expect(introspectionQuery.safeParse({ limit: INTROSPECTION_LIMITS.limitMax + 1 }).success).toBe(false)
  })

  it('ignores a trailing slash on prefix and refuses one that is not a ROS name', () => {
    expect(introspectionQuery.parse({ prefix: '/arm/' }).prefix).toBe('/arm')
    expect(introspectionQuery.safeParse({ prefix: '/' }).success).toBe(false)
    expect(introspectionQuery.safeParse({ prefix: 'arm' }).success).toBe(false)
  })

  it('refuses an unknown kind, an empty list, too many names and an unknown key', () => {
    expect(introspectionQuery.safeParse({ kinds: 'nodes' }).success).toBe(false)
    expect(introspectionQuery.safeParse({ names: '' }).success).toBe(false)
    const tooMany = Array.from({ length: INTROSPECTION_LIMITS.namesMax + 1 }, (_, i) => `/n${i}`)
    expect(introspectionQuery.safeParse({ names: tooMany }).success).toBe(false)
    expect(introspectionQuery.safeParse({ summary: 'true' }).success).toBe(false)
  })

  it('takes an exact type name only', () => {
    expect(introspectionQuery.parse({ type: 'sensor_msgs/msg/Image' }).type).toBe('sensor_msgs/msg/Image')
    expect(introspectionQuery.safeParse({ type: 'sensor_msgs/Image' }).success).toBe(false)
  })

  it('keeps the summary query to include_internal', () => {
    expect(introspectionSummaryQuery.parse({ include_internal: 'false' })).toEqual({ include_internal: false })
    expect(introspectionSummaryQuery.safeParse({ limit: '5' }).success).toBe(false)
  })
})

describe('typesQuery', () => {
  it('takes names, a prefix, fields and a page', () => {
    expect(typesQuery.parse({ names: 'std_msgs/msg/String,std_srvs/srv/Trigger', prefix: 'std_', fields: 'false', limit: '5', cursor: 'x' })).toEqual({
      names: ['std_msgs/msg/String', 'std_srvs/srv/Trigger'],
      prefix: 'std_',
      fields: false,
      limit: 5,
      cursor: 'x',
    })
    expect(typesQuery.safeParse({ names: '/arm/joint_states' }).success).toBe(false)
  })
})

describe('the answers', () => {
  it('still parse a body from a server without the filters', () => {
    expect(introspectionResponse.safeParse({ graph: GRAPH, fetched_at: '2026-11-29T00:00:00.000Z', stale: false }).success).toBe(true)
    expect(typesResponse.safeParse({ types: [] }).success).toBe(true)
  })

  it('carry missing, next_cursor and total when a filter was sent', () => {
    const body = { graph: GRAPH, fetched_at: '2026-11-29T00:00:00.000Z', stale: false, missing: ['/arm/nothing'], next_cursor: null, total: 1 }
    expect(introspectionResponse.parse(body)).toEqual(body)
  })

  it('list a type by name and kind when fields is false', () => {
    const names = { types: [{ name: 'std_msgs/msg/String', kind: 'msg' }], next_cursor: null, total: 1 }
    expect(typeNamesResponse.safeParse(names).success).toBe(true)
    expect(typesListResponse.safeParse(names).success).toBe(true)
    expect(typesListResponse.safeParse({ types: [{ name: 'std_msgs/msg/String', kind: 'msg', fields: [] }] }).success).toBe(true)
  })

  it('never reads a broken full-definitions body as names and kinds', () => {
    // A nested field without `fields: null` fails `typeDefinition`; a
    // stripping header would have accepted the body and dropped its trees.
    const broken = { types: [{ name: 'std_msgs/msg/String', kind: 'msg', fields: [{ name: 'data', type: 'string', array: false }] }] }
    expect(typesListResponse.safeParse(broken).success).toBe(false)
  })

  it('lists at most the namespace limit one by one', () => {
    const summary = {
      fetched_at: '2026-11-29T00:00:00.000Z',
      stale: false,
      counts: { topics: 0, services: 0, actions: 0 },
      namespaces: Array.from({ length: INTROSPECTION_LIMITS.namespacesMax + 1 }, (_, i) => ({ namespace: `/n${i}`, topics: 1, services: 0, actions: 0 })),
      other: null,
      internal_hidden: 0,
    }
    expect(introspectionSummaryResponse.safeParse(summary).success).toBe(false)
  })

  it('summarise per list and namespace, with the fold and the hidden count', () => {
    const summary = {
      fetched_at: '2026-11-29T00:00:00.000Z',
      stale: true,
      bridge_version: '6.6.1',
      types_fetched_at: null,
      unresolved_types: [],
      counts: { topics: 1, services: 0, actions: 0 },
      namespaces: [{ namespace: '/arm', topics: 1, services: 0, actions: 0 }],
      other: null,
      internal_hidden: 9,
    }
    expect(introspectionSummaryResponse.parse(summary)).toEqual(summary)
    expect(introspectionSummaryResponse.safeParse({ ...summary, other: { namespaces: 0, topics: 0, services: 0, actions: 0 } }).success).toBe(false)
  })
})

describe('the vocabulary', () => {
  it('names invalid_cursor and the internal entries', () => {
    expect(ERROR_CODES).toContain('invalid_cursor')
    expect(INTERNAL_PARAMETER_SERVICES).toHaveLength(7)
    expect(INTERNAL_TOPICS).toEqual(['/rosout', '/parameter_events'])
  })

  it('routes the three reads with their queries', () => {
    const route = (path: string) => ROUTES.find((r) => r.method === 'GET' && r.path === path)
    expect(route('/api/robots/:id/introspection')?.query).toBe(introspectionQuery)
    expect(route('/api/robots/:id/introspection/summary')?.response).toBe(introspectionSummaryResponse)
    expect(route('/api/robots/:id/types')?.response).toBe(typesListResponse)
    expect(route('/api/robots/:id/types')?.errors).toContain('invalid_cursor')
  })
})
