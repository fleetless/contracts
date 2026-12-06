// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import { MCP_APP_PATHS } from '../src/index.js'
import { ROUTES } from '../src/routes.js'

/**
 * **The routes fleetless/fleetless#1418 put behind a limiter.** Each row says
 * `rateLimited`, names `rate_limited` among its errors (the one `apiError` a
 * token endpoint answers), and states its limit in its notes, so the generated
 * reference tells a caller what it meets.
 */
const MCP_APP = MCP_APP_PATHS(':appIdentifier')

const LIMITED = [
  'POST /mcp',
  `POST ${MCP_APP.endpoint}`,
  'GET /mcp/oauth/authorize',
  `GET ${MCP_APP.authorize}`,
  'GET /console/oauth/authorize',
  'POST /mcp/oauth/token',
  `POST ${MCP_APP.token}`,
  'POST /console/oauth/token',
  'GET /bridge',
  'GET /realtime',
] as const

const key = (r: { method: string; path: string }): string => `${r.method} ${r.path}`

describe('the limits of fleetless/fleetless#1418', () => {
  it.each(LIMITED)('%s is limited, says so and names the answer', (k) => {
    const row = ROUTES.find((r) => key(r) === k)
    expect(row, `${k} is not in the manifest`).toBeDefined()
    expect(row!.rateLimited).toBe(true)
    expect(row!.errors).toContain('rate_limited')
    expect(row!.notes ?? '', `${k} does not state its limit`).toMatch(/\*\*(Upgrade limit|Limit)\*\*/)
    expect(row!.notes ?? '', `${k} does not name the answer`).toContain('429')
  })

  it('leaves the two 405 verbs of an app endpoint unlimited', () => {
    for (const method of ['GET', 'DELETE']) {
      const row = ROUTES.find((r) => key(r) === `${method} ${MCP_APP.endpoint}`)!
      expect(row.rateLimited, `${method} ${MCP_APP.endpoint}`).toBe(false)
      expect(row.errors).not.toContain('rate_limited')
    }
  })

  it('says on /bridge that a frame past its budget is read later, not dropped', () => {
    const notes = ROUTES.find((r) => key(r) === 'GET /bridge')!.notes ?? ''
    expect(notes).toContain('nothing is dropped')
    expect(notes).toContain('4003')
  })
})
