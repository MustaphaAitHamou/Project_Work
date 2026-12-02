import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { lookupVies } from "@/lib/companies/verification/providers/eu-vies";
import { companyVatNumber, decideTax, EU_COUNTRIES, parseTaxProfile, type TaxDecision, type VatCheck } from "./tax";

/** Profil fiscal de Tamurt Services LLC pour ce déploiement (docs/FISCALITE.md). */
export function taxProfile() {
  return parseTaxProfile(process.env.BILLING_TAX_PROFILE);
}

const VIES_CACHE = new Map<string, { at: number; result: VatCheck }>();
const VIES_TTL_MS = 10 * 60 * 1000;

/** Contrôle d'un numéro de TVA intracommunautaire auprès de VIES (résultat mis en cache 10 minutes). */
export async function checkVatNumber(vat: string | null): Promise<VatCheck> {
  if (!vat) return "missing";
  if (env().REGISTRY_VIES_ENABLED !== "true") return "unavailable";
  const cached = VIES_CACHE.get(vat);
  if (cached && Date.now() - cached.at < VIES_TTL_MS) return cached.result;
  const outcome = await lookupVies(vat.slice(0, 2), vat.slice(2), (input, init) => fetch(input, init), 8000);
  const result: VatCheck = outcome.status === "ok" ? (outcome.record.found ? "valid" : "invalid") : "unavailable";
  if (result !== "unavailable") VIES_CACHE.set(vat, { at: Date.now(), result });
  return result;
}

export interface CompanyTax {
  country: string;
  vatNumber: string | null;
  vat: VatCheck;
  decision: TaxDecision;
}

/** Traitement fiscal applicable à l'entreprise (pays d'établissement et numéro de TVA vérifié). */
export async function companyTax(companyId: string): Promise<CompanyTax | null> {
  const { data: company } = await createAdminClient()
    .from("companies")
    .select("registration_country, registration_id_type, registration_number, secondary_identifiers")
    .eq("id", companyId)
    .maybeSingle();
  if (!company) return null;
  const country = company.registration_country.trim().toUpperCase();
  const vatNumber = EU_COUNTRIES.has(country)
    ? companyVatNumber({ ...company, secondary_identifiers: company.secondary_identifiers as Record<string, unknown> | null })
    : null;
  const profile = taxProfile();
  // VIES n'est consulté que lorsque sa réponse change le résultat.
  const needsVies = EU_COUNTRIES.has(country) && !(profile === "fr_established" && country === "FR") && !(profile === "undetermined" && country === "FR");
  const vat: VatCheck = needsVies ? await checkVatNumber(vatNumber) : "missing";
  return { country, vatNumber, vat, decision: decideTax(profile, country, vat) };
}
