// SPDX-License-Identifier: Apache-2.0
/** The manifest's billing rows. `../routes.ts` concatenates every domain's rows in the manifest's order. */
import {
  billingCancelRequest,
  billingCancelResponse,
  billingPortalResponse,
  billingResumeRequest,
  billingResumeResponse,
  billingView,
  cancelPreviewRequest,
  cancelPreviewResponse,
  checkoutSessionRequest,
  checkoutSessionResponse,
  planChangeConfirmRequest,
  planChangeConfirmResponse,
  planPreviewRequest,
  planPreviewResponse,
  robotsChangeRequest,
  robotsChangeResponse,
  robotsPreviewRequest,
  robotsPreviewResponse,
  robotsRequestResponse,
  vatStatusResponse,
} from '../billing.js'
import { changeDiscardResponse } from '../billing-change-discard.js'
import { adaptivePricingResponse } from '../billing-adaptive-pricing.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD, BILLING_OFF, STRIPE } from './shared.js'

export const billingRoutes: readonly RouteEntry[] = [
  /* --- billing (fleetless/fleetless#1355: Stripe) -----------------------
   *
   * One Stripe subscription per org, quantity = robots paid for. Every route
   * here but `GET /api/billing`, the developer's robots request and the
   * webhook is owner-only (`ownerTier: true`); a developer answers
   * `403 tier_required`. Requests that change Stripe return what Stripe
   * answered and write no plan state themselves: the webhook does
   * itself. Billing is Owner tier and has no MCP action. The routes
   * that list `billing_unavailable` and `payment_provider_unavailable`
   * spread them from `BILLING_OFF` and `STRIPE` near the top of this file.
   */
  {
    method: 'GET', path: '/api/billing', section: 'billing',
    summary: "Reads the org's plan, robots, next invoice, billed-to details, invoices and banners.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: billingView,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'The Usage & billing page: owners and developers read it; a developer gets every `hosted_invoice_url` as `null` ' +
      '(invoices without `Pay`, banners without their buttons). Read from the mirror the webhook and the daily sync write ' +
      '(`billing_customers`, `stripe_invoices`), and `next_invoice` from Stripe\'s preview of it; while a cancellation is scheduled, ' +
      '`next_invoice_if_kept` is the preview with `cancel_at_period_end: false`, for the `Keep Pro` dialog. When Stripe\'s preview ' +
      'fails, the view still answers `200` from the mirror, with `next_invoice` and `next_invoice_if_kept` `null`; the page shows the ' +
      'tile without an amount. `available: false` when this cloud has no Stripe key. Step 3 of the plan modal polls this route for up ' +
      'to 30 s after Checkout: `status` leaves `none` when the webhook has made the org Plus or Pro (a SEPA mandate makes the ' +
      'subscription active at once). Usage and limits are `GET /api/limits`.',
  },
  {
    method: 'POST', path: '/api/billing/checkout/session', section: 'billing',
    summary: 'Creates an embedded Stripe Checkout Session for Plus or Pro and returns its client secret.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: checkoutSessionRequest, response: checkoutSessionResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'robots_above_plan_max', 'target_state_conflict', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', 'payload_too_large', 'cloud_unreachable', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'On the console\'s origin, whose server forwards it to the cloud, a body above 16 KiB answers ' +
      '`413 payload_too_large` before the cloud is called. ' +
      'Refused `403 plan_purchase_closed` while paid plans are closed for the org, on Enterprise (its contract lies outside Stripe) ' +
      'and while a contract end lies ahead; `409 target_state_conflict` (`billingConflictDetails`) with rule `subscription_exists` when ' +
      'it already has a subscription, and rule `locked` while it is locked for an unpaid invoice (`payment`) or by the platform ' +
      '(`migration`); a `plan_ended` lock is no refusal, the purchase lifts it. `400 robots_above_plan_max` above 100 robots. All of ' +
      'these before Stripe is called. Creates the Stripe Customer once (`metadata.org_id`, `metadata.fleetless_env`, English ' +
      'locale, the owner\'s address as the default email) and a Checkout Session with `ui_mode: embedded_page`, the chosen Price × ' +
      '`robots`, Stripe Tax, the business name and billing address required, the VAT ID optional, and the terms consent with ' +
      '`c4Declaration(\'checkout\', …)` as its text (org, plan, robots and cycle; Stripe\'s button reads `Subscribe with obligation ' +
      'to pay`); writes the C.4 acceptance record. Mount the answer with Stripe.js `createEmbeddedCheckoutPage({ fetchClientSecret })`, ' +
      'loaded with `publishable_key`. A retry with the same `operation_key` reuses the idempotency key: a ' +
      'Stripe timeout (`502 payment_provider_unavailable`) creates nothing twice. A synthetic organization answers `403 forbidden`, a ' +
      'support session `403 support_forbidden`. The session states `adaptive_pricing.enabled` by the same rule as ' +
      '`GET /api/billing/adaptive-pricing`; a call through `api.` states `false`. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'GET', path: '/api/billing/vat-status', section: 'billing',
    summary: "Reads Stripe's VIES check of the org's EU VAT ID.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: vatStatusResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required'], transport: 'http',
    notes:
      'From Stripe\'s verification (`tax_id.verification`) as the webhook mirrored it; this cloud makes no VIES ' +
      'call of its own. `none` without an EU VAT ID: Germany pays 19 % either way, outside the EU nothing is checked.',
  },
  {
    method: 'GET', path: '/api/billing/adaptive-pricing', section: 'billing',
    summary: "Whether the owner's purchase now may offer Stripe's Adaptive Pricing.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: adaptivePricingResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'cloud_unreachable'], transport: 'http',
    notes:
      '`true` only while this cloud\'s switch is on and the console\'s own server names a buyer country outside the EU and the EEA; ' +
      '`fleetless-buyer-country` is ignored on any request that carries `X-Forwarded-Host`, so a call through `api.` answers `false`.',
  },
  {
    method: 'POST', path: '/api/billing/robots/preview', section: 'billing',
    summary: 'Previews a change of the robots paid for: due today, the next invoice and its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: robotsPreviewRequest, response: robotsPreviewResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'robots_above_plan_max', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Stripe\'s `invoices.createPreview` with the new quantity and a `proration_date`, `always_invoice` for more ' +
      'robots, `create_prorations` for fewer. `409 target_state_conflict` with rule `below_robots_in_use` (and `robots_in_use`) below the ' +
      'robots registered, `unchanged` for the current number, `no_subscription` without one, `cancel_scheduled` while the owner\'s ' +
      'cancellation stands, and `locked` while the org is locked or an operator\'s contract end is the end in force. A change that ' +
      'waits for its payment refuses nothing: the new change replaces it (Stripe voids the waiting invoice). An end the VAT check set (`vat_unconfirmed`) refuses nothing: the change never lifts or ' +
      'moves it, the amounts run up to it, and `next_invoice` is zero when no invoice comes before it. ' +
      'The display\'s proof binds this preview: send `quantity`, `proration_date`, the same `operation_key` and `confirmation_proof` to ' +
      '`POST /api/billing/robots`. Fewer robots are never refused by `plan_purchase_closed`. Robots may change while the switch to ' +
      'monthly is scheduled: the cloud sets the new quantity on the subscription schedule\'s current and monthly phases, so the switch ' +
      'keeps it. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/robots', section: 'billing',
    summary: 'Changes the robots paid for, as previewed, and charges the prorated difference at once.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: robotsChangeRequest, response: robotsChangeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'robots_above_plan_max', 'target_state_conflict', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      '`subscriptions.update` with the preview\'s `proration_date`, `payment_behavior: pending_if_incomplete` and the `operation_key` ' +
      'as the idempotency key, so two tabs or a double click change nothing twice. `action_required`: the bank wants 3-D Secure; call ' +
      'Stripe.js `handleNextAction` with `client_secret` (loaded with `publishable_key`), or send the owner to `hosted_invoice_url`; ' +
      'nothing is applied until it succeeds, and when it does not the console discards the change (`POST ' +
      '/api/billing/change/discard`). `failed`: nothing changed; the change waits until it is discarded or replaced. `applied`: the webhook moves the org within seconds. An ' +
      'expired or foreign proof, a subscription changed since the preview, or a change Stripe refuses outright, is `409 ' +
      'target_state_conflict` with rule `preview_stale`; otherwise refused as the preview. Allowed during an end the VAT check set: ' +
      'Stripe\'s `cancel_at` stays as it is, so the change never lifts or moves that end. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/robots/request', section: 'billing',
    summary: 'Lets a developer at the robot limit ask the owners for more robots, by mail, once a day.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: robotsRequestResponse,
    errors: [...DEVELOPER_GUARD, 'support_forbidden'], transport: 'http',
    notes:
      '`Ask the owners`. The owners get one mail per org and day (`robots-requested`); a second request that day answers ' +
      '`already_sent` and sends nothing. It asks; it changes nothing.',
  },
  {
    method: 'POST', path: '/api/billing/plan/preview', section: 'billing',
    summary: 'Previews a change between Plus and Pro, or of the billing period, with its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: planPreviewRequest, response: planPreviewResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_limit', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Plus → Pro and monthly → yearly apply at once and charge the prorated difference (`always_invoice`); Pro → Plus applies ' +
      'at once with a credit on the next invoice (`create_prorations`), and `turns_off` counts what goes; yearly → monthly waits for the ' +
      'paid year\'s end (`effective: period_end`, no `proration_date`). One change per request: a plan change together with yearly → ' +
      'monthly is `409 target_state_conflict` with rule `one_change_at_a_time`, as is any change while a cancellation or the switch to ' +
      'monthly is scheduled (`POST /api/billing/resume` releases it), while an end the VAT check set stands (`vat_unconfirmed`; a ' +
      'corrected VAT ID lifts it, not a click), and while a choice of what stays is stored; a change that waits for its payment is ' +
      'replaced by the new one; `unchanged` for the current plan and cycle; `locked` while the org is locked or an operator\'s contract end is the ' +
      'end in force; ' +
      '`no_subscription` without one. A move down is never refused by `plan_purchase_closed`. `over_limit` names ' +
      'Plus\'s limits the org uses more of: send `keep` (choose what stays) and preview again; a `keep` that still exceeds one is ' +
      '`409 plan_limit`. `400 validation_error` names a `keep` entry that is not the org\'s (rule `not_found`), an app user of an app ' +
      'not kept (`app_not_kept`), an owner among the developers (`owner`), and a `keep` where nothing is to be chosen (`not_needed`). ' +
      'The robots stay as they are. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/plan', section: 'billing',
    summary: 'Changes the plan or the billing period, as previewed.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: planChangeConfirmRequest, response: planChangeConfirmResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_limit', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Swaps the subscription item\'s Price (`pending_if_incomplete`, the `operation_key` as idempotency key), or for yearly → monthly ' +
      'creates the subscription schedule (`scheduled`). A move below Pro revokes deploy tokens and turns off app OIDC, hosted logos, the ' +
      'team two-factor rule and the audit export through the plan\'s apply path when the webhook lands; with `keep`, what was not kept is ' +
      'deleted then. The `keep` is stored first as the org\'s `pending_change` (`reason: downgrade`, `effective_at: null`): no date ' +
      'applies it, only the webhook that reports the move to Plus. Answers as `POST /api/billing/robots`; `keep_required` when the ' +
      'preview listed `over_limit` and no `keep` came, `preview_stale` for an expired or foreign proof or a subscription changed since ' +
      'the preview, and otherwise refused as the preview, `one_change_at_a_time` included. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/cancel/preview', section: 'billing',
    summary: 'Previews cancelling Plus or Pro at the period end: what Basic keeps, and its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: cancelPreviewRequest, response: cancelPreviewResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_limit', ...BILLING_OFF],
    transport: 'http',
    notes:
      'Within Basic\'s limits `keep` is `null`; over them `over_limit` names what Basic cannot hold and the owner chooses what ' +
      'stays first (`keep`; one that still exceeds Basic is `409 plan_limit`). Never refused by `plan_purchase_closed`, nor by ' +
      '`legal_acceptance_required`: a cancellation never waits on new Terms. A locked org ' +
      'moves to Basic through `POST /api/org/plan/change/prepare` instead (`keep_basic`). `409 target_state_conflict` ' +
      '(`billingConflictDetails`) with rule `no_subscription` without one, `locked` while the org is locked or an operator recorded the ' +
      'end of its contract (the plan ends with it), `one_change_at_a_time` while the switch to monthly is scheduled (`Keep yearly` ' +
      'first: Stripe refuses `cancel_at_period_end` on a subscription its schedule manages), `cancel_scheduled` when the owner already ' +
      'cancelled, and `keep_required` when the org uses more than Basic allows and `keep` is `null`. A synthetic organization answers ' +
      '`403 forbidden`, a support session `403 support_forbidden`. While only the VAT check set the plan\'s ' +
      'end (`vat_unconfirmed`), the owner may still cancel: that is the owner\'s own cancellation, shown as `cancel_scheduled`, and it ' +
      'stands even if the VAT ID is corrected. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/cancel', section: 'billing',
    summary: 'Cancels Plus or Pro at the end of the current period, as previewed.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: billingCancelRequest, response: billingCancelResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_limit', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Sets `cancel_at_period_end` at Stripe and stores the keep choice with the C.4 decision; at the period\'s end Stripe deletes the ' +
      'subscription and the webhook moves the org to Basic, deleting what was not kept. Nothing is charged or refunded. The `reason` is ' +
      'idempotency metadata, shown to nobody but Fleetless. An exact replay with the same `operation_key` answers the first result. ' +
      'Refused as the preview: `one_change_at_a_time` while the switch to monthly is scheduled, `cancel_scheduled` when the owner ' +
      'already cancelled, the synthetic organization\'s `403 forbidden` among the rest; an expired or foreign proof, or a plan ' +
      'changed since the preview, is `409 target_state_conflict` with rule `preview_stale`. The keep choice is stored as the org\'s ' +
      '`pending_change` (`reason: cancel`, `effective_at: null`): no date applies it, only the webhook that reports the end. While ' +
      'only the VAT check set the end, the cloud records this as the owner\'s cancellation (it keeps which ' +
      'of the two set the end), and the view shows `cancel_scheduled` next to `vat_unconfirmed`. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/resume', section: 'billing',
    summary: 'Releases the change scheduled for the period end: a cancellation or the switch to monthly.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: billingResumeRequest, response: billingResumeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'One change of the owner\'s is scheduled at a time, and this releases it. `Keep Pro`: withdraws the owner\'s cancellation and ' +
      'the stored keep choice, and sets `cancel_at_period_end: false` at Stripe unless the VAT check\'s end still stands ' +
      '(`released: cancellation`). `Keep yearly`: releases the subscription schedule, so the subscription stays yearly ' +
      '(`released: switch_to_monthly`). No consent sentence: nothing new is ordered. `409 target_state_conflict` with rule ' +
      '`not_scheduled` when nothing is scheduled, and while the only end is the one the VAT check set (`vat_unconfirmed`): a corrected ' +
      'and verified VAT ID lifts that, not a click; rule `locked` while an operator\'s contract end is the end in force, and for a cancellation while the org ' +
      'is locked. ' +
      'Releasing the cancellation arms the next end that still stands, the VAT check\'s or an operator\'s contract end, whichever ' +
      'comes first. A synthetic organization answers `403 forbidden`, a support session `403 support_forbidden`. An exact replay with ' +
      'the same `operation_key` answers the first result. ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/change/discard', section: 'billing',
    summary: 'Discards the change of robots, plan or billing period that waits for its payment.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: changeDiscardResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'target_state_conflict', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'A change counts only when its payment succeeded. A robots or plan change whose charge was declined, or whose 3-D Secure ' +
      'confirmation failed or was cancelled, waits at Stripe with an open invoice (`pending_if_incomplete`); the console calls this ' +
      'when the payment step ends without success or its dialog closes while the change waits. The cloud voids that invoice, which ' +
      'discards Stripe\'s pending update: the robots, plan and period stay as they were, and nothing is charged or booked. ' +
      '`discarded` when this call voided it, `nothing_waiting` when no change waits (paid, discarded or lapsed meanwhile); a repeat ' +
      'answers `nothing_waiting`. The cloud discards a change still waiting after an hour itself. `409 target_state_conflict` with ' +
      'rule `no_subscription` without one. A support session answers `403 support_forbidden`. Recorded in the audit log ' +
      '(`billing.change_discarded`). ' +
      'While Fleetless Academic runs for the org (`orgPlan.academic`): `409 target_state_conflict` with rule `academic_active`, nothing changed.',
  },
  {
    method: 'POST', path: '/api/billing/portal', section: 'billing',
    summary: "Opens a session of Stripe's Customer Portal for the payment method, billing details and invoices.",
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: billingPortalResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'target_state_conflict', 'rate_limited', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      '`Manage in Stripe`: company name, billing address, invoice email, VAT ID and the payment method change there, ' +
      'never in the console; plan, robots and cancellation are off in the portal. It returns to the billing page. A change fires ' +
      '`customer.updated` or `customer.tax_id.*`, and Stripe Tax applies it from the next invoice. Refused only without a Stripe ' +
      'Customer: `409 target_state_conflict` with rule `no_customer` before the first purchase. A Basic org that bought before keeps ' +
      'its Customer and opens the portal for its invoices and details.',
  },
  {
    method: 'POST', path: '/api/billing/stripe/webhook', section: 'billing',
    summary: "Takes Stripe's signed event and syncs the org it names.",
    audience: 'internal', auth: 'none', rateLimited: true, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: null,
    errors: ['rate_limited', 'bad_request', 'internal_error'], transport: 'http',
    notes:
      'The **raw body** is Stripe\'s event, verified against `Stripe-Signature` with the webhook signing secret (5 minutes tolerance); a ' +
      'bad signature answers `400 bad_request` and is logged without the body. A cloud without Stripe answers `400 bad_request` too: it ' +
      'has no secret to verify with. The event id is recorded once; a duplicate answers `200` at ' +
      'once. Otherwise the customer it names is synced from Stripe (`syncCustomer`, which re-reads every object), and the answer is `200`, ' +
      'also for an unknown customer (an operator alert) and for an object of another environment (`metadata.fleetless_env`; a debug ' +
      'line), with the body `{ "received": true }`. A processing fault answers `500 internal_error`, so Stripe retries. The ' +
      'request has no contract shape: its body is Stripe\'s.',
  },
]
