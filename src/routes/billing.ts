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
  addOnsChangeRequest,
  addOnsChangeResponse,
  addOnsPreviewRequest,
  addOnsPreviewResponse,
  planChangeConfirmRequest,
  planChangeConfirmResponse,
  planPreviewRequest,
  planPreviewResponse,
  robotsRequestRequest,
  robotsRequestResponse,
  vatStatusResponse,
} from '../billing.js'
import { SELF_SERVICE_ROBOTS_MAX } from '../plans.js'
import { changeDiscardResponse } from '../billing-change-discard.js'
import { adaptivePricingResponse } from '../billing-adaptive-pricing.js'
import type { RouteEntry } from './types.js'
import { DEVELOPER_GUARD, BILLING_OFF, STRIPE } from './shared.js'

/** What an ordered smaller change is while an end the VAT check set stands; in the notes of every route that orders or shows one. */
const KEPT_ORDER =
  ' While an end the VAT check set stands (`vat_unconfirmed`), a tier or cycle change is refused, and add-ons can be added and removed only ' +
  'while no order for the period\'s end stands: beside one, every other change of add-ons, tier or cycle is rule `one_change_at_a_time`, and ' +
  '`POST /api/billing/resume` releases the order. The cloud keeps a smaller change as a record of its own, so one ordered before that end, ' +
  'or fewer add-ons ordered during it, is not lost: the end has precedence, and both banners may show. Once the VAT ID is confirmed, the ' +
  'order holds again and starts at the end of the current period; if the tier ends by the VAT check, the order falls away with it. ' +
  'Where the paid period is over before that end, the order starts with the next period and the tier runs on it until the end.'

/** A debit that failed or was returned took a switch to yearly with it; in the notes of the two previews. */
const YEARLY_UNDONE =
  ' While a switch to yearly whose debit failed or was returned is being undone, nothing that charges at once is taken until the old billing date: ' +
  'rule `one_change_at_a_time` with that date as `open_from`. A change for the period\'s end and a cancellation are taken.'

