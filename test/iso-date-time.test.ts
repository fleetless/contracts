// SPDX-License-Identifier: Apache-2.0
/**
 * `isoDateTime()` accepts exactly what `z.iso.datetime()` accepted up to
 * zod 4.4, whichever zod 4 is installed. Zod 4.5 made the seconds mandatory;
 * the contracts keep minute-only timestamps valid.
 *
 * `ZOD_4_4_PATTERN` is the pattern zod 4.4.3 emitted for `z.iso.datetime()`,
 * copied from the published artifacts of `@fleetless/contracts` 21.0.1. The
 * table below was run against zod 4.4.3 itself and gave the same column.
 */
import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import { isoDateTime } from '../src/index.js'

const ZOD_4_4_PATTERN =
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z))$'

const CASES: Array<[string, boolean]> = [
  ['2026-12-04T10:00Z', true],
  ['2026-12-04T10:00:00Z', true],
  ['2026-12-04T10:00:59Z', true],
  ['2026-12-04T10:00:00.1Z', true],
  ['2026-12-04T10:00:00.123Z', true],
  ['2026-12-04T10:00:00.123456789Z', true],
  ['2026-12-04T00:00Z', true],
  ['2026-12-04T23:59Z', true],
  ['2024-02-29T12:00Z', true],
  ['2000-02-29T12:00:00Z', true],
  ['2023-02-29T12:00Z', false],
  ['1900-02-29T12:00Z', false],
  ['2026-04-31T12:00Z', false],
  ['2026-12-04T24:00Z', false],
  ['2026-12-04T10:60Z', false],
  ['2026-12-04T10:00:60Z', false],
  ['2026-12-04T10Z', false],
  ['2026-12-04T10:00', false],
  ['2026-12-04T10:00:00', false],
  ['2026-12-04T10:00:00.Z', false],
  ['2026-12-04T10:00z', false],
  ['2026-12-04t10:00Z', false],
  ['2026-12-04 10:00Z', false],
  ['2026-12-04T10:00+01:00', false],
  ['2026-12-04T10:00:00+01:00', false],
  ['2026-12-04T10:00:00.123+00:00', false],
  ['2026-12-04T10:00:00-05:30', false],
  ['2026-12-04', false],
  ['', false],
]

describe('isoDateTime()', () => {
  it.each(CASES)('%s is %s', (value, accepted) => {
    expect(isoDateTime().safeParse(value).success).toBe(accepted)
  })

  it('agrees with the zod 4.4 pattern on every case', () => {
    const old = new RegExp(ZOD_4_4_PATTERN)
    for (const [value] of CASES) {
      expect(isoDateTime().safeParse(value).success, value).toBe(old.test(value))
    }
  })

  it('emits the zod 4.4 JSON Schema: format date-time and the same pattern', () => {
    expect(z.toJSONSchema(isoDateTime())).toEqual({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      type: 'string',
      format: 'date-time',
      pattern: ZOD_4_4_PATTERN,
    })
  })

  it('is still a zod datetime format, as z.iso.datetime() is', () => {
    const schema = isoDateTime()
    expect(schema).toBeInstanceOf(z.ZodISODateTime)
    expect(schema.format).toBe('datetime')
  })
})
