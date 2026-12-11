// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'

/**
 * The buyer's country for Adaptive Pricing (fleetless/fleetless#1474): an ISO
 * 3166-1 alpha-2 code that only the console's own server sets, from
 * Cloudflare's `CF-IPCountry`, on its internal call to the cloud. The cloud
 * ignores it on any request that carries `X-Forwarded-Host` (every request
 * through Caddy), so a browser cannot set it. A request header like
 * `SNAPSHOT_HEADERS` (`rest.ts`), named once for cloud and console.
 */
export const BUYER_COUNTRY_HEADER = 'fleetless-buyer-country'

/**
 * `GET /api/billing/adaptive-pricing` (fleetless/fleetless#1474): whether the
 * owner's purchase now may offer Stripe's Adaptive Pricing, for the console's
 * plan modal. `POST /api/billing/checkout/session` states the same verdict on
 * the session (`adaptive_pricing.enabled`).
 */
export const adaptivePricingResponse = z.object({
  adaptive_pricing: z.boolean().meta({
    description: '`true` only while the cloud\'s switch is on and the console\'s own server names a buyer country outside the EU and the EEA.',
  }),
}).strict()
export type AdaptivePricingResponse = z.infer<typeof adaptivePricingResponse>
