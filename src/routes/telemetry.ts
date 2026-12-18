// SPDX-License-Identifier: Apache-2.0
/** The manifest's telemetry row: the intake a self-hosted installation sends its daily report to. */
import { TELEMETRY_INTAKE_PATH, telemetryIntakeResponse, telemetryReport } from '../telemetry.js'
import type { RouteEntry } from './types.js'

export const telemetryRoutes: readonly RouteEntry[] = [
  /* ---------------------------------------------------------- telemetry */
  {
    method: 'POST', path: TELEMETRY_INTAKE_PATH, section: 'telemetry',
    summary: 'Takes the daily report of a self-hosted installation.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: telemetryReport, response: telemetryIntakeResponse,
    errors: ['validation_error', 'payload_too_large', 'telemetry_day_out_of_range', 'rate_limited'], transport: 'http',
    notes:
      'Served on the telemetry host (`TELEMETRY_DEFAULT_HOST`), not by an installation. One report is kept per installation and day: ' +
      'a second one for the same day replaces nothing and answers `stored: false`. A `day` more than one UTC day from the intake\'s today ' +
      'is refused with `422 telemetry_day_out_of_range`. A self-hosted installation sends one report a day unless `FLEETLESS_TELEMETRY=off` ' +
      'is set, and none before its setup is finished.',
  },
]
