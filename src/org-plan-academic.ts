// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'

/**
 * Fleetless Academic on the org's plan (fleetless/fleetless#1458): its first
 * and last day, Europe/Berlin. The org is on Pro without a subscription.
 */
export const orgPlanAcademic = z.object({
  starts_on: z.iso.date().meta({ description: 'The first day of Fleetless Academic.' }),
  ends_on: z.iso.date().meta({ description: 'The last day; it ends on the day after unless it is extended. It ends sooner if the account that activated it is ' +
    'no longer an owner of the org.' }),
}).strict()
export type OrgPlanAcademic = z.infer<typeof orgPlanAcademic>
