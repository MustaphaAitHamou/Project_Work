/** Locale-aware formatting helpers (Intl-based, no external data). */
import { isTifinagh, toTifinagh } from "@/lib/i18n/tifinagh";

/** Intl locale for an application locale (Tamazight in Tifinagh is formatted as Kabyle, then transcribed). */
export const intlLocale = (locale: string) =>
  ({ ar: "ar-u-nu-latn", en: "en-GB", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-PT", nl: "nl-BE", kab: "kab", "kab-tfng": "kab" })[locale] ?? "fr-FR";

/** Text produced by Intl, in the script of the locale (month names in Tifinagh for kab-tfng). */
export const inScript = (text: string, locale: string) => (isTifinagh(locale) ? toTifinagh(text) : text);

export function formatMoneyMinor(amountMinor: number, currency: string, locale: string, minorUnits = 2): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
  }).format(amountMinor / 10 ** minorUnits);
}

export function formatAmount(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDate(value: string | Date | null | undefined, locale: string, opts: Intl.DateTimeFormatOptions = { dateStyle: "medium" }): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return inScript(new Intl.DateTimeFormat(intlLocale(locale), { timeZone: "UTC", ...opts }).format(d), locale);
}

export function formatDateTime(value: string | Date | null | undefined, locale: string): string {
  return formatDate(value, locale, { dateStyle: "medium", timeStyle: "short" });
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(value);
}

export function countryFlag(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

export function initials(first?: string | null, last?: string | null): string {
  return `${(first ?? "").trim().charAt(0)}${(last ?? "").trim().charAt(0)}`.toUpperCase() || "?";
}

export function jobPath(slug: string, publicId: string): string {
  return `/jobs/${slug}-${publicId}`;
}

/** Extracts the public id from "/jobs/<slug>-<publicId>". */
export function parseJobSlug(param: string): string | null {
  const m = /-([23456789abcdefghjkmnpqrstuvwxyz]{10})$/.exec(param) ?? /^([23456789abcdefghjkmnpqrstuvwxyz]{10})$/.exec(param);
  return m ? m[1] : null;
}

/** True when the instant is in the past (evaluated at request time on the server). */
export function isPast(iso: string): boolean {
  return new Date(iso).getTime() < Date.now();
}
