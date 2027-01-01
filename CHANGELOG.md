# Changelog

All notable changes to `@fleetless/contracts` are recorded here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project uses [semantic versioning](https://semver.org/spec/v2.0.0.html) over
the wire shapes. A pull request that changes what a consumer sees adds its
entry under `## [Unreleased]`; the release renames that heading to the
version.

## [Unreleased]

### Changed

- **Breaking: amounts have the website's digits.** `formatEur` writes a
  comma between thousands and a point before the cents, as the website, the
  documentation and the Terms of Service do: `1,068 €`, `117.81 €`,
  `-14.03 €`. Whole euros still have no decimals (`29 €`), and a plain space
  still stands before the sign.
- **Breaking: new consent sentences for the four actions that name an
  amount.** The sentences and button labels of `add_add_ons`,
  `remove_add_ons`, `change_plan` and `change_cycle` write their amounts with
  `formatEur`, so their words changed, and each has a new id in
  `C4_TEXT_IDS`: `C4-2027-01-add-add-ons`, `C4-2027-01-remove-add-ons`,
  `C4-2027-01-change-plan` and `C4-2027-01-change-cycle`. A display with an
  old id or an old sentence does not parse. The checkout and the cancellation
  name no amount, so their sentences and ids stay.

### Added

- `C4_RETIRED_TEXT_IDS` and `C4RetiredTextId` name the four ids of 25.0.0
  that are no longer shown. A record of a consent given under one of them
  keeps that id and its sentence.

## [25.0.0] — 2026-12-23

### Changed

- **Breaking: tiers replace the plans.** `planId` is `core`, `team` or
  `enterprise`, and `paidPlanId` is `core` or `team`. Basic, Plus and Pro are gone. Field and schema names keep the word `plan`
  (`plan`, `required_plan`, `PLANS`); their values are tiers now.
  - `PLANS` gives each tier its limits, features, support and base fee.
    `planPrices` is `eur_month` and `eur_year`, in cents, per organization
    instead of per robot: Core costs 99 € a month, or 89 € a month billed
    yearly; Team costs 209 €, or 189 €. Enterprise is sold by contract, so its
    `prices` and every limit but asset storage are `null`.
  - Core and Team both include 5 robots and 3 developer seats. They differ in
    features and in the other limits.
  - Core has every feature but `app_oidc`, `hosted_logo` and `deploy_tokens`,
    so `app_mcp`, `require_two_factor` and `audit_export` now come with it.
    `requiredPlanFor` names Team for those three and Core for the rest.
    `planSupport` is `community`, `email` or `contract`; Core and Team have
    `email`.
  - Core and Team take the same two add-ons, listed in `ADD_ONS` by their
    `addOnId`: `robots` (22 € a month for each robot, or 20 € billed yearly)
    and `seats` (33 € a month for each developer seat, or 30 €). A request
    names them as `add_ons: { seats, robots }`. `planCatalogueEntry.add_ons`
    lists the ones a tier takes. `addOnQuantities`, `addOnsAllowed`,
    `planLimitsFor(plan, addOns)` and `periodNetCents` work with them. The
    trial and Enterprise take none.
  - An organization on Core or Team has at most 50 robots, the included ones
    counted: `SELF_SERVICE_ROBOTS_MAX`, and `withinSelfService(plan, addOns)`
    checks an order against it. Developer seats have no such number. An order
    past it parses, and the cloud refuses it with rule `not_sold`.
  - `SELF_HOSTED`: Core is free and needs no licence, Team needs a licence
    and is billed yearly (100 € a month), Enterprise goes by contract.
  - A new organization starts on a trial of `TRIAL_DAYS` (30) days with
    Core's limits and features (`TRIAL_PLAN`). `orgPlan.trial` is
    `{ ends_at, ended }` or `null`.
- **Breaking: a subscription is a base item and add-on items.**
  `subscriptionItem` is either `{ kind: 'base', plan, quantity: 1 }` or
  `{ kind: 'add_on', add_on, quantity }`; `subscriptionItemsOf` lists them in
  order. A preview line names its `item` instead of `plan` and `robots`.
  `billingView` lists `items` with their net price per period, `add_ons` and
  `yearly_saving_net_cents`, and drops `robots_paid` and
  `price_per_robot_cents`. `orgPlan`, `limitsResponse` and `billingInvoice`
  carry `add_ons` where they had `robots_paid` or `robots`.
- **Breaking:** the checkout session, the tier preview and the tier change
  take `add_ons` (`checkoutSessionRequest` drops `robots`), and the preview
  answers `add_ons` and `current_add_ons` instead of `robots`. A change of tier
  or cycle keeps the add-ons, up and down: a preview whose `add_ons` are not
  `current_add_ons` does not parse. `turns_off` is
  set for Team to Core only, and `planTurnsOff` drops `require_two_factor`
  and `audit_export`, which Core keeps, and counts in `app_user_invitations`
  the open app user invitations that the move withdraws.
- **Breaking: a change of tier deletes no robot and removes no developer.**
  `planChangeKeep` is `{ apps, app_users }`, and `over_limit` lists only
  `apps`, `app_users` and `collection_bytes`. The rule `owner` of a `keep` is
  gone.
- **Breaking:** `POST /api/billing/robots/preview` and `POST /api/billing/robots`
  are now `POST /api/billing/add-ons/preview` and `POST /api/billing/add-ons`,
  with `addOnsPreviewRequest`, `addOnsPreviewResponse`, `addOnsChangeRequest`
  and `addOnsChangeResponse`. One request either adds or removes; both at once
  is rule `one_change_at_a_time`, and robots past the 50 of self-service are
  rule `not_sold`.
  `below_in_use` (with `limit` and `used`) replaces `below_robots_in_use` (with
  `robots_in_use`). `POST /api/billing/checkout/session` answers it too, for
  fewer seats or robots than the organization uses, for example after a lock.
- **Breaking: a cancellation ends the tier and locks the organization** at the
  end of the period. Nothing is chosen and nothing is deleted then. The cancel
  requests lose `keep`, and `cancelPreviewResponse` loses `basic_limits`,
  `over_limit` and `turns_off`. Both answers name `kept_until`.
- **Breaking: the lock says how long the organization is kept.** `orgLock`
  and `orgLockedDetails` carry `reason`, `since` and `kept_until`.
  `kept_until` is an exclusive instant: the last day kept is the calendar day
  of the instant just before it, in Europe/Berlin. After a tier or a trial
  ended, that is the 30th day after the day of the lock. It is `null` only for the
  reason `operator`, a lock Fleetless set, which replaces `migration`. The new
  reason `trial_ended` locks an organization whose trial ended without a tier.
  The billing banners that end in a lock carry `kept_until` too, and a new
  banner, `locked_trial_ended`, names the trial's end. `locked_plan_ended`
  drops `over_limit`, and `vat_unconfirmed` drops `then`. Everything is kept
  at least until `kept_until`; after it a person may delete the organization,
  and nothing deletes it on its own.
- **Breaking: a renewal that is not paid makes the organization overdue.**
  `orgPlan.overdue` is `null`, or it names the open invoice
  (`invoice_number`, `amount_cents`, and `hosted_invoice_url`, which is `null`
  for everyone but owners), `since` (when the period fell due), whether the
  amount `locks` (only a tier's period fee does), the exclusive instants
  `console_lock_at` (day 10) and `lock_at` (day 30), and the `stage` by the
  server's clock: `overdue`, `console_locked` or `locked`. Days are calendar
  days in Europe/Berlin, and the server works both instants out.
  - The lock reason `payment` is now `overdue`, the lock of day 30. Its
    `kept_until` is its `since`; for every other reason `kept_until` lies
    after `since`. `billing_status` keeps Stripe's `past_due` and `unpaid`,
    and `unpaid` no longer needs a lock.
  - New refusal: `403 org_console_locked`, with `orgConsoleLockedDetails`
    (`since`, `lock_at`, `hosted_invoice_url`). From day 10 it answers the
    team's console routes, a member's MCP sign-in and the organization's
    deploy tokens.
  - New conflict rule `payment_open`: an invoice of this organization is open
    and must be paid first. It refuses a checkout and every change that
    charges at once: more add-ons, Core to Team and monthly to yearly. A
    cancellation and a smaller order are still accepted.
  - New conflict rule `payment_in_progress`: a switch to yearly while the
    payment of the running month is not in yet (a draft invoice, or a debit on
    its way). There is nothing to pay; the switch passes once the payment is in.
  - The banners `past_due` and `locked` of the billing view are gone.
    `orgPlan.overdue` holds the stages, and the new `billingView.open_invoice`
    what is owed: net, VAT, total, rate and the page to pay it, also after the
    tier ended.
  - The billing fixtures `pastDue`, `pastDueDeveloper` and `locked` are gone.
    The view has `overdue`, `overdueDeveloper` and `planEndedOwed`, and the
    organization's plan `overdue`, `overdueConsoleLocked`, `overdueLocked` and
    `overdueWithoutStages`.
- **Breaking:** `limitWayOut` is `tier`, `add_on`, `enterprise` or
  `extension`; `add_robot` and `upgrade_pro` are gone. The seats and robots of
  Core and Team point to an add-on, Core's other limits and every limit of the
  trial to a tier, Team's other limits and the 50th robot to Enterprise.
  `limitWayOutFor` takes the tier, the limit and a `LimitSituation`: whether
  the organization is on the `trial`, and its limit now (`max`).
  - A fifth value, `release_change`, comes first while a change is scheduled:
    for every limit the change lowers but live video, and where the tier or
    add-on is refused until the change is released. For a scheduled
    cancellation it means taking the cancellation back. `limitWayOutFor` takes what the change does
    to the limit (`lowers` or `keeps`) as `scheduled`.
  - `planLimitDetails` gains the optional `max_from`. It is set where `max` is
    the coming limit of a scheduled change, and says from when it holds.
- **Breaking:** `PATCH /api/admin/orgs/:id/plan` takes Enterprise's limits as
  `overrides` on every key; Core and Team take only the asset storage
  override. `robots` is gone from the request.
- **Breaking:** the C.4 actions `add_add_ons` and `remove_add_ons` replace
  `add_robots` and `remove_robots`, `keep_basic` is gone, and `c4Values` and
  `c4CheckoutValues` name `add_ons` (and `current_add_ons`) instead of
  `robots`. `c4Values.cycle` is never `null`. The text ids are `C4-1494-*`.
- **Breaking: new consent sentences.** `c4Declaration` writes the new
  sentences and button labels for every action. `c4Values` has a new required
  field, `over_limit`: on a move from Team to Core it says whether the
  organization is above Core's limits, and then the sentence says what is
  deleted and when. `c4Declaration` refuses an amount due now for a change
  that waits for the period's end.
  A move from Team to Core orders Core with the add-ons the organization has.
  `c4Declaration` refuses a change of tier or cycle that changes the add-ons.
  `orderPhrase(plan, addOns)` is the order as the sentences word it
  (`Team with 2 more developer seats and 3 more robots`), for anything else
  that names the same order.
- **Breaking: a smaller order takes effect at the period's end.** Removing
  robots and moving to the smaller plan applied at once, with a credit.
  Removing add-ons and moving from Team to Core now wait, like the switch from
  yearly to monthly. Nothing is charged today or credited, and what is paid
  for stays until then.
  - `addOnsPreviewResponse` gains `effective` and `effective_at`, and its
    `proration_date` is `null` for fewer add-ons, as it is in
    `addOnsChangeRequest`. `addOnsChangeResponse` can answer `scheduled`.
  - `planPreviewResponse` is `effective: 'period_end'` for Team to Core too,
    with `proration_date: null`.
  - `scheduledChange` gains `switch_to_core` and `add_ons_removal`, so
    `POST /api/billing/resume` releases both. The billing view shows them with
    the banners `plan_scheduled` and `add_ons_scheduled`. `plan_scheduled`
    and `pendingPlanChange` have a `cycle`, how Core is billed from then.
  - The day a sentence names is the day the change takes effect, in
    Europe/Berlin: previews of these changes and of a cancellation that name
    another day no longer parse.
  - A billing view refuses a scheduled banner without a subscription, with a
    `from` that is not the period's end, with add-ons that are not fewer than
    now, or a switch to monthly on a monthly subscription. Only next to
    `vat_unconfirmed` is `from` not checked.
  - Team yearly to Core monthly is one change, at the end of the paid year.
    Core yearly to Team monthly is two, and `one_change_at_a_time` refuses it.
  - While one change is scheduled, every other answers
    `one_change_at_a_time`. That now holds for adding add-ons during the
    switch to monthly too: release the switch, add them, and order it again.
  - The route notes say that the limits after the change already apply to what
    is added between the order and the period's end (live video keeps Team's
    limit until Core holds), and that an end the VAT check set does not lose an
    order. `POST /api/billing/resume` releases an order beside such an end too.
    An order that is no longer smaller, because a change paid by debit was
    taken back, falls away with that change.
  - When the paid period is over before the end the VAT check set, the smaller
    order starts with the next period, and the tier runs on it until that end.
  - After the debit for a switch to yearly fails or is returned, nothing that
    charges at once is accepted before the old billing date. The answer is
    `one_change_at_a_time`, and the new `open_from` in `billingConflictDetails`
    carries that date. A change for the period's end and a cancellation are
    accepted. The fixture is `billingFixtures.refusals.openFrom`.
- **A cancellation is always accepted while another change is scheduled.** It
  takes the place of that change, where it used to answer
  `one_change_at_a_time` during a switch to monthly. The replaced change does
  not come back when the cancellation is released.
- New billing banner `change_taken_back`. A change paid by SEPA debit applies
  when the debit is submitted, and is taken back when the debit fails or is
  returned. The banner carries `reason` (`debit_failed` or `debit_returned`),
  `amount_cents` and `changed_at`; what runs again is in the view itself. The
  fixture is `billingFixtures.view.changeTakenBack`.
- **Breaking:** the `plan` of a price offer (`legalOfferSummary` of kind
  `price`, and the display and decision snapshot built from it) is a tier one
  can buy, `core` or `team`; it was `plus` or `pro`. An offer stored with one
  of the old names still parses, and no new offer carries one.
- The route notes no longer name Basic, Plus or Pro. Every organization, on
  the trial or on a tier, gets Terms notices, and every Terms offer uses its
  published deadline. The app sign-in, OIDC provider and logo notes say
  "below Team" where they said "below Pro".
- **Breaking: the fixtures moved to `@fleetless/contracts/fixtures`.**
  `billingFixtures`, `BILLING_FIXTURE_CASES`, `fixtureDisplay`,
  `capabilitiesFixtures`, `licenceFixtures` and `CAPABILITIES_FIXTURE_CASES`
  are no longer exported from the package root, and the billing fixtures
  follow the tiers.
- **Breaking:** new required fields. `billingView` has `add_ons_in_use` (the
  seats and robots in use beyond the included ones, open invitations counted)
  and `first_purchase` (the smallest tier that holds what is in use, `null`
  where none can be bought). `billingInvoice` has `payment_state`
  (`processing`, `overdue` or `null`) and `overdue_from`. `trial` has
  `days_left` in the organization's plan and in its capabilities.
- `planMonthNetCents` and `addOnMonthNetCents` give the net price per month of
  a tier and of an add-on, for monthly and yearly billing.
- `POST /api/billing/robots/request` takes a `limit` (`robots`, `seats`, `apps`
  or `app_users`). Without one it means robots, as before.
- The route texts and field descriptions say "access level" where they mean
  Owner or developer, since a tier is now what an organization buys. The field
  `tier`, the code `tier_required` and the path `/api/org/users/:id/tier` keep
  their names.

### Removed

- **Breaking: the move to Basic.** Gone are `POST /api/org/plan/change/prepare`,
  `PUT` and `DELETE /api/org/plan/change`, `GET /api/org/plan/change/decisions`,
  their shapes (`planChangePrepareRequest`, `planChangePrepareResponse`,
  `planChangeRequest`, `planChangeDecisionLookupQuery`,
  `planChangeDecisionStatusResponse`), `orgPlan.switch`, and the rules
  `not_locked` and `downgrade_scheduled`. `pendingPlanChange.reason` is
  `downgrade` only.
- **Breaking:** `POST /console/support/renew/fail`, with
  `supportRenewFailRequest` and `supportRenewFailRefusal`.
- **Breaking:** the code `robots_above_plan_max` with
  `robotsAbovePlanMaxDetails`, and `PLAN_ROBOTS_MAX`, `planRobots`,
  `yearlyEurCents` and `pricesFromEurMonth`.
- **Older clients**: a client before 25.0.0 refuses every answer and refusal
  that names Core or Team, and 25.0.0 refuses one that names Basic, Plus or
  Pro. Move the cloud and the console to 25.0.0 together.

## [24.4.1] — 2026-12-19

### Changed

- Schema descriptions and route notes no longer cite issues that readers of
  this repository cannot open. Nothing on the wire changes.
- The header of `src/app-mail-html.ts` names the script that prints the
  defaults, not a branch and pull request elsewhere. The HTML is the same, and
  `scripts/write-app-mail-html.ts` takes no arguments now.
- The descriptions of a change's `action_required` and `failed` results say
  that the console discards the change without naming the route it uses, so
  a bundle that holds the result schemas carries no route path. Nothing on
  the wire changes.

## [24.4.0] — 2026-12-18

### Added

- The instance: a server started with `INSTANCE_MODE=single_org` serves one
  organization. `INSTANCE_MODES` and `instanceMode` name the two modes.
  `INSTANCE_ROUTES` lists the five routes only an instance answers, apart
  from `ROUTES`: the instance read (`instanceResponse`), opening and closing
  registration (`putInstanceRegistrationRequest`), and the list, approval
  and rejection of registration requests (`registrationRequest`,
  `registrationRequestListResponse`, `approveRegistrationRequestRequest`,
  `approveRegistrationRequestResponse`). At most
  `REGISTRATION_REQUESTS_MAX_PENDING`, 50, wait at once. `isInstancePath`
  goes by whole path segments: `/api/instance/registration` is an instance
  path, `/api/instances` is not. `instanceUsage` holds the installation's six
  counts (`instanceCounters`) as sampled, or `unavailable` when counting
  failed; a failed count is never sent as zero. These are the shapes servers
  already answer, so nothing on the wire changes.

### Changed

- `package.json` sets `"sideEffects": false`, so a bundler leaves out what a
  consumer does not import. Until now the billing fixtures
  (`billingFixtures`) went into every bundle that imported anything from the
  package.

## [24.3.1] — 2026-12-18

### Fixed

- **The notes of both collection imports no longer name
  `423 instance_read_only`.** `POST /api/apps/:id/collections/:c/import`
  and `POST /api/client/collections/:c/import` said a single-organization
  instance whose licence had lapsed answers the import with it. Neither
  route answers it, and neither lists it among its errors. Description only;
  no shape changed.

## [24.3.0] — 2026-12-18

### Added

- **Telemetry**. A self-hosted installation sends one report a day unless
  `FLEETLESS_TELEMETRY=off` is set.
  - `telemetryReport` is that report: the instance id, the day it is for, the
    release, the edition and whether each of its modules is on, the first
    start, the license (state, tier, seats, robots, last day), counts of the
    whole installation, the organization's name, the owner's and the sender's
    mail domain, the host names the installation publishes, the environment,
    and every other setting by name with only `set` or `not set`. Unknown
    fields are refused. The release is a version number such as `24.3.0`
    (`telemetryRelease`), or `null`. A count of things is at most
    `TELEMETRY_COUNT_MAX`, 1,000,000; minutes and bytes are not counts and
    have no such bound.
    The organization's name and the domains are sent as they are, and each
    can name a company or a person.
  - `TELEMETRY_INTAKE_PATH` and `TELEMETRY_DEFAULT_HOST` say where it goes.
  - `GET /api/installation/telemetry`, a route of the Installation area for
    `admin`, answers `installationTelemetryResponse`: on or off, the host,
    the last report that went out exactly as it was sent, and the last try
    when it did not go out (`telemetryFailure`). Our cloud has no such route.
  - `POST /api/telemetry/reports`, the intake on the telemetry host, is in
    `ROUTES` under the new section `telemetry`: anonymous and rate limited,
    it takes a `telemetryReport`.
  - `telemetryIntakeResponse` is the intake's answer: `stored`, `false` when
    a report for that installation and day was already kept, and `day`. A
    day more than one UTC day from the intake's today is refused with
    `422 telemetry_day_out_of_range`, whose `details`
    (`telemetryDayOutOfRangeDetails`) name the rule, the day sent and today.
  - The deletion journal has the kind `telemetry.retention`, which deletes an
    installation's reports once the intake keeps them no longer. Its scope is
    `telemetry`, and its member `telemetry_installation` names the
    installation by its instance id in lower case.
  - The deletion journal has the kind `telemetry_sent.retention`, which
    deletes the copies an installation keeps of the reports it sent, 90 days
    after their day. Its scope is `telemetry_sent`, and its member
    `telemetry_sent_report` names a kept report by its day.

### Changed

- `orgQuotas`: the six `max_*` fields may be `null`. A self-hosted
  installation has none of our cloud's ceilings and answers `null` for each
  of them, as it does for `collection_bytes`.

## [24.2.0] — 2026-12-18

### Added

- **The License page**: the page of the
  Installation area where an `admin` of a self-hosted installation sees what
  it is licensed for and uploads a licence file. `LICENCE_ROUTES` lists its
  two routes, apart from `ROUTES` and `INSTALLATION_ROUTES`; our cloud has
  neither.
  - `GET /api/installation/license` answers `licenceAreaResponse`: the
    installation (`instance_id`, edition, release, first start), its licence
    with the seat and robot meters while it is valid, and the licence's files
    as `licenceFileView`.
  - `POST /api/installation/license/files` takes `uploadLicenceRequest`, the
    file's text, and answers `uploadLicenceResponse`, `201` for a new file and
    `200` for one the installation held already. A refused file answers
    `422 license_refused` (`licenceRefusedError`), with the reason in
    `licenceRefusedDetails` as before. `license_refused` joins `ERROR_CODES`.
  - A request over `LICENCE_UPLOAD_MAX_BYTES`, one MiB, answers `413` before
    the file is read, so a client checks a file's size before it sends it.
  - `instanceId` is the installation's id, in lower case.
- **The setup of a self-hosted installation**: `SETUP_ROUTES` lists the pages
  of the sign-in portal that found the installation's organization, and
  `LICENSE_CONDITIONS_PATH` the page with the licence text the image carries,
  which opens before setup is done, as the setup's own pages do. `LICENSE_TEXT_TITLES`
  holds the English titles of both texts. `setup_required` and
  `setup_expired` join `ERROR_CODES`.
- **`mail_not_configured`** joins `ERROR_CODES` (`MAIL_ERROR_CODES`): `409`
  for an invitation to the team or to an app where the installation has no
  mail server. The capabilities' `mail` says so beforehand.
- **`formatInstantDay(instant, role)`** and **`berlinDayOf(instant, role)`**,
  beside `formatBillingDate`: the day a message names for an instant, read in
  Europe/Berlin whatever the time zone of the server or the browser. An end is
  exclusive and names the day of the instant just before it, a start the day
  of the instant itself. `2028-01-14T23:00:00Z` is "Jan 14, 2028" as an end and
  "Jan 15, 2028" as a start.

## [24.1.0] — 2026-12-18

### Added

- **The Installation area**: the part of the console
  that belongs to the installation and opens only with a passkey. Its routes
  take a session of their own, `Authorization: Bearer flis_…`, and are listed
  in `INSTALLATION_ROUTES`, apart from `ROUTES`.
  - The session: `installationSessionOptionsResponse` and
    `openInstallationSessionRequest` open it from the console's session and a
    passkey, and `openInstallationSessionResponse` carries its secret once.
    `installationSession` says whose it is, its roles and when each of its
    limits runs out: 12 hours, 30 minutes without use, and a proof for a
    change that is at most 10 minutes old (`installationProofOptionsResponse`,
    `installationProofRequest`).
  - The administrators: `installationAdministratorsResponse` lists who holds
    which role, how and by whom it was granted, whether they have a passkey
    and when they last used the area. `addInstallationAdministratorRequest`
    grants `admin` by address.
  - `GET /api/installation/accounts` answers `installationAccountsResponse`,
    the accounts a role can be granted to, each with `has_passkey`. Where
    roles are granted from the host only, the route does not exist.
  - `installationModulesResponse` lists the modules with their scope and
    state, and says what the installation runs as: `edition`, the `tier` of
    the licence in effect, and `license` with `ends_at` and `test`, or `null`.
  - Five codes in `ERROR_CODES`: `passkey_required`, `proof_required`,
    `last_admin`, `passkey_assertion_required` and `passkey_reset_required`.
    `last_admin` also answers `DELETE /api/org/users/:id` and a plan change
    that would remove the last `admin`.
  - An account that holds a role and has a passkey adds or removes a passkey
    only after signing with one it has: `passkeyAssertionRequired` carries the
    challenge, and `passkeyEnrolmentProof` is the answer.

## [24.0.0] — 2026-12-17

### Added

- **`GET /api/org/capabilities`**: what the caller's
  organization can do on this installation. Every signed-in member reads it,
  and it answers `orgCapabilities`:
  - `edition` is `community`, `licensed` or `cloud`. `tier` (`id` and `name`)
    and `trial` (`ends_at` and `ended`) are `null` where there is none.
  - `modules` names what the installation holds and whether each one is on.
  - `features` lists every feature the installation can have. One that is off
    says why: `tier` in the cloud, `licence_missing` or `licence_ended` on a
    self-hosted installation.
  - `limits` has `used` and `max` for the six meters of `GET /api/limits`, under
    the same names: `seats`, `robots`, `apps`, `app_users`,
    `live_video_ms_per_month` and `collection_bytes`. A `max` of `null` means no
    limit. Under a licence, `base` and `extension` add up to the `max` of seats
    and robots. Open invitations take a seat, and `seats.open_invitations`
    counts them.
  - `licence` (`ends_at`, and `test` for one issued for testing) stays after
    the licence has ended. `mail` says whether a mail server is set, and
    `installation_entry` whether the organization menu offers the caller the
    Installation area.
  - Ignore a module, a feature or a field you do not know, and show a tier by
    its `name`. A new `edition` or a new
    `reason` is a breaking change.
- **The licence file of a self-hosted installation**: `licenceFileText` is the
  signed text, `licenceFileHeader` its header (Ed25519 and a key id), and
  `licenceClaims` what it says. A base gives a tier, seats and robots from
  `starts_at` to `ends_at`. An extension adds seats or robots to the base in
  its `base_id` and ends with it. A file with an unknown field is refused. No
  route takes a licence file yet.
- **Which day an end names**: `ends_at` is exclusive, in the licence file and in
  the capabilities. The last valid day is the calendar day of the instant just
  before it, in Europe/Berlin. A start names the day of `starts_at` there.
- `licenceRefusedDetails`: the seven reasons a licence file is refused, each
  with the ids or dates a message needs.
- Fixtures: `capabilitiesFixtures` with an answer per edition and state,
  `licenceFixtures`, and `CAPABILITIES_FIXTURE_CASES`, which pairs each with
  its schema.

### Changed

- **Breaking: a refusal no longer needs a plan**, because a licence can set a
  limit too. In `planLimitDetails` and `assetPlanLimitDetails`, `plan` and
  `lifted_by.plan` are optional; in `planRequiredDetails`, `plan` and
  `required_plan` are. The codes `plan_limit` and `plan_required` stay, and so
  do `limit`, `used`, `max` and `feature`.
- **Breaking:** `limitWayOut` has a fourth value, `extension`: ask for an
  extension of the licence. `GET /api/limits` uses the same values for its
  meters.
- `planRequiredDetails.way_out`, optional: `tier` or `licence`, what switches
  the feature on.
- **Older clients**: 24.0.0 reads every refusal a server on 21.0.0 or later
  sends. A client before 24.0.0 refuses `extension` and a refusal without the
  plans. One meter with `extension` makes it refuse the whole answer of
  `GET /api/limits`. In `plan_required`, its zod schema drops `way_out` and its
  JSON Schema refuses it. Move a client to 24.0.0 before it talks to a
  self-hosted installation with a licence. A server sends `extension`, a
  refusal without the plans, or `way_out` in `plan_required` only once the
  console it serves is on 24.0.0.

### Removed

- **Breaking: Fleetless Academic**, which never opened. Gone are the seven
  routes under `/api/org/academic` with their requests and answers,
  `orgPlan.academic`, the `locked_academic_ended` banner, the rule
  `academic_active`, the codes `academic_code_invalid` and `academic_closed`,
  the acceptance context `academic`, three fixtures, and the journal kind
  `academic.retention` with its three tables. `userAddress` stays.
  - A client on 22.5.0 or 23.0.0 refuses an `orgPlan` without `academic`.
    22.4.0 never had the field and reads it.

## [23.0.0] — 2026-12-16

### Removed

- **Breaking:** `usdCentsFromEurCents`, which converted euro prices to dollars
  for the price list before 7.0.0. 7.0.0 removed the
  dollar prices, and nothing has called it since. No wire shape, route or
  artifact changes. `planCurrency` keeps `usd`, because recorded amounts still
  carry it.

## [22.5.0] — 2026-12-15

### Added

- **Fleetless Academic**: Pro's features with
  `ACADEMIC_ROBOTS` (3) robots, free of charge, for 12 months, for an
  organization on Basic whose owner signs in with the address of a research
  institution. Seven routes, owner tier but for the read, each write refused
  to a support session:
  - `GET /api/org/academic` answers `academicView`: `closed`, `apply` (with
    the recorded institution the address matches, or `null`), `pending`,
    `active`, `ended_locked` (with `may_apply`) or `unavailable` with its
    reason.
  - `POST /api/org/academic/code` mails a six-digit code to the owner's own
    address, for `apply` or `extend`, and answers `academicCodeResponse`
    (where it went, when it expires, when another may be sent).
  - `POST /api/org/academic/application` spends it: a recorded institution
    activates Academic at once, any other waits with `institution_text` (at
    most `ACADEMIC_INSTITUTION_TEXT_MAX`, 200 characters, no control
    characters and no U+2028 or U+2029, the plain-text rule the shown names
    follow too; the published pattern names the control characters as
    ranges, not `\p{Cc}`, for engines that are not Unicode-aware) and
    `website` (`academicWebsite`: `https://`, a domain host, no credentials;
    the JSON Schema says so too).
  - `POST /api/org/academic/extend` adds 12 months, from
    `ACADEMIC_ACTION_DAYS` (30) days before the end.
  - `POST /api/org/academic/end` ends it at once and moves the organization
    to Basic; over Basic's limits it needs `keep`.
  - `PUT` and `DELETE /api/org/academic/choice` store and withdraw what
    stays on Basic after the end date.
  - For the extension, `404 not_found` while Academic does not run, and
    `403 forbidden` for an owner other than the account that activated it.
  - `academicView`'s `active.may_extend` means the account that activated
    Academic, still an owner; the window is `actions_from`, which a consumer
    checks itself.
- The Academic views' address (`academicView`, `academicCodeResponse.sent_to`)
  takes the shape sign-up accepts (no whitespace, one `@`, a dot in the
  domain, at most 320 characters), not `z.email()`'s ASCII-only one, so an
  owner such as `jörg@lab.example` or `ina@uni-köln.de` parses.
- `orgPlan.academic`, required: `{ starts_on, ends_on }` while Academic runs
  (Pro, no subscription), else `null`. A consumer that builds an `orgPlan` by
  hand adds the field.
- `academicConflictDetails` with the rules `academic_not_basic`,
  `academic_address_taken`, `academic_address_unusable`, `academic_active`,
  `academic_pending`, `academic_domain_mismatch`, `academic_too_early` (with
  `from`) and `keep_required`; `academic_active` also joins
  `billingConflictRule`. The code step answers `academic_address_unusable`
  for an address Academic cannot use: an RFC 5322 special anywhere in it, a
  domain that is not a hostname of letters, digits, hyphens and dots in
  punycode, or more than 254 characters.
- Two codes: `422 academic_code_invalid` (wrong, expired or spent code) and
  `403 academic_closed` (the programme is not open yet).
- The billing banner `locked_academic_ended`: Academic ended on its end date
  over Basic's limits, and the organization is locked.
- `academic` among the legal acceptance contexts: the Fleetless Academic
  Conditions, accepted with an application's code, without a DPA.
- Fixtures `orgPlan.academic`, `orgPlan.academicLocked` and
  `view.academicLocked`.
- **`academic.retention`, a deletion journal kind** (journalled as
  `cloud.retention.academic.v1`): the cloud's Academic retention sweep
  journals each batch per organization, as `app_user_token.expire` does. Its
  manifest names `uuid_row` members of the new table values
  `academic_grants`, `academic_applications` and `academic_codes`.

### Changed

- **Plan writers refuse while Academic runs**: the checkout session, the
  plan and robots previews and changes, cancel and its preview, resume, the
  change discard, the move to Basic and its withdrawal, and
  `PATCH /api/admin/orgs/:id/plan` answer `409 target_state_conflict` with
  rule `academic_active`.
- `fleetlessUser.email` (`authMeResponse`, the team routes) takes the shape
  sign-up accepts, as the Academic address does: no whitespace, one `@`, a
  dot in the domain, at most 320 characters. An owner such as
  `jörg@lab.example` parses; `z.email()` was ASCII-only.
- `userAddress`, exported: that shape, for a consumer that checks an address
  as the cloud's sign-up does.
- **Older consumers**: an older consumer refuses a billing view with
  `locked_academic_ended`, an acceptance list with an `academic` row and a
  billing refusal with `academic_active`. These come only from Academic
  organizations, so move every consumer's pin before the programme opens.

## [22.4.0] — 2026-12-15

### Added

- **`result_omitted.reason: 'not_kept'`**: the
  bridge restarted after the goal ended, and the action server no longer had
  its result. The bridge reports the end it stored (`succeeded`, `cancelled`,
  or `failed` with `action_failed`) beside a `null` result. `resultOmitted` is
  now a union on `reason`: `too_large` keeps `bytes` and `limit_bytes`,
  `not_kept` carries neither. A receiver on 22.3.0 or older refuses a frame
  with `not_kept`.

## [22.3.0] — 2026-12-11

### Added

- **`GET /api/billing/adaptive-pricing`**: whether
  the owner's purchase now may offer Stripe's Adaptive Pricing. Owner tier;
  answers `adaptivePricingResponse` (`{ adaptive_pricing: boolean }`), `true`
  only while the cloud's switch is on and the console's own server names a
  buyer country outside the EU and the EEA.
- **`BUYER_COUNTRY_HEADER`**:
  `fleetless-buyer-country`, the buyer's country that only the console's
  server sends, from Cloudflare's `CF-IPCountry`. The cloud ignores it on a
  request that carries `X-Forwarded-Host`, so a call through `api.` offers no
  Adaptive Pricing.
- **`payload_too_large`**: `413`, answered by the
  console's own server on the checkout it forwards to the cloud, for a body
  above 16 KiB, before the cloud is called.
- **`cloud_unreachable`**: `502`, answered by the
  console's own server on both routes it forwards to the cloud, when the cloud
  did not answer within 15 s.

### Changed

- **`POST /api/billing/checkout/session`**: the
  session states `adaptive_pricing.enabled` by the same rule as
  `GET /api/billing/adaptive-pricing`.

## [22.2.0] — 2026-12-09

### Added

- **`POST /api/billing/change/discard`**: a change
  of robots, plan or billing period counts only when its payment succeeded.
  When the charge is declined, or 3-D Secure fails or is cancelled, the
  console discards the waiting change; the cloud voids its open invoice at
  Stripe, which discards Stripe's pending update. Owner tier; answers
  `changeDiscardResponse` (`discarded` or `nothing_waiting`).
- **`billingView.waiting_change_invoice`**: the
  open invoice of a change that waits for its payment, or `null` when none
  waits. An applied change whose SEPA debit still runs is an ordinary open
  invoice and not this. Fixtures `view.changeWaiting` and
  `view.sepaChangeSettling`.

### Changed

- **A waiting change no longer refuses the next one**:
  the robots and plan previews and changes drop
  `one_change_at_a_time` for a change that waits for its payment; the new
  change replaces it. The rule stays for its other cases.

## [22.1.0] — 2026-12-06

### Added

- **`app_user_token.expire`, a deletion journal kind**:
  the cloud's sweep of expired app-user tokens (invitations, verifications,
  resets, sign-in codes, two-factor challenges and the password-failure
  ledger) journals each batch per organization, as `oidc_interaction.expire`
  does. Its manifest names `uuid_row` members of the new table value
  `app_user_tokens`.
