// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'
import { isoDateTime } from './common.js'

/**
 * **Deploy tokens: config as code from CI** (fleetless/fleetless#896).
 *
 * An org-level credential an Owner makes for a CI job or a deploy script. It
 * reaches exactly four routes — read the draft, save the draft, validate a
 * source, publish — and only for the robots it names. Nothing else: no robot
 * list, no versions, no commands, no telemetry, no `/realtime`, no MCP.
 *
 * The raw value is `fld_` and 43 base64url characters (32 random bytes). It is
 * shown once, in the create and the rotate answer, and the cloud keeps only its
 * SHA-256. The prefix differs from a server key's `flk_` so a secret scanner
 * and the cloud's own resolver tell the two apart.
 *
 * A token must expire: at most 365 days, 90 when the request names nothing. A
 * move to a plan without `planFeature.deploy_tokens` revokes every live token
 * (`revoked_reason: "plan"`), and an upgrade revives none.
 */
export const DEPLOY_TOKEN_PREFIX = 'fld_'
/** Live tokens an organization may hold at once; the 21st create answers `409 deploy_token_limit_reached`. */
export const DEPLOY_TOKEN_LIMIT = 20
/** The longest a token may live, in days, from its creation or its last rotation. */
export const DEPLOY_TOKEN_MAX_DAYS = 365
/** The lifetime when a create names no expiry. */
export const DEPLOY_TOKEN_DEFAULT_DAYS = 90
/** The most robots one token may name. */
export const DEPLOY_TOKEN_MAX_ROBOTS = 100

/** What a token may do. One scope today; a list so a second one is additive. */
export const deployTokenScope = z.enum(['config:write']).meta({
  description: '`config:write`: read and save the draft, validate a source and publish, on the robots the token names.',
})
export type DeployTokenScope = z.infer<typeof deployTokenScope>

/** `owner`: an Owner revoked it. `plan`: the organization moved to a plan without deploy tokens. */
export const deployTokenRevokedReason = z.enum(['owner', 'plan'])
export type DeployTokenRevokedReason = z.infer<typeof deployTokenRevokedReason>

const tokenName = z.string().trim().min(1).max(120)

/**
 * **A token as every developer of the organization sees it: metadata only.**
 *
 * Strict, and naming its fields rather than spreading a stored row: that is
 * what keeps the listing from becoming a second place the secret, or its hash,
 * leaves the cloud.
 */
export const deployToken = z
  .object({
    id: z.uuid().meta({ description: 'The token\'s id: the target of the management routes, and the author id in the configuration history.' }),
    name: tokenName.meta({ description: 'Unique among the organization\'s live tokens.' }),
    scope: deployTokenScope,
    robot_ids: z.array(z.uuid()).max(DEPLOY_TOKEN_MAX_ROBOTS).meta({
      description: 'The robots the token reaches. A deleted robot leaves the list; a token with an empty list reaches nothing.',
    }),
    expires_at: isoDateTime().meta({ description: 'When it stops working; a request after it answers `401 token_expired`.' }),
    created_at: isoDateTime().meta({ description: 'When an Owner made it.' }),
    created_by: z
      .object({
        id: z.uuid().meta({ description: 'The member\'s id.' }),
        name: z.string().min(1).max(200).meta({ description: 'The member\'s display name, or the local part of the email address. Never a full address.' }),
      })
      .nullable()
      .meta({ description: 'The Owner who made it; `null` once that member is gone.' }),
    rotated_at: isoDateTime().nullable().meta({ description: 'The last rotation; `null` when it was never rotated.' }),
    last_used_at: isoDateTime().nullable().meta({ description: 'Updated at most once a minute.' }),
    revoked_at: isoDateTime().nullable().meta({ description: 'Revoked tokens stay listed for 90 days, then they are deleted.' }),
    revoked_reason: deployTokenRevokedReason.nullable().meta({ description: '`owner` or `plan`; `null` while the token is live.' }),
  })
  .strict()
export type DeployToken = z.infer<typeof deployToken>

export const deployTokenListResponse = z.object({
  deploy_tokens: z.array(deployToken).meta({ description: 'Live tokens and those revoked within 90 days, oldest first.' }),
})
export type DeployTokenListResponse = z.infer<typeof deployTokenListResponse>

const robotIds = z
  .array(z.uuid())
  .min(1)
  .max(DEPLOY_TOKEN_MAX_ROBOTS)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'robot_ids must not repeat a robot' })

/**
 * Making a token. Expiry is either `expires_in_days` or an `expires_at` at
 * most 365 days ahead, never both; neither means 90 days.
 */
export const createDeployTokenRequest = z
  .object({
    name: tokenName.meta({ description: '1 to 120 characters, unique among the organization\'s live tokens.' }),
    robot_ids: robotIds.meta({ description: 'Robots of the organization; one of another organization answers `404 not_found`.' }),
    expires_in_days: z.number().int().min(1).max(DEPLOY_TOKEN_MAX_DAYS).optional().meta({ description: 'Days from now, 1 to 365. Not with `expires_at`.' }),
    expires_at: isoDateTime().optional().meta({ description: 'In the future and at most 365 days ahead.' }),
  })
  .strict()
  .refine((body) => body.expires_in_days === undefined || body.expires_at === undefined, {
    message: 'expires_in_days and expires_at cannot be combined',
    path: ['expires_at'],
  })
export type CreateDeployTokenRequest = z.infer<typeof createDeployTokenRequest>

/** The create and the rotate answer: the only moment `token` exists outside the caller's hands. */
export const createDeployTokenResponse = z.object({
  deploy_token: deployToken.meta({ description: 'The token\'s metadata, as the listing shows it.' }),
  token: z.string().startsWith(DEPLOY_TOKEN_PREFIX).meta({ description: 'The raw value. Shown once; it cannot be read back.' }),
})
export type CreateDeployTokenResponse = z.infer<typeof createDeployTokenResponse>

/** Renaming a token or changing its robots. At least one key. */
export const updateDeployTokenRequest = z
  .object({
    name: tokenName.optional().meta({ description: 'A new name, unique among the organization\'s live tokens.' }),
    robot_ids: robotIds.optional().meta({ description: 'The new list of robots, replacing the old one.' }),
  })
  .strict()
  .refine((body) => body.name !== undefined || body.robot_ids !== undefined, { message: 'name or robot_ids is required' })
export type UpdateDeployTokenRequest = z.infer<typeof updateDeployTokenRequest>

/** `409 deploy_token_limit_reached`: the organization holds `count` live tokens of `limit`. */
export const deployTokenLimitDetails = z.object({
  limit: z.number().int().positive().meta({ description: 'The most live tokens an organization may hold.' }),
  count: z.number().int().nonnegative().meta({ description: 'The live tokens it holds now.' }),
})
export type DeployTokenLimitDetails = z.infer<typeof deployTokenLimitDetails>
