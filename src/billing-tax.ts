// SPDX-License-Identifier: Apache-2.0
import { z } from 'zod'

/**
 * Countries, VAT, and money and dates as the console writes them: the part
 * of billing that knows no tier. `billing.ts`
 * re-exports all of it.
 */

/*
 * ---------------------------------------------------------------------------
 * Countries and VAT. Stripe Tax applies the tax from the billing
 * address and the tax ID, registered in Germany only; the cloud sets only the
 * invoice footer and checks Stripe's result against `expectedTax`.
 * ---------------------------------------------------------------------------
 */

/** ISO 3166-1 alpha-2, upper case. Greece is `GR` here; VIES calls it `EL`. */
export const countryCode = z.string().regex(/^[A-Z]{2}$/)

/** The 27 EU member states, as the billing country. Greece is `GR`. */
export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
] as const

/** The seller: Dehne Robotik GmbH. */
export const SELLER_COUNTRY = 'DE'

/** Germany's VAT rate, in whole percent. */
export const DE_VAT_RATE_PERCENT = 19

/** Whether `country` is one of the 27 EU member states. */
export function isEuCountry(country: string): boolean {
  return (EU_COUNTRIES as readonly string[]).includes(country)
}

/**
 * How an invoice is taxed: `de_standard` (19 % German VAT: Germany,
 * and an EU company without a VAT ID), `reverse_charge` (0 %, an EU company
 * outside Germany with a VAT ID) or `outside_eu` (0 %, not registered there).
 */
export const vatTreatment = z.enum(['de_standard', 'reverse_charge', 'outside_eu'])
export type VatTreatment = z.infer<typeof vatTreatment>

/**
 * Stripe's VIES check of an EU VAT ID (`tax_id.verification.status`):
 * `pending` until VIES answers, `verified`, `unverified` (VIES does not
 * confirm it) or `unavailable` (VIES did not answer; Stripe retries,
 * and after 24 h the operator checks by hand).
 */
export const vatIdStatus = z.enum(['pending', 'verified', 'unverified', 'unavailable'])
export type VatIdStatus = z.infer<typeof vatIdStatus>

/** The tax Stripe Tax is expected to apply. */
export interface ExpectedTax {
  treatment: VatTreatment
  rate_percent: number
}

/**
 * What this cloud expects Stripe Tax to apply for a billing country and
 * whether the Customer has a VAT ID. An EU company outside Germany with a
 * VAT ID gets the reverse charge whatever VIES says — Stripe Tax decides on
 * the format alone; an `unverified` ID is handled separately (the plan ends
 * at the period's end unless corrected), not by the tax.
 */
export function expectedTax(input: { country: string; has_vat_id: boolean }): ExpectedTax {
  const { country, has_vat_id } = input
  if (country === SELLER_COUNTRY) return { treatment: 'de_standard', rate_percent: DE_VAT_RATE_PERCENT }
  if (!isEuCountry(country)) return { treatment: 'outside_eu', rate_percent: 0 }
  return has_vat_id ? { treatment: 'reverse_charge', rate_percent: 0 } : { treatment: 'de_standard', rate_percent: DE_VAT_RATE_PERCENT }
}

/** The Customer's invoice footer for the reverse charge. */
export const REVERSE_CHARGE_FOOTER = 'Reverse charge: the recipient owes the VAT (Steuerschuldnerschaft des Leistungsempfängers).'

/**
 * The invoice footer the cloud sets on the Customer; `null` where
 * the account's default footer stands alone (`de_standard`). Outside the EU
 * the footer names the recipient's tax ID when it has one.
 */
export function invoiceFooterFor(treatment: VatTreatment, taxId: string | null): string | null {
  if (treatment === 'de_standard') return null
  if (treatment === 'reverse_charge') return REVERSE_CHARGE_FOOTER
  const base = 'Not taxable in Germany: the place of supply is outside Germany (§ 3a (2) UStG).'
  const id = taxId?.trim()
  return id ? `${base} Tax ID of the recipient: ${id}.` : base
}

/** The tax line of a preview: `VAT 19 % (Germany)` and its kind. */
export const taxLine = z.object({
  treatment: vatTreatment.meta({ description: 'How Stripe Tax taxes this org\'s invoices.' }),
  rate_percent: z.number().min(0).max(100).meta({ description: 'The rate Stripe Tax applied, in percent.' }),
}).strict()
export type TaxLine = z.infer<typeof taxLine>

/*
 * ---------------------------------------------------------------------------
 * Money and dates as the console writes them.
 * ---------------------------------------------------------------------------
 */

/**
 * Euro cents the way the console writes money, which is the website's way:
 * a comma between thousands, whole euros without decimals, otherwise two
 * decimals after a point, and a plain space before the sign. `34.51 €`,
 * `29 €`, `1,234.56 €`. Throws for anything but a safe integer.
 */
export function formatEur(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error(`formatEur: ${cents} is not a whole number of cents`)
  const abs = Math.abs(cents)
  const euros = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const rest = abs % 100
  return `${cents < 0 ? '-' : ''}${euros}${rest === 0 ? '' : `.${String(rest).padStart(2, '0')}`} €`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

/** A calendar date (`2027-01-02`) the way the console writes it: `Jan 2, 2027`. Throws for anything else. */
export function formatBillingDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined
  if (!m || !month || Number(m[3]) < 1 || Number(m[3]) > 31) throw new Error(`formatBillingDate: ${isoDate} is not a calendar date`)
  return `${month} ${Number(m[3])}, ${m[1]}`
}

/** Net, VAT and gross in signed integer cents; `gross_cents` is always `net_cents + vat_cents`. */
export const billingAmounts = z.object({
  net_cents: z.number().int().meta({ description: 'Excluding VAT, in integer cents. Negative only for a credit.' }),
  vat_cents: z.number().int().meta({ description: 'VAT, in integer cents, as Stripe Tax computed it.' }),
  gross_cents: z.number().int().meta({ description: 'Net plus VAT, in integer cents.' }),
}).strict().superRefine((value, ctx) => {
  if (value.gross_cents !== value.net_cents + value.vat_cents) ctx.addIssue({ code: 'custom', path: ['gross_cents'], message: 'Gross must equal net plus VAT.' })
})
export type BillingAmounts = z.infer<typeof billingAmounts>
