/**
 * Traitement fiscal d'un abonnement (prix toujours hors taxes, 5,95 € HT par annonce et par mois).
 *
 * Le résultat dépend de deux choses :
 * - le profil fiscal de Tamurt Services LLC (`BILLING_TAX_PROFILE`), qui dépend de faits que seul
 *   le propriétaire et son conseil peuvent établir (lieu de direction effective, établissement en
 *   France) — voir docs/FISCALITE.md ;
 * - le pays d'établissement de l'entreprise cliente et la validité de son numéro de TVA (VIES).
 *
 * Règle de prudence : lorsqu'un cas dépend d'un fait non établi, la souscription payante n'est pas
 * proposée (`unavailable`) plutôt que de facturer un traitement fiscal supposé.
 */

export const TAX_PROFILES = ["undetermined", "non_eu_supplier", "fr_established"] as const;
export type TaxProfile = (typeof TAX_PROFILES)[number];

/** État des 27 États membres (codes ISO 3166-1). */
export const EU_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

/** Taux normal de TVA en France métropolitaine (article 278 du CGI), en points de base. */
export const FR_VAT_STANDARD_BPS = 2000;

export type VatCheck = "valid" | "invalid" | "unavailable" | "missing";

export type TaxUnavailableReason = "tax_profile_pending" | "vat_number_required" | "vat_number_invalid" | "vat_check_unavailable" | "market_not_supported";

export type TaxDecision =
  /** Taxe facturée par Tamurt Services LLC (TVA française). */
  | { kind: "charge"; tax: "fr_vat"; rateBps: number }
  /** Aucune taxe facturée, le client autoliquide (UE : art. 196 de la directive 2006/112/CE ; Royaume-Uni). */
  | { kind: "reverse_charge"; scheme: "eu" | "uk" }
  /** Aucune taxe facturée ; le client déclare la taxe éventuelle selon les règles de son pays. */
  | { kind: "not_collected"; scheme: "ch" | "ca" }
  /** Cas non établi : pas de souscription payante. */
  | { kind: "unavailable"; reason: TaxUnavailableReason };

export function parseTaxProfile(raw: string | undefined | null): TaxProfile {
  const value = raw?.trim();
  return (TAX_PROFILES as readonly string[]).includes(value ?? "") ? (value as TaxProfile) : "undetermined";
}

function vatProblem(vat: VatCheck): TaxDecision {
  if (vat === "unavailable") return { kind: "unavailable", reason: "vat_check_unavailable" };
  if (vat === "invalid") return { kind: "unavailable", reason: "vat_number_invalid" };
  return { kind: "unavailable", reason: "vat_number_required" };
}

/**
 * Traitement fiscal d'une prestation de services électroniques à une entreprise (B2B).
 * `country` : pays d'établissement de l'entreprise cliente ; `vat` : contrôle de son numéro de TVA
 * (pertinent seulement dans l'Union européenne).
 */
export function decideTax(profile: TaxProfile, country: string, vat: VatCheck): TaxDecision {
  const cc = country.toUpperCase();
  if (EU_COUNTRIES.has(cc)) {
    if (profile === "fr_established") {
      // Prestataire établi en France : TVA française pour un client français ; autoliquidation pour un
      // client assujetti d'un autre État membre ; sinon TVA française (seuil de 10 000 € des
      // prestations électroniques aux non-assujettis de l'UE, article 259 D du CGI).
      if (cc === "FR") return { kind: "charge", tax: "fr_vat", rateBps: FR_VAT_STANDARD_BPS };
      if (vat === "valid") return { kind: "reverse_charge", scheme: "eu" };
      if (vat === "unavailable") return { kind: "unavailable", reason: "vat_check_unavailable" };
      return { kind: "charge", tax: "fr_vat", rateBps: FR_VAT_STANDARD_BPS };
    }
    if (profile === "non_eu_supplier") {
      // Prestataire hors UE : autoliquidation par le client assujetti identifié ; sans numéro valide, le
      // client est présumé non assujetti (règlement d'exécution 282/2011, art. 18) : il faudrait le
      // guichet unique (OSS), non ouvert.
      return vat === "valid" ? { kind: "reverse_charge", scheme: "eu" } : vatProblem(vat);
    }
    // Profil non établi : un client d'un autre État membre que la France, avec un numéro valide,
    // relève de l'autoliquidation dans les deux hypothèses ; un client français, non.
    if (cc === "FR") return { kind: "unavailable", reason: "tax_profile_pending" };
    return vat === "valid" ? { kind: "reverse_charge", scheme: "eu" } : vatProblem(vat);
  }
  // Prestations B2B hors de l'Union : lieu d'imposition chez le client, dans les deux hypothèses.
  if (cc === "GB") return { kind: "reverse_charge", scheme: "uk" };
  if (cc === "CH") return { kind: "not_collected", scheme: "ch" };
  if (cc === "CA") return { kind: "not_collected", scheme: "ca" };
  // États-Unis (taxes de vente des États, GRT du Nouveau-Mexique), Algérie (retenue à la source,
  // réglementation des changes) et autres pays : non établis, pas de facturation.
  return { kind: "unavailable", reason: "market_not_supported" };
}

/** Montant de taxe (unités mineures) pour un prix hors taxes, arrondi au plus proche comme Stripe. */
export function taxAmountMinor(decision: TaxDecision, netMinor: number): number {
  if (decision.kind !== "charge") return 0;
  return Math.round((netMinor * decision.rateBps) / 10000);
}

/** Numéro de TVA intracommunautaire de l'entreprise (déclaré ou déduit de son identifiant officiel). */
export function companyVatNumber(company: {
  registration_country: string;
  registration_id_type: string;
  registration_number: string;
  secondary_identifiers: Record<string, unknown> | null;
}): string | null {
  const secondary = company.secondary_identifiers ?? {};
  for (const key of ["eu_vat", "fr_vat", "lu_vat"]) {
    const v = secondary[key];
    if (typeof v === "string" && /^[A-Z]{2}[0-9A-Z]{2,13}$/.test(v)) return v;
  }
  const num = company.registration_number.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  switch (company.registration_id_type) {
    case "fr_siren": {
      if (!/^\d{9}$/.test(num)) return null;
      const key = (12 + 3 * (Number(num) % 97)) % 97;
      return `FR${String(key).padStart(2, "0")}${num}`;
    }
    case "be_kbo":
      return /^\d{10}$/.test(num) ? `BE${num}` : null;
    case "es_nif":
      return /^[0-9A-Z]{9}$/.test(num) ? `ES${num}` : null;
    case "de_vat":
      return /^DE\d{9}$/.test(num) ? num : null;
    case "it_piva":
      return /^\d{11}$/.test(num) ? `IT${num}` : null;
    case "pt_nipc":
      return /^\d{9}$/.test(num) ? `PT${num}` : null;
    default:
      return null;
  }
}