- **`developer_login_code.expire`, a deletion journal kind**:
  the cloud's sweep of expired console and MCP
  sign-in codes journals each batch, as `console_code.expire` does, in the
  `console_oauth` scope with no organization. Its manifest names `uuid_row`
  members of the new table value `developer_login_codes`.

### Changed

- **Limits on eight more routes**. `POST /mcp`
  and `POST /mcp/:appIdentifier`, the three OAuth authorize routes, the three
  OAuth token routes and the `/realtime` and `/bridge` upgrades now say
  `rateLimited: true`, name `rate_limited` among their errors, and state the
  limit and the answer in their notes. The MCP endpoints count per
  unexpired credential the cloud signed; without one, an expired token
  included, a request counts per network at an app's endpoint and not at all
  at the central one. The token routes and `POST /console/support/token`
  count per presented code, refresh token or grant, whatever the network (a
  request naming none, per network), and answer the limit in the `apiError`
  envelope, as `register` already did. On `/bridge` a frame past its type's budget is read later, not
  dropped, and a frame of a type the cloud does not know is ignored on a
  budget of its own.
- **`POST /api/client/login`'s note**: ten wrong
  passwords in an hour, or thirty in a day, pause an account's password
  sign-in; the answer stays `401 invalid_credentials`, for the right password
  too, until the window empties or a reset or password change ends it. Every
  attempt on an app runs the same database statements, whatever the address.
  An address with no account has a budget of its own, kept under a keyed hash
  of the address, so each count reads only its own address's or account's
  attempts.
- **`rate_limited` says when in the header too**:
  where its details carry `retry_after_ms`, a `Retry-After` header carries
  the same wait in whole seconds, rounded up.
- **`GET /healthz`'s note**: the body names the
  database only among the dependencies, and an Enterprise instance leaves out
  the release (`environment`, `version`, `commit`); the probes run at most
  once every 5 seconds.

## [22.0.0] — 2026-12-04

### Added

- **`isoDateTime()`**. The UTC timestamp schema of
  every timestamp field without a fixed precision: `format: date-time`, `Z`
  required, seconds and fractional seconds optional. It accepts what
  `z.iso.datetime()` accepted up to zod 4.4, so `2026-12-04T10:00Z` stays valid
  with a newer zod, which requires the seconds. No artifact changed.

### Changed

- **zod 4.6.7**. Dependency update: the package
  requires zod `^4.6.7`. A project with zod of its own updates it to 4.6.7 as
  well, so that one copy is installed; with two, its type check can run out of
  memory. **Breaking (major):** some values change with it.
  - A length bound on a string (`min`, `max`, `length`) counts Unicode code
    points instead of UTF-16 code units, as the `minLength` and `maxLength` of
    the artifacts already do. Text in the Basic Multilingual Plane counts as
    before; a character outside it, such as most emoji, now counts once instead
    of twice. A `max` admits more of them: a robot name of 40 emoji fits its
    `max(63)`. A `min` asks for more: a password of six emoji no longer meets
    the `min(12)` of `clientRegisterRequest`, `clientAcceptInvitationRequest`,
    `createAppUserRequest`, `clientPasswordResetConfirmRequest` and
    `passwordChangeRequest`.
  - A strict object refuses a `__proto__` key in its input
    (`unrecognized_keys`), where zod 4.4 dropped it. `JSON.parse` makes such a
    key out of `{"__proto__": …}`.
  - A URL field returns the address without tab and line-break characters, and
    its `max` and pattern (that of `httpsLegalUrl`) apply to that address, so an
    address that failed only through those characters is now valid.

  Some error reports change. When a value fails a union and only an object
  branch matched its type, zod reports that branch's issue at the union's path
  (`unrecognized_keys` under `access.update` of an app collection, say) instead
  of `invalid_union`. A strict object with an extra key still runs the checks
  attached to it, so their issues are reported beside `unrecognized_keys`; zod
  4.4 stopped at the extra key. An array, set or map longer than its `max` or
  `length` reports only that bound, not the issues of its elements; one below
  its `min` reports both, as before.

  Two spellings in the JSON Schema artifacts change and accept the same values
  as before. A union of plain types becomes one `type` list
  (`"type": ["string", "null"]` instead of an `anyOf` of the two), and the
  `format: email` pattern is written without lookaheads.

### Fixed

- **`GET /api/audit` names the one detail the org does not read**.
  A cancellation reason the owner typed
  (`billing.canceled`, `details.reason`) is withheld from every read the org
  makes; only Fleetless reads it. Everything else still comes back as the
  call site wrote it. The route note and the doc comments on
  `auditEvent.details` and `applyError.details` say so. Description only; no
  shape changed.

## [21.0.1] — 2026-12-03

### Fixed

- **`DELETE /api/org/plan/change` and `downgrade_scheduled` say when a
  dated downgrade is refused**. A dated
  `downgrade` (one stored before Stripe) is withdrawn as before while it is
  neither due nor partly applied; one that is due or partly applied is being
  applied and answers `409 target_state_conflict` with rule
  `downgrade_scheduled`. 21.0.0 said such a row is always withdrawn.
  `pendingPlanChange.effective_at` adds that a `cancel` or `downgrade` the
  billing routes stored carries the time it applied while it is being
  applied. Description only; no shape changed.

