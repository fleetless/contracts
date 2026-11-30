// SPDX-License-Identifier: Apache-2.0
/**
 * `type_fetch` on a draft answer (fleetless/fleetless#898): what reading or
 * saving a draft did about the message types it names and the cloud had not
 * stored. Optional, so an older server's answer still parses.
 */
import { describe, it, expect } from 'vitest'
import { configDraftResponse, configDraftTypeFetch } from '../src/index.js'

const DRAFT = { doc: null, source: 'fleetless: 1\n', updated_at: null, issues: [] }
const FETCH = {
  fetched: ['sensor_msgs/msg/BatteryState'],
  unresolved: ['my_msgs/msg/Typo'],
  pending: [],
  robot: 'online',
}

describe('configDraftTypeFetch', () => {
  it('parses a draft answer without the field: a server that predates it', () => {
    expect(configDraftResponse.safeParse(DRAFT).success).toBe(true)
  })

  it('parses a draft answer with it, and keeps it', () => {
    const parsed = configDraftResponse.parse({ ...DRAFT, type_fetch: FETCH })
    expect(parsed.type_fetch).toEqual(FETCH)
  })

  it('takes offline with every name pending', () => {
    expect(configDraftTypeFetch.safeParse({ fetched: [], unresolved: [], pending: ['a/msg/B'], robot: 'offline' }).success).toBe(true)
  })

  it('refuses a robot state other than online or offline', () => {
    expect(configDraftTypeFetch.safeParse({ ...FETCH, robot: 'unknown' }).success).toBe(false)
  })

  it('refuses a missing list: a consumer reads all three without a guard', () => {
    const { pending: _pending, ...rest } = FETCH
    expect(configDraftTypeFetch.safeParse(rest).success).toBe(false)
  })
})
