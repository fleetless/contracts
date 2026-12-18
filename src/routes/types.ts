// SPDX-License-Identifier: Apache-2.0
/** The shape of a manifest row, apart from the rows so that every domain file and `../routes.ts` share one declaration. */
import type { ZodType } from 'zod'
import type { ErrorCode } from '../errors.js'

export type RouteMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type RouteAudience = 'developer' | 'client' | 'internal'
/**
 * `ops` (2026-10-02, fleetless/fleetless#103): a bearer token the operator
 * holds (`OPS_API_TOKEN`); never reachable through a public host.
 */
/**
 * `developer_or_deploy_token` (fleetless/fleetless#896): a developer session,
 * or a deploy token (`fld_…`) naming the robot in the path. Four routes carry
 * it: the configuration draft's read and save, validate and publish. A deploy
 * token anywhere else meets the developer guard and answers `401 unauthorized`.
 */
export type RouteAuth = 'developer' | 'developer_or_client' | 'developer_or_deploy_token' | 'none' | 'robot_upload' | 'in_handler' | 'ops'
export type RouteTransport = 'http' | 'websocket'
export type RouteSection =
  | 'health' | 'developer-auth' | 'client-auth' | 'org' | 'billing' | 'users' | 'apps'
  | 'collections' | 'robots' | 'config' | 'alerts' | 'commands' | 'cameras' | 'assets'
  | 'mcp' | 'transports' | 'telemetry'

export interface RouteParam {
  readonly name: string
  /** One sentence: what the segment identifies and where a caller gets it. */
  readonly description: string
}

export interface RouteEntry {
  readonly method: RouteMethod
  /** The display path with `:name` params and no inline regex. */
  readonly path: string
  readonly section: RouteSection
  /** One sentence ending in a full stop. */
  readonly summary: string
  readonly audience: RouteAudience
  readonly auth: RouteAuth
  /** A rate limiter is registered as an anonymous preHandler. */
  readonly rateLimited: boolean
  /** The handler additionally requires the Owner tier of a developer. */
  readonly ownerTier: boolean
  /** The success status the handler answers with. */
  readonly status: number
  readonly params: readonly RouteParam[]
  readonly query: ZodType | null
  readonly request: ZodType | null
  /**
   * The handler accepts a **missing** body; the schema still describes it when
   * one is present. Absent means a body is required.
   *
   * It exists because the OpenAPI render marked every request body `required`,
   * which documented a refusal `POST /api/robots/:id/jobs/:slug/cancel` does not
   * make: it parses `request.body ?? {}`, and a bodyless `POST` was every
   * caller's shape before `job_id` existed. Getting it wrong in the other
   * direction — a bodyless `POST` with a JSON content type rejected outright —
   * makes whole routes unreachable, so this is a fact worth carrying rather
   * than a default worth assuming.
   */
  readonly requestOptional?: true
  readonly response: ZodType | null
  /**
   * For routes that answer bytes rather than JSON: the media type, or a family
   * such as `image/*` where the producer decides it. Implies `response: null`.
   *
   * It exists because `response: null` alone says two different things — *this
   * route sends no body* and *this route sends a body contracts cannot
   * describe* — and the generated reference rendered both as **returns
   * nothing**. Five routes that hand back a CSV, an XML document, a camera
   * frame or an asset were documented as answering nothing at all.
   */
  readonly contentType?: string
  readonly errors: readonly ErrorCode[]
  readonly transport: RouteTransport
  /** Markdown rendered under the route; the place for what the schema cannot say. */
  readonly notes?: string
}
