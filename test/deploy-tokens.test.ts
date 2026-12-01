// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest'
import {
  auditActor,
  configAuthor,
  configDraftTypeFetch,
  configValidateResponse,
  createDeployTokenRequest,
  createDeployTokenResponse,
  DEPLOY_TOKEN_PREFIX,
  deployToken,
  deployTokenListResponse,
  ERROR_CODES,
  PLANS,
  planFeature,
  requiredPlanFor,
  ROUTES,
  updateDeployTokenRequest,
} from '../src/index.js'

const ID = '11111111-1111-4111-8111-111111111111'
const ROBOT = '22222222-2222-4222-8222-222222222222'
const AT = '2026-11-30T12:00:00.000Z'

const token = {
  id: ID,
  name: 'ci-main',
  scope: 'config:write',
  robot_ids: [ROBOT],
  expires_at: AT,
  created_at: AT,
  created_by: { id: ID, name: 'andre' },
  rotated_at: null,
  last_used_at: null,
  revoked_at: null,
  revoked_reason: null,
}

const key = (r: { method: string; path: string }) => `${r.method} ${r.path}`

describe('deploy tokens (fleetless/fleetless#896)', () => {
  it('the listing shape carries no value and no hash: a stray field fails it', () => {
    expect(deployToken.safeParse(token).success).toBe(true)
    expect(deployToken.safeParse({ ...token, token: `${DEPLOY_TOKEN_PREFIX}abc` }).success).toBe(false)
    expect(deployToken.safeParse({ ...token, token_hash: 'ab'.repeat(32) }).success).toBe(false)
    expect(deployTokenListResponse.safeParse({ deploy_tokens: [{ ...token, token_hash: 'x' }] }).success).toBe(false)
  })

  it('the create answer carries the value once, with its prefix', () => {
    expect(createDeployTokenResponse.safeParse({ deploy_token: token, token: 'fld_abc' }).success).toBe(true)
    expect(createDeployTokenResponse.safeParse({ deploy_token: token, token: 'flk_abc' }).success).toBe(false)
  })

  it('a create names robots once each, and at most one expiry', () => {
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [ROBOT] }).success).toBe(true)
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [] }).success).toBe(false)
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [ROBOT, ROBOT] }).success).toBe(false)
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [ROBOT], expires_in_days: 365 }).success).toBe(true)
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [ROBOT], expires_in_days: 366 }).success).toBe(false)
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [ROBOT], expires_in_days: 30, expires_at: AT }).success).toBe(false)
    expect(createDeployTokenRequest.safeParse({ name: '   ', robot_ids: [ROBOT] }).success).toBe(false)
    expect(createDeployTokenRequest.safeParse({ name: 'ci', robot_ids: [ROBOT], scope: 'admin' }).success).toBe(false)
  })

  it('an update names something', () => {
    expect(updateDeployTokenRequest.safeParse({}).success).toBe(false)
    expect(updateDeployTokenRequest.safeParse({ name: 'ci-2' }).success).toBe(true)
    expect(updateDeployTokenRequest.safeParse({ robot_ids: [ROBOT] }).success).toBe(true)
  })

  it('widens the audit actor, the plan features and the config author', () => {
    expect(auditActor.safeParse({ kind: 'deploy_token', id: ID, label: 'ci-main' }).success).toBe(true)
    expect(planFeature.options).toContain('deploy_tokens')
    expect(PLANS.basic.features.deploy_tokens).toBe(false)
    expect(requiredPlanFor('deploy_tokens')).toBe('plus')
    expect(configAuthor.safeParse({ id: ID, name: 'ci-main', kind: 'deploy_token' }).success).toBe(true)
    expect(configAuthor.safeParse({ id: ID, name: 'andre' }).success).toBe(true)
  })

  it('names the two new refusals', () => {
    expect(ERROR_CODES).toContain('deploy_token_limit_reached')
    expect(ERROR_CODES).toContain('deploy_token_name_taken')
  })

  it('validate answers a document, its issues and whether it may be published', () => {
    expect(configValidateResponse.safeParse({ doc: null, issues: [], publishable: false }).success).toBe(true)
  })

  it('validate carries the type fetch a draft save carries, and only that', () => {
    const typeFetch = { fetched: ['std_msgs/msg/String'], unresolved: [], pending: ['nav_msgs/msg/Odometry'], robot: 'online' }
    expect(configValidateResponse.parse({ doc: null, issues: [], publishable: false, type_fetch: typeFetch }).type_fetch).toEqual(typeFetch)
    expect(configValidateResponse.shape.type_fetch.unwrap()).toBe(configDraftTypeFetch)
  })

  it('a token reaches exactly the four configuration routes', () => {
    const reached = ROUTES.filter((r) => r.auth === 'developer_or_deploy_token').map(key).sort()
    expect(reached).toEqual([
      'GET /api/robots/:id/config/draft',
      'POST /api/robots/:id/config/publish',
      'POST /api/robots/:id/config/validate',
      'PUT /api/robots/:id/config/draft',
    ])
  })

  it('only an Owner manages tokens; every developer lists them', () => {
    const rows = ROUTES.filter((r) => r.path.startsWith('/api/org/deploy-tokens'))
    expect(rows.map(key).sort()).toEqual([
      'DELETE /api/org/deploy-tokens/:id',
      'GET /api/org/deploy-tokens',
      'PATCH /api/org/deploy-tokens/:id',
      'POST /api/org/deploy-tokens',
      'POST /api/org/deploy-tokens/:id/rotate',
    ])
    for (const r of rows) expect(r.ownerTier, key(r)).toBe(r.method !== 'GET')
  })
})
