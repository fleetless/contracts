// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'

/**
 * **The two tiers a Fleetless user can hold**. Owner-exclusive: delete
 * the org, edit org settings, promote to owner, and later billing. Everything
 * else a Fleetless user may do, a `developer` may do.
 *
 * `member` was renamed to `developer` in the 2026-08-29 redesign and is **not**
 * accepted as an alias anywhere — a wire that took both would leave two names
 * for one tier in every log, every audit detail and every console fixture, and
 * the older one would keep arriving forever.
 *
 * **Every Fleetless user has one.** It used to be optional, because the pool
 * also held people who were not org admins and had no console powers to grade.
 * That pool is gone: a Fleetless user *is* a member of the team, so the field
 * is required and an absent one is a mapper bug rather than a state.
 */
export const orgAdminTier = z.enum(['owner', 'developer'])
export type OrgAdminTier = z.infer<typeof orgAdminTier>

/**
 * The bound on a Fleetless user's display name; `APP_USER_DISPLAY_NAME_MAX`
 * matches it, so a rename cannot be legal in one space and refused in the
 * other. Here beside the tier, as a fact of the person that `identity.ts` and
 * `memberships.ts` both read; `identity.ts` re-exports it.
 */
export const USER_DISPLAY_NAME_MAX = 120
