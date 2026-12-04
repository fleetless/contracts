// SPDX-License-Identifier: Apache-2.0
/**
 * Zod 4.6 rewrote the pattern behind `z.email()` without lookaheads, and the
 * 53 `format: email` fields of the artifacts carry the new spelling. This test
 * shows that both spellings accept the same addresses.
 *
 * `ZOD_4_4_PATTERN` is the pattern zod 4.4.3 emitted, copied from the
 * published artifacts of `@fleetless/contracts` 21.0.1. The table was run
 * against zod 4.4.3 itself and gave the same column.
 */
import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import { waitlistRequest } from '../src/index.js'

const ZOD_4_4_PATTERN = "^(?!\\.)(?!.*\\.\\.)([A-Za-z0-9_'+\\-\\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$"

const CASES: Array<[string, boolean]> = [
  ['dev@fleetless.dev', true],
  ['a@b.co', true],
  ['first.last@example.com', true],
  ['first.middle.last@example.com', true],
  ['o\'neil@example.com', true],
  ['user+tag@example.com', true],
  ['user-name@example.com', true],
  ['user_name@example.com', true],
  ['_@example.com', true],
  ['-@example.com', true],
  ['1234@example.com', true],
  ['a.-b@example.com', true],
  ['a-.b@example.com', true],
  ['a@sub.domain.example.com', true],
  ['a@xn--bcher-kva.example', true],
  ['a@my-host.example.com', true],
  ['UPPER@EXAMPLE.COM', true],
  ['.a@example.com', false],
  ['a.@example.com', false],
  ['a..b@example.com', false],
  ['a\'@example.com', false],
  ['\'@example.com', false],
  ['@example.com', false],
  ['a@', false],
  ['a@example', false],
  ['a@example.c', false],
  ['a@example.c0m', false],
  ['a@-example.com', false],
  ['a@example..com', false],
  ['a@.example.com', false],
  ['a@example.com.', false],
  ['a b@example.com', false],
  ['a@b@example.com', false],
  ['a"b@example.com', false],
  ['a(b)@example.com', false],
  ['jörg@example.com', false],
  ['a@exämple.com', false],
  ['a@[127.0.0.1]', false],
  ['', false],
]

/** A fixed-seed generator, so a failure names a string that reproduces. */
function* samples(count: number): Generator<string> {
  const alphabet = "ab.'+-_@1-.."
  let seed = 1386
  // mulberry32: 32-bit integer steps, no float precision lost
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return (t ^ (t >>> 14)) >>> 0
  }
  for (let i = 0; i < count; i++) {
    const length = 1 + (next() % 10)
    let local = ''
    for (let j = 0; j < length; j++) local += alphabet[next() % alphabet.length]
    yield `${local}@example.com`
    yield `${local.replace(/@/g, '')}@ex${local.includes('-') ? '-' : ''}ample.com`
  }
}

describe('the email pattern', () => {
  const email = z.email()
  const old = new RegExp(ZOD_4_4_PATTERN)

  it.each(CASES)('%s is %s', (value, accepted) => {
    expect(email.safeParse(value).success).toBe(accepted)
    expect(waitlistRequest.shape.email.safeParse(value).success).toBe(accepted)
  })

  it('agrees with the zod 4.4 pattern on every case', () => {
    for (const [value] of CASES) expect(email.safeParse(value).success, value).toBe(old.test(value))
  })

  it('agrees with the zod 4.4 pattern on 20,000 generated addresses', () => {
    let accepted = 0
    for (const value of samples(10_000)) {
      const now = email.safeParse(value).success
      expect(now, value).toBe(old.test(value))
      if (now) accepted++
    }
    // Both outcomes occur, so the agreement says something.
    expect(accepted).toBeGreaterThan(1_000)
    expect(accepted).toBeLessThan(19_000)
  })
})
