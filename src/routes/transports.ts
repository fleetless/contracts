// SPDX-License-Identifier: Apache-2.0
/** The manifest's transports rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import type { RouteEntry } from './types.js'

export const transportRoutes: readonly RouteEntry[] = [
  /* ------------------------------------ realtime and bridge transports */
  {
    method: 'GET', path: '/bridge', section: 'transports',
    summary: 'The robot bridge\'s WebSocket: the versioned bridge protocol, not a client-facing surface.',
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 101,
    params: [], query: null, request: null, response: null, errors: ['protocol_mismatch', 'invalid_token', 'rate_limited'], transport: 'websocket',
    notes:
      '**Upgrade limit**: 120 upgrades at once, then one every 250 ms, per network. Past it the upgrade is answered with HTTP `429 ' +
      'rate_limited` and `Retry-After`, and no socket opens; the bridge waits its backoff and connects again. \n\n**Frame budgets.** After ' +
      'the hello every frame type has a budget per socket. A frame past its type\'s budget is still handled, and the cloud then reads the ' +
      'socket no faster than that budget allows: nothing is dropped and the socket stays open, while the wait reaches the robot as a slow ' +
      'link. Pongs queue behind the frames sent before them, so a socket that keeps a type far over budget ends at the pong timeout (4003). ' +
      'A frame of a type this cloud does not know is ignored, on a budget of its own the size of `datapoint`\'s, so it spends no known ' +
      'type\'s budget.',
  },
  {
    method: 'GET', path: '/realtime', section: 'transports',
    summary: 'The client WebSocket: subscriptions on datapoints (the built-in bridge state included), jobs, cameras and app collections, plus full command parity with REST.',
    audience: 'client', auth: 'none', rateLimited: true, ownerTier: false, status: 101,
    params: [], query: null, request: null, response: null, errors: ['invalid_token', 'rate_limited'], transport: 'websocket',
    notes:
      'Authentication happens in the first frame, not on the upgrade. The frame types are the `realtime` schemas. ' +
      'A socket whose credential stops counting is closed with 4003, the reason saying why; after a console switch the reason is ' +
      '`org_switched`, and the client fetches its fresh session before it reconnects. ' +
      '**Upgrade limit**: 300 upgrades at once, then one every 100 ms, per network. Past it the upgrade is answered with HTTP `429 ' +
      'rate_limited` and `Retry-After`, and no socket opens; a client reconnects after its backoff. ' +
      '\n\n**App collections.** `collection_subscribe` and `collection_unsubscribe` open and close a subscription to the records of one collection; ' +
      '`collection_subscribed` says that an accepted subscription is registered; `collection_event` carries `created`, `updated`, `deleted`, ' +
      '`removed` and `entered` with the whole record; `collection_subscribe_error` refuses a subscribe or ends a running subscription; ' +
      '`collections_schema_published` tells every socket with a subscription of the app that a version is in force. There is no snapshot: subscribe, ' +
      'wait for `collection_subscribed`, then list, and no change can fall between the list and the events. A developer connection names the ' +
      'app in `app_id`. A socket holds at most 50 collection subscriptions. A frame of more than 16,384 bytes closes the socket with 1009, and a ' +
      'socket that falls too far behind (more than 8 MiB in its send buffer, or more than 2,000 collection changes waiting to be delivered, as a ' +
      'bulk import into a big collection causes) is closed with 1013, "try again later": the client reconnects, subscribes, waits for `collection_subscribed` and lists again.',
  },
]