## [21.0.0] — 2026-12-03

Billing moves from Mollie to Stripe. Breaking
(major): plans are priced per robot, Stripe computes every amount, and every
Mollie and Lexware route and shape is gone. `constants.json` is unchanged.

### Added

- The catalogue per robot. `planPrices` is `eur_month_per_robot` and
  `eur_year_per_robot`: Plus 1900 and Pro 2900 euro cents per robot and
  month, yearly 15 % off (19380 and 29580). Every other limit is per
  organization. `PLAN_ROBOTS_MAX` is 100, `planRobots` takes 1 to 100, and
  `planLimitsFor(plan, robots)` returns a paid plan's limits with `robots`
  set to the number paid for. `paidPlanId` is Plus or Pro. `billingCycle`
  now lives in the plans module and is still exported from the barrel.
- `GET /api/limits` answers `limitsResponse`: the plan, `robots_paid`,
  `history_days`, `live_video_resets_at` and one `limitMeter` for each of
  robots, app users, live video, collection storage, developer seats and
  apps. A meter carries `used`, `limit`, `percent`, `near` (from 80 %,
  `LIMIT_NEAR_PERCENT`), `reached`, `way_out` and, for collection storage,
  `by_app`. `limitState(used, limit)` computes the three flags and
  `limitWayOutFor(plan, key, robotsPaid)` the way out: `add_robot` at the
  robot limit of Plus and Pro, `upgrade_pro` on Basic and Plus,
  `enterprise` on Pro and at 100 robots, `null` for asset storage, history
  and Enterprise.
- The Stripe billing routes. Owners only, except where noted:
  - `POST /api/billing/checkout/session` takes `{ plan, cycle, robots,
    operation_key }` and answers `{ client_secret, publishable_key }` for
    Stripe's embedded Checkout.
  - `GET /api/billing/vat-status` answers Stripe's VIES check of the VAT ID:
    `none`, `pending`, `verified`, `unverified` or `unavailable`.
  - `POST /api/billing/robots/preview` and `POST /api/billing/robots` change
    the robots paid for. `POST /api/billing/plan/preview` and
    `POST /api/billing/plan` move between Plus and Pro or change the billing
    period, one change per request: a plan change together with yearly to
    monthly is refused with rule `one_change_at_a_time`, so Plus to Pro
    always applies at once. Each preview takes an `operation_key` and
    answers Stripe's
    amounts (`due_today`, `monthly`, `next_invoice`, their lines and the
    `tax`), the payment method and a C.4 display. The change takes the
    preview's `proration_date` and the display's `confirmation_proof`, and
    answers `applied`, `action_required` (with `client_secret`,
    `publishable_key` and `hosted_invoice_url`) or `failed`. A plan change
    also answers `scheduled` for yearly to monthly, which waits for the paid
    year's end.
  - `POST /api/billing/cancel/preview` and `POST /api/billing/cancel` cancel
    at the period's end, with `keep` when Basic cannot hold everything.
    `POST /api/billing/resume` releases the one change that is scheduled, a
    cancellation (`Keep Pro`) or the switch to monthly (`Keep yearly`), and
    answers `billingResumeResponse`: `{ released }`, `cancellation` or
    `switch_to_monthly`.
  - `POST /api/billing/portal` answers a Customer Portal `url`. Payment
    method, billing address, invoice email and VAT ID change there only. It
    is refused only without a Stripe Customer (rule `no_customer`), so a
    Basic organization that bought before still reaches its invoices.
  - `POST /api/billing/robots/request` lets a developer at the robot limit
    mail the owners, at most once a day per organization.
  - `POST /api/billing/stripe/webhook` takes Stripe's signed event as a raw
    body and has no shape here.
- `billingView` for `GET /api/billing`: plan, cycle, robots paid for (1 to
  100) and in use, price per robot, status (`none`, `active`, `past_due` or
  `unpaid`), `cancel_at_period_end`, the next invoice,
  `next_invoice_if_kept` (the invoice `Keep Pro` would bring, set exactly
  while a cancellation is scheduled), `payment_method_label` with
  `payment_method_expiry` (`cardExpiry`), `billed_to`, up to 24
  `billingInvoice` rows mirrored from Stripe, and `banners`: `past_due`,
  `locked` (with `retried_from` and `locked_at`), `locked_plan_ended`,
  `vat_unconfirmed` (with `then`: `basic` or `locked`), `cancel_scheduled`
  and `cycle_scheduled`. When Stripe's invoice preview fails, the view
  still answers, with `next_invoice` and `next_invoice_if_kept` `null`.
  `cancel_at_period_end`, `cancel_scheduled` and `next_invoice_if_kept`
  describe the owner's own cancellation only. A plan end the VAT check set
  shows only through `vat_unconfirmed`, with `next_invoice` as if the ID is
  corrected, and `POST /api/billing/resume` answers it with rule
  `not_scheduled`.
  Developers read it too and get every `hosted_invoice_url` as `null`.
- `billingInvoice` carries a `description` for the invoice list (`1 robot
  added`) and a `reason` from Stripe's `billing_reason`:
  `subscription_create`, `subscription_cycle`, `subscription_update`,
  `manual`, or `other` for any other value (`invoiceReason`).
- The C.4 declaration on Stripe's amounts. `c4Declaration(action, values)`
  writes the sentence and the button label for `checkout`, `add_robots`,
  `remove_robots`, `change_plan`, `change_cycle`, `cancel` and `keep_basic`,
  with gross amounts in `formatEur` and dates in `formatBillingDate`
  (`Jan 2, 2027`). For `checkout` it is the terms consent Stripe's Checkout
  shows, written from `c4CheckoutValues` (org, plan, robots and cycle only),
  under Stripe's own button, `Subscribe with obligation to pay`
  (`CHECKOUT_ACTION_LABEL`). `change_cycle` reads `Switch to yearly and pay
  …` for monthly to yearly and `Switch to monthly at period end` for yearly
  to monthly. `c4Display` refuses a display whose words differ from
  `c4Declaration(action, values)`.
- Tax helpers: `expectedTax({ country, has_vat_id })` (19 % in Germany and
  for an EU company without a VAT ID, reverse charge for an EU company with
  one, nothing outside the EU), `invoiceFooterFor(treatment, taxId)`,
  `REVERSE_CHARGE_FOOTER`, `vatIdStatus` and `taxLine`.
- `400 robots_above_plan_max` with `robotsAbovePlanMaxDetails`
  (`{ max: 100, requested }`), answered in place of `validation_error` when
  a request asks for more than 100 robots.
