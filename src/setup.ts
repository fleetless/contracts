// SPDX-License-Identifier: Apache-2.0

/**
 * **The first start of a self-hosted installation** (fleetless/fleetless#1494):
 * the setup page of the sign-in portal, and the page with the licence text
 * the image carries. While no owner exists, every address of the console and
 * the portal leads to `/setup`; the licence text's page is the one that opens
 * before. Our cloud has neither page.
 *
 * The pages are HTML forms of the portal, not routes of the API, so they are
 * not in `ROUTES`; `SETUP_ROUTES` lists them.
 */

/**
 * The refusals of the setup, in `ERROR_CODES`:
 *
 * - `setup_required`: `409`, a form of the portal was posted to an
 *   installation that is not set up yet, by a client that does not ask for
 *   HTML (a browser is sent to `/setup` instead). Nothing was done.
 * - `setup_expired`: `410`, the passkey step of a setup is no longer valid:
 *   its time ran out, or its code was used. Start again at `/setup`.
 */
export const SETUP_ERROR_CODES = ['setup_required', 'setup_expired'] as const
export type SetupErrorCode = (typeof SETUP_ERROR_CODES)[number]

/** The page with the licence text the image carries: German and English, no script, no Internet. */
export const LICENSE_CONDITIONS_PATH = '/license-conditions'

/** The languages of the licence text's page: `?lang=de` or `?lang=en`, English without one. */
export const LICENSE_CONDITIONS_LANGUAGES = ['en', 'de'] as const
export type LicenseConditionsLanguage = (typeof LICENSE_CONDITIONS_LANGUAGES)[number]

/**
 * The licence text of each image, by the image: the Community image carries
 * the License Conditions of the Fleetless Community Edition, the licensed
 * image the License Terms of Fleetless Team and Enterprise. Every place that
 * names or links one of them uses its title.
 */
export const LICENSE_TEXT_TITLES = {
  community: {
    en: 'License Conditions of the Fleetless Community Edition',
    de: 'Lizenzbedingungen der Fleetless Community Edition',
  },
  licensed: {
    en: 'License Terms of Fleetless Team and Enterprise',
    de: 'Lizenzbedingungen von Fleetless Team und Enterprise',
  },
} as const satisfies Record<'community' | 'licensed', Record<LicenseConditionsLanguage, string>>

/** A page of the setup. */
export interface SetupRoute {
  readonly method: 'GET' | 'POST'
  readonly path: string
  /** `html`: a page or a form of the portal; `json`: the passkey step's options. */
  readonly answers: 'html' | 'json'
  /** Whether it opens while the installation has no owner. */
  readonly beforeSetup: boolean
}

/**
 * The setup's pages on the portal:
 *
 * - `/setup`: step 1, the setup code, the address, the organization's name
 *   and the tick for the licence text. Nothing is founded here.
 * - `/setup/passkey/options`, `/setup/passkey`: step 2, a passkey with user
 *   verification. The organization is founded when the passkey is verified,
 *   and nothing is kept if the step is left.
 * - `/setup/code`: sign in with a setup code, for an owner who lost the
 *   passkey or whose organization a command on the host founded. Once.
 * - `LICENSE_CONDITIONS_PATH`: the licence text.
 */
export const SETUP_ROUTES = [
  { method: 'GET', path: '/setup', answers: 'html', beforeSetup: true },
  { method: 'POST', path: '/setup', answers: 'html', beforeSetup: true },
  { method: 'POST', path: '/setup/passkey/options', answers: 'json', beforeSetup: true },
  { method: 'POST', path: '/setup/passkey', answers: 'html', beforeSetup: true },
  { method: 'GET', path: '/setup/code', answers: 'html', beforeSetup: false },
  { method: 'POST', path: '/setup/code', answers: 'html', beforeSetup: false },
  { method: 'GET', path: LICENSE_CONDITIONS_PATH, answers: 'html', beforeSetup: true },
] as const satisfies readonly SetupRoute[]