export const billingRoutes: readonly RouteEntry[] = [
  /* --- billing (Stripe) ------------------------------------------------
   *
   * One Stripe subscription per org: a base item (Core or Team) and
   * add-on items for seats and robots. Every route
   * here but `GET /api/billing`, the developer's robots request and the
   * webhook is owner-only (`ownerTier: true`); a developer answers
   * `403 tier_required`. Requests that change Stripe return what Stripe
   * answered and write no plan state themselves: the webhook does
   * itself. Billing needs the access level Owner and has no MCP action. The routes
   * that list `billing_unavailable` and `payment_provider_unavailable`
   * spread them from `BILLING_OFF` and `STRIPE` near the top of this file.
   */
  {
    method: 'GET', path: '/api/billing', section: 'billing',
    summary: "Reads the org's tier, add-ons, next invoice, billed-to details, invoices and banners.",
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: null, response: billingView,
    errors: [...DEVELOPER_GUARD], transport: 'http',
    notes:
      'The Usage & billing page: owners and developers read it; a developer gets every `hosted_invoice_url` as `null` ' +
      '(invoices without `Pay`, banners without their buttons). Read from the mirror the webhook and the daily sync write ' +
      '(`billing_customers`, `stripe_invoices`), and `next_invoice` from Stripe\'s preview of it; while a cancellation is scheduled, ' +
      '`next_invoice_if_kept` is the preview with `cancel_at_period_end: false`, for the `Keep Team` dialog. When Stripe\'s preview ' +
      'fails, the view still answers `200` from the mirror, with `next_invoice`, `next_invoice_if_kept` and `yearly_saving_net_cents` ' +
      '`null`; the page shows the tile without an amount. `items` are the subscription\'s base item and add-ons with their net price ' +
      'per period; `yearly_saving_net_cents` is the saving of yearly billing on a monthly subscription, so no client prices it. Every ' +
      'banner of a lock after an end, and of an end that leads to one, names `kept_until`. What is owed is `open_invoice`, also after the ' +
      'tier ended; its stages are `orgPlan.overdue`. `available: false` when this cloud has no Stripe key. ' +
      'Step 3 of the tier dialog polls this route for up to 30 s after Checkout: `status` leaves `none` when the webhook has recorded ' +
      'the purchase (a SEPA mandate makes the subscription active at once). Usage and limits are `GET /api/limits`. An order ' +
      'that is no longer smaller than what runs, because a change paid by debit was taken back, falls away with that change.' + KEPT_ORDER,
  },
  {
    method: 'POST', path: '/api/billing/checkout/session', section: 'billing',
    summary: 'Creates an embedded Stripe Checkout Session for Core or Team, with add-ons, and returns its client secret.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: checkoutSessionRequest, response: checkoutSessionResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', 'payload_too_large', 'cloud_unreachable', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'On the console\'s origin, whose server forwards it to the cloud, a body above 16 KiB answers ' +
      '`413 payload_too_large` before the cloud is called. ' +
      'Refused `403 plan_purchase_closed` while tiers are closed for the org, on Enterprise (its contract lies outside Stripe) ' +
      'and while a contract end lies ahead; `409 target_state_conflict` (`billingConflictDetails`) with rule `subscription_exists` when ' +
      'it already has a subscription, and rule `locked` while it is locked from day 30 of an overdue payment (`overdue`) or by Fleetless ' +
      '(`operator`); a `plan_ended` or `trial_ended` lock is no refusal, the purchase lifts it and ends the trial, unless an invoice of ' +
      'the tier that ended is still open: that is rule `payment_open`, and it must be paid first (`GET /api/billing` lists it); and rule ' +
      `\`not_sold\` for more than ${SELF_SERVICE_ROBOTS_MAX} robots, the included ones counted; and rule \`below_in_use\` (with \`limit\` and \`used\`) ` +
      'for fewer seats or robots than the organization uses, which a lock after a trial or a tier can leave above what is ordered. Apps, ' +
      'app users and app data above the tier\'s limits refuse nothing: they stay, and none can be added until they fit. ' +
      'All of these before Stripe is called. Creates the Stripe Customer once ' +
      '(`metadata.org_id`, `metadata.fleetless_env`, English locale, the owner\'s address as the default email) and a Checkout ' +
      'Session with `ui_mode: embedded_page`, the base item\'s Price and one item per add-on with its quantity, Stripe Tax, the ' +
      'business name and billing address required, the VAT ID optional, and the terms consent with `c4Declaration(\'checkout\', …)` ' +
      'as its text (org, tier, add-ons and cycle; Stripe\'s button reads `Subscribe with obligation to pay`); writes the C.4 ' +
      'acceptance record. Mount the answer with Stripe.js `createEmbeddedCheckoutPage({ fetchClientSecret })`, ' +
      'loaded with `publishable_key`. A retry with the same `operation_key` reuses the idempotency key: a ' +
      'Stripe timeout (`502 payment_provider_unavailable`) creates nothing twice. A synthetic organization answers `403 forbidden`, a ' +
      'support session `403 support_forbidden`. The session states `adaptive_pricing.enabled` by the same rule as ' +
      '`GET /api/billing/adaptive-pricing`; a call through `api.` states `false`.',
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
    method: 'POST', path: '/api/billing/add-ons/preview', section: 'billing',
    summary: 'Previews a change of the add-ons, seats or robots: due today, the next invoice and its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: addOnsPreviewRequest, response: addOnsPreviewResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'More add-ons apply at once and charge the prorated rest of the period (Stripe\'s `invoices.createPreview` with the new quantities ' +
      'and a `proration_date`, `always_invoice`); fewer wait for the period\'s end (`effective: period_end`, no `proration_date`), charge ' +
      'nothing today and credit nothing. More and fewer in one request is rule `one_change_at_a_time`. `409 target_state_conflict` with ' +
      'rule `below_in_use` (with `limit` and `used`) below the seats or robots in use, ' +
      `\`not_sold\` for robots added past ${SELF_SERVICE_ROBOTS_MAX} in the org, the included ones counted (fewer are still ordered), ` +
      '`unchanged` for the current ' +
      'add-ons, `no_subscription` without one, `cancel_scheduled` while the owner\'s ' +
      'cancellation stands, `payment_open` for more add-ons while an invoice of the org is open and must be paid first (fewer are still ordered), ' +
      'and `locked` while the org is locked or an operator\'s contract end is the end in force. A change that ' +
      'waits for its payment refuses nothing: the new change replaces it (Stripe voids the waiting invoice). An end the VAT check set (`vat_unconfirmed`) refuses no add-ons change by itself: the change never lifts or ' +
      'moves it, the amounts run up to it, and `next_invoice` is zero when no invoice comes before it. ' +
      'The display\'s proof binds this preview: send `add_ons`, `proration_date`, the same `operation_key` and `confirmation_proof` to ' +
      '`POST /api/billing/add-ons`. Fewer add-ons are never refused by `plan_purchase_closed`. While another change is scheduled (a move ' +
      'to Core, fewer add-ons or the switch to monthly), an order kept beside an end the VAT check set included, every add-ons change, more as well as fewer, is rule `one_change_at_a_time`: ' +
      'release the scheduled change first (`POST /api/billing/resume`), and order it again afterwards if it is still wanted.' + YEARLY_UNDONE,
  },
  {
    method: 'POST', path: '/api/billing/add-ons', section: 'billing',
    summary: 'Changes the add-ons, as previewed: more at once, for the prorated difference, fewer at the period end.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: addOnsChangeRequest, response: addOnsChangeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'target_state_conflict', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Fewer add-ons are ordered for the period\'s end and answer `scheduled`: nothing is charged or credited, the add-ons stay until ' +
      'then, and `GET /api/billing` shows `add_ons_scheduled`. From the order on, nothing may be added beyond the coming smaller limit: a ' +
      'seat or robot past it is refused `409 plan_limit` (`details.way_out: release_change`, with the coming limit as `max` and its start as `max_from`), and the way out is to release the change (`POST /api/billing/resume`). More add-ons: `subscriptions.update` with the preview\'s `proration_date`, `payment_behavior: pending_if_incomplete` and the `operation_key` ' +
      'as the idempotency key, so two tabs or a double click change nothing twice. `action_required`: the bank wants 3-D Secure; call ' +
      'Stripe.js `handleNextAction` with `client_secret` (loaded with `publishable_key`), or send the owner to `hosted_invoice_url`; ' +
      'nothing is applied until it succeeds, and when it does not the console discards the change (`POST ' +
      '/api/billing/change/discard`). `failed`: nothing changed; the change waits until it is discarded or replaced. `applied`: the webhook moves the org within seconds. An ' +
      'expired or foreign proof, a subscription changed since the preview, or a change Stripe refuses outright, is `409 ' +
      'target_state_conflict` with rule `preview_stale`; otherwise refused as the preview. Allowed during an end the VAT check set while no order stands: ' +
      'Stripe\'s `cancel_at` stays as it is, so the change never lifts or moves that end.' + KEPT_ORDER,
  },
  {
    method: 'POST', path: '/api/billing/robots/request', section: 'billing',
    summary: 'Lets a developer at a limit ask the owners, by mail, once a day.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: false, status: 200,
    params: [], query: null, request: robotsRequestRequest, response: robotsRequestResponse,
    errors: [...DEVELOPER_GUARD, 'support_forbidden', 'validation_error'], transport: 'http',
    notes:
      '`Ask the owners`, at any limit of the tier. The owners get one mail per org and day (`robots-requested`); a second request that day answers ' +
      '`already_sent` and sends nothing, whichever limit it names. A request without a body means robots. It asks; it changes nothing.',
  },
  {
    method: 'POST', path: '/api/billing/plan/preview', section: 'billing',
    summary: 'Previews a change between Core and Team, or of the billing period, with its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: planPreviewRequest, response: planPreviewResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_limit', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Every change of tier or cycle keeps the add-ons as they are: `add_ons` other than the org\'s are a second change, rule ' +
      '`one_change_at_a_time`. Core → Team and monthly → yearly apply at once and charge the prorated difference ' +
      '(`always_invoice`). Team → Core and yearly → monthly wait for the paid period\'s end (`effective: period_end`, no ' +
      '`proration_date`), charge nothing today and credit nothing; `turns_off` counts what ' +
      'the move to Core turns off, also when it is billed yearly from then. A change of add-ons alone is `POST /api/billing/add-ons/preview`. One change per request: Team yearly → Core monthly is one, at the period\'s end; Core yearly → Team ' +
      'monthly is two and is `409 target_state_conflict` with rule `one_change_at_a_time`, as is any change while a cancellation, the switch ' +
      'to monthly, a move to Core or fewer add-ons are scheduled (`POST /api/billing/resume` releases it), while an end the VAT check set stands (`vat_unconfirmed`; a ' +
      'corrected VAT ID lifts it, not a click); a change that waits for its payment is ' +
      'replaced by the new one; `unchanged` for the current plan and cycle; `locked` while the org is locked or an operator\'s contract end is the ' +
      'end in force; `payment_open` for Core → Team and monthly → yearly while an invoice of the org is open and must be paid first; ' +
      '`no_subscription` without one. A move down is never refused by `plan_purchase_closed`. `over_limit` names ' +
      'Core\'s limits the org uses more of, of apps, app users and app data (robots and developers always stay): send `keep` (choose what stays) and preview again; a `keep` that still exceeds one is ' +
      '`409 plan_limit`. `400 validation_error` names a `keep` entry that is not the org\'s (rule `not_found`), an app user of an app ' +
      'not kept (`app_not_kept`), and a `keep` where nothing is to be chosen (`not_needed`).' + YEARLY_UNDONE,
  },
  {
    method: 'POST', path: '/api/billing/plan', section: 'billing',
    summary: 'Changes the tier or the billing period, as previewed.',
    audience: 'developer', auth: 'developer', rateLimited: true, ownerTier: true, status: 200,
    params: [], query: null, request: planChangeConfirmRequest, response: planChangeConfirmResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'validation_error', 'target_state_conflict', 'plan_limit', 'rate_limited', 'plan_purchase_closed', 'legal_acceptance_required', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Swaps the base item\'s Price and, on a change of cycle, the add-on items\' too (`pending_if_incomplete`, the `operation_key` as idempotency key), or ' +
      'orders Team → Core and yearly → monthly for the period\'s end (`scheduled`), with nothing charged or credited. A move to Core revokes deploy tokens and ' +
      'turns off app OIDC and hosted logos through the plan\'s apply path when the webhook lands at the period\'s end; with `keep`, what ' +
      'was not kept is deleted then. The move is stored first as the org\'s `pending_change` (`reason: downgrade`, its `cycle`, `effective_at: null`), ' +
      'also without a `keep`: no date applies it, only the webhook that reports the move to Core. From the order on, what is created is ' +
      'checked against Core\'s limits first, then Team\'s: `409 plan_limit` (`details.way_out: release_change`, with the coming limit as `max` and its start as `max_from`), and the way out is to release the change (`POST /api/billing/resume`). Live video keeps Team\'s limit until Core holds. Answers as `POST /api/billing/add-ons`; `keep_required` when the ' +
      'preview listed `over_limit` and no `keep` came, `preview_stale` for an expired or foreign proof or a subscription changed since ' +
      'the preview, and otherwise refused as the preview, `one_change_at_a_time` included.' + KEPT_ORDER,
  },
  {
    method: 'POST', path: '/api/billing/cancel/preview', section: 'billing',
    summary: 'Previews cancelling Core or Team at the period end: when the org is locked, until when it is kept, and its C.4 display.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: cancelPreviewRequest, response: cancelPreviewResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', ...BILLING_OFF],
    transport: 'http',
    notes:
      'The tier stays until `ends_at`; then the org is locked, nothing is deleted before `kept_until`, and buying a tier lifts the ' +
      'lock. Nothing is chosen and nothing is deleted at the end. Never refused by `plan_purchase_closed`, nor by ' +
      '`legal_acceptance_required`: a cancellation never waits on new Terms. `409 target_state_conflict` ' +
      '(`billingConflictDetails`) with rule `no_subscription` without one, `locked` while the org is locked or an operator recorded the ' +
      'end of its contract (the tier ends with it), and `cancel_scheduled` when the owner already cancelled. Another scheduled change ' +
      'never refuses it: the cancellation takes the place of a switch to monthly, a move to Core or fewer add-ons. A synthetic organization answers ' +
      '`403 forbidden`, a support session `403 support_forbidden`. While only the VAT check set the tier\'s ' +
      'end (`vat_unconfirmed`), the owner may still cancel: that is the owner\'s own cancellation, shown as `cancel_scheduled`, and it ' +
      'stands even if the VAT ID is corrected.',
  },
  {
    method: 'POST', path: '/api/billing/cancel', section: 'billing',
    summary: 'Cancels Core or Team at the end of the current period, as previewed.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: billingCancelRequest, response: billingCancelResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'Sets `cancel_at_period_end` at Stripe and records the C.4 decision. A change that was scheduled falls away first (the cloud ' +
      'releases its subscription schedule, since Stripe refuses `cancel_at_period_end` on a subscription a schedule manages, and drops a ' +
      'stored `keep`): the tier ends at the same instant. It does not come back when the cancellation is released; at the period\'s end Stripe deletes the subscription and ' +
      'the webhook locks the org (`plan_ended`), kept until `kept_until`. Nothing is charged or refunded. The `reason` is ' +
      'idempotency metadata, shown to nobody but Fleetless. An exact replay with the same `operation_key` answers the first result. ' +
      'Refused as the preview; an expired or foreign proof, or a tier changed since the preview, is `409 target_state_conflict` with ' +
      'rule `preview_stale`. While only the VAT check set the end, the cloud records this as the owner\'s cancellation (it keeps which ' +
      'of the two set the end), and the view shows `cancel_scheduled` next to `vat_unconfirmed`.',
  },
  {
    method: 'POST', path: '/api/billing/resume', section: 'billing',
    summary: 'Releases the change scheduled for the period end: a cancellation, the switch to monthly, a move to Core or fewer add-ons.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: billingResumeRequest, response: billingResumeResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'forbidden', 'support_forbidden', 'validation_error', 'target_state_conflict', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'One change of the owner\'s is scheduled at a time, and this releases it. `Keep Team`: withdraws the owner\'s cancellation and ' +
      'sets `cancel_at_period_end: false` at Stripe unless the VAT check\'s end still stands ' +
      '(`released: cancellation`). `Keep yearly`: releases the subscription schedule, so the subscription stays yearly ' +
      '(`released: switch_to_monthly`). A scheduled move to Core (`released: switch_to_core`, which also drops the stored `keep`) and fewer ' +
      'add-ons (`released: add_ons_removal`) are released the same way: the tier and its add-ons continue. A change that a cancellation ' +
      'replaced does not come back when the cancellation is released. No consent sentence: nothing new is ordered. `409 target_state_conflict` with rule ' +
      '`not_scheduled` when neither an order for the period\'s end nor an end of the owner\'s own is there. An order is released also while an ' +
      'end the VAT check set stands (`vat_unconfirmed`), and that end stays: a corrected and verified VAT ID lifts it, not a click. Rule `locked` while an operator\'s contract end is the end in force, and for a cancellation while the org ' +
      'is locked. ' +
      'Releasing the cancellation arms the next end that still stands, the VAT check\'s or an operator\'s contract end, whichever ' +
      'comes first. A synthetic organization answers `403 forbidden`, a support session `403 support_forbidden`. An exact replay with ' +
      'the same `operation_key` answers the first result.',
  },
  {
    method: 'POST', path: '/api/billing/change/discard', section: 'billing',
    summary: 'Discards the change of add-ons, tier or billing period that waits for its payment.',
    audience: 'developer', auth: 'developer', rateLimited: false, ownerTier: true, status: 200,
    params: [], query: null, request: null, response: changeDiscardResponse,
    errors: [...DEVELOPER_GUARD, 'tier_required', 'support_forbidden', 'target_state_conflict', ...BILLING_OFF, ...STRIPE],
    transport: 'http',
    notes:
      'A change counts only when its payment succeeded. An add-ons or tier change whose charge was declined, or whose 3-D Secure ' +
      'confirmation failed or was cancelled, waits at Stripe with an open invoice (`pending_if_incomplete`); the console calls this ' +
      'when the payment step ends without success or its dialog closes while the change waits. The cloud voids that invoice, which ' +
      'discards Stripe\'s pending update: the add-ons, tier and period stay as they were, and nothing is charged or booked. ' +
      '`discarded` when this call voided it, `nothing_waiting` when no change waits (paid, discarded or lapsed meanwhile); a repeat ' +
      'answers `nothing_waiting`. The cloud discards a change still waiting after an hour itself. `409 target_state_conflict` with ' +
      'rule `no_subscription` without one. A support session answers `403 support_forbidden`. Recorded in the audit log ' +
      '(`billing.change_discarded`).',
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
      'never in the console; tier, add-ons and cancellation are off in the portal. It returns to the billing page. A change fires ' +
      '`customer.updated` or `customer.tax_id.*`, and Stripe Tax applies it from the next invoice. Refused only without a Stripe ' +
      'Customer: `409 target_state_conflict` with rule `no_customer` before the first purchase. An org whose tier ended keeps ' +
      'its Customer and opens the portal for its invoices and details, locked too.',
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
