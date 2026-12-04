// SPDX-License-Identifier: Apache-2.0
/**
 * Every `format` in a published artifact is one a JSON Schema validator
 * knows. Since zod 4.6, `.startsWith()` renders `"format": "starts_with"`,
 * and ajv with `ajv-formats` refuses to compile a schema naming it.
 * `renderSchema()` drops zod's check names; this test reads the files
 * themselves, so a new zod check name fails here before a consumer finds it.
 */
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { fullFormats } from 'ajv-formats/dist/formats.js'
import { feedbackRequest } from '../src/index.js'
import { renderSchema } from '../scripts/export-schemas.js'

const root = join(import.meta.dirname, '..', 'artifacts')

function artifactFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? artifactFiles(join(dir, entry.name)) : entry.name.endsWith('.json') ? [join(dir, entry.name)] : [],
  )
}

function formatsIn(value: unknown, into: Set<string>): Set<string> {
  if (Array.isArray(value)) for (const item of value) formatsIn(item, into)
  else if (value !== null && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key === 'format' && typeof item === 'string') into.add(item)
      else formatsIn(item, into)
    }
  }
  return into
}

describe('artifact formats', () => {
  it('names only formats ajv-formats knows', () => {
    const files = artifactFiles(root)
    expect(files.length).toBeGreaterThan(200)
    const found = new Set<string>()
    for (const file of files) formatsIn(JSON.parse(readFileSync(file, 'utf8')), found)
    expect(found.has('date-time')).toBe(true)
    expect([...found].filter((format) => !(format in fullFormats))).toEqual([])
  })

  it('renders a startsWith field as its pattern alone, and ajv compiles it', () => {
    const page = (renderSchema(feedbackRequest, 'input').properties as Record<string, Record<string, unknown>>).page
    expect(page).toMatchObject({ type: 'string', pattern: '^\\/.*' })
    expect(page).not.toHaveProperty('format')
    // The default export is CommonJS behind an ES import, as in `app-access.test.ts`.
    const ajv = new (Ajv2020 as any)()
    ;(addFormats as any)(ajv)
    expect(ajv.compile(page)('/robots')).toBe(true)
    expect(ajv.compile(page)('robots')).toBe(false)
  })

  it('leaves the runtime check alone', () => {
    const issue = feedbackRequest.shape.page.safeParse('robots').error?.issues[0]
    expect(issue).toMatchObject({ code: 'invalid_format', format: 'starts_with', prefix: '/' })
    expect(z.string().startsWith('/').safeParse('/robots').success).toBe(true)
  })
})
