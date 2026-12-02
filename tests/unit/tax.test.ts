import { describe, expect, it } from "vitest";
import { companyVatNumber, decideTax, parseTaxProfile, taxAmountMinor } from "@/lib/billing/tax";
import { isValidGermanVat, isValidItalianPiva, isValidPortugueseNipc, validateIdentifier } from "@/lib/companies/identifiers";

describe("tax treatment of a subscription (price excluding taxes)", () => {
  it("defaults to an undetermined tax profile", () => {
    expect(parseTaxProfile(undefined)).toBe("undetermined");
    expect(parseTaxProfile("whatever")).toBe("undetermined");
    expect(parseTaxProfile("fr_established")).toBe("fr_established");
  });

  it("undetermined profile: never bills a French company, reverse charge for another EU company with a valid VAT number", () => {
    expect(decideTax("undetermined", "FR", "valid")).toEqual({ kind: "unavailable", reason: "tax_profile_pending" });
    expect(decideTax("undetermined", "BE", "valid")).toEqual({ kind: "reverse_charge", scheme: "eu" });
    expect(decideTax("undetermined", "ES", "missing")).toEqual({ kind: "unavailable", reason: "vat_number_required" });
    expect(decideTax("undetermined", "LU", "invalid")).toEqual({ kind: "unavailable", reason: "vat_number_invalid" });
    expect(decideTax("undetermined", "DE", "unavailable")).toEqual({ kind: "unavailable", reason: "vat_check_unavailable" });
  });

  it("supplier outside the EU: reverse charge with a valid VAT number, otherwise no billing (OSS not opened)", () => {
    expect(decideTax("non_eu_supplier", "FR", "valid")).toEqual({ kind: "reverse_charge", scheme: "eu" });
    expect(decideTax("non_eu_supplier", "FR", "missing")).toEqual({ kind: "unavailable", reason: "vat_number_required" });
  });

  it("supplier established in France: French VAT for French customers, reverse charge for other EU businesses", () => {
    expect(decideTax("fr_established", "FR", "missing")).toEqual({ kind: "charge", tax: "fr_vat", rateBps: 2000 });
    expect(decideTax("fr_established", "IT", "valid")).toEqual({ kind: "reverse_charge", scheme: "eu" });
    expect(decideTax("fr_established", "PT", "missing")).toEqual({ kind: "charge", tax: "fr_vat", rateBps: 2000 });
  });

  it("outside the EU: no tax charged for GB, CH and CA businesses; US and DZ not billed", () => {
    for (const profile of ["undetermined", "non_eu_supplier", "fr_established"] as const) {
      expect(decideTax(profile, "GB", "missing")).toEqual({ kind: "reverse_charge", scheme: "uk" });
      expect(decideTax(profile, "CH", "missing")).toEqual({ kind: "not_collected", scheme: "ch" });
      expect(decideTax(profile, "CA", "missing")).toEqual({ kind: "not_collected", scheme: "ca" });
      expect(decideTax(profile, "US", "missing")).toEqual({ kind: "unavailable", reason: "market_not_supported" });
      expect(decideTax(profile, "DZ", "missing")).toEqual({ kind: "unavailable", reason: "market_not_supported" });
    }
  });

  it("computes the tax amount like Stripe: 5.95 € + 20 % = 7.14 €", () => {
    expect(taxAmountMinor({ kind: "charge", tax: "fr_vat", rateBps: 2000 }, 595)).toBe(119);
    expect(taxAmountMinor({ kind: "reverse_charge", scheme: "eu" }, 595)).toBe(0);
  });

  it("finds the company's EU VAT number from its declared number or official identifier", () => {
    const base = { registration_country: "FR", registration_id_type: "fr_siren", registration_number: "552 100 554", secondary_identifiers: {} };
    expect(companyVatNumber(base)).toBe("FR96552100554");
    expect(companyVatNumber({ ...base, secondary_identifiers: { fr_vat: "FR11552100554" } })).toBe("FR11552100554");
    expect(companyVatNumber({ ...base, registration_country: "BE", registration_id_type: "be_kbo", registration_number: "0403.170.701" })).toBe("BE0403170701");
    expect(companyVatNumber({ ...base, registration_country: "IT", registration_id_type: "it_piva", registration_number: "01234567897" })).toBe("IT01234567897");
    expect(companyVatNumber({ ...base, registration_country: "DE", registration_id_type: "de_vat", registration_number: "DE136695976" })).toBe("DE136695976");
    expect(companyVatNumber({ ...base, registration_country: "DZ", registration_id_type: "dz_rc", registration_number: "16/00-1234567 B 12" })).toBeNull();
  });
});

describe("identifiers of the prepared markets (Germany, Italy, Portugal)", () => {
  it("checks the check digits", () => {
    expect(isValidGermanVat("DE136695976")).toBe(true);
    expect(isValidGermanVat("DE136695977")).toBe(false);
    expect(isValidItalianPiva("01234567897")).toBe(true);
    expect(isValidItalianPiva("01234567890")).toBe(false);
    expect(isValidPortugueseNipc("501234560")).toBe(true);
    expect(isValidPortugueseNipc("501234561")).toBe(false);
  });

  it("normalises the entered values", () => {
    expect(validateIdentifier("de_vat", "de 136 695 976")).toEqual({ ok: true, normalized: "DE136695976" });
    expect(validateIdentifier("it_piva", "IT 01234567897")).toEqual({ ok: true, normalized: "01234567897" });
    expect(validateIdentifier("pt_nipc", "PT501234560")).toEqual({ ok: true, normalized: "501234560" });
  });
});