- `billingConflictDetails` for a billing route's `409
  target_state_conflict`, with its rules in `billingConflictRule`, among
  them `one_change_at_a_time`, `no_customer`, `billed` (the operator's
  `PATCH /api/admin/orgs/:id/plan` on an organization Stripe bills) and
  `downgrade_scheduled` (`DELETE /api/org/plan/change` on the choice of
  what stays that a move from Pro to Plus stored, `effective_at` `null`).
- Fixtures: `billingFixtures` holds a fixture for every billing request and
  answer and for each state of the billing page: Basic, Plus, Pro, Pro as a
  developer reads it, past due, locked for payment, locked after a plan
  ended, VAT ID not confirmed, cancel scheduled, cycle scheduled, billing
  off, paid plans closed, a cancel within Basic's limits, and the limits at
  80 % (Plus, and Pro at 415 of 500 app users) and 100 % (Plus with 5 of 5
  apps, Pro, and 100 robots).
  `BILLING_FIXTURE_CASES` pairs each one with its schema. The keys in them
  are fake (`pk_test_fleetlessFixtureNotARealKey`).

### Changed

- Limits that changed with the catalogue per robot:
  - Plus: robots from 3 to the number paid for (1 to 100), apps from 3 to
    5, app users from 100 to 50. Seats (5), live video (100 h a month),
    history (30 days) and collection storage (10 GB) stay.
  - Pro: robots from 10 to the number paid for (1 to 100), seats from 15
    to 25, apps from 10 to no limit, history from 90 to 365 days,
    collection storage from 50 GB to 100 GB. App users (500) and live
    video (500 h a month) stay.
  - Basic keeps its limits (1 seat, 1 robot, 1 app, 10 app users, 10 h of
    live video a month, 7 days of history, 1 GB of collections).
  - Asset storage stays 1 GB per robot on every plan.
  - Prices: Plus from 30 € a month to 19 € per robot and month, Pro from
    150 € a month to 29 € per robot and month.
- `orgPlan` gains `cycle`, `robots_paid` (1 to 100), `robots_in_use` and
  `billing_status` (`none`, `active`, `past_due` or `unpaid`) and loses
  `addons`. It refuses a robot limit other than `robots_paid`, a cycle
  without a subscription, and `unpaid` without a payment lock.
- `orgLock.reason` and `orgLockedDetails.reason` (`orgLockReason`) gain
  `plan_ended`: a paid plan ended, by cancellation or at the VAT ID
  deadline, without a choice of what stays while the organization uses
  more than Basic allows. An owner's choice through
  `POST /api/org/plan/change/prepare` lifts it.
- `planFeature` loses `addons`. `app_oidc`, `hosted_logo`, `deploy_tokens`
  and `audit_export` are Pro and Enterprise only (before: `app_oidc`,
  `hosted_logo` and `deploy_tokens` from Plus, `audit_export` on every
  plan). The deploy-token routes, `GET /api/audit/export`,
  `POST /api/apps/:id/oidc-providers`,
  `PATCH /api/apps/:id/oidc-providers/:providerId` and
  `PUT /api/apps/:id/auth-config/logo` answer `403 plan_required` below
  Pro. `planLimitKey` loses
  `audit_days` (the audit log follows `history_days`) and
  `collection_records`, and `GET /api/org/quotas` no longer names
  `collection_records`.
- `planLimitDetails` loses `lifted_by.addon` and gains `way_out`.
- `paymentProviderUnavailableDetails.provider` is `stripe`.
  `payment_provider_unavailable` means Stripe did not answer;
  `billing_unavailable` means this cloud has no working Stripe key.
- `POST /api/org/plan/change/prepare` and `PUT /api/org/plan/change` take
  Basic only, for a locked organization that keeps Basic and a beta
  organization's choice. `planChangePrepareResponse` is
  `{ change_id, display }` with the `keep_basic` display.
  `DELETE /api/org/plan/change` answers `409 target_state_conflict` for a
  cancellation, which `POST /api/billing/resume` withdraws (rule
  `cancel_scheduled`), and for the choice of what stays on a move from Pro
  to Plus (rule `downgrade_scheduled`). `POST /api/billing/plan` is the way
  back to Pro once the move to Plus has landed; while the choice is
  pending, the plan routes answer `one_change_at_a_time`. A dated
  `downgrade` stored before Stripe is withdrawn as before.
  `planChangeReason` keeps `downgrade`: `POST /api/billing/plan` writes it
  for a move from Pro to Plus with `keep`. That change and an owner's
  `cancel` carry `effective_at: null` in `pending_change`, since only the
  webhook applies them, when Stripe moves the plan or ends the period.
- `planOverrides` holds only `asset_bytes_per_robot`.
  `adminPlanChangeRequest` loses `addons` and gains `robots`, 1 to 100, for
  an operator assignment without a Stripe subscription.
- `billingCancelRequest` is `{ operation_key, keep, confirmation_proof,
  reason? }`. `invoiceStatus` mirrors Stripe's invoice status.
- Error lists that now hold the codes the cloud answers:
  - `POST /api/billing/cancel/preview`, `POST /api/billing/cancel`,
    `POST /api/billing/resume`, `POST /api/org/plan/change/prepare` and
    `PUT /api/org/plan/change` list `403 forbidden`, a synthetic
    organization's answer. `DELETE /api/org/plan/change` lists it and
    `403 support_forbidden`, and so does
    `GET /api/org/plan/change/decisions`.
  - `POST /api/org/plan/change/prepare` and `PUT /api/org/plan/change` list
    `503 billing_unavailable` and `403 plan_purchase_closed`, the answer to
    a target other than Basic while paid plans are closed. The PUT lists
    `404 not_found` for an unknown `change_id`.
  - `POST /api/billing/stripe/webhook` lists `500 internal_error`, which
    Stripe retries. A cloud without Stripe answers it `400 bad_request`.
  - `POST /api/billing/cancel/preview` and `POST /api/billing/cancel` do
    not list `403 legal_acceptance_required`: a cancellation never waits on
    new Terms.
- Route notes for the cloud's refusals:
  - The robots, plan, cancel and resume routes name each rule of their
    `409 target_state_conflict`: `locked` while the organization is locked
    or an operator's contract end is the end in force (a cancellation also
    while one is recorded for later), `no_subscription`,
    `keep_required`, `preview_stale`, and `one_change_at_a_time` while an
    earlier change waits for its payment. A plan or cycle change is also
    refused with `one_change_at_a_time` while the VAT check's end stands.
  - `POST /api/billing/robots/preview` and `POST /api/billing/robots` take
    a change while the VAT check's end stands. The change never lifts or
    moves that end.
  - `POST /api/billing/plan/preview` names the `400 validation_error`
    rules of a `keep`: `not_found`, `app_not_kept`, `owner` and
    `not_needed`.
  - `POST /api/billing/checkout/session` answers `403
    plan_purchase_closed` on Enterprise and while a contract end lies
    ahead, and rule `locked` under a `payment` or `migration` lock. A
    `plan_ended` lock is no refusal: the purchase lifts it.
  - `PATCH /api/admin/orgs/:id/plan` answers `robots` with a plan other
    than Plus or Pro with rule `plus_or_pro_only`.
  - Below Pro, `GET /api/client/providers` lists no provider and a start
    answers `403 provider_disabled`.

### Removed

- Routes: `POST /api/billing/checkout`, `GET /api/billing/checkout/:id`,
  `GET /api/billing/checkout-draft`, `GET /api/billing/intents`,
  `POST /api/billing/intents/:id/display`,
  `POST /api/billing/intents/:id/confirm`, `POST /api/billing/change`,
  `PATCH /api/billing/details`, `POST /api/billing/payment-method`,
  `POST /api/billing/vat-id/check`, `POST /api/billing/invoices/:id/pay`,
  `GET /api/billing/invoices/:id/pdf`, `POST /api/billing/charges/:id/pay`,
  `GET /api/billing/documents`, `GET /api/billing/documents/:id`,
  `GET /api/billing/documents/:id/file` and
  `POST /api/billing/mollie/webhook`.
- Add-ons: `ADDONS`, `addonKey`, `addonCatalogueEntry` and `orgAddons`.
- Purchase intents and the cloud's own pricing: `purchaseIntent` and its
  states, `purchaseOperation`, `purchaseQuote`, `purchaseBillingDetails`,
  `purchaseConflictDetails`, `purchaseHoldReason`, `purchaseRefusalRule`,
  `checkoutRequest`, `checkoutResponse`, `checkoutStatus`,
  `checkoutStartResponse`, `checkoutDraftResponse`, `checkoutOpenDetails`,
  `checkoutQuote`, `chargeAmounts`, `periodNetCents`, `prorateCents`,
  `vatCents`, `changeNetCents`, `periodDays`, `remainingDays`, `DAY_MS`,
  `BILLING_RETRY_DAYS` and `BILLING_LOCK_DAY`.
- The old decision display: `billingDecisionDisplayRequest`,
  `billingDecisionDisplayResponse`, `billingDecisionSnapshot`,
  `storedBillingDecisionSnapshot`, `billingDecisionAmounts`,
  `billingDecisionPeriod` and `c4ActionOf`. `c4Display` replaces them.
- Billing details, payment methods and VIES of our own: `billingAddress`,
  `billingDetails`, `billingDetailsUpdate`, `billingDetailsConflictDetails`,
  `billingAccount`, `billingAccountStatus`, `paymentMethod`,
  `paymentMethodKind`, `paymentMethodChangeRequest`, `payerKind`,
  `payerRefusalRule`, `vatFor`, `vatDecision`, `viesCountry`,
  `normalizeVatId`, `currencyForCountry`, `vatIdCheckRequest`,
  `vatIdCheckResponse`, `viesOutage`, `viesPendingReason` and
  `viesUnavailableDetails`.
- Lexware documents and charges: `billingDocument` and its list, detail,
  file query, kinds, statuses, profiles and formats, `billingIssuer`,
  `billingCharge`, `billingChargeInvoice`, `chargePayRequest`,
  `invoicePayRequest`, `billingInvoicePdfQuery`, and the error code
  `billing_documents_unavailable` with its details.

## [20.0.0] — 2026-12-01

### Added

- **Deploy tokens**. A CI job or a deploy script
  saves and publishes a robot's `fleetless.yaml` without a person's session.
  `deployToken` is the metadata every developer may list (`robot_ids`,
  `expires_at`, `last_used_at`, `revoked_at`, `revoked_reason`); it is strict
  and carries no value and no hash. `createDeployTokenRequest` takes `name`,
  `robot_ids` and either `expires_in_days` or `expires_at`, at most 365 days
  and 90 when neither is given. `createDeployTokenResponse` carries the raw
  `fld_…` value once, also as the rotate answer. `updateDeployTokenRequest`
  renames a token or replaces its robots. The routes:
  `GET /api/org/deploy-tokens` for every developer, and for an Owner
  `POST /api/org/deploy-tokens`, `PATCH /api/org/deploy-tokens/:id`,
  `POST /api/org/deploy-tokens/:id/rotate` and
  `DELETE /api/org/deploy-tokens/:id`. Two new error codes:
  `409 deploy_token_limit_reached` (`deployTokenLimitDetails`,
  `{ limit, count }`, at most 20 live tokens) and
  `409 deploy_token_name_taken`.
- **A dry run of a configuration.** `POST /api/robots/:id/config/validate`
  takes `putConfigDraftRequest`, checks the text as a draft save would and
  stores nothing. It answers `configValidateResponse`
  (`{ doc, issues, publishable }`), and, as a draft save does, first reads
  the message types the source names and the cloud lacks, saying so in an
  optional `type_fetch` (`configDraftTypeFetch`).
- **`configAuthor.kind`**, optional: `member` or `deploy_token`. Absent means
  a member. For a token, `id` and `name` are the token's.
- **`validationIssue` describes its fields**: `path`, `slug`, `code`,
  `message` and `severity`, wherever an issue appears.
- **Two deletion-journal kinds for deploy tokens.** `journalIntentV2Body`
  gains `deploy_token.revoke` (`org_id`, `token_id`, `reason`: `owner` or
  `plan`) and `deploy_token.rotate_old` (`org_id`, `token_id`,
  `old_hash_generation`). A restore replays both, so a revoked token stays
  revoked and a rotated-away value stays dead. A replay receipt names
  `authority: revoked` for both.

### Changed

- **A deploy token reaches four configuration routes.** `RouteAuth` gains
  `developer_or_deploy_token`, carried by the draft's `GET` and `PUT`,
  validate and publish, which also list `429 rate_limited`. The OpenAPI
  document names the scheme `deployToken`. **Breaking (major):** an
  exhaustive `switch` over `RouteAuth` needs the new case.
- **`auditActor.kind` gains `deploy_token`**, for a token's saves
  (`config.draft_saved`) and publishes. **Breaking (major):** a validator
  built from the old artifacts refuses those rows.
- **`planFeature` gains `deploy_tokens`**: false on Basic, true on Plus, Pro
  and Enterprise. A move to Basic revokes every live token, and an upgrade
  brings none back. **Breaking (major):** the enum and `planFeatures` widen.

## [19.6.0] — 2026-12-01

### Added

- **`type_fetch` on a draft answer**.
  `configDraftResponse` gains an optional `type_fetch`
  (`configDraftTypeFetch`): `fetched`, `unresolved` and `pending` list the
  message types the draft names that the cloud had not stored, by what the
  request did about them, and `robot` says whether it could ask (`online`,
  `offline`). Absent when nothing was missing, and from a server that
  predates the field.

### Changed

- **`bridgeFailsafeWatchdog`'s `self_test` covers publishers that were not
  ready**. The `reason` and `lateness_ms`
  descriptions add a failsafe process that did not get its publishers ready
  within 20 s, and `state`'s `ok` says it got them ready. Text only; no shape
  changed.

### Fixed

- **`datapointAlertRow.built_in` and `field` are described** in the
  schemas, as their neighbours are. Nothing about their shape changes.

## [19.5.0] — 2026-11-30

### Added

- **Overview settings per robot**.
  `GET /api/robots/:id/overview-settings` and
  `PATCH /api/robots/:id/overview-settings` read and change what the
  Console's Overview of a robot shows, once for the whole organization:
  `robotOverviewSettings` (`camera`, `datapoints`, `controls`; `null` means
  never chosen, each list at most 200 slugs) and
  `patchRobotOverviewSettingsRequest` (every key optional, strict). Slugs are
  not checked against the published configuration, so an unpublished one is
  kept.
- **Built-in alerts on `bridge_state`**.
  `datapointAlertRow` gains `built_in` and `field`, and
  `orgFiringAlertsResponse` with it. Every robot has two built-in alerts on
  `bridge_state`, defined by the cloud and not by the configuration: "Robot
  offline" (`field: "online"`, `error`, fires 60 s after the connection
  drops, never for a robot that never connected) and "Low bandwidth"
  (`field: "low_bandwidth"`, `warning`, fires while the robot reports the
  mode). The alert routes' summaries and notes say so. A configured alert has
  `built_in: false` and `field: null`, which is also what a row from an older
  cloud parses to.

## [19.4.2] — 2026-11-30

### Changed

- **`LATEST_BRIDGE_VERSION` is 6.6.4**, the newest
  bridge. Its failsafe goes out from a process of its own (6.6.2). A value too
  large to send no longer holds back the report of a newer one (6.6.4).
  Protocol stays 5.

### Fixed

- **`configState.applied_version` names its exception**.
  While a version that changes what the robot acts
  on is pending, it is the version the bridge last reported. A later
  cloud-only version does not count as running before the robot has applied
  the one ahead of it. Description only; no shape changed.
- **`TERMS_VERSION` and `DPA_VERSION` say they are the first versions**.
  They name Terms 1.0 and DPA 1.0, effective
  1 November 2026, not the current versions; the cloud names those, and each
  stored acceptance carries its own reference. Comment only; no value changed.

## [19.4.1] — 2026-11-29

### Fixed

- **The default app-mail wording**.
  `DEFAULT_MAIL_TEMPLATES.invite` says "The invitation is from
  {{ org.name }}. Accept it to join {{ app.name }} as {{ role.name }}."
  instead of "{{ org.name }} has invited you to {{ app.name }} as
  {{ role.name }}.". `invite`, `verify` and `reset` drop "the next" from
  "The link works for the next …", and a colon replaces the dash before what
  ignoring the mail leaves as it is. `DEFAULT_MAIL_HTML` is regenerated from
  the cloud's layout with the same words. `login_code`, every subject and
  preview, the variables, the lifetimes and the legal footer are unchanged. A
  custom template is sent as written, so one saved from the old default keeps
  the old words.

## [19.4.0] — 2026-11-29

### Added

- **`legal_acceptance_required`, a refusal the cloud already answered**.
  `403`: an Owner must accept the current Terms
  first. Listed on `POST /api/billing/checkout`,
  `POST /api/billing/intents/:id/display` and `/confirm`,
  `POST /api/billing/change`, `POST /api/org/plan/change/prepare`,
  `PUT /api/org/plan/change` and `POST /api/org/invitations` (an Owner
  invite). Additive; a consumer that switches over `ErrorCode` has one more
  value.
- The routes now also list the known refusals they answer: `forbidden` (a
  synthetic organization) on both billing-details routes, `support_forbidden`
  on the checkout, `support_read_only` on `PATCH /api/billing/details`, and
  `plan_limit`, `forbidden`, `support_forbidden` and `support_read_only` on
  `POST /api/org/invitations`.
- **Introspection answers narrow questions**. All
  of it is additive: a read without parameters answers what it answered
  before.
  - `introspectionQuery` on `GET /api/robots/:id/introspection`: `prefix`,
    `kinds`, `names` (1–200), `type`, `include_internal`, `limit` (1–1000)
    and `cursor`. A list is a comma list or a repeated key; a flag is
    `true` or `false`.
  - `typesQuery` on `GET /api/robots/:id/types`: `names`, `prefix`,
    `fields`, `limit` and `cursor`. `fields=false` answers
    `typeNamesResponse`, one `typeHeader` (`name`, `kind`) per type, so the
    route's response is now `typesListResponse`, the union of the two.
  - `introspectionResponse` and `typesResponse` gain the optional
    `missing`, `next_cursor` and `total`.
  - The new route `GET /api/robots/:id/introspection/summary` takes
    `introspectionSummaryQuery` and answers `introspectionSummaryResponse`:
    counts per list and per namespace, `other` for the namespaces past
    100, and `internal_hidden`.
  - The new error code `invalid_cursor`, for a cursor that is malformed,
    made for another list, or from a graph replaced since.
  - The constants `INTROSPECTION_LIMITS`, `INTERNAL_PARAMETER_SERVICES` and
    `INTERNAL_TOPICS`.
  - The three queries are strict: a query parameter these routes do not
    know answers `400 validation_error`, where it used to be ignored. A read
    with no parameter at all is unchanged.

### Fixed

- **The billing-details and checkout routes name their `400` rules**.
  The notes of `PATCH /api/billing/details` name
  `placeholder` (a name or address field that is only dashes, dots or spaces),
  `company_only` and `too_big` at `vat_id`; those of
  `POST /api/billing/checkout` name `placeholder`, and `pro_only` and
  `retired` at `addons`, and say that its country rules answer `rule: custom`
  with the rule's name in `message`. The checkout and checkout-draft notes now
  say that only a body the schema accepts is kept as the draft. Notes only: no
  schema changes.
- **`configState.applied_version` says what it counts**.
  It is the newest published version the robot
  runs: the version its bridge last reported applied, or a later one that
  changed only fields the cloud acts on, such as a chart, an alert or a role.
  It had no description, and the cloud answered the bridge's report alone, so
  a cloud-only publish read as not applied until the robot reconnected. No
  shape changed.

## [19.3.0] — 2026-11-29

### Added

- **The bridge says whether its failsafe still holds**.
  A publisher's `failsafe` goes out at most 10 ms after its `timeout_ms`; a
  bridge that cannot promise that takes no publishes. All additive; **the
  protocol stays 5.**
  - A new bridge → cloud frame `failsafe_watchdog` (`bridgeFailsafeWatchdog`:
    `state` `ok` or `failed`, `reason` `self_test`, `late_fire`, `not_alive`
    or `crashed` and `null` with `ok`, `lateness_ms`, `at_ms`), sent once
    after `hello_ok` and on every change, in `schema/` and `schema-outgoing/`.
    A cloud that does not know it ignores it.
  - `bridgeState.failsafe` (`'ok' | 'failed' | null`), optional: bridge-reported,
    `null` until the bridge states it, absent in older observations.
  - `bridgeState.failsafe_reason` (the same four reasons, `failsafeWatchdogReason`)
    and `bridgeState.failsafe_lateness_ms`, optional: why the watchdog failed
    and by how much, for a console to say; `null` unless `failsafe` is
    `failed`.

## [19.2.0] — 2026-11-28

### Added

- **A live start the robot refuses ends with a reason**.
  The first viewer used to sit in a room nobody published into; a later one
  got the robot's own error text. All additive; **the protocol stays 5.**
  - `liveSessionEndReason` gains `start_refused`: the robot refused to start
    the camera's live video (the first start, or the restart after a bridge
    reconnect). `publish_failed` keeps meaning a running stream stopped.
    `detail` is the cloud's fixed sentence.
  - `liveSessionEvent.refusal` (`liveStartRefusal`, optional and nullable):
    `low_bandwidth`, `source_auth`, `source_unreachable`, `not_startable` or
    `unknown`, set with `start_refused` only. Also exported as
    `LIVE_START_REFUSALS`.
  - `cameraOfflineDetails` (`{ refusal }`), the `details` of a `409
    camera_offline` on `POST /api/robots/:id/cameras/:slug/live`; its message
    is the same fixed sentence, never the robot's words. Artifact
    `camera-offline-details`.
  - `RESOURCE_HEALTH_STATES` gains `low_bandwidth`: a camera paused for a weak
    link, not an error. A consumer that switches over `state` has one more
    value to handle.

### Fixed

- `liveSessionEndReason`'s `publish_failed` said `detail` carries the robot's
  own words. It never did; `detail` is `null` there.

## [19.1.0] — 2026-11-28

### Added

- **`ROBOT_DATAPOINT_FIELDS`**: the datapoint fields
  the bridge acts on, as sorted schema paths: `field`, `low_bandwidth`,
  `numeric.offset`, `numeric.scale`, `rate_throttle_hz`, `retention.enabled`,
  `retention.max_buffer_values`, `topic`, `type`. A publish that changes one of
  them is pushed to the robot. In `constants.json` for the bridge, whose suite
  checks the list against what its config apply reads, as the cloud's checks
  it against what a publish pushes. Additive; no shape changes.
- **`introspectionResponse` says how the types of a snapshot were read**.
  A refresh now reads the graph and then the
  definition of every type the graph and the robot's configuration name, and
  replaces the stored definitions with what the robot returned. Three
  optional fields report it: `bridge_version` (the bridge version the graph
  was read under, `null` for an older snapshot), `types_fetched_at` (when the
  types were read and stored, `null` while they have not been or when reading
  them failed) and `unresolved_types` (the names the robot could not resolve,
  sorted). Additive: a body from an older server has none of them.

### Changed

- **`LATEST_BRIDGE_VERSION` is 6.6.0**: the bridge
  that reports an oversized frame instead of reconnecting. Protocol stays 5.
- **`retention.enabled` and `retention.max_buffer_values` say what the robot
  does with them.** `enabled` also switches the robot's buffer: with it off,
  the robot holds nothing for the datapoint, and switching it off drops what it
  held. `max_buffer_values` needs `enabled`, and it also holds what
  low-bandwidth mode's rate cap holds back. Descriptions only.

## [19.0.1] — 2026-11-26

### Fixed

- **`result` on a job and a job run says what it carries**.
  It said `null` for every job that did not
  succeed; the bridge sends an action's result on `failed` and `cancelled`
  too, and the cloud keeps it. The description now says so, and that it is
  `null` while running, when nothing was returned, and when the result was
  too large to send (`result_omitted`). No shape changed.

## [19.0.0] — 2026-11-26

### Changed

- **BREAKING: a payment-method change takes no method; Mollie's page offers
  them**. `paymentMethodChangeRequest` is
  `{ operation_key }` only and stays strict, so a body that still sends
  `method` is refused `400 validation_error` (`unrecognized_keys`). The
  payer chooses card, PayPal or Apple Pay on Mollie's page, and the method
  paid with becomes the mandate.
- **BREAKING: `billingView.payment_method_options[]` loses `pays_invoice`**
  and is `{ method }`: the methods Mollie's page offers for a change started
  now, `[]` when no change is possible. The Apple Pay fallback that paid an
  open invoice is gone, and with it the route's
  `applepay_needs_open_invoice` refusal. A consumer on an older version
  requires `pays_invoice` and no longer parses the view.

## [18.2.0] — 2026-11-26

### Added

- **No bridge text frame over 1.5 MiB**. The cloud
  closes the robot's socket at 2 MiB (1009), and the bridge reconnected into
  the same frame: a whole map as a datapoint, an action's map as its result or
  a huge graph kept a robot offline. All additive; **the protocol stays 5.**
  - `BRIDGE_FRAME_MAX_BYTES` (1 572 864, the serialised UTF-8 bytes of a whole
    text frame), beside `SNAPSHOT_MAX_BYTES` and moving alone; in
    `constants.json` for the bridge.
  - A new bridge → cloud frame `datapoint_dropped` (`bridgeDatapointDropped`:
    `slug`, `reason: 'too_large'`, `bytes`, `limit_bytes`, `timestamp_ms`, the
    capture time of the dropped sample), in `schema/` and `schema-outgoing/`.
    A cloud that does not know it ignores it.
  - `resultOmitted` (`reason: 'too_large'`, `bytes` of the result alone,
    `limit_bytes`), optional as `result_omitted` on `bridgeJobUpdate`,
    `bridgeJobStatusEntry`, `job`, `jobEvent`, `jobRun` and
    `serviceCallResponse`: the robot had a result and did not send it because
    it was too large; `result` is `null` and the state is unchanged.
  - `rosGraph.omitted` (`{ topics, services, actions }`), optional: how many
    entries of each list the bridge left out because the graph did not fit;
    absent when the graph is complete.
  - Resource health: `RESOURCE_HEALTH_KINDS = ['camera', 'datapoint']`, read by
    `resourceHealthState`, `resourceHealthEvent` and `resourceHealthCleared`;
    `RESOURCE_HEALTH_STATES` gains `too_large`. A datapoint entry always has
    `facet: 'source'` and its slug as `ref`. A consumer that switches over
    `kind` or `state` has two new values to handle.
  - The config issue code `datapoint_large_message`, a warning for a whole
    `OccupancyGrid`, `PointCloud2`, `Image` or `CompressedImage` message
    exposed without `field`.

## [18.1.0] — 2026-11-26

### Added

- **MCP clients by Client ID Metadata Document**.
  Both MCP authorization servers accept a `client_id` that is the HTTPS URL
  of the client's metadata document, beside dynamic registration:
  - `authorizationServerMetadata` gains
    `client_id_metadata_document_supported` (optional; both servers answer
    `true`).
  - `clientMcpInteraction` gains `client_id_host` (the document URL's
    hostname, `null` for a self-registered client), `redirect_uri_host` and
    `redirect_uri_loopback`, for an app's own consent screen.
  - `mcpConsentGrant` gains `client_id_host`.
  - `client_name_verified` stays `false`: a document's name is the client's
    own claim too. The withdrawal routes' `:clientId` may be such a URL,
    percent-encoded.

## [18.0.0] — 2026-11-23

### Changed

- **BREAKING: `vies_unavailable` says which side of VIES was down**.
  A new `viesOutage` is
  `{ scope: 'member_state' | 'vies', country }`: `member_state` when the VAT
  register of `country` does not answer VIES, `vies` when VIES itself does
  not. `country` is the billing address's country, so Greece is `GR`, never
  VIES's `EL`. Every object that answers `reason: 'vies_unavailable'` now
  carries it as a required `vies_outage`, and refuses it beside
  `vies_unverified` and `vies_identifier_missing`, which are no outage:
  `vatDecision` (`pending`), the purchase intent (`awaiting_vies`, in
  `purchaseIntent`, `purchaseIntentDraft`, `purchaseIntentResponse` and
  `checkoutResponse`), `checkoutStartResponse` (`vies_unavailable`),
  `viesUnavailableDetails` (also inside `billingDetailsConflictDetails`) and
  `vatIdCheckResponse` (`pending`). Each is a union on `reason` now, so the
  rule is in the JSON Schema as well, and `viesUnavailableDetails` has no
  `.shape` any more. These objects are strict: a consumer on an older version
  rejects the new key, and a producer that omits it no longer parses.
- **BREAKING: `vatFor` takes the outage with an `unavailable` verdict.**
  `ViesVerdict`'s `unavailable` is `{ status: 'unavailable', outage }`, and
  `vatFor` returns it as `vies_outage` on the pending decision. `invalid` and
  `unverified` are unchanged.

## [17.0.0] — 2026-11-23

### Changed

- **BREAKING: a payment-method change starts a payment**.
  `POST /api/billing/payment-method` answers
  operation `mandate_setup` in `payment_started` with a hosted payment of
  0.00: redirect to its `checkout_url`. `checkoutResponse`, `purchaseIntent`,
  `purchaseIntentPaymentStarted` and `purchaseIntentResponse` admit
  `mandate_setup` there, hosted only; an older schema rejects that answer. The
  rule "`mandate_setup` if and only if `mandate_policy_unresolved`" is one-way
  now: the hold reason still names only a mandate setup (a change stored while
  changes were on hold), and a held mandate setup has only that reason, but a
  new change is never held. A mandate setup is never `eligible`,
  `awaiting_vies`, `invalid_vat_id` or `refused`: nothing is quoted and VIES is
  not asked. The same key again answers the same payment; `502
  payment_provider_unavailable` resumes under the same key; `409
  target_state_conflict` with `{ field: billing, rule: checkout_not_open }`
  means the key's payment is finished. The route lists `403
  support_forbidden`: a support session never changes the payment method.
- **`PATCH /api/billing/details` saves only what a purchase would accept.** The
  route lists `409 target_state_conflict`; its notes name the refusals, when
  VIES is asked and what a saved edit does. A VAT ID without a valid VIES
  answer is asked about again with every edit, also unchanged; a valid answer
  lifts the hold.
- **`GET /api/billing/intents` lists `409 target_state_conflict` and `502
  payment_provider_unavailable`**, which it has answered for a hosted payment
  read at the provider. A mandate setup the provider never answered reads as
  that `502`.

### Added

- **`billingDetailsConflictDetails`**: the `409` details of
  `PATCH /api/billing/details`. `{ field, rule }` with a
  `purchaseRefusalRule` for a field a purchase would refuse,
  `viesUnavailableDetails` when VIES did not answer, and
  `{ field: billing, rule: buyer_changed }` when the details changed
  meanwhile. Nothing is saved in any of them.

## [16.1.0] — 2026-11-23

### Added

- **`billingAccount.current_price`** (`GET /api/billing`):
  what one period of the current plan costs the
  organization, `{ net_cents }`, at the price it agreed. The catalogue price
  and the agreed price differ once the catalogue changes, so a consumer shows
  this as the price of a billed organization and never reads it off `PLANS`.
  `null` when no agreed price is recorded for the current plan, cycle and
  add-ons. The field is always present.

### Changed

- **The plan catalogue**. `PLANS` keeps its shape
  and changes its values. Pro holds ten robots, ten apps, fifteen developer
  seats, 500 app users and 500 hours of live video a month
  (`live_video_ms_per_month` 1,800,000,000). Plus holds five seats and 100
  app users. `features.two_factor` is `true` on Basic, so
  `requiredPlanFor('two_factor')` answers `basic`; requiring it for the
  organization (`require_two_factor`) stays with Pro. Prices: Plus
  `eur_month` 3000 and `eur_year` 30600, Pro 15000 and 153000. Both yearly
  prices divide by twelve to the cent.
- **`asset_bytes_per_robot` is 1,000,000,000 on Basic, Plus and Pro.** Asset
  storage is no plan differentiator any more. No plan below Enterprise
  raises it; an organization that needs more gets an override
  (`planOverrides.asset_bytes_per_robot`). A consumer that names the way up
  from this limit must not read it off `nextPlanRaising`, which answers
  `enterprise`.

## [16.0.0] — 2026-11-19

### Changed

- **BREAKING: one consent sentence and one button label per C.4 action**.
  `billingDecisionSnapshot.declaration` gains a
  required `action_label`, and `text_id` is one of `C4_TEXT_IDS`, one per
  action in `C4_ACTIONS`: `checkout` (`Pay 34,51 € with Mollie`),
  `pay_and_switch` (`Pay 95 € and switch`), `switch` (`Switch to Pro`),
  `schedule_switch` (`Switch to monthly at period end`),
  `schedule_downgrade` (`Schedule downgrade to Plus`), `cancel`
  (`Cancel at period end`) and `keep_basic` (`Delete the rest and stay on
  Basic`), a plan change to Basic for an organization already on Basic or
  coming from Enterprise or a grandfathered plan, where there is no Plus or
  Pro plan to cancel. `c4ActionOf` needs `from` for a plan change to Basic and
  throws without it. The snapshot parses only when `text` and
  `action_label` are exactly what `c4Declaration` writes for its own action,
  amounts, plan, cycle and organization. The single `Order and pay` sentence
  (`DR-1374-draft-3-C.4`) no longer parses as a new display. A producer builds
  the declaration with `c4Declaration(c4ActionOf(snapshot, from), …)`; a
  client renders `text` above one button labelled `action_label`. A snapshot
  stored before this release reads with `storedBillingDecisionSnapshot`.
- **BREAKING: `POST /api/billing/checkout` answers `checkoutStartResponse`**
  instead of `checkoutResponse`. The start decides in the request: `eligible`
  carries the frozen quote and its C.4 display (`display`, a
  `billingDecisionDisplayResponse` for this intent), so the one click on its
  button confirms with the display's proof; `vies_unavailable`,
  `invalid_vat_id` and `refused` carry no intent, since nothing is stored;
  `held` only with `issuer_cutover_in_progress`; `payment_started` replays a
  confirmed key, hosted only. A checkout never answers `awaiting_vies`. A
  consumer that read `checkoutResponse` from the start reads the new union;
  `checkoutResponse` stays the answer of the invoice, charge and
  payment-method routes.
- **BREAKING: `purchaseHoldReason` shrinks** to `legacy_usd_invoice`,
  `legacy_payer_unresolved`, `mandate_policy_unresolved` and
  `issuer_cutover_in_progress`. `lexware_contact_pending`,
  `lexware_contact_changed` and `lexware_issuance_paused` are gone: Lexware's
  contact and invoice follow the payment and never hold a purchase.
- **BREAKING: a paid change never waits for VIES.** `billingChangeResponse`'s
  draft has no `awaiting_vies` variant; when VIES does not answer, the change
  is refused with `viesUnavailableDetails` and nothing is stored.
- The notes of the checkout start, the display, the confirm and
  `POST /api/billing/change` describe the one-click flow, a fresh operation
  key per press, `display_stale`, the open payment's `checkout_url` and the
  two VIES refusals of a paid change.

### Added

- **`GET /api/billing/checkout-draft`** (Owner tier) answers
  `checkoutDraftResponse`: the last checkout start's body as `draft`, or else
  the org's earlier billing details as `prefill`, or both `null`.
- `formatEur(cents)`: money as the console writes it, `34,51 €` and `29 €`.
- `c4ActionOf(snapshot, from?)` and `c4Declaration(action, values)`, with
  the types `C4Action`, `C4TextId`, `C4DeclarationText`,
  `C4DeclarationValues`, `C4Decision` and `C4From`.
- `storedBillingDecisionSnapshot`: also reads the legacy declaration without
  `action_label`, for stored displays and replays only.
- `checkoutOpenDetails` (`409` rule `checkout_open`, now with
  `checkout_url` to continue the open payment), `viesUnavailableDetails`
  (`409` rule `vies_unavailable` on `POST /api/billing/change`) and
  `purchaseConflictDetails`'s `{ field: 'confirmation_proof', rule:
  'display_stale' }` for a spent, expired or stale display.

## [15.6.0] — 2026-11-18

### Added

- **`plan_purchase_closed`, and `paid_plans` on the org's plan**.
  A cloud can sell paid plans only to the
  organizations Fleetless has unlocked for them. A new `403` code,
  `plan_purchase_closed`, is listed on the six routes that refuse an org
  that is not unlocked: `POST /api/billing/checkout`,
  `POST /api/billing/intents/:id/display`, `/confirm` of a checkout or paid
  change,
  `POST /api/billing/change`, and `POST /api/org/plan/change/prepare` and
  `PUT /api/org/plan/change` when the target is not Basic. Cancel, resume,
  the details, the payment method, invoices, charges (their confirm
  included), the documents, the checkout poll and `DELETE /api/org/plan/change` never answer it.
- `orgPlan.paid_plans`, required, `open` or `closed`: `closed` exactly when
  those routes answer `plan_purchase_closed` for this org. A consumer that
  builds an `orgPlan` by hand adds the field; one that parses the cloud's
  answer reads it. It travels wherever `orgPlan` does: `GET`, `PUT` and
  `DELETE /api/org/plan/change`'s answers, the accepted `result` of the
  decision lookup, and `PATCH /api/admin/orgs/:id/plan`.

## [15.5.0] — 2026-11-14

### Changed

- **The default app mails carry an HTML part with the app's brand**.
  `DEFAULT_MAIL_TEMPLATES[kind].html` is a
  string now, typed `string` and no longer `null`: a Liquid template that
  lays out the same words as the text part, with the app's name, logo or
  initials and accent at the head, as the hosted pages show them, and under
  the sheet the app's legal links when both are set and `Secured by
  Fleetless`. Light only: both colour-scheme metas say `light only` and no
  rule follows the reader's system. The four strings are generated from the
  cloud's mail layout into `src/app-mail-html.ts`, exported as
  `DEFAULT_MAIL_HTML`; `scripts/write-app-mail-html.ts` writes that file
  from the cloud's printer. Subjects and text do not change. A custom
  template is sent exactly as written, with or without HTML.
- `MAIL_TEMPLATE_VARIABLES` gains five names after the eleven, in this
  order: `app.accent` (`#rrggbb`, the app's accent where its plan includes
  `hosted_logo`, otherwise `#161616`), `app.on_accent` (`#000000` or
  `#ffffff`, whichever reads better on it), `app.initials` (one or two
  letters, as on the hosted pages), `app.logo_src` (what to put into an
  `<img src>`, or null when the app has no logo to show in a mail) and
  `app.logo_shape` (`square`, `wide` or null). Sixteen in all. A consumer
  that checks a template against the list accepts them; one that typed
  `html` as `null` reads a string.
