import { defineRouting } from "next-intl/routing";

/**
 * Langues de l'interface. nl : néerlandais de Belgique (formats belges) ; kab : tamazight (variété
 * kabyle) en écriture latine ; kab-tfng : la même langue en tifinagh, transcrite automatiquement de
 * kab (scripts/generate-tifinagh-messages.ts).
 */
export const locales = ["fr", "en", "es", "de", "it", "pt", "nl", "ar", "kab", "kab-tfng"] as const;
export type AppLocale = (typeof locales)[number];
export const rtlLocales: ReadonlyArray<AppLocale> = ["ar"];

export const routing = defineRouting({
  locales,
  defaultLocale: "fr",
  localePrefix: "always",
  localeCookie: {
    // Strictly necessary preference cookie (language), see the cookie policy.
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  },
});

/** Valeur de l'attribut lang du document (variante régionale quand elle compte). */
export function htmlLang(locale: string): string {
  return locale === "nl" ? "nl-BE" : locale === "pt" ? "pt-PT" : locale;
}

export function isRtl(locale: string): boolean {
  return (rtlLocales as readonly string[]).includes(locale);
}
