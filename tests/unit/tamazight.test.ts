import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { toTifinagh } from "@/lib/i18n/tifinagh";
import { convert, transliterateMessage, UNTRANSLATED_NAMESPACES, type Tree } from "../../scripts/generate-tifinagh-messages";
import { formatDate } from "@/lib/format";
import { offerLastDay } from "@/lib/billing/offer";

const load = (l: string) => JSON.parse(readFileSync(path.join(__dirname, `../../messages/${l}.json`), "utf8")) as Tree;
const flat = (o: Tree, p = ""): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[p ? `${p}.${k}` : k, v] as [string, string]] : flat(v, p ? `${p}.${k}` : k)));

describe("Tamazight in Tifinagh", () => {
  it("transcribes the Kabyle Latin letters, including the specific ones", () => {
    expect(toTifinagh("Azul")).toBe("ⴰⵣⵓⵍ");
    expect(toTifinagh("Tamaziɣt")).toBe("ⵜⴰⵎⴰⵣⵉⵖⵜ");
    expect(toTifinagh("ḍ ṛ ṣ ṭ ẓ ḥ ɛ č ǧ")).toBe("ⴹ ⵕ ⵚ ⵟ ⵥ ⵃ ⵄ ⵞ ⴵ");
  });

  it("keeps brands, acronyms, numbers, addresses and quoted foreign words", () => {
    expect(toTifinagh("Tamurt Jobs d CV-nwen (PDF, 4 n Mo)")).toBe("Tamurt Jobs ⴷ CV-ⵏⵡⴻⵏ (PDF, 4 ⵏ Mo)");
    expect(toTifinagh("Asileɣ (stage) — challenges.cloudflare.com")).toBe("ⴰⵙⵉⵍⴻⵖ (stage) — challenges.cloudflare.com");
    expect(toTifinagh("Amnadi #TJ-7K4Q9M")).toBe("ⴰⵎⵏⴰⴷⵉ #TJ-7K4Q9M");
  });

  it("never touches the ICU syntax: arguments, plurals and tags", () => {
    expect(transliterateMessage("Qebleɣ <terms>tiwtilin</terms> {count, plural, one {# n usumer} other {# n yisumar}} {name}")).toBe(
      "ⵇⴻⴱⵍⴻⵖ <terms>ⵜⵉⵡⵜⵉⵍⵉⵏ</terms> {count, plural, one {# ⵏ ⵓⵙⵓⵎⴻⵔ} other {# ⵏ ⵢⵉⵙⵓⵎⴰⵔ}} {name}",
    );
  });

  it("messages/kab-tfng.json is exactly the transcription of messages/kab.json (regenerate after editing kab.json)", () => {
    expect(load("kab-tfng")).toEqual(convert(load("kab")));
  });

  it("formats dates in the script of the page", () => {
    const d = "2026-12-31T12:00:00Z";
    expect(formatDate(d, "kab", { dateStyle: "long" })).toBe("31 Duǧembeṛ 2026");
    expect(formatDate(d, "kab-tfng", { dateStyle: "long" })).toBe("31 ⴷⵓⴵⴻⵎⴱⴻⵕ 2026");
    expect(offerLastDay("2027-01-01T00:00:00+01:00", "kab-tfng")).toBe("31 ⴷⵓⴵⴻⵎⴱⴻⵕ 2026");
  });
});

describe("Tamazight (Latin) translation coverage", () => {
  const fr = new Map(flat(load("fr")));
  // Country and language names come from CLDR (some are the same in both languages: « Mali »).
  const kab = flat(load("kab")).filter(([k]) => ![...UNTRANSLATED_NAMESPACES, "countries", "languages"].some((ns) => k.startsWith(`${ns}.`)));

  it("translates the interface: almost no text is left identical to French", () => {
    // Identical on purpose: placeholders only, acronyms, brand names (« {company} », « SIREN », « Tamurt Jobs »).
    const same = kab.filter(([k, v]) => fr.get(k) === v && /\p{Ll}{3,}/u.test(v.replace(/\{[^}]*\}|Tamurt (?:Jobs|Services LLC)/g, "")));
    expect(same.map(([k]) => k)).toEqual([]);
  });

  it("uses the masking labels of the language", () => {
    const labels = load("kab") as unknown as { anonymity: { labels: Record<string, string> } };
    expect(labels.anonymity.labels.name).toBe("[isem yettwaffer]");
  });
});
