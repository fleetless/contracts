// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  ROUTES,
  MAX_OVERVIEW_SETTINGS_SLUGS,
  robotOverviewSettings,
  patchRobotOverviewSettingsRequest,
} from '../src/index.js'

const NEVER = { camera: null, datapoints: null, controls: null }
const slugs = (n: number) => Array.from({ length: n }, (_, i) => `dp_${i}`)

describe('robotOverviewSettings: the Overview choice of one robot', () => {
  it('accepts "never chosen" on all three keys, a camera and two lists, and an empty list', () => {
    expect(robotOverviewSettings.safeParse(NEVER).success).toBe(true)
    expect(
      robotOverviewSettings.safeParse({ camera: 'top', datapoints: ['battery', 'pose'], controls: ['dock'] }).success,
    ).toBe(true)
    expect(robotOverviewSettings.safeParse({ ...NEVER, datapoints: [] }).success).toBe(true)
  })

  it('refuses a bad slug, a list past the cap and a missing key', () => {
    expect(robotOverviewSettings.safeParse({ ...NEVER, camera: 'Top Camera' }).success).toBe(false)
    expect(robotOverviewSettings.safeParse({ ...NEVER, controls: ['ok', 'not-a-slug'] }).success).toBe(false)
    expect(MAX_OVERVIEW_SETTINGS_SLUGS).toBe(200)
    expect(robotOverviewSettings.safeParse({ ...NEVER, datapoints: slugs(200) }).success).toBe(true)
    expect(robotOverviewSettings.safeParse({ ...NEVER, datapoints: slugs(201) }).success).toBe(false)
    expect(robotOverviewSettings.safeParse({ camera: null, datapoints: null }).success).toBe(false)
  })
})

describe('patchRobotOverviewSettingsRequest', () => {
  it('accepts {}, each key alone and null per key', () => {
    expect(patchRobotOverviewSettingsRequest.safeParse({}).success).toBe(true)
    for (const body of [{ camera: 'top' }, { datapoints: ['battery'] }, { controls: [] }]) {
      expect(patchRobotOverviewSettingsRequest.safeParse(body).success, JSON.stringify(body)).toBe(true)
    }
    for (const k of ['camera', 'datapoints', 'controls']) {
      expect(patchRobotOverviewSettingsRequest.safeParse({ [k]: null }).success, k).toBe(true)
    }
  })

  it('refuses an unknown key instead of dropping it', () => {
    expect(patchRobotOverviewSettingsRequest.safeParse({ camera: 'top', cameras: ['top'] }).success).toBe(false)
  })

  it('keeps the slug rule and the cap', () => {
    expect(patchRobotOverviewSettingsRequest.safeParse({ camera: 'Top' }).success).toBe(false)
    expect(patchRobotOverviewSettingsRequest.safeParse({ controls: slugs(201) }).success).toBe(false)
  })
})

describe('the overview-settings routes', () => {
  const find = (method: string) =>
    ROUTES.find((r) => r.method === method && r.path === '/api/robots/:id/overview-settings')

  it('GET and PATCH are developer routes of the robots section answering the whole record', () => {
    for (const method of ['GET', 'PATCH']) {
      const r = find(method)
      expect(r, method).toBeDefined()
      expect(r).toMatchObject({
        section: 'robots', audience: 'developer', auth: 'developer', ownerTier: false, rateLimited: false, status: 200,
      })
      expect(r!.response).toBe(robotOverviewSettings)
      expect(r!.errors).toEqual(expect.arrayContaining(['invalid_uuid', 'not_found']))
    }
    expect(find('GET')!.request).toBeNull()
    expect(find('PATCH')!.request).toBe(patchRobotOverviewSettingsRequest)
    expect(find('PATCH')!.errors).toContain('validation_error')
  })
})