- **The logo upload declares its 429 and 503**.
  `PUT /api/apps/:id/auth-config/logo` is
  `rateLimited: true` and lists `rate_limited` and a new code,
  `logo_draw_unavailable`. The cloud now draws each uploaded logo once into
  the small picture the app's mails show; uploads are limited per
  organization, five at once and then one a minute, answering
  `429 rate_limited` with `retry_after_ms`. `logo_draw_unavailable` is `503`
  when too many logos already wait to be drawn on the server or the drawing
  itself fails: nothing was stored, the logo in place stays, retrying
  shortly may work, and there is no details payload. A logo that cannot be
  drawn because of its content stays `400 validation_error`.

## [15.4.0] — 2026-11-13

### Changed

- **A hardware encoder takes no camera of odd size**.
  With `live.encoder` present and not
  `software`, `robotConfigDoc` refuses every camera whose `width` or `height`
  is odd, passthrough cameras included: one issue per odd key, at
  `cameras.<slug>.width` or `cameras.<slug>.height`, with zod's `custom` code
  and a sentence that names the setting, the odd value and the two ways out.
  Such a camera was accepted before and gave no picture: H.264 as the bridge
  sends it has no odd size, in a hardware encoder or in the software H.264 it
  falls back to. `software` and an absent key accept an odd size as before.
  The rule spans two sections, so it is a refinement on the document and not
  in the JSON Schema export. It is reported beside the document's other
  refusals, except a fraction on an integer key anywhere in the document,
  which zod treats as final: the finding then arrives once the fraction is
  fixed.
- With that refinement on it, zod refuses to derive from `robotConfigDoc`:
  `.pick()`, `.omit()`, `.partial()`, `.merge()` and `.extend()` of a key it
  already has throw at runtime, and the type does not show it. `.shape`,
  `.safeExtend()` and `.extend()` with a new key still work. The type and
  the JSON Schema are unchanged.
- The descriptions of a camera's `width` and `height` and of `live.encoder`
  say the rule. The description of `vaapi` names three elements in the order
  the bridge tries them: `vah264enc`, `vah264lpenc`, `vaapih264enc`.

## [15.3.0] — 2026-11-13

### Added

- **`passthrough` on the RTSP camera source**.
  `cameraSource`'s `rtsp` member takes an optional boolean `passthrough`.
  With `true` the bridge forwards the camera's H.264 to live viewers and
  neither decodes nor encodes the live video; absent means `false`, today's
  decode and re-encode. The other three source kinds refuse the key.
- The description of the ROS source's `type` names a third type,
  `foxglove_msgs/msg/CompressedVideo`, and says when a
  `sensor_msgs/msg/CompressedImage` is passed through (its `format` contains
  `h264`, in any case). The schema accepted any ROS type name before and
  still does; the editor snippet now offers all three.
- The descriptions of `width`, `height`, `fps` and `bitrate_kbps` say what
  they mean for a passthrough camera: its live video is not scaled, so
  `width` and `height` must equal the stream's own size; `fps` and
  `bitrate_kbps` are not enforced, `fps` bounds how often a snapshot is
  taken, `bitrate_kbps` is what the track declares.
- The description of `low_bandwidth.camera: reduce` names its exception: a
  passthrough stream is not encoded by the bridge, so it ends as under
  `stop`. `camera_bitrate_kbps` and `passthrough` say the same.
