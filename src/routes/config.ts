// SPDX-License-Identifier: Apache-2.0
/** The manifest's configuration (draft/publish) rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import {
  configDraftResponse,
  configVersionResponse,
  configVersionsResponse,
  publishConfigResponse,
  putConfigDraftRequest,
  renameSlugRequest,
  renameSlugResponse,
  slugUsageResponse,
  configValidateResponse,
} from '../rest.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD, DEPLOY_TOKEN_GUARD } from './shared.js'

export const configRoutes: readonly RouteEntry[] = [
  /* ------------------------------------------------- config (draft/publish) */
  {
    method: 'GET', path: '/api/robots/:id/config/draft', section: 'config',
    summary: "Reads the robot's configuration draft, its author text and its current issues.",
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: configDraftResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      'Issues are recomputed on every read and every write, so an editor never has to guess whether it may publish. `doc` is `null` for a ' +
      'draft that is valid YAML but not a Fleetless configuration — a state the format admits and the publish route refuses. `updated_by` ' +
      'names the team member who saved it last, and is `null` when nobody has, or when the cloud itself rewrote the draft.',
  },
  {
    method: 'PUT', path: '/api/robots/:id/config/draft', section: 'config',
    summary: 'Replaces the draft with the author\'s text and answers the parsed document with its issues.',
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: putConfigDraftRequest, response: configDraftResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_yaml', 'unstorable_yaml'], transport: 'http',
    notes:
      'The request carries the **text**, not a document: the author\'s comments and layout are what a restore has to give back, so the source ' +
      'is what is stored and the document is derived from it. Text that is not YAML at all is `422 invalid_yaml`, and text that parses but ' +
      'cannot be stored — an anchor cycle, say — is `422 unstorable_yaml`. A document with schema errors is still stored, because the ' +
      'draft is where a developer works; publishing is where the errors block.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/publish', section: 'config',
    summary: 'Publishes the draft as an immutable version and sends it to the robot.',
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: publishConfigResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'draft_not_a_document'], transport: 'http',
    notes:
      'A draft that is valid YAML but not a Fleetless configuration is `422 draft_not_a_document`, carrying every issue rather than the ' +
      'blocking subset — nothing about that text is publishable, so there is no subset to pick, and the warning naming the checks that could ' +
      'not run is part of reading the list correctly. A document with `severity: "error"` issues is `422 validation_error` with just those. ' +
      'The draft\'s own text travels into the version, so a restore later returns what the author wrote rather than a re-rendering of it. ' +
      'The answer carries `warnings`: every `warning` of the published document, role keys that name no role of the organization included. ' +
      'A warning never blocks a publish.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/validate', section: 'config',
    summary: 'Checks a configuration source as a save would and stores nothing.',
    audience: 'developer', auth: 'developer_or_deploy_token', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: putConfigDraftRequest, response: configValidateResponse,
    errors: [...DEPLOY_TOKEN_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'invalid_yaml', 'unstorable_yaml'], transport: 'http',
    notes:
      'The dry run CI runs on a pull request. The text goes through the same parse and the same checks as `PUT …/config/draft`, with the ' +
      'same `422 invalid_yaml` and `422 unstorable_yaml`, and the draft stays as it was. `publishable` is `true` when the text is a ' +
      'configuration and no issue is an error.',
  },
  {
    method: 'GET', path: '/api/robots/:id/config/versions', section: 'config',
    summary: 'Lists the published configuration versions of a robot with their publish times.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: null, response: configVersionsResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'Each version carries `published_by`, the team member who published it, or `null` for a version published before the cloud recorded authors or by a member who has since been removed.',
  },
  {
    method: 'GET', path: '/api/robots/:id/config/versions/:v', section: 'config',
    summary: 'Reads one published version: its document and the author text it was published from.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'v', description: 'The version number, as listed by `GET /api/robots/:id/config/versions`.' },
    ],
    query: null, request: null, response: configVersionResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes: 'A `:v` that is not a version number and one that names no version of this robot are the same `404`; the refusal quotes what the caller actually sent.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/versions/:v/restore', section: 'config',
    summary: 'Copies a published version back into the draft, text and document both.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'v', description: 'The version number, as listed by `GET /api/robots/:id/config/versions`.' },
    ],
    query: null, request: null, response: configDraftResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found'], transport: 'http',
    notes:
      '**Both halves, not just the document** — a restore that put back the document alone would hand the author a configuration stripped of ' +
      'every comment they wrote, which is the loss this format exists to prevent. The answer is read off the row that was written, not off the ' +
      'version that was meant to be written. Nothing is published: the restored draft still has to be published to reach the robot.',
  },
  {
    method: 'POST', path: '/api/robots/:id/config/rename-slug', section: 'config',
    summary: 'Renames a slug in the draft and moves the app locks and the recorded history with the name.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [{ name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' }],
    query: null, request: renameSlugRequest, response: renameSlugResponse,
    errors: [
      ...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'validation_error', 'draft_not_a_document',
      'unknown_slug', 'reserved_slug', 'duplicate_slug', 'history_migrating', 'target_state_conflict', 'internal_error',
    ], transport: 'http',
    notes:
      'One transaction: the draft document and every app lock that lists the slug are rewritten, and the recorded history moves with ' +
      'the name without rewriting any stored sample, so a rename takes the same time however much history there is. Locks follow the ' +
      'rename: a lock that listed the old slug lists the new one as well, in every app of the organization, so a locked capability stays ' +
      'locked; the old name stays in the lock until the next `PUT /api/apps/:id/access`, and `rewritten_locks` counts the locks touched. A ' +
      'lock that would grow past the most slugs it can hold refuses the whole rename with `409 target_state_conflict` naming `to` (rule ' +
      '`lock_full`); nothing is written. Samples the robot ' +
      'still sends under the old slug until the next publish join the renamed history. The published configuration is immutable, so ' +
      '`requires_publish` says the rename is not live on the robot yet. A draft that is not a document is `409 draft_not_a_document` — the ' +
      'same word the usage preview uses for the same state. While the recorded history is being migrated the rename is refused with ' +
      '`409 history_migrating`; nothing is written, and the same request succeeds once the migration has finished.',
  },
  {
    method: 'GET', path: '/api/robots/:id/config/slug-usage/:slug', section: 'config',
    summary: 'Reports what a rename of one slug would touch, before a developer confirms it.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [
      { name: 'id', description: 'The robot\'s uuid, as returned by `POST /api/robots` or listed by `GET /api/robots`.' },
      { name: 'slug', description: 'The slug in the **draft** whose blast radius is being previewed.' },
    ],
    query: null, request: null, response: slugUsageResponse,
    errors: [...DEVELOPER_GUARD, 'invalid_uuid', 'not_found', 'draft_not_a_document'], transport: 'http',
    notes:
      'A draft that is valid YAML but not a Fleetless document is refused rather than answered with `alert_count: 0`: the two states are ' +
      '*this slug has no alerts* and *there is no document to ask*, and a zero cannot tell them apart — it would show a smaller blast radius ' +
      'than the rename actually has. The other three counts are real whatever the draft holds, and a partial answer to a preview whose whole ' +
      'purpose is to be complete is not worth the ambiguity. `lock_count` counts the app locks the rename would extend with the new name.',
  },
]
