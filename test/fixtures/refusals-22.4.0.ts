// SPDX-License-Identifier: Apache-2.0
/**
 * The `details` of `409 plan_limit` and `403 plan_required` as 22.4.0
 * published them, frozen: what a client still on that version parses a refusal
 * with. Never edit it to follow `src/`; it stands for a package that is out.
 */
import { z } from 'zod'

const planId = z.enum(['basic', 'plus', 'pro', 'enterprise'])

export const planLimitDetails2240 = z.object({
  limit: z.enum(['seats', 'robots', 'apps', 'app_users', 'live_video_ms_per_month', 'asset_bytes_per_robot', 'collection_bytes']),
  used: z.number().int().nonnegative(),
  max: z.number().int().nonnegative(),
  plan: planId,
  lifted_by: z.object({ plan: planId.nullable() }).strict(),
  way_out: z.enum(['add_robot', 'upgrade_pro', 'enterprise']).nullable(),
})

export const assetPlanLimitDetails2240 = planLimitDetails2240.extend({
  store_bytes: z.number().int().positive(),
  used_bytes: z.number().int().nonnegative(),
  size_bytes: z.number().int().positive(),
})

export const planRequiredDetails2240 = z.object({
  feature: z.enum(['app_mcp', 'two_factor', 'require_two_factor', 'app_oidc', 'hosted_logo', 'audit_export', 'deploy_tokens']),
  plan: planId,
  required_plan: planId,
})