- **`live.encoder`**. An optional key of the `live`
  section that names what encodes live video on the robot: `software` (the
  bridge's own encoder on the CPU, as before), `auto`, `nvenc`, `vaapi` or
  `v4l2`. Every value but `software` sends H.264 from a hardware encoder and
  falls back to software H.264 for the session when that encoder does not
  start. A key present overrides the bridge's ROS parameter `live.encoder`;
  an absent key leaves the parameter in force. It does not apply to a camera
  whose H.264 source is passed through. Each value carries its own
  description for the editor.
- `LIVE_DEFAULTS.encoder` is `software`, and `LIVE_BOUNDS.encoder.values`
  lists the five values in the schema's order, as a read-only tuple. Both
  are written into `constants.json` for the bridge.

## [15.2.0] — 2026-11-13

### Added

- **The `live` section of the configuration document**.
  `robotConfigDoc.live` is optional and strict;
  its one key, `max_packet_bytes`, is an optional integer from 576 to 1350:
  the largest RTP packet the bridge sends, before SRTP, retransmissions
  included. 1350 is the ceiling because the bridge's SRTP library protects
  no packet above 1356 bytes. A key present overrides the bridge's ROS parameter
  `live.max_packet_bytes`. `liveSection` and the type `LiveSection` are
  exported.
- `LIVE_DEFAULTS` (`{ max_packet_bytes: 1200 }`) and `LIVE_BOUNDS`
  (`{ max_packet_bytes: { min: 576, max: 1350 } }`), exported and written
  into `constants.json` for the bridge.

## [15.1.0] — 2026-11-12

### Added

- **Deletion journal: the waiting list**. Two
  intent kinds under a new manifest scope `waitlist`, which has no
  organization:
  - `waitlist.retention`, a cutoff sweep with batch-only ids like
    `ops_global_event.retention`. Its `cutoff_at` is the instant the entries'
    event-based periods were evaluated; replay deletes exactly the frozen rows.
  - `waitlist.withdrawal`, one entry deleted on the person's request, named
    by `entry_id` (never the address), with no batch. Its manifest names
    exactly that entry's row and only deliveries addressed for it.
- `journalManifestRow`: the tables `waitlist`, `waitlist_invitations`,
  `waitlist_invitation_proofs` and `waitlist_consents` join the `uuid_row`
  table list, and two new members name the shared operator mail tables only
  for the waiting list: `waitlist_mail_effect` (`operator_effect_outbox`) and
  `waitlist_mail_delivery` (`operator_effect_mail_deliveries`). Both carry
  the effect's `source_action`, a closed enum of `waitlist_invite`,
  `waitlist_reinvite`, `waitlist_decline` and `waitlist_confirm`, so no
  manifest can name a billing or plan-change effect.
- `journalManifestBinding` refuses waiting-list rows and members outside the
  `waitlist` scope, and object entries inside it. In a `waitlist` manifest a
  delivery and its effect member agree on the source action, and a
  withdrawal names an effect only as the parent of one of its own
  deliveries. Replay deletes an effect only once it has no delivery left.

## [15.0.1] — 2026-11-12

### Fixed

- The description of `billingChangeResponse.charged` says `null` also means
  nothing was charged now (a change scheduled for the period's end, or an
  increase that cost nothing) or the change was charged through Lexware,
  where the charge is in `billing.charges` and there is no Fleetless invoice.
  The `charged` of an accepted change without payment says it is always
  `null`.
- The description of `intent.invoice_id` on a confirmed paid change says it
  names the charge or invoice created for that decision, and when the charge
  was issued through Lexware (`charged` is `null`) the matching
  `billing.charges[].id`; it is absent on a `paid_change` in any other state
  (carried over from fleetless/contracts#67). Descriptions only; the wire
  format does not change.
- The plan catalogue says `audit_export: true` for Basic and Plus, as the
  cloud already behaves: it exports the audit log on every plan.
  `requiredPlanFor('audit_export')` is now `basic`. A catalogue value only;
  the wire format does not change.

## [15.0.0] — 2026-11-06

### Added

- **App collections: structured records an app stores in the cloud.** A
  developer describes them in one document, `collectionsDocument`
  (`COLLECTIONS_FORMAT_VERSION` 1): up to 50 collections of up to 100 fields,
  each field a `collectionFieldType` with its own bounds, a `display` template,
  and an `access` rule per collection saying who may read and write.
  `collectionsDocumentIssues` judges a document and `collectionsAccessWarnings`
  names what its access rules allow; `checkCollectionValue` and
  `normalizeCollectionValue` judge and normalise one value the same way on
  every side, and `parseCollectionFilter` and `parseCollectionSort` read the
  filter and sort of a list request and report every problem with a JSON
  Pointer path. Four JSON templates (`pose2d`, `point2d`, `polygon2d`,
  `range1d`) are built in, and a field may carry an inline JSON Schema.
  `collections:` with nothing under it (YAML null) reads as no collections,
  the form of a template for a new app. A `json` value may nest arrays and
  objects 32 levels deep, and a `text` pattern is at most 1,000 characters;
  the cloud may also refuse a pattern as too complex.
- **Records.** A record travels as an envelope, `collectionRecord`: its system
  fields (id, robot, who and when, revision), the rendered display text and the
  required fields it is missing, with its own values under `values`. Writes
  send `values`, an optional robot and an optional expected revision, and a
  stale revision is answered `record_changed`. Lists take a filter, a search, a
  sort, `expand`, a page of 1 to 500 and a cursor, and reading one record
  takes the same `expand` (`collectionRecordGetQuery`); a page ends at 4 MiB
  of stored values, so only a `null` cursor says a list is at its end. The
  list of deleted records marks each record with `deleted_at` and
  `deleted_by`. Every change keeps a revision, `collectionRevision`, which the
  history route lists (in pages that end at 4 MiB as well) and the restore
  route can bring back. An actor is labelled by display name; an email
  address is shown only to a developer or a server key and to the person
  themselves.
- **Schema lifecycle.** Saving a draft, previewing it, publishing it, listing
  and restoring versions, and purging old history are separate steps. A change
  that would alter or remove data is previewed first: the preview lists its
  effects (ten kinds) and a token that stands for exactly that list, and the
  confirming request sends the token back as `confirm`; the preview also
  carries `source_sha256`, the hash of the draft it is for, which a publish can
  send back so that a draft saved again in between is not published unseen,
  also when there are no effects and so no token. A version can be restored
  together with its data for 90 days, and a version that a restore published
  says whether it put records back (`with_data`) and how many
  (`reverted_totals`).
- **Import and export.** An import is all or nothing and takes two requests, a
  preview that lists at most 1,000 errors with row, column, value and reason,
  and a confirmation with the preview's token; without a token the import
  route answers the preview, and a token that no longer holds is `409
  confirmation_required`. Modes are `upsert` and `mirror`, and a mirror's
  `scope` names a filter or a robot. The export query takes the filter, search
  and sort of a record list.
- **Realtime.** `collection_subscribe` and `collection_unsubscribe` open and
  close a subscription on the client socket, `collection_event` carries
  `created`, `updated`, `deleted`, `removed` and `entered` with the whole
  record, and `collection_subscribe_error` and `collections_schema_published`
  tell a client its subscription failed or its definitions changed. The cloud
  answers an accepted subscription with `collection_subscribed`
  (`collectionSubscribed`, carrying the `request_id`) once it is registered,
  also after a reconnect and a new subscribe, and every change from that frame
  on is delivered as an event: subscribe, wait for it, then list. There is no
  first snapshot. A developer connection names the app in `app_id`; a socket
  holds 50 subscriptions at most, and one that falls too far behind is closed
  with 1013.
- **Limits.** `COLLECTION_LIMITS` names every bound in one place: record size
  (1 MiB), text lengths, select options, filter depth and conditions, page
  sizes, import size (10 MB, 50,000 rows), pattern length, `json` nesting
  depth, the longest text an import error repeats and the write rates (600 a
  minute for an app, 120 for one acting user or key).
- **Routes and codes.** A new route section, App collections, with the
  developer routes under `/api/apps/:id/collections` and the same records,
  import and export for app users and server keys under
  `/api/client/collections`; only the two history purge routes need the Owner
  tier. New error codes `record_referenced`, `record_changed`,
  `collection_not_found`, `collection_removed`, `reference_invalid`,
  `required_missing` and `robot_not_attached`, with their details, and the
  audit actions listed as `COLLECTION_AUDIT_ACTIONS`. `confirmation_required`,
  which organization roles have used since 14.0.0, now also answers a
  publish, restore, purge or import that would change data. Its `details` is
  `{ preview }` here (`confirmationRequiredDetails`, the token in
  `details.preview.token`) and the rename preview itself for a role rename
  (the token in `details.confirm`), so a client that handles both looks for
  `details.preview` first.
- **Plan limits for collections.** `planLimitKey` gains `collection_records`
  and `collection_bytes`, counted per organization across its apps over
  current records only: 25,000 records and 1 GB on Basic, 250,000 and 10 GB on
  Plus, 1,000,000 and 50 GB on Pro, by contract on Enterprise. No add-on
  raises them. `GET /api/org/quotas` carries both as limits (`orgQuotas`,
  `null` when by contract) and as usage, with `collection_history_bytes`
  beside them for information (`orgQuotaUsageCounts`); a write or an import
  that adds data past a limit is `409 plan_limit` naming the key.
- **Collection rights of a role.** `roleCollectionRights` says per collection
  what a role may do: read, create, and update and delete on every record, on
  the role's own only (`own`), or not at all. The effective-rights answer
  (`GET /api/apps/:id/effective-rights`) lists one row per collection of the
  published schema in `collections`, an empty list without one.

### Changed

- **A role key can be written in an app's collections schema.** `referencePlace`
  gains the kind `collection_schema`: the `access` of a collection in the
  published schema or the draft of an app, with the app's id in `app_id`, the
  place in `path` (such as `collections.notes.access.update.own[1]`), `document`
  and, for the published schema, the `new_version` a rename with
  `update_references` would give it. It appears in the role list's `dangling`
  places and in the rename preview. The version such a rename appends is
  audited as `collection_schema.published` with `role_rename` in its details.
  **Breaking (major):** the enum of `kind`
  widens, so an exhaustive `switch` over it needs the new case and a validator
  built from the old artifacts refuses the new places.
- **A role rename can answer `429 rate_limited`.** `PATCH /api/org/roles/:key`
  lists `rate_limited` among its errors: a rename with `update_references` that
  has to rewrite the schema of an app whose collections are busy waits up to
  two seconds, then answers `429` with `retry_after_ms` and changes nothing.
  A schema text it cannot rewrite without losing it (an access rule that is an
  alias, say) refuses the rename with `400 validation_error` naming
  `update_references`, and changes nothing.
- **Deletion summaries count collections.** `appDeletionSummary` gains
  `collection_count` and `record_count`, and `robotDeletionSummary` gains
  `collection_records`, the records that go with the robot per app. All three
  are required fields of responses the server sends, like the other counts.
  A consumer that builds these objects itself (a test double, say) adds them.
- **Quota and effective-rights answers have new required fields.**
  `orgQuotas` gains `collection_records` and `collection_bytes`, and
  `effectiveRightsResponse` gains `collections`. A consumer that builds these
  answers itself adds them, as above; one that only reads them is unaffected.
- **Breaking (major):** `planLimits` requires `collection_records` and
  `collection_bytes`, like its other keys. That is the `limits` of `orgPlan`
  (`GET /api/org/plan`), of every plan catalogue entry and of
  `planChangeDecisionStatusResponse`, and the constant `PLANS`. A consumer
  that builds plan limits itself, or keeps a `Record<PlanLimitKey, ...>`,
  adds both keys, and a validator built from the old artifacts refuses the new
  answers. A consumer that embeds `orgPlan` or `planLimits` in a schema of its
  own (an admin or operator API, say) inherits the two required keys: its
  parsed type changes, every fixture or stored sample of a plan needs
  `collection_records` and `collection_bytes` (`null` is by contract), and a
  plan written before this release, without them, no longer parses. A list of
  limit keys written out by hand (an enum, or a table keyed by limit) does not
  widen with `planLimitKey` and gets the two keys added by hand. The enums that
  do follow it widen as well: `addonCatalogueEntry.raises`,
  `assetPlanLimitDetails.limit` and `planLimitDetails.limit` accept the two new
  keys. The last one is the `details.limit` of `409 plan_limit` for a
  collection write; no add-on raises the keys and an asset refusal never names
  them. An exhaustive `switch` over any of the three needs the two cases.
  `planOverrides` and the `overrides` of an admin plan change accept the two
  keys too, and a validator built from the older artifacts refuses a request
  that names them.

### Removed

- **Breaking (major):** The `robot_details` built-in. `robotDetailsDoc`,
  `putRobotDetailsRequest` and `putRobotDetailsResponse` (with their types and
  the three JSON Schema artifacts), the route `PUT /api/robots/:id/details`,
  and the reserved slug are gone: `RESERVED_SLUGS` is now `bridge_state`,
  `history`, `assets` and `job_history`, so `robot_details` is an ordinary slug
  that a configuration may use. The descriptions of `datapointDescriptor`,
  `datapointListResponse` and the configuration sections name `bridge_state`
  as the only built-in datapoint. Nothing was deprecated first. To move over,
  keep what a robot's details held in a collection with one record per robot
  (`binding: one_per_robot`) in the app's collections document, and read and
  write it with the collection routes; delete the calls of the removed route
  and the code that parsed the removed schemas.

## [14.0.0] — 2026-11-05

Per-app roles are replaced by organization roles. What follows is one major
release; every breaking item is named once, under Removed or Changed.

### Removed

- **Breaking (major):** The per-app role routes: `POST` and `GET
  /api/apps/:id/roles`, `PATCH` and `DELETE /api/apps/:id/roles/:roleId`,
  `PUT` and `GET /api/apps/:id/roles/:roleId/permissions`, and `GET
  /api/apps/:id/roles/:roleId/mcp-tools`. Roles belong to the organization
  from here on. What a role may use is no longer a matrix kept per app: it is
  written in each robot's `fleetless.yaml` (`role` on an entry, `access.rules`,
  `access.assets` and `access.job_history`) and in the organization's defaults
  (`PUT /api/org/roles/defaults`), and what an app takes away is its locks
  (`PUT /api/apps/:id/access`). To carry a per-app role over, create an
  organization role with the role's key, name the key where the matrix granted
  access, and give the app's users and invitations that key.
- **Breaking (major):** The shapes of those routes, with their types and JSON
  Schema artifacts: `role`, `roleListResponse`, `roleRenameRequest`,
  `roleDeleteQuery`, `roleInUseDetails`, `rolePermissions` and
  `mcpRolePreviewResponse`.
- **Breaking (major):** The error codes `role_name_taken`, `role_in_use` and
  `last_role`.
- **Breaking (major):** `appDeletionSummary.role_count`. Deleting an app
  deletes no role, so the preview counts five things, not six.

### Changed

- **Breaking (major):** `clientIdentity.role_id` is replaced by `role`, an
  object with the role's `key` and display `name`, or `null` when the caller
  has no role to name (a developer, a server key, an app user whose key is no
  role). It is part of the `GET /api/client/me` answer and of the realtime
  `auth_ok` frame. A consumer that read `role_id` reads `role.key` now.
- **Breaking (major):** `mcpCapabilities.action_history` is renamed
  `job_history`, without an alias. The capability names the same thing, the
  past jobs of a robot (`GET /api/robots/:id/jobs/history`), and now matches
  the `job_history` of the `fleetless.yaml` `access` section and of the
  organization defaults. It travels in the `capabilities` of
  `mcpRobotDatasheet` (`robots.describe` and `GET /api/robots/:id/datasheet`)
  and is what `capability_required` names beside `assets`. A datasheet
  without `job_history` no longer satisfies the schema, and a consumer that
  read `action_history` reads `job_history` now.
- **Breaking (major):** `app.default_role_id` is replaced by `default_role`,
  the role's key or `null` when the app has none, and `updateAppRequest` no
  longer takes `default_role_id`: a patch that names it is refused. The default
  role is set with `PUT /api/apps/:id/access`, together with the locks. A key
  that names no role is shown as stored and warns. The `robot_ids`
  description no longer says a role decides what an attached robot allows: that
  follows the robot's `fleetless.yaml` and the organization's defaults, less
  what the app locks.
- **Breaking (major):** app users and app invitations hold a role key.
  `role_id` is replaced by `role`, a role key, in `appUser`,
  `createAppUserRequest`, `patchAppUserRequest`, `createAppInvitationRequest`
  and `appInvitation` (so also `pendingAppInvitation`). `role` is optional in
  the three requests, and absent means the app's `default_role`; `appInvitation`
  requires it. `appUser.role` and `pendingAppInvitation.role` are nullable: an
  account, or a pending invitation whose app has no default role, left without a
  key lists with `role: null` and reaches nothing. A malformed key is refused; a
  key that names no role is accepted and grants nothing. `409
  target_state_conflict` now names `default_role` (rule `not_set`) where it
  named `default_role_id`, and a role of another app is no longer a `404`. A
  consumer that sent or read `role_id` sends and reads the role's key now.
- **Breaking (major):** locks follow a slug rename where role grants used to.
  `renameSlugResponse.rewritten_grants` is `rewritten_locks` and
  `slugUsageResponse.grant_count` is `lock_count`: the app locks that list the
  renamed slug now list the new name as well, in every app of the
  organization. A rename that would push a lock past the most slugs it can hold
  is refused with `409 target_state_conflict`, rule `lock_full`.
- **Breaking (major):** `publishConfigResponse` requires `warnings`: every
  warning of the published document, `[]` when it has none. An answer from a
  cloud that does not send it yet no longer satisfies the contract.
- **Breaking (major):** the slugs `assets` and `job_history` are reserved, like
  `bridge_state`, `robot_details` and `history`: `RESERVED_SLUGS` lists them,
  and a configured entry of either name is refused when the document is
  validated. They name the robot-level capabilities, so an exposure of the same
  name would have left the `name` of an `effectiveCapability` ambiguous.
- `POST /api/apps/:id/invitations/:invId/reissue` lists `target_state_conflict`:
  an invitation that holds no role key, in an app with no default role, is
  refused with it (rule `not_set`, field `default_role`) before the old link is
  revoked.
- The mail template variable `role.name` is the display name of the
  organization role the invitee is given.
- The journal kind `app_role.delete` is retired: no producer writes it any more,
  and it stays in the contract so that journals written before still parse and
  replay.

### Added

- Roles in `fleetless.yaml`. `role` — one role key, or a list of keys — is an
  optional field of every entry of `datapoints`, `actions`, `services`,
  `publishers` and `cameras`, and the new optional `access` section holds
  `rules` (each with a `match` glob over the entry's ROS name, optional
  `kinds` and a `role`) and the robot-level `assets` and `job_history`.
  `accessRule` and `accessSection` are exported. The bridge ignores both
  fields.
- The helpers that resolve them, from the package root: `roleKey`, `roleRef`,
  `accessKind`, `matchRosGlob`, `roleClosure`, `roleSatisfies`, `findCycle`,
  `listExposures`, `requirementOf`, `collectRoleRefs` and `roleIssues`, with
  `ROLE_KEY_PATTERN` and `ROLE_KEY_RULE` (the pattern a role key must match
  and the sentence that says so), `ACCESS_KINDS`, `ENTRY_KINDS`,
  `MAX_ORG_ROLES`, `ROLE_NAME_MAX`, `SEED_ROLES`, `SEED_DEFAULTS` and their
  types. `RoleRef` is the type of a `role` field, one key or a list of keys;
  `RoleRefUse`, the result of `collectRoleRefs`, is one place a document names
  a key. `roleIssues` yields the two warnings a document can earn,
  `unknown_role` and `rule_matches_nothing`.
- Organization roles on the wire. Six developer routes, none owner-only:
  `GET` and `POST /api/org/roles`, `PATCH` and `DELETE /api/org/roles/:key`,
  and `GET` and `PUT /api/org/roles/defaults`. The list answers each role with
  its counts and the keys that are written somewhere but are no role; a rename
  with `update_references` that has places to rewrite is two calls, the first
  answered with a preview and a `confirm` token, and one with none applies at
  once. The key `defaults` is reserved and is no role key. Shapes: `orgRole`,
  `orgRoleListResponse`, `danglingReference`, `referencePlace`,
  `createOrgRoleRequest`, `patchOrgRoleRequest`, `roleRenamePreview`,
  `roleDefaultsResponse` and `putRoleDefaultsRequest`, each with its type and
  JSON Schema artifact.
- The error codes `role_cycle` (`400`, `details` is `roleCycleDetails`),
  `role_key_taken` (`409`) and `confirmation_required` (`409`, `details` is
  the preview that carries the token to confirm with).
- The journal kind `org_role.delete`, recorded like `server_key.revoke`.
- App access and effective rights on the wire. `GET` and `PUT
  /api/apps/:id/access` read and replace what an app locks (`locked_kinds` for
  whole kinds of access, `locked` for single exposures of single robots) and
  the role its users get by default; the answer carries `warnings` for what is
  out of step. `GET /api/apps/:id/effective-rights` takes `role` or `user` and
  answers, per attached robot, every capability with whether it is granted,
  where its requirement came from, whether the robot is `reachable` at all and
  the datasheet an MCP session of that role would get. Developer routes, none
  owner-only. Shapes: `appAccess`, `appLock`, `accessWarning`,
  `appAccessResponse`, `effectiveRightsQuery`, `effectiveCapability`,
  `effectiveRobotRights` and `effectiveRightsResponse`.
  The lists of an access name each kind, slug and robot once, and are bounded;
  `MAX_LOCK_SLUGS` is the most slugs one lock can name.
- `revision` on the access of an app. `appAccessResponse` carries the revision
  of the stored access, and the `PUT /api/apps/:id/access` body may send back
  the one it was composed from: when the stored access has changed since (a
  write, a slug rename that extended a lock, a robot detached), the write is
  refused with `409 target_state_conflict`, rule `stale`, and nothing is
  written. Without a `revision` the body replaces what is stored, as before.

## [13.3.0] — 2026-11-05

### Added

- `configAuthor`: a console team member by display name (the local part of the
  email address when the member has none), never a full email address. The
  config draft carries `updated_by` and each published version `published_by`,
  both `configAuthor` or `null`: `null` when nobody has saved yet, when the
  cloud itself rewrote the draft, when the member has since been removed, or
  for rows older than the field. Both are optional on the wire: a consumer
  reads an absent field as unknown, and the cloud always sends it.
- `hostedLogoShape` (`square` or `wide`) and `appAuthConfig.hosted_logo_shape`,
  read-only and derived from the stored image: `wide` when the logo is more
  than one and a half times as wide as it is high, otherwise `square`, and
  `null` exactly when `hosted_logo_url` is `null`. The field is optional on the
  wire: a consumer reads an absent field as unknown, and the cloud always sends
  it.

### Changed

- `HOSTED_LOGO_MAX_BYTES` rises from 100 KB to 512 KB (`524_288`). The logo
  route's notes state the new limit.

### Removed

- The internal route `GET /mcp/welcome` (audience `internal`) is no longer listed: the MCP landing page
  moved to https://fleetless.dev/mcp/.

## [13.2.0] — 2026-11-05

### Changed

- Robot and app deletion, bridge-token rotation, server-key minting, rotation
  and revocation, and asset sync and clear no longer need the Owner tier. The
  eight routes (`DELETE /api/robots/:id`, `POST /api/robots/:id/token/rotate`,
  `DELETE /api/apps/:id`, `POST /api/apps/:id/server-keys`,
  `POST /api/apps/:id/server-keys/:keyId/rotate`,
  `DELETE /api/apps/:id/server-keys/:keyId`,
  `POST /api/robots/:id/assets/sync`, `DELETE /api/robots/:id/assets`) carry
  `ownerTier: false` and no longer list `tier_required`, so a developer is
  never answered with it. Statuses, schemas and the remaining errors are
  unchanged.

## [13.1.0] — 2026-11-03

### Added

- `retention_range` member of `journalManifestRow` for retention sweeps of
  `datapoint_series_samples` and `bridge_latency_buckets`. One row names an
  expired time range (`table`, `org_id`, `robot_id`, optional `series_id`,
  `from` inclusive, `cutoff` exclusive, `row_count` and a SHA-256
  `rows_digest` of the sorted row keys the range held when it was frozen)
  instead of one manifest row per deleted row. Replay deletes the rows of the
  range and none at or after its cutoff. `journalManifestBinding` accepts
  ranges only under `history.retention`, `history.slug_delete` and
  `latency.retention`, bound to the intent's organization, robot, series and
  cutoff, with no overlap inside one robot. The per-row `history_sample` and
  `latency_bucket` members stay valid for journals written before.

## [13.0.1] — 2026-11-03

### Fixed

- Corrected the `cancellation_document_url` and invoice PDF route descriptions:
  Cloud always returns `null` for cancellation document URLs and does not
  serve cancellation PDFs; cancellation documents are held in Lexware.
  `cancelled` and the wire schemas are unchanged.

## [13.0.0] — 2026-11-02

### Changed

- **Breaking (major):** C.4 billing decision snapshots require a `period.anchor`
  discriminator and nullable `future_price_replacement`. Existing periods keep
  their date fields under `existing_period`; first paid checkout can instead
  carry approved conditional timing under `on_first_successful_payment`, with
  no fixed dates and a cycle matching the selection. Paid/plan changes require
  existing periods. A replacement identifies the future agreement and its
  visible server-rendered statement.
- Owner acceptance history also recognizes `amendment` and `price_offer`.
  Declines remain outside that list.

### Added

- Strict organization Terms/price offer schemas, four authenticated routes,
  explicit acceptance/decline and recovery shapes, canonical string queries,
  and `legal_offer_unavailable`. H.3 snapshots and decisions have `dpa: null`.
- Strict first-checkpoint, registry-transition and registry-activation receipt
  bodies/envelopes for the private Cloud/Ops deletion journal, with matching
  JSON Schemas. Shape validation does not verify signatures or authorize restore.
- Strict v2 deletion-intent bodies/envelopes with 45 operation kinds, 48 closed
  identity branches and kind-bound protected-manifest references. Protected
  deletion manifests add seven scope arms, typed row and object memberships,
  frozen cutoff or explicit-set batches and exact candidate intent binding.
- Strict v2-activation and generation checkpoint bodies/envelopes and final
  drain seal. Zod validates successor, changed-generation and cutoff relations;
  JSON Schema consumers must enforce cross-field relations separately.
- Mixed v1/v2 journal export and closed mirror-attempt shapes, including
  unexpected delete markers and inventory failures, plus typed evidence refs,
  whole/scoped access proofs and signable replay-receipt envelopes. Failed scopes
  and incomplete mirror inventory remain reportable but cannot pass the gate.

These additive shapes have generated JSON Schemas. They do not verify original
signed bytes, protected readbacks, complete source coverage or live replay, and
do not activate C0, a producer or a restore gate.

## [12.1.0] — 2026-11-02

### Added

- `file_limit` on a `refused` asset sync failure carries the enforced per-file
  limit and known file size through Bridge progress and Cloud sync status.
  Store-full `details` stays separate; failure kinds are unchanged.

## [12.0.0] — 2026-11-02

### Changed

- **Breaking (major):** The public `GET /api/client/providers` response now
  requires `two_factor: off | optional | required`, the app's two-factor
  policy. It does not describe a person's enrollment state. Older responses
  without this field no longer satisfy the contract.

### Fixed

- Corrected the exported `Job.state` and `JobRun.state` descriptions of final
  `lost` causes, including terminal status without a recoverable result, and
  the `job_lost` fallback for a bridge loss frame without an explicit error.
  Wire shapes and error codes are unchanged.

## [11.0.0] — 2026-11-02

### Added

- `cancelled` invoice status, required nullable `cancellation_document_url` for
  historical Cloud invoices, and optional `kind=invoice|cancellation` on the
  owner-only invoice PDF route. Omitting `kind` still returns the original PDF.

### Fixed

- Corrected billing error and route notes for interrupted Mollie charges,
  `charge_in_progress`, and first-checkout reuse or `checkout_open` refusal.

## [10.1.0] — 2026-11-01

### Added

- Owner-only held-job recovery request and response for an audited physical-stop
  assertion (`operator_verified_stopped`), and optional cloud-observed
  `bridge_state.health_reason` for unanswered job queries. No bridge frame
  changes.

## [10.0.0] — 2026-11-01

### Added

- Owner-only C.4 display for eligible checkout and paid-change intents, and
  nonbinding `POST /api/org/plan/change/prepare` plus Owner decision lookup.
  The display carries a Cloud-issued, short-lived proof, immutable legal
  references, verified buyer/VAT details, and exact price and period values.
- `accepted_no_payment` intent variant for confirmed zero-charge changes.

### Changed

- **Breaking:** Checkout and billing-change starts are nonbinding drafts;
  `accept_terms` is deprecated and cannot confirm an order. Checkout and
  paid-change confirmation, and final `PUT /api/org/plan/change`, require
  `confirmation_proof`. The final Basic PUT alone accepts an optional
  cancellation reason of up to 500 input characters. The former direct
  `POST /api/billing/cancel` is rejected after the C.4 gate is active.
- **Breaking:** Billing-change and intent responses distinguish draft,
  payment-started, and accepted-without-payment results; an immediate
  accepted change is no longer returned by the start route.

## [9.1.0] — 2026-11-01

### Changed

- Defined `job_lost` on a final `lost` job for a terminal goal whose result
  remains unavailable after the bounded wait, or for a loss with no more
  specific cause; `error.message` distinguishes them. Pre-terminal action
  server disappearance remains `action_server_lost`, and a confirmed job
  unknown to the bridge remains `job_unknown_to_bridge`. The existing codes,
  public Job shape and wire schemas are unchanged.

## [9.0.0] — 2026-11-01

### Added

- Internal `POST /console/support/renew/fail` contract with a strict
  original-bearer/PKCE request and typed no-store refusal pairs. Cloud ends
  only a pending, current-generation flow within its 120-second proof window;
  a stale tab cannot end the winning support session. Console must first
  verify one-use signed Operator failure evidence bound to its browser flow;
  browser callback parameters alone cannot trigger the Cloud call. This
  prerequisite adds no field to the strict Cloud request.
- Owner-only `GET /api/org/legal/acceptances` and the additive
  `legalAcceptanceListQuery`, `legalAcceptanceVersionRow`, and
  `legalAcceptanceListResponse` schemas. Pages expose stored Terms and
  applicable DPA version references with an opaque cursor; Cloud enforces
  organization scope, Owner access, and cursor decoding.

### Changed

- MCP and REST reference descriptions name the bundled tool actions
  (`robots.list`, `robots.describe`, `camera.snapshot`, and others). Exported
  wire shapes and endpoint paths are unchanged.
- **Breaking:** `waitlistRequest` requires `consent_text_version` for the F.1
  wording shown by the form. `putAppAuthUrlsRequest` requires explicit
  `operator_info_url` and `privacy_policy_url` keys; `null` clears a link.
  `appAuthConfig` returns both nullable fields for legacy apps.
- The four default customer-app mails include the D.2 app-operator footer
  when both legal links are set. A missing link omits the whole footer for
  legacy security mail; the cloud owns the temporary reset and sign-in-code
  exception and gates new access flows.

### Added

- Separate versioned Terms and DPA reference schemas and initial `1.0`
  identifiers, dated `2026-11-01`, with permanent version URLs. A DPA reference
  is `null` only in an acceptance context where it does not apply.
- `WAITLIST_F1_TEXT_VERSION` (`F.1:1.0`) and the `app.operator_info_url` and
  `app.privacy_policy_url` mail-template variables.

## [8.2.0] — 2026-10-30

### Added

- Customer-confirmed controller register schemas and owner-only `GET` and `PUT /api/org/controller-register` routes. Optional privacy contact and EU representative can be explicitly cleared; register data never comes from billing.

## [8.1.0] — 2026-10-28

### Added

- Internal, additive shapes for Block D support sessions: `supportSessionInfo`,
  `supportTokenRequest`, `supportTokenResponse` and `authMeSupportResponse`
  (`authMeResponse` extended with an optional `support` block). New
  `audience: 'internal'` routes `POST /console/support/token` (exchanges an
  operator's one-time support grant for a console session scoped to one org,
  server to server only, RFC 6749 §5.2 `oauthError` refusals, sixty minutes,
  no refresh token) and `POST /api/auth/support/end` (ends the calling
  support session; any non-support token answers `403 forbidden`). New
  error codes `support_read_only` and `support_forbidden`. None of this is
  in the public developer reference: the public route entries and
  `authMeResponse` itself are unchanged.

## [8.0.0] — 2026-10-19

### Changed

- **Breaking:** `billingView` requires `issuer` (`cloud` or `lexware`) and
  `charges`. `charges` lists only due charges with issuer `lexware` —
  never a pre-cutover charge, a legacy payment or a late USD collection,
  which have no Lexware intent and stay in `invoices` or nowhere.
  `invoices` is now documented as the Cloud-issued invoices from before
  the cutover: read-only, and it never grows after it. New
  `POST /api/billing/charges/:id/pay` pays one due charge, the same body
  as `POST /api/billing/invoices/:id/pay`; that route now answers `404
  not_found` for a due charge's id after the cutover — it reads a
  historical open `FL-…` invoice only, same as
  `GET /api/billing/invoices/:id/pdf`. New `purchaseHoldReason` values
  (`lexware_contact_pending`, `lexware_contact_changed`,
  `issuer_cutover_in_progress`, `lexware_issuance_paused`) describe the
  Lexware-side integration holds during and after the cutover.

## [7.1.0] — 2026-10-19

### Added

- `GET /api/billing/documents`, `GET /api/billing/documents/:id` and
  `GET /api/billing/documents/:id/file`: a read-only view of the org's
  finalized Lexware billing documents (invoices, credit notes, down-payment
  invoices and bookkeeping vouchers), with the e-invoice profile (`NONE`,
  `EN16931`/ZUGFeRD, `XRechnung`) and the files each document offers. The
  list is complete or an error, never truncated. New error code
  `billing_documents_unavailable` for a Lexware answer this cloud cannot
  turn into a complete, trustworthy response.

## [7.0.0] — 2026-10-18

### Changed

- **Breaking:** new paid purchases require company billing details. Other EU
  countries require a VAT ID, non-EU purchases a Tax ID, and US purchases a
  two-letter state. Owner edits can update company name, address/state and Tax ID.
  Historical person payers and USD accounts/invoices remain readable.
- **Breaking:** `vatFor` consumes a definitive VIES verdict and confirmation
  identifier, returning `eligible`, `pending` or `refused`. Unavailable VIES or
  a missing identifier never authorizes reverse charge. Public VAT checks expose
  pending reasons without protected evidence; an unsettled account may have `vat: null`.
- **Breaking:** catalogue prices and new charge/quote helpers are EUR-only.
  USD amounts are read from historical snapshots, never recalculated as new prices.
- **Breaking:** checkout, paid changes, invoice payments and method changes require
  a stable `operation_key`. Their intent responses distinguish unpaid pending,
  eligible, refused and held states from `payment_started`. Hosted redirects live
  at `payment.checkout_url` only after a persisted payment exists. A paid change
  can carry its intent alongside the resulting billing view.

### Added

- Owner intent lookup by operation key or intent ID, and current-quote confirmation
  with quote revision and buyer fingerprint. Typed conflict details return the
  current intent for stale confirmations and identify conflicting key reuse.
- Explicit integration holds for legacy USD invoices, legacy payers and unresolved
  zero-amount mandate setup. Invoice-paying Apple Pay is a separate operation.
  These holds do not authorize a migration or a new provider payment.

## [6.5.0] — 2026-10-11

### Added

- The internal auth-portal route template `GET /waitlist-invite/:token`,
  unauthenticated and rate-limited, for waiting-list invitations to a new
  Basic organization. It describes the browser-proof redirect and invalid
  link handling without publishing recipient links or secret values.

### Changed

- Console signup route notes describe the invite-bound exception under
  `SIGNUP_MODE=closed`. Ordinary public signup remains closed; the existing
  signup auth/rate-limit metadata and team invitation routes are unchanged.

## [6.4.0] — 2026-10-09

### Changed

- **Final releases publish under the npm dist-tag `staging`;** `latest` moves
  when the release is promoted to production, and never backwards. `npm i
  @fleetless/contracts` therefore installs what runs in production. A release
  that is still being tested is installable by its version number or as
  `@fleetless/contracts@staging`. Pre-releases stay under `next`. No wire
  shape changes.

## [6.3.0] — 2026-10-05

### Added

- **Billing.** `src/billing.ts`: `EU_COUNTRIES`, `countryCode`,
  `currencyForCountry`, `normalizeVatId` and `viesCountry`; `vatFor`, who
  may pay and at which VAT rate (Germany 19 %, a company in another EU
  country with a VAT ID VIES confirms 0 % reverse charge, outside the EU
  0 %, everyone else refused with a named rule); the money functions in
  integer cents (`periodNetCents`, `periodDays`, `remainingDays`,
  `prorateCents`, `changeNetCents`, `chargeAmounts`, `checkoutQuote`); and
  the dunning schedule `BILLING_RETRY_DAYS` and `BILLING_LOCK_DAY`.
- **The billing read model and requests.** `billingView` (the account, the
  payment method on file, the `payment_method_options` a change may offer
  now, the last 24 invoices), `billingAccount`, `billingInvoice`,
  `paymentMethod`, `billingDetails` and `billingAddress`;
  the requests `checkoutRequest`, `vatIdCheckRequest`,
  `billingChangeRequest` (absolute counts, not deltas),
  `billingCancelRequest`, `billingDetailsUpdate` and
  `paymentMethodChangeRequest`; the answers `checkoutResponse`,
  `checkoutStatus`, `vatIdCheckResponse` and `billingChangeResponse`. Each
  has a JSON Schema in `artifacts/schema/`.
- **Card, PayPal and Apple Pay.** `paymentMethodKind`
  (`card | paypal | applepay`) is what `paymentMethodChangeRequest` names
  and what `paymentMethod` shows: `applepay` carries the card fields,
  because Mollie stores an Apple Pay mandate as a card mandate. A change
  to Apple Pay may be refused with `400 validation_error`, rule
  `applepay_needs_open_invoice`, where it can only be made while paying an
  open invoice; `payment_method_options` says which applies.
- **The VAT-ID hold and chargebacks** (descriptions only). A renewal held
  by the VAT ID is a due charge without an invoice number until it is
  paid: `dunning.invoice_id` names it, `failure` is `vat_id_invalid`, and
  `POST /api/billing/invoices/:id/pay` answers `409 target_state_conflict`,
  rule `vat_id_invalid`, while it is held. A charged-back payment is never
  recharged automatically: `next_retry_at` is `null`, `failure` is
  `charged_back`.
- **The `billing` route section**, twelve routes: `GET /api/billing`, the
  checkout and its status, the VAT-ID check, billing details, changes,
  the payment method, cancel and resume, an invoice's PDF and paying an
  open invoice, all owner-tier; and Mollie's webhook
  (`POST /api/billing/mollie/webhook`, internal, no auth).
- **`billing_unavailable`** (`503`): this cloud has no payment provider
  configured, so it takes no payments. Retrying does not help.
- **`payment_provider_unavailable`** (`502`): Mollie did not answer, or
  answered with an error; nothing was charged. `details` is
  `paymentProviderUnavailableDetails` (`provider`, Mollie's HTTP `status`
  or `null` for a timeout). Retrying may work.
- **`history_migrating`** (`409`): a slug rename refused while the robot's
  recorded history is being migrated to a new storage layout. Temporary;
  nothing is written, and the same request succeeds once the migration has
  finished. Listed on `POST /api/robots/:id/config/rename-slug`. A consumer
  that switches exhaustively over `ErrorCode` gains one case.

### Changed

- **`PATCH /api/admin/orgs/:id/plan`** lists `target_state_conflict`: rule
  `billed` when the org has a billing account and the change would touch
  its currency or period.
- The notes of **`PUT /api/org/plan/change`** and the admin route no longer
  say payment is missing; an upgrade of a billed org goes through the
  billing routes.
- `POST /api/robots/:id/config/rename-slug`: the summary and notes, and the
  `renameSlugRequest` doc comment, now say the history moves with the name
  without rewriting stored samples, and that samples sent under the old slug
  before the publish join the renamed history. No wire shape changed.

## [6.2.0] — 2026-10-04

### Added

- **`file_too_large`** (`413`): one asset file is larger than
  `ASSET_FILE_MAX_BYTES` (one gigabyte, every plan, the URDF included).
  `details` is `fileTooLargeDetails`: `max_bytes` and `size_bytes`, the
  announced size or, when none (or a false one) was announced, the bytes that
  arrived; `null` only when the body limit stopped the upload.
  `ASSET_FILE_MAX_BYTES` is in `constants.json`. `plan_limit` and
  `quota_exceeded` on an asset upload now mean only that the store is full.
- **`plan_limit` in `clientOidcErrorCode`.** A federated sign-in that would
  create an app user beyond the org's plan `app_users` limit now redirects
  with `?error=plan_limit`, so an app can tell that the plan is full.
  `quota_exceeded` keeps one meaning there: the `max_end_users` protection
  ceiling, which also covers orgs still on the beta. A consumer that switches
  exhaustively over `ClientOidcErrorCode` gains one case.

### Changed

- **`POST /api/bridge/assets`** lists `file_too_large` and `plan_limit` among
  its errors, and its notes describe the per-file limit instead of a bare
  `413`.

## [6.1.0] — 2026-10-03

### Added

- **The plan catalogue.** `src/plans.ts`: `planId` (`basic`, `plus`, `pro`,
  `enterprise`, cheapest first in `PLAN_ORDER`), and per plan in `PLANS` the
  limits (`planLimits`: `seats`, `robots`, `apps`, `app_users`,
  `live_video_ms_per_month`, `asset_bytes_per_robot`, `history_days`,
  `audit_days`; `null` means by contract), the feature flags
  (`planFeatures`), the prices in integer cents excluding VAT
  (`planPrices`: EUR and USD, monthly and yearly; `null` on request) and the
  support tier. `ADDONS` lists the Pro add-ons and the limit each raises.
  `usdCentsFromEurCents`, `yearlyEurCents` and `pricesFromEurMonth` state the
  price rule (USD = EUR × 1.15 up to the next whole dollar, yearly = twelve
  months less 15 %); `requiredPlanFor` and `nextPlanRaising` name the plan
  that unlocks a feature or lifts a limit.
- **The organization's plan.** `GET /api/org/plan` (`orgPlan`): the plan, its
  effective `limits` (the catalogue row raised by `addons` or an operator's
  `overrides`), `features`, fresh `usage` (`orgPlanUsage`), any
  `pending_change` (`pendingPlanChange`), an `orgLock` and, for an
  organization still on the beta, `switch`. `PUT /api/org/plan/change`
  (`planChangeRequest`, Owner tier) records the owner's move to a lower
  plan or a cancellation; everything not named in `keep` (`planChangeKeep`)
  is deleted when the change takes effect, never before: at
  `period_ends_at`, at once for an org that is locked, or at the switch
  date for an org still on the beta. `DELETE /api/org/plan/change` (Owner
  tier) withdraws one still pending.
- **The admin plan route.** `PATCH /api/admin/orgs/:id/plan`
  (`adminPlanChangeRequest`) lets the operator change an org's plan,
  add-ons, limit overrides (`planOverrides`), currency or billing period at
  once, never queued. A new `RouteAuth` value, `ops`: a bearer token the
  operator holds (`OPS_API_TOKEN`), reachable only on the cloud's private
  address — every public host answers `404` for `/api/admin/*`.
- **The plan errors.** `409 plan_limit` (`planLimitDetails`, or
  `assetPlanLimitDetails` for an asset-storage refusal), `403 plan_required`
  (`planRequiredDetails`) and `403 org_locked` (`orgLockedDetails`), answered
  before anything is written.
- **Two small additive changes that ride with the plan work.**
  `liveSessionEndReason` gains `plan_limit`: a live session ended because the
  org's monthly video limit was reached. `auditActor.kind` gains `fleetless`,
  for an event the platform recorded with no member behind it — the admin
  plan route, a queued change landing, a lock taking effect, the beta
  switch.

## [6.0.0] — 2026-10-02

### Added

- **App sign-in methods, two-factor policy, hosted pages and look.**
  `appAuthConfig` gains `sign_in_methods` (`appSignInMethods`: `password`
  and/or `email_code`, at least one; default password only), `two_factor`
  (`appTwoFactorPolicy`: `off`, `optional`, `required`; default `off`),
  `app_url` (`appHomeUrl`), `hosted_accent` (`hostedAccent`, `#rrggbb`
  lowercase), and the read-only `hosted_logo_url` and `hosted_pages`
  (`appHostedPages`) — the Fleetless-hosted page each unset URL falls back
  to. New slices `PUT /api/apps/:id/auth-config/sign-in`
  (`putAppAuthSignInRequest`) and `…/look` (`putAppAuthLookRequest`), and
  the logo as a raw PNG or SVG body at `PUT` and `DELETE
  /api/apps/:id/auth-config/logo` (`HOSTED_LOGO_TYPES`,
  `HOSTED_LOGO_MAX_BYTES`, 100 KB).
- **App-user two-factor state and reset.** `appUser.two_factor` (`enabled`,
  `enabled_at`, `recovery_codes_left`), and `DELETE
  /api/apps/:id/users/:userId/two-factor` resets it and ends the user's
  sessions.
- **Email-code sign-in for app users.** `POST /api/client/login/code`
  (`clientLoginCodeRequest`, a `202` decoy for every address) mails six
  digits valid ten minutes; `POST /api/client/login/code/verify`
  (`clientLoginCodeVerifyRequest`) spends them. The mail kind `login_code`
  joins `mailTemplateKind`, with its default template and the variables
  `code` and `expires_in_minutes`.
- **TOTP two-factor for app users.** `clientSignInResult`, the union of
  `sessionTokens` and `twoFactorChallenge`, is what every sign-in step
  answers. `POST /api/client/two-factor/verify`
  (`clientTwoFactorVerifyRequest`), `…/setup` (`clientTwoFactorSetupRequest`,
  answering `twoFactorSetupResponse`), `…/setup/confirm`
  (`clientTwoFactorSetupConfirmRequest`, answering
  `clientTwoFactorSetupConfirmResponse`: ten recovery codes and the
  session), and `DELETE /api/client/two-factor`
  (`clientTwoFactorDisableRequest`). Shared by both identity spaces:
  `loginCode`, `totpCode`, `recoveryCode` and `recoveryCodesList`.
- **Developer sign-in by emailed code and passkey, with second factors.**
  The portal steps for `/console/oauth` and `/mcp/oauth` —
  `developerSignInRoutes(prefix)`: code, second step, recovery code,
  passkey, and the setup when the org requires two-factor — and console
  sign-up by email, code (`POST /console/oauth/signup/code`) and
  organization. A developer manages their own passkeys, authenticator and
  recovery codes at `GET /api/auth/two-factor` (`developerTwoFactor`),
  `/api/auth/passkeys` (`webauthnOptionsResponse`, `createPasskeyRequest`,
  `createPasskeyResponse`, `renamePasskeyRequest`, `developerPasskey`),
  `/api/auth/totp` (`totpConfirmRequest`, `totpConfirmResponse`) and `POST
  /api/auth/recovery-codes` (`recoveryCodesResponse`).
- **An org can require two-factor.** `org.require_two_factor`, set by owners
  through `PATCH /api/org`; `fleetlessUser.two_factor` reports each member's
  factors, and `DELETE /api/org/users/:id/two-factor` lets an owner reset a
  member's.
- **The hosted app pages** under `/app/:appIdentifier` on the auth portal,
  nineteen internal HTML routes: the MCP sign-in, the two-factor steps, the
  invitation, reset, verification, forgot-password and sign-up pages, and
  the app's logo.
- **Error codes `invalid_code`** (details `invalidCodeDetails`:
  `attempts_left`) **and `method_not_allowed`.**

### Changed

- **Nothing is refused for a missing app URL.** An unset `invite_url`,
  `verify_url`, `reset_url` or `mcp_login_url` falls back to the hosted
  page: mailed invitations, self-registration, resets and MCP sign-in work
  before an app has pages of its own, and the per-app MCP authorize no
  longer answers `409 target_state_conflict` for a missing
  `mcp_login_url`.
- **Every app-user sign-in step answers `clientSignInResult`.** `POST
  /api/client/login`, `…/verify-email`, `…/password/reset/confirm` and
  `…/invitations/accept` answer a `twoFactorChallenge` instead of tokens
  when the person has an authenticator or the app requires one. `POST
  /api/client/oidc/exchange` still answers tokens: the identity provider
  owns that sign-in.
- **`clientRegisterRequest.password` and
  `clientAcceptInvitationRequest.password` are optional**: required while
  the app's password method is on, refused while it is off.
- **`mcp_login_url` moved from the `mcp` slice to the `urls` slice**, which
  also takes `app_url`; `putAppAuthMcpRequest` is `mcp_enabled` alone.
- `clientProviderListResponse` gains `sign_in_methods`, `clientIdentity`
  gains `two_factor_enabled`, `patchOrgRequest` takes `name` and
  `require_two_factor`, both optional and at least one, and
  `acceptTeamInviteRequest` takes an optional `display_name` and no
  password. The default invitation mail no longer asks the invitee to
  choose a password.
- **`appInvitation.accept_url` is never `null`**: an app with no
  `invite_url` gets the hosted invitation page's link.
- **`appMailTemplateListResponse.templates` holds up to four** (was three),
  with `login_code`.
- **The portal's identify step mails a sign-in code** (`POST
  /console/oauth/identify`, `POST /mcp/oauth/identify`) instead of handing
  back a password step, and answers the same for every address.
- **A password reset and a password change are refused with `403
  method_not_allowed`** while the app has the password method off — `POST
  /api/client/password/reset`, `…/password/reset/confirm`,
  `…/password/change` and the developer's `POST
  /api/apps/:id/users/:userId/reset-password`.

### Removed

- **The developer password; this is why the release is a major.** The
  schemas `developerLoginRequest`, `passwordResetRequest`,
  `passwordResetConfirm`, `signUpRequest` and `signUpResponse`, and the
  routes `POST /api/auth/signup`, `POST /api/auth/password/change`, `POST
  /api/auth/password/reset`, `POST /api/auth/password/reset/confirm`, `GET
  /reset-password`, `GET /reset-password/:token`, `POST
  /console/oauth/login` and `POST /mcp/oauth/login`. Fleetless users sign
  in by emailed code or passkey; the portal sign-up is the one way to
  create an organisation. `passwordChangeRequest` stays, for `POST
  /api/client/password/change`. The newly required fields above
  (`appUser.two_factor`, `org.require_two_factor`,
  `fleetlessUser.two_factor`, `clientIdentity.two_factor_enabled`,
  `clientProviderListResponse.sign_in_methods`) and the narrowed `mcp`
  slice break existing readers as well.

## [5.3.0] — 2026-10-02

### Added

- **`feedbackRequest` and `feedbackResponse`** (`FeedbackRequest`,
  `FeedbackResponse`) for the new `POST /api/feedback`: a developer's
  message to the people who build Fleetless, `{ kind, message, page }` with
  `kind` one of `FEEDBACK_KINDS` (`idea`, `problem`, `question`, `other`), a
  trimmed message of at most `FEEDBACK_MESSAGE_MAX` (5000) characters and
  the console path it was sent from. The route answers `202` with
  `{ id, mail }`: the message is stored before any mail is tried, so `mail`
  (`sent`, `failed`, `not_configured`) never means it was lost. Rate
  limited to 10 per developer per hour. Published as the artifacts
  `feedback-request` and `feedback-response`.
- **`jobActor.name`**: the person's display name when the job started,
  required and nullable — `null` for a server key, a person without a name
  and runs recorded before this version; show `label` then. `jobActor`
  stays non-strict, so a consumer on 5.2.0 strips the new key rather than
  refusing the run. Changes the artifacts `job-actor`, `job-run` and
  `job-run-list-response`.
- **`roleRenameRequest`, `roleDeleteQuery` and `roleInUseDetails`**
  (`RoleRenameRequest`, `RoleDeleteQuery`, `RoleInUseDetails`) for the new
  `PATCH` and `DELETE /api/apps/:id/roles/:roleId`: rename a role
  (`409 role_name_taken` on a clash), or delete it, moving its app users,
  pending invitations and default-role status to `move_to`. Without
  `move_to` a held role answers `409 role_in_use` with
  `{ users, invitations, is_default }`; the app's only role answers
  `409 last_role`. The three codes join `ERROR_CODES`. `role.builtin` no
  longer says built-in roles cannot be renamed or deleted, and the create
  route's note now states the 60-character limit `role.name` always had.
  Published as the artifacts `role-rename-request`, `role-delete-query`
  and `role-in-use-details`.
- **`auditQuery.target_id`**: only the events about one target — for a
  robot also those that name it in `details.robot_id`, so a robot's log
  includes what was started on it. A string, since target ids are not all
  uuids. `GET /api/audit/export` takes it too. Changes the artifact
  `audit-query`.

## [5.2.0] — 2026-09-30

### Added

- **A cancel can be limited to the bridge's own job.** `cancel`
  (`cloudCancel`) gains an optional `own_only: boolean`; absent means
  `false`, today's meaning. With `true` the bridge cancels the named job
  only if it started it itself: a `job_id` it does not hold — typically an
  `unknown` job — cancels nothing, where without the flag it cancels every
  external goal on the action. The cloud sets it on the cancels it sends on
  its own (a republish's reset and its resend at the next hello), so a
  republish never stops a goal Fleetless did not start; a user's cancel
  never sets it. `LATEST_BRIDGE_VERSION` is `6.1.0`, the first bridge that
  honours it. The protocol stays 5.

## [5.1.0] — 2026-09-30

### Added

- **`cancelRejectedDetails`** (`CancelRejectedDetails`): the `details` of a
  `cancel_rejected` refusal, `{ goals }` with at least one `{ job_id,
  goal_id, return_code }` — every goal the cancel reached, accepted ones
  included, with its `CancelGoal` return code (`CANCEL_RETURN_CODES`, or
  `null` when that goal's server did not answer). A consumer parses the
  refusal instead of reading its shape from prose. Published as the
  artifact `cancel-rejected-details`. The wire does not change: the cloud
  already sends this shape.

## [5.0.0] — 2026-09-30

### Added

- **Protocol 5: `unknown` jobs, external goals, and a hard cut of protocols 3
  and 4.** `PROTOCOL_VERSION` is 5 and the only version served: protocols 2,
  3 and 4 are unsupported from this release on, with no sunset window, and
  `PROTOCOL_VERSIONS` holds the single entry `{ version: 5, bridge_from:
  '6.0.0' }`; `LATEST_BRIDGE_VERSION` is `6.0.0`. `jobState` gains `unknown`,
  a non-terminal state for a job the cloud has lost sight of — its error
  `bridge_disconnected` or `bridge_timeout`, both of which used to settle the
  job `lost` — so `lost` is final and only ever follows a statement of the
  bridge. `job` gains a required `origin` (`jobOrigin`: `fleetless` or
  `external`), and `job_update` gains a required `origin` and `goal_id`
  (the ROS 2 goal id, `null` for a service job), because the bridge now
  reports every goal on a published action, including ones it did not send.
  New frames `job_query` (`cloudJobQuery`) and `job_status`
  (`bridgeJobStatus`, `bridgeJobStatusEntry`) let the cloud ask a connected
  bridge how specific jobs stand. New error codes: `bridge_too_old`, the
  `hello_error` for a bridge below protocol 5, naming bridge `6.0.0`; and
  `job_unknown_to_bridge`, the final `lost` reason when the bridge does not
  know a job and nothing it cannot attribute runs on the job's action.
- **A cancel is answered with each goal's `CancelGoal` return code.**
  `cancel` gains a required `request_id`; the bridge answers with the new
  frame `cancel_result` (`bridgeCancelResult`, `bridgeCancelResultEntry`):
  every goal the cancel reached, with its `job_id`, `goal_id` and
  `return_code` (`CANCEL_RETURN_CODES`, `null` when the server did not
  answer). A cancel naming a `job_id` the bridge does not hold cancels every
  external goal on the action, never one of the bridge's own jobs. New error
  code `cancel_rejected`: the server answered `ERROR_REJECTED`, and the
  caller is refused, not told the cancel succeeded. `reportedJobState`, every
  state but `unknown`, is what `job_update`, `job_status` entries and
  `hello.active_jobs` accept, so a bridge claiming `unknown` fails validation.
  `POST /api/robots/:id/jobs/:slug/cancel` lists the answers this adds:
  `409 cancel_rejected`, `504 bridge_timeout`, and `502` with the bridge's
  own code (`unknown_slug`, `action_server_lost`, `internal_error`).

### Removed

- **Protocols 2, 3 and 4, and an origin-less `job`; this is why the release
  is a major.** A bridge below `6.0.0` is refused at `hello`, and a `job` or
  `job_update` literal without `origin` (or a `job_update` without
  `goal_id`) no longer parses, nor does a `cancel` without `request_id`.

## [4.0.0] — 2026-09-29

### Added

- **Protocol 4: a job heartbeat, and a vanished action server ends its job.**
  Protocol bumped: bridges from `5.0.0`, and protocol 3 sunsets
  2026-12-28 (protocol 2 sunset 2026-12-21). The bridge now sends a
  `job_update` heartbeat every `JOB_HEARTBEAT_INTERVAL_MS` for every running
  job, and ends a job whose action server vanished `lost` with
  `action_server_lost` instead of leaving the cloud to guess; `job_lost`
  gains an optional `error` that can say the same. `JOB_HEARTBEAT_TIMEOUT_MS` bounds a protocol-4 job's
  silence once it has been heard from at all; `patience_ms` now bounds only
  the acceptance gap on such a job (unchanged for protocol 3, which sends no
  heartbeat). `JOB_OFFLINE_GRACE_MS` (five minutes) replaces the informal
  one-minute disconnect grace a job got before. `errors.ts` documents
  `action_server_lost` and every job error code already in use that had
  never been written down: `action_failed`, `goal_rejected`,
  `goal_send_failed`, `result_failed`, `goal_uncontrollable`,
  `bridge_disconnected`, `config_changed`.

## [3.0.0] — 2026-09-22

The protocol window carries over unchanged: `LATEST_BRIDGE_VERSION` is still `4.0.0`, and protocol 2 still sunsets 2026-12-21. Everything below is the REST surface.

### Added

- **Auth-config as three slices, not one document.** `putAppAuthRegistrationRequest` (`self_registration`, `allowed_domains`, `allowed_origins`), `putAppAuthUrlsRequest` (`invite_url`, `verify_url`, `reset_url`) and `putAppAuthMcpRequest` (`mcp_enabled`, `mcp_login_url`) are three `.strict()` replaces behind three new routes — `PUT /api/apps/:id/auth-config/registration`, `/urls` and `/mcp` — each merged server-side against the stored row, so a write to one slice can no longer clear a field it never showed. `GET /api/apps/:id/auth-config` is unchanged and still answers the whole document.
- **A deletion preview and a delete.** `appDeletionSummary` — six independent counts (`user_count`, `role_count`, `server_key_count`, `invitation_count`, `oidc_provider_count`, `mail_template_count`), deliberately not summed — is what `GET /api/apps/:id/deletion-preview` (`200`) answers and what the `app.deleted` audit event carries, computed by the same function so the confirmation dialog and the eventual receipt cannot quietly disagree. `DELETE /api/apps/:id` (Owner tier, `204`) runs the cascade: an app's users, roles, server keys, invitations, OIDC configuration and mail templates all go; its robots do not, since they belong to the org, not the app. **No `force` parameter** — unlike the robot deletion pair this is modelled on, an app has no open-session state to force past, and inventing one would be a guess wearing a guard's clothes.

### Removed

- **`putAppAuthConfigRequest` and `PUT /api/apps/:id/auth-config`.** Replaced by the three slice requests and routes above — `PUT /api/apps/:id/auth-config/registration`, `PUT /api/apps/:id/auth-config/urls` and `PUT /api/apps/:id/auth-config/mcp`. This is the break that makes this release a major: a caller still sending the old whole-document body finds no route left to send it to.

## [2.0.0] — 2026-09-22

### Added

- **A robot's own asset store.** `ROBOT_ASSET_STORE_BYTES` (1 GB) is what every robot gets, in `constants.json` too, so the bridge reads the same number the cloud enforces. `assetStoreRefusedDetails` carries `store_bytes`, `used_bytes` and `size_bytes` behind the `409 quota_exceeded` an upload with no room left answers, and rides on a `refused` entry in `assetFailure.details`. `assetListResponse` gains `store { bytes, used_bytes }`, so the page that lists a robot's assets can say how full it is without asking a second endpoint about the organisation.
- **A full store is never a dead end.** `DELETE /api/robots/:id/assets` (Owner tier, `200`, `assetsClearResponse { deleted, bytes_freed }`) removes every URDF, mesh and texture of a robot and resets its store to zero, refusing `409 busy` while a sync is running; the next sync fills it again, and the bridge's own availability report is untouched. It is the blunt third answer alongside the URDF upload's exemption from the store gate and reconcile freeing what a new URDF no longer references.
- **Two robot-detail routes.** `POST /api/robots/:id/token/rotate` (Owner tier, `201`, `robotTokenRotateResponse`) mints a new bridge token and stops the socket speaking on the old one; `CLOSE_TOKEN_ROTATED` (4005) is the code it closes with, distinct from `CLOSE_ROBOT_DELETED` because the robot very much still exists. `PUT /api/robots/:id/urdf/joint-state` (`jointStatePutRequest`/`jointStatePutResponse`) chooses the whole-message `sensor_msgs/msg/JointState` datapoint that moves the URDF's joints, or clears it; `assetListResponse.joint_state_slug` reads it back.
- **A sync says what the store holds, not only what the robot claimed.** `assetSyncStatus` gains the required pair `stored` and `announced`: how many of the announced files — the URDF and every mesh URI the description references — the cloud's store actually holds — counted once after the robot's terminal frame, and `null` until then — against how many the robot announced. `state` alone was the bridge's terminal frame, so a stack whose object store answered `500` to every upload still reported `succeeded`; the cloud counts after that frame now, and a `succeeded` sync over an empty store ends `failed` with an `upload_failed` entry naming what is not there.
- **`applyErrorKind` gains `low_bandwidth`.** A `low_bandwidth` section that does not resolve on the robot is reported under its own kind, slug `low_bandwidth`, instead of borrowing `datapoint` with slug `*`.

### Changed

- **Protocol 3 — the bridge decides its own low-bandwidth mode.** `cloudPing` carries `latency_ms` and `lag_ms`; the bridge sends `link_mode`; `bridge_state` gains `low_bandwidth`. `fleetless.yaml` gains an optional top-level `low_bandwidth` section and a per-datapoint `low_bandwidth: keep`; `LOW_BANDWIDTH_DEFAULTS` ships in `constants.json`. `datapointFrame` gains an optional `backfill` flag, so a replayed sample carrying its original capture time is not read as lag on the link. Protocol 2 is deprecated as of this release and served until 2026-12-21; its cloud adapter owes it two translations on the way in — it drops the pressure datapoints, and it rewrites an `asset_progress` failure of kind `too_large` (a kind protocol 3 no longer has) to `refused` with `details: null`.
- **Required, not merely present.** `assetListResponse.store`, `assetListResponse.joint_state_slug` and `bridgeState.low_bandwidth` are required keys now, not optional-by-absence; `cloudPing.latency_ms` and `cloudPing.lag_ms` are required (nullable) on protocol 3. `LATEST_BRIDGE_VERSION` is `4.0.0`. Deploy the cloud before any consumer pins `2.0.0` — a response from a 0.2x cloud no longer parses these shapes.

### Removed

- **The per-file upload ceiling, and the organisation's storage dial.** `ASSET_UPLOAD_MAX_BYTES`, `assetTooLargeDetails`, the error code `asset_too_large` and the `assetFailureKind` member `too_large` are gone: nothing is refused for its own size any more, only for the robot's store. `orgQuotas.max_asset_storage_bytes` and its usage twin go with them — a robot has 1 GB; the organisation dial is gone.
- **`assetKind` member `other`.** No producer ever sent it. The bridge classifies what it uploads and has only `urdf`, `mesh` and `texture` to choose from, so `other` was a slot for a file nobody had that every consumer still had to branch on.
- **`bridge_pressure`.** The datapoint, `bridgePressure`, `PRESSURE_SLUG` and the reserved slug are gone; an app that read it reads `bridge_state.low_bandwidth` instead. This is the break that makes this release a major.

## [1.3.0] — 2026-09-21

### Added

- **A protocol version window.** `PROTOCOL_VERSIONS` lists every protocol version with the bridge that introduced it and the date it was deprecated; `PROTOCOL_SUNSET_DAYS` (90) says how long a deprecated version is still served; `LATEST_BRIDGE_VERSION` names the newest bridge package. `protocolStatus()` and `minimumProtocolVersion()` answer for a date. All four reach `constants.json` for the bridge. `cloudHelloOk` may now carry `protocol { status, sunset_at }` and `bridge { latest_version }`. `robotListItem` gains `protocol_status`; `robotDetailResponse` gains `protocol_version` and `protocol`. All three are optional in this release, so a response from an older cloud still parses; a consumer reads their absence as `current`. Protocol 2 stays current; nothing previously valid becomes invalid.

## [1.2.0] — 2026-09-18

### Added

- **The MCP token request has its refresh grant back.** `oauthTokenRequest` is a discriminated union again: `oauthCodeTokenRequest` (unchanged) or the new `oauthRefreshTokenRequest` — `grant_type: refresh_token`, `refresh_token`, a required `client_id` and an optional RFC 8707 `resource`. Both MCP authorization servers answer it from cloud 0.20.0: every exchange issues a refresh token, every refresh rotates it, and it lives ninety days from its last use. The registration, token-response and metadata descriptions and the four route notes stop promising there is no refresh grant. Nothing previously valid becomes invalid.

## [1.1.0] — 2026-09-17

### Added

- **Two discovery routes for app users**, the REST twins of the MCP tools every session starts from: `GET /api/client/robots` lists the robots the caller reaches (`clientRobotListResponse`, new), and `GET /api/robots/:id/datasheet` answers the same `mcpRobotDatasheet` that `robot_describe` does — every granted slug with its kind, unit, decimals and parameter JSON Schema, plus the `action_history` and `assets` capabilities. No existing wire shape changes.

## [1.0.6] — 2026-09-16

- Published from GitHub Actions by npm trusted publishing: no publish token exists anywhere, and every version from this one on carries a provenance attestation linking it to the commit and the run that built it. `npm audit signatures` checks it.

- **The README is a lobby now.** Who the package is for, what is in the box, the two schema directories and which one to validate against, versioning, and links into docs.fleetless.dev. No wire shape changes.
- The prose guard treats a path into the company-site repository the way it treats every other sibling repository's path. No wire shape changes.

## [1.0.5] — 2026-09-07

The guard was rebuilt around the set of bytes that become public rather than
around three directory names, and it found 190 things the old shape could not
see. **No wire shape changes**: two `notes` sentences are repaired and nothing
else in `artifacts/` moves.

### Fixed

- **Two sentences an earlier sweep broke, in the published API reference.**
  `POST /mcp/:appIdentifier` ended "one answer for two states, which is one
  answer for two states", a tautology left behind when a clause was removed;
  `GET /api/robots/:id/jobs/history` read "`history` is a syntactically valid
  slug and The router matches a static segment first", a mid-sentence capital
  left behind when a product name was replaced. Both are in `routes.json` and
  `openapi.json`, so both were in every client generated from 1.0.4 and on the
  public reference page.
- **Six internal schedule references on exported schemas**, in `alerts.ts`,
  `config.ts`, `config-issues.ts`, `errors.ts` and `identity.ts`. They ship in
  the declarations, so an editor showed them on hover to anyone who installed
  the package. A private repository path in an `errors.ts` comment went with
  them.
- **`test/` and `scripts/` were outside the guard entirely**, and both mirror
  in full. 160 further references swept: internal decision labels, schedule
  labels, citations of two repositories that stay private and of the
  maintainer-only files, the reference robot's name in two fixtures, and
  internal task ids.

### Changed

- **The scanned set is computed, not named.** It is the union of what `npm
  pack` reports, what `git ls-files` reports and a walk of every directory in
  `files`. A file in none of the three is out of scope; a file in any of them
  is scanned. The predecessor named `src`, `dist`, `artifacts` and five
  markdown files, which left `package.json`, `.gitlab-ci.yml`, the tsconfigs
  and both other trees unswept.
- **Only the German scan strips anything**, and only URLs and single-token code
  spans. Stripping links and backticks before every class made the shipped
  documents blind to an internal hostname inside a markdown link.
- **Eighteen detectors, each carrying its own fixtures.** Suffixed decision
  labels (`D3a` never matched), bare review codenames, schedule labels in the
  three spellings this codebase writes, dotfile and bare two-segment paths into
  a sibling repository, task ids and CI pipeline numbers. A floor over the
  count makes deleting a detector red.
- **`scripts/verify-pack.mjs`** now reads the *packed* manifest rather than the
  one on disk, checks every dependency section rather than `dependencies`
  alone, runs the marker detectors over that manifest, asserts each published
  file declares exactly **one** SPDX identifier rather than reading its first
  line, and verifies that every relative link in every shipped document
  resolves inside the tarball.

### Added

- **`scripts/verify-commit-messages.mjs`**, wired into the verify job. A commit
  message is public the moment it is pushed, and this history mirrors.

## [1.0.4] — 2026-09-07

Two things a grep over the published 1.0.3 tarball found that the guard was not
looking for. **No wire shape changes**; `artifacts/` is byte-identical to 1.0.3.

### Fixed

- **A published `dist/` comment cited a maintainer-only file** and two internal server
  symbols by name. Rewritten to say what the rule is rather than where it is
  written down.
- **The markdown this package ships was outside the guard.** `README.md`,
  `CHANGELOG.md`, `SECURITY.md`, `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md` are
  published bytes like any other, and nothing was scanning them. They are now
  swept for every marker class — with the stance classes deliberately exempt,
  because those documents are legitimately *about* this repository and a guard
  that reddened on "this repository is a schema library" would be demanding they
  stop addressing their reader.
- **A new marker class**: a reference to a file only the maintainers have.

## [1.0.3] — 2026-09-07

The second half of 1.0.2's sweep. **No wire shape changes**: every file under
`artifacts/schema-outgoing/` is byte-identical to 1.0.2, as are 226 of the 227
files under `artifacts/schema/` — the one that moves carries a reworded
`scopes` description. What changes is who the prose is addressed to.

### Fixed

- **Descriptions and comments that spoke inward.** 1.0.2 removed the markers — a
  ticket id, a robot's hostname, a German paragraph — and left the stance. Text
  that named an internal decision label (`D2`, `D7`), pointed at a source file in
  another repository, said "this project" or
  "this repository", cited a document a reader does not have, or explained how
  somebody discovered the behaviour rather than what the behaviour is. All of it
  is rewritten for a reader who has only this package: 13 descriptions and every
  affected doc comment across all 20 modules.
- **The guard now covers that half too.** `test/published-prose.test.ts` gained
  five patterns — an internal decision label, a path into another repository, a
  reference to this project, a reference to a document the reader does not have,
  and how-it-was-found prose — each with fixtures asserting both what it must
  catch and what it must leave alone, because "caught by the body schema" and
  "the row is found by token hash" are ordinary English and a detector that
  reddens on them is one somebody deletes.
- **The German detector no longer trips on a URL.** A path segment is not prose,
  and `von`, `bei`, `nach` and `wie` are all ordinary path segments. URLs are
  removed before that scan; a fixture asserts a URL alone stays green and that
  one beside German prose still goes red.

## [1.0.2] — 2026-09-07

A documentation and packaging release. (1.0.1 was tagged and never published:
its `verify` job went red on a licence-header guard that swept the pipeline's
own scratch file. The tag pattern is protected and cannot be moved, so the
release carries the next number. Nothing was ever served as 1.0.1.)

**No wire shape changes**, and nothing generated from a schema changes either — `artifacts/schema/` and
`artifacts/schema-outgoing/` are byte-identical to 1.0.0. What changes is what
the package says about itself.

### Fixed

- **The internal engineering prose is gone from the published bytes.** Doc
  comments in the source were written for the people who built this and `tsc`
  carries them into `dist/*.js` and `dist/*.d.ts`, so 1.0.0 shipped German
  paragraphs, a reference robot's workspace paths, measured mesh sizes and
  internal tracker ids to anyone who hovered a symbol in an editor. Every
  comment that ships has been rewritten for a reader who has only this package.
  A test now greps the built `dist/` and `artifacts/` for those markers and
  fails on a hit.
- **The `artifacts/` table in the README described `schema-outgoing/`
  backwards.** It said those files were the messages the cloud sends to a
  bridge. They are the opposite: the frames a bridge **sends**, rendered in
  output mode, and validating incoming cloud frames against them fails on every
  real frame. The table now says what each directory holds and why there are
  two.
- **The README claimed the robot-side bridge validates incoming frames against
  `artifacts/schema/` at runtime with Python's `jsonschema`.** It does not. The
  bridge does not depend on this package at all — it vendors its own copies —
  and only its test harness imports `jsonschema`. There is no runtime validation
  of incoming frames against these schemas.
- **The security reporting address was in nothing the package served.**
  `SECURITY.md` was not in `files`, and the README linked to it relatively.
  `SECURITY.md`, `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md` now ship, and the
  address is written out in the README under its own heading rather than behind
  a link.
- **Twenty-two of the forty published files carried no SPDX header.**
  Declaration emit drops a leading `//` comment and two `.js` files had theirs
  elided, so more than half of what a licence scanner sees was unmarked. Every
  file in `dist/` now carries `// SPDX-License-Identifier: Apache-2.0`, and the
  pack check asserts it over the tarball's own bytes.
- **The CHANGELOG's account of 1.0.0 was wrong about which server it matched**
  — see the corrected note below.

### Changed

- `zod` moves from `^4.0.0` to `^4.4.3`. It stays a range on purpose, and the
  README now says why: zod is a peer in everything but name, and an exact pin
  forces a second copy on any consumer whose lockfile resolves a different
  patch. `^4.4.3` is the floor these schemas are built, tested and exported
  against, rather than a version nobody has run.
- `bugs` gains an email address, so a report has somewhere to go from the npm
  page.

## [1.0.0] — 2026-09-07

The first published version. Nothing about the shapes changes with it: they have
been the contract between the cloud, the console, the SDK and the robot-side
bridge for as long as those have existed. What changes is who can read them —
until now this package was resolvable only from a private git URL, so nobody
outside the project could build a Fleetless client from source.

**Corrected in 1.0.2:** this entry originally said these were "exactly the
shapes the Fleetless cloud serves at release 0.17.0". They are not. This package
tracks the cloud's `main` branch, not its releases, and 1.0.0 was cut from a
commit that already carried the MCP consent-withdrawal change — so the route
notes and the OpenAPI description for
`DELETE /api/client/mcp/grants/:clientId` and its developer twin state that
withdrawal ends a session at the client's very next call, which the deployed
0.17.0 does not do. On 0.17.0 a withdrawn client keeps working for the remaining
lifetime of its access token, up to fifteen minutes. **A shape or a note here may
precede the release that serves it**; check the platform's own release notes
before treating one as an operational control.

Consumers should pin an exact version. A range cannot express "compatible with
the server you are talking to", and that is the only compatibility question
these schemas answer. Any change that makes a previously valid message invalid
— a new required field, a narrowed bound, a removed enum member, a renamed
error code — is a **major** version, without exception and regardless of how
small it looks from inside the repository.

Published under Apache-2.0. The JSON Schema and OpenAPI artifacts ship in the
package under `artifacts/` and are importable by path, which is what a consumer
in another language needs.
