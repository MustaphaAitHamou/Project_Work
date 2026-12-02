import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Textes de l'interface et contenus éditoriaux : pas d'écriture inclusive à point médian
 * (« Développeur·se », « Infirmier·ère », « Chef·fe ») ni de formes entre parenthèses
 * (« Prêt(e) »), mais des formulations naturelles ou neutres. Les intitulés saisis par les
 * recruteurs ne sont pas concernés (ils ne sont jamais modifiés).
 */
const ROOT = path.join(__dirname, "../..");
const MIDDLE_DOT = /\p{L}·\p{L}/u;
const PARENTHESES = /\p{L}\((?:e|es|s|ne|se|euse|rice|a|as|ة)\)/u;

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p, ext) : ext.test(f) ? [p] : [];
  });
}

describe("wording", () => {
  const sources = [...files(path.join(ROOT, "messages"), /\.json$/), ...files(path.join(ROOT, "content"), /\.(md|mdx|json)$/), path.join(ROOT, "scripts/preprod-seed.mjs"), path.join(ROOT, "scripts/dev-seed.mjs")];

  it("has no middle-dot inclusive forms in interface, editorial texts and demo data", () => {
    const found = sources.flatMap((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .map((line, i) => [line, i] as const)
        .filter(([line]) => MIDDLE_DOT.test(line))
        .map(([line, i]) => `${path.relative(ROOT, f)}:${i + 1}: ${line.trim().slice(0, 80)}`),
    );
    expect(found).toEqual([]);
  });

  it("has no gendered forms in parentheses in the interface texts", () => {
    const found = files(path.join(ROOT, "messages"), /\.json$/).flatMap((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .filter((line) => PARENTHESES.test(line))
        .map((line) => `${path.relative(ROOT, f)}: ${line.trim().slice(0, 80)}`),
    );
    expect(found).toEqual([]);
  });

  it("names the hiring decision explicitly", () => {
    const fr = JSON.parse(readFileSync(path.join(ROOT, "messages/fr.json"), "utf8"));
    expect(fr.employer.applications.hire).toBe("Confirmer l'embauche");
    expect(fr.employer.applications.shortlist).toBe("Présélectionner");
    expect(fr.employer.applications.reject).toBe("Refuser");
    expect(fr.enums.applicationStatus.hired).toBe("Embauche confirmée");
  });
});
