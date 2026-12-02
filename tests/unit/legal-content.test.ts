import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fillLegalTemplate, legalTokens, LAUNCH_REQUIRED, missingLaunchFacts, PUBLISHER, type PublisherFacts } from "@/lib/legal/publisher";
import { privatePlaceMentions } from "../helpers/private-places";

/**
 * Textes juridiques publics (content/legal) : aucune annotation de travail, identité exacte de
 * Tamurt Services LLC, aucune donnée privée, liens internes valides. Voir docs/JURIDIQUE.md.
 */
const ROOT = path.join(process.cwd(), "content", "legal");
const LOCALES = ["fr", "en"];
const DOCS = ["notice", "terms", "employer-terms", "privacy", "cookies", "applications"];
const read = (locale: string, doc: string) => readFileSync(path.join(ROOT, locale, `${doc}.md`), "utf8");
const all = LOCALES.flatMap((l) => DOCS.map((d) => ({ locale: l, doc: d, raw: read(l, d), shown: fillLegalTemplate(read(l, d)) })));

/** Formulations provisoires interdites dans les pages publiques. */
const DRAFT_MARKERS = [
  /\[\s*À\s+(COMPLÉTER|VALIDER|CONFIRMER|VÉRIFIER|DÉFINIR)/i,
  /\[\s*(TO\s+(COMPLETE|VALIDATE|CONFIRM|CHECK)|TBD|TODO)/i,
  /projet de document/i,
  /à faire valider/i,
  /non validé juridiquement|n'a pas été validé juridiquement/i,
  /draft document/i,
  /not (been )?legally validated|to be validated by a legal/i,
  /lorem ipsum/i,
];

describe("public legal texts", () => {
  it("exist for every document in French and English", () => {
    for (const l of LOCALES) expect(readdirSync(path.join(ROOT, l)).sort()).toEqual(DOCS.map((d) => `${d}.md`).sort());
  });

  it.each(all.map((d) => [`${d.locale}/${d.doc}`, d] as const))("%s: no working annotation, no placeholder left", (_, d) => {
    for (const marker of DRAFT_MARKERS) expect(d.shown, String(marker)).not.toMatch(marker);
    expect(d.shown).not.toMatch(/\{\{|\}\}/);
    expect(d.shown).not.toMatch(/\[\s*\]/);
  });

  it.each(all.map((d) => [`${d.locale}/${d.doc}`, d] as const))("%s: dated, update of 2 December 2026", (_, d) => {
    expect(d.raw.split("\n")[2]).toMatch(d.locale === "fr" ? /^\*Dernière mise à jour : 2 décembre 2026\*$/ : /^\*Last updated: 2 December 2026\*$/);
  });

  it("show Tamurt Services LLC's mailing address in Albuquerque where the publisher is identified", () => {
    for (const l of LOCALES) {
      const notice = fillLegalTemplate(read(l, "notice"));
      expect(notice).toContain("500 4th St NW, Suite 102 #1994");
      expect(notice).toContain("Albuquerque, NM 87102");
      expect(fillLegalTemplate(read(l, "privacy"))).toContain("500 4th St NW, Suite 102 #1994, Albuquerque, NM 87102, United States");
    }
    expect(PUBLISHER.correspondenceAddress).toBe("500 4th St NW, Suite 102 #1994, Albuquerque, NM 87102, United States");
  });

  it("contain no French private address and no other postal address for the company", () => {
    for (const d of all) {
      expect(privatePlaceMentions(d.shown), `${d.locale}/${d.doc}`).toBe(0);
      // The only French postal codes allowed are the hosting provider's (Saint-Pons, 07580).
      const postcodes = [...d.shown.matchAll(/\b\d{5}\b/g)].map((m) => m[0]).filter((c) => c !== "07580" && c !== "87102");
      expect(postcodes, `${d.locale}/${d.doc}`).toEqual([]);
    }
  });

  it("never show an invented EIN or registration number, nor the content of the SS-4", () => {
    for (const d of all) {
      expect(d.shown).not.toMatch(/\b\d{2}-\d{7}\b/); // EIN format
      expect(d.shown).not.toMatch(/SS-4|SS4|Form SS/i);
      expect(d.shown).not.toMatch(/en cours d'attribution|pending assignment/i);
    }
    expect(PUBLISHER.ein).toBeNull();
    expect(PUBLISHER.stateRegistration).toBeNull();
  });

  it("identify the hosting provider as Iglao (ATM) exactly as Iglao publishes it, without the inconsistent SIREN or VAT number", () => {
    for (const l of LOCALES) {
      const notice = fillLegalTemplate(read(l, "notice"));
      expect(notice).toContain("Iglao");
      expect(notice).toContain("ATM");
      expect(notice).toContain("F85 Quartier Le Pont, 07580 Saint-Pons, France");
      expect(notice).toContain("+33 9 72 360 160");
      expect(notice).not.toMatch(/930\s?068\s?143|FR23930068143|902\s?737\s?287/);
    }
  });

  it("keep the launch offer rules: free until 31/12/2026 23:59:59 Paris time, no automatic charge, pause without deletion", () => {
    const fr = fillLegalTemplate(read("fr", "employer-terms"));
    expect(fr).toContain("31 décembre 2026 à 23 h 59 min 59 s (heure de Paris)");
    expect(fr).toContain("Aucun prélèvement automatique");
    expect(fr).toMatch(/mise en pause/);
    expect(fr).toMatch(/n'est pas supprimée/);
    expect(fr).toContain("5,95 € hors taxes par annonce active et par mois");
    const en = fillLegalTemplate(read("en", "employer-terms"));
    expect(en).toContain("31 December 2026 at 23:59:59 (Paris time)");
    expect(en).toContain("€5.95 excluding taxes per active advert per month");
  });

  it("never promise 100% anonymity", () => {
    for (const d of all) {
      expect(d.shown).not.toMatch(/anonymat (est )?garanti|guaranteed anonymity|anonymity is guaranteed/i);
    }
  });

  it("link only to legal pages and site pages that exist", () => {
    const allowed = new Set([...DOCS.map((d) => `legal/${d}`), "how-ranking-works"]);
    for (const d of all) {
      for (const m of d.shown.matchAll(/\]\((\/[^)]+)\)/g)) {
        const [, locale, ...rest] = m[1].split("/");
        expect(locale, m[1]).toBe(d.locale);
        expect(allowed.has(rest.join("/").replace(/#.*$/, "")), m[1]).toBe(true);
      }
    }
  });
});

describe("publisher facts", () => {
  const facts: PublisherFacts = { ...PUBLISHER };

  it("drops a line whose information is unknown instead of showing a placeholder", () => {
    const md = "a\n- Téléphone : {{phone}}\nb";
    expect(fillLegalTemplate(md, { ...facts, phone: null })).toBe("a\nb");
    expect(fillLegalTemplate(md, { ...facts, phone: "+1 505 000 0000" })).toBe("a\n- Téléphone : +1 505 000 0000\nb");
  });

  it("refuses an unknown token (writing error)", () => {
    expect(() => fillLegalTemplate("{{nope}}")).toThrow(/unknown legal token/);
  });

  it("only uses known tokens in the texts", () => {
    for (const d of all) for (const t of legalTokens(d.raw)) expect(Object.keys(PUBLISHER)).toContain(t);
  });

  it("lists the information still missing before a public launch", () => {
    const missing = missingLaunchFacts().map((m) => m.key);
    expect(missing).toEqual(LAUNCH_REQUIRED.filter((r) => !PUBLISHER[r.key]).map((r) => r.key));
    expect(missingLaunchFacts({ ...facts, ...Object.fromEntries(LAUNCH_REQUIRED.map((r) => [r.key, "x"])) })).toEqual([]);
  });
});
