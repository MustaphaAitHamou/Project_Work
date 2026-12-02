import type { AppLocale } from "./routing";

/**
 * Noms publics des langues de l'interface (menu des langues, préférences). Les codes techniques
 * (kab, kab-tfng) ne sont jamais affichés : le tamazight en écriture latine s'appelle
 * « Tamazight », celui en tifinagh « ⵜⴰⵎⴰⵣⵉⵖⵜ » (décision du propriétaire, 02/12/2026).
 */
export const LANGUAGE_LABELS: Record<AppLocale, string> = {
  fr: "Français",
  en: "English",
  es: "Español",
  de: "Deutsch",
  it: "Italiano",
  pt: "Português",
  nl: "Nederlands (België)",
  ar: "العربية",
  kab: "Tamazight",
  "kab-tfng": "ⵜⴰⵎⴰⵣⵉⵖⵜ",
};

/** Libellé court du bouton sur les petits écrans (ⵣ, le yaz, pour le tamazight). */
export const LANGUAGE_SHORT: Record<AppLocale, string> = {
  fr: "FR",
  en: "EN",
  es: "ES",
  de: "DE",
  it: "IT",
  pt: "PT",
  nl: "NL",
  ar: "AR",
  kab: "ⵣ",
  "kab-tfng": "ⵣ",
};
