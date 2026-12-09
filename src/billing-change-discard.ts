// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'

/**
 * `POST /api/billing/change/discard`: discards the change of robots, plan or
 * billing period that waits for its payment (a declined card, 3-D Secure not
 * given). The cloud voids the open invoice of the change at Stripe, which
 * discards Stripe's pending update: nothing changes, nothing is charged. A
 * change counts only when its payment succeeded (fleetless/fleetless#1355).
 */
export const changeDiscardResponse = z.object({
  state: z.enum(['discarded', 'nothing_waiting']).meta({
    description: '`discarded`: this call voided the waiting change\'s invoice. `nothing_waiting`: no change waits (it was paid, or ' +
      'discarded or lapsed before); read the plan and robots again.',
  }),
}).strict()
export type ChangeDiscardResponse = z.infer<typeof changeDiscardResponse>

/**
 * `GET /api/billing`'s `waiting_change_invoice`: the open invoice of a change that waits for its payment; `null` when
 * none waits. Stripe's `pending_update` with its `latest_invoice`: a robots or plan change whose charge was declined or
 * needs 3-D Secure, not applied. An applied change whose SEPA debit still runs is an ordinary open invoice and not this.
 */
export const waitingChangeInvoice = z.string().regex(/^in_[A-Za-z0-9]+$/).nullable().meta({
  description:
    'The open invoice of a change that waits for its payment; `null` when none waits (fleetless/fleetless#1355). An applied ' +
    'change whose SEPA debit still runs is an ordinary open invoice and not this.',
})
