// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it } from 'vitest'
import {
  ERROR_CODES,
  LICENSE_CONDITIONS_PATH,
  LICENSE_TEXT_TITLES,
  ROUTES,
  SETUP_ERROR_CODES,
  SETUP_ROUTES,
  berlinDayOf,
  formatInstantDay,
} from '../src/index.js'

describe('the setup', () => {
  it('lists its refusals among ERROR_CODES', () => {
    for (const code of SETUP_ERROR_CODES) expect(ERROR_CODES).toContain(code)
  })

  it('keeps its pages out of the public route list, each once', () => {
    const keys = SETUP_ROUTES.map((r) => `${r.method} ${r.path}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(ROUTES.some((r) => keys.includes(`${r.method} ${r.path}`))).toBe(false)
  })

  it('opens the licence text\'s page before setup, and the setup code\'s sign-in only after', () => {
    expect(SETUP_ROUTES.find((r) => r.path === LICENSE_CONDITIONS_PATH)).toMatchObject({ method: 'GET', beforeSetup: true })
    expect(SETUP_ROUTES.filter((r) => r.path === '/setup/code').every((r) => !r.beforeSetup)).toBe(true)
    expect(LICENSE_CONDITIONS_PATH).toBe('/license-conditions')
  })

  it('names both texts in both languages', () => {
    expect(LICENSE_TEXT_TITLES.community.en).toBe('License Conditions of the Fleetless Community Edition')
    expect(LICENSE_TEXT_TITLES.licensed.en).toBe('License Terms of Fleetless Team and Enterprise')
    for (const titles of Object.values(LICENSE_TEXT_TITLES)) expect(Object.keys(titles).sort()).toEqual(['de', 'en'])
  })
})

describe('the day a message names for an instant', () => {
  const zone = process.env.TZ
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ
    else process.env.TZ = zone
  })

  it('names the day before a midnight end and the day of a midnight start, in winter', () => {
    expect(formatInstantDay('2028-01-14T23:00:00Z', 'end')).toBe('Jan 14, 2028')
    expect(formatInstantDay('2028-01-14T23:00:00Z', 'start')).toBe('Jan 15, 2028')
  })

  it('does the same in summer, when Berlin is two hours ahead', () => {
    expect(formatInstantDay('2027-07-14T22:00:00Z', 'end')).toBe('Jul 14, 2027')
    expect(formatInstantDay('2027-07-14T22:00:00Z', 'start')).toBe('Jul 15, 2027')
    expect(berlinDayOf(new Date('2027-07-14T22:00:00Z'), 'end')).toBe('2027-07-14')
  })

  it('names one day for an instant inside it, whichever its role', () => {
    expect(formatInstantDay('2027-03-03T12:00:00Z', 'end')).toBe('Mar 3, 2027')
    expect(formatInstantDay('2027-03-03T12:00:00Z', 'start')).toBe('Mar 3, 2027')
  })

  it('is over at the end: the instant itself already belongs to the next day', () => {
    expect(berlinDayOf('2028-01-14T22:59:59.999Z', 'start')).toBe('2028-01-14')
    expect(berlinDayOf('2028-01-14T23:00:00.000Z', 'start')).toBe('2028-01-15')
    expect(berlinDayOf('2028-01-14T23:00:00.000Z', 'end')).toBe('2028-01-14')
  })

  it('names the same days whatever time zone the process runs in', () => {
    for (const tz of ['America/Los_Angeles', 'Pacific/Kiritimati', 'UTC', 'Asia/Tokyo']) {
      process.env.TZ = tz
      expect(formatInstantDay('2028-01-14T23:00:00Z', 'end'), tz).toBe('Jan 14, 2028')
      expect(formatInstantDay('2028-01-14T23:00:00Z', 'start'), tz).toBe('Jan 15, 2028')
      expect(formatInstantDay('2027-07-14T22:00:00Z', 'end'), tz).toBe('Jul 14, 2027')
    }
  })

  it('refuses what is no instant', () => {
    expect(() => berlinDayOf('next Tuesday', 'end')).toThrow(/not an instant/)
  })
})
