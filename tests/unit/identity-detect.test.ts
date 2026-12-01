import { describe, expect, it } from "vitest";
import { findCvNames, findIdentitySuspects, findPersonNameMentions, nameShape, suspectsFingerprint } from "@/lib/privacy/identity-detect";
import { anonymizeCvText, reviewAnonymizedText, reviewDecision } from "@/lib/privacy/anonymized-cv";
import { findDirectIdentifiers, redactPersonalData, type RedactionLabels } from "@/lib/privacy/redact";

/*
 * Identités inventées pour les tests (aucune donnée réelle). Le compte du candidat porte un nom
 * fictif différent de celui du CV : c'est le cas constaté en recette.
 */
const labels: RedactionLabels = {
  name: "[nom masqué]",
  email: "[e-mail masqué]",
  phone: "[téléphone masqué]",
  link: "[lien masqué]",
  address: "[adresse masquée]",
  birth: "[date de naissance masquée]",
  age: "[âge masqué]",
  personal: "[information personnelle masquée]",
};
const account = { firstName: "Recette", lastName: "Candidat", email: "recette.candidat@example.test", phone: null };

const CV_OTHER_IDENTITY = `CURRICULUM VITAE
Sofiane AÏT-MEZROUF
Développeur full stack — React, Node.js
sofiane.ait-mezrouf@example.org · 07 00 00 00 00 · linkedin.com/in/sofiane-aitmezrouf

PROFIL
Sofiane, 8 ans d'expérience. AIT MEZROUF Consulting depuis 2021 (activité indépendante).

EXPÉRIENCES
01/2019-06/2021 — Développeur React, Hamounet SAS, Lyon
Encadrement de 3 personnes ; projets pour l'Université Claude Bernard Lyon 1.

FORMATION
Master informatique — Université Claude Bernard Lyon 1 (2015)

RÉFÉRENCES
M. Lefébrault, directeur technique — disponible sur demande
Hélène Tahrouchène, cheffe de projet`;

describe("names found in the CV itself (identity different from the account)", () => {
  const names = findCvNames(CV_OTHER_IDENTITY);
  const text = anonymizeCvText(CV_OTHER_IDENTITY, account, labels).text;

  it("finds the header name, with accents, hyphen and capitals, as certain", () => {
    expect(names).toContainEqual(expect.objectContaining({ value: "Sofiane AÏT-MEZROUF", confidence: "certain" }));
  });

  it("masks every form of that name: case, accents, hyphen or space, e-mail and profile link", () => {
    expect(text).not.toMatch(/sofiane|mezrouf|aït|\bait\b/i);
    expect(text.split("\n")[1]).toBe("[nom masqué]");
    expect(text).toContain("[nom masqué] Consulting");
    expect(text).not.toMatch(/07 00|example\.org|linkedin/);
  });

  it("masks third parties named in the references (civility + name, first name + name)", () => {
    expect(text).not.toMatch(/Lefébrault|Hélène|Tahrouchène/);
    expect(text).toContain("[information personnelle masquée] [nom masqué], directeur technique");
  });

  it("keeps the professional content, schools and periods", () => {
    expect(text).toContain("Développeur full stack — React, Node.js");
    expect(text).toContain("01/2019-06/2021 — Développeur React, Hamounet SAS, Lyon");
    expect(text).toContain("Master informatique — Université Claude Bernard Lyon 1 (2015)");
    expect(text).toContain("projets pour l'Université Claude Bernard Lyon 1");
  });

  it("leaves nothing that still looks like a name", () => {
    expect(findIdentitySuspects(text, labels.name)).toEqual([]);
    expect(findDirectIdentifiers(text)).toEqual([]);
  });
});

describe("name detection — shapes and sources", () => {
  it("recognises person-name shapes and rejects job titles, headings and places", () => {
    expect(nameShape("Amélie DURANDEAU-LEFIÈVRE")).toMatchObject({ mixed: true, dict: true });
    expect(nameShape("Karim Ben Haddoumi")).toMatchObject({ core: ["Karim", "Haddoumi"], dict: true });
    expect(nameShape("Marie-Claire de La Tourmelle")).toMatchObject({ core: ["Marie-Claire", "Tourmelle"], dict: true });
    expect(nameShape("John O'Brannagh")).toMatchObject({ dictStrict: true });
    expect(nameShape("Mme Tiziri Amezrouf")).toMatchObject({ core: ["Tiziri", "Amezrouf"] });
    for (const notName of ["Développeuse Web", "EXPÉRIENCES PROFESSIONNELLES", "Paris Île-de-France", "Lyon, France", "Data Scientist", "Permis B", "Soft Skills", "Hamounet SAS", "Victor Hugo", "Louis Vuitton", "06 00 00 00 00", "[nom masqué]"]) {
      expect(nameShape(notName), notName).toBeNull();
    }
  });

  it("reads labelled fields in several languages", () => {
    const found = findCvNames("Nom : Amezrouf\nPrénom : Tiziri\nName: John O'Brannagh\nApellidos: García Tahrouchène\nالاسم: سفيان");
    expect(found.map((n) => [n.value, n.confidence])).toEqual(
      expect.arrayContaining([
        ["Amezrouf", "certain"],
        ["Tiziri", "certain"],
        ["John O'Brannagh", "certain"],
        ["García Tahrouchène", "certain"],
        ["سفيان", "certain"],
      ]),
    );
    const { text } = redactPersonalData("Nom : Amezrouf\nNom de l'entreprise : Hamounet", { labels });
    expect(text).toBe("Nom : [nom masqué]\nNom de l'entreprise : Hamounet");
  });

  it("uses the e-mail address: a surname written in the e-mail is a name", () => {
    const found = findCvNames("Développeuse React\ncontact : tiziri.amezrouf@example.org");
    expect(found.map((n) => n.value)).toEqual(expect.arrayContaining(["tiziri", "amezrouf"]));
    // An unknown first name becomes certain when the e-mail confirms it.
    const header = findCvNames("Lunja HADDOUMI\nlunjahaddoumi@example.org");
    expect(header).toContainEqual(expect.objectContaining({ value: "Lunja HADDOUMI", confidence: "certain" }));
  });

  it("finds a name placed after other blocks (two-column CV read in the wrong order)", () => {
    const cv = `COMPÉTENCES\nReact\nTypeScript\nLANGUES\nAnglais\nArabe\nKabyle\nEspagnol\nAllemand\nItalien\nKarim HADDOUMI\nDéveloppeur`;
    expect(findCvNames(cv)).toContainEqual(expect.objectContaining({ value: "Karim HADDOUMI", confidence: "certain" }));
  });

  it("treats an unknown name on the first line as probable, and is not fooled by headings", () => {
    expect(findCvNames("Tiwizi Amrar\nDéveloppeuse")).toEqual([{ value: "Tiwizi Amrar", confidence: "probable", line: 1 }]);
    expect(findCvNames("CURRICULUM VITAE\nDÉVELOPPEUSE WEB\nLyon, France")).toEqual([]);
  });

  it("finds « Prénom Nom » in the text but not schools, streets or brands", () => {
    const mentions = findPersonNameMentions(
      "Stage chez Louis Vuitton avec Karim Haddoumi et DURANDEAU Amélie.\nLycée Victor Hugo, rue Jean Moulin\nUniversité Claude Bernard",
    ).map((m) => m.value);
    expect(mentions).toEqual(["Karim Haddoumi", "DURANDEAU Amélie"]);
  });
});

describe("validation on the server", () => {
  const original = `Sofiane AÏT-MEZROUF\nDéveloppeur React\nsofiane.ait-mezrouf@example.org`;

  it("masks again the CV's own name retyped anywhere, in any case or accent", () => {
    const review = reviewAnonymizedText("Développeur React\nJe suis sofiane ait mezrouf, de Lyon.", account, original, labels);
    expect(review.result.text).toBe("Développeur React\nJe suis [nom masqué], de Lyon.");
    expect(review.masked).toBe(1);
    expect(reviewDecision(review, null)).toBe("masked");
  });

  it("approves a clean text at once", () => {
    const review = reviewAnonymizedText("[nom masqué]\nDéveloppeur React\n[e-mail masqué]", account, original, labels);
    expect(review.suspects).toEqual([]);
    expect(reviewDecision(review, null)).toBe("approve");
  });

  it("asks for an explicit confirmation of what still looks like a name, and only for that list", () => {
    const edited = "Sapeur Pompier\nIntervention avec Karim Haddoumi en 2020.";
    const review = reviewAnonymizedText(edited, account, null, labels);
    expect(review.suspects.map((s) => [s.kind, s.excerpt])).toEqual([
      ["header_name", "Sapeur Pompier"],
      ["person_name", "Karim Haddoumi"],
    ]);
    expect(reviewDecision(review, null)).toBe("confirm");
    expect(reviewDecision(review, "2-00000000")).toBe("confirm");
    expect(reviewDecision(review, review.fingerprint)).toBe("approve");
    // A confirmation does not cover a new suspicious name added afterwards.
    const changed = reviewAnonymizedText(`${edited}\nAvec Tiziri Amezrouf.`, account, null, labels);
    expect(reviewDecision(changed, review.fingerprint)).toBe("confirm");
  });

  it("flags what is left of a name next to a masked one", () => {
    expect(findIdentitySuspects("[nom masqué] AMEZROUF\nDéveloppeuse", labels.name)).toContainEqual({ kind: "person_name", line: 1, excerpt: "AMEZROUF" });
  });

  it("never confirms what was masked automatically: the account's names and certain names come back masked", () => {
    const review = reviewAnonymizedText("Recette CANDIDAT\nDéveloppeur", account, null, labels);
    expect(review.result.text).toBe("[nom masqué]\nDéveloppeur");
    expect(reviewDecision(review, review.fingerprint)).toBe("masked");
  });

  it("fingerprints ignore line moves but not content", () => {
    const a = [{ kind: "person_name" as const, line: 3, excerpt: "Karim Haddoumi" }];
    const b = [{ kind: "person_name" as const, line: 9, excerpt: "karim haddoumi" }];
    expect(suspectsFingerprint(a)).toBe(suspectsFingerprint(b));
    expect(suspectsFingerprint(a)).not.toBe(suspectsFingerprint([{ ...a[0], excerpt: "Karim Amezrouf" }]));
  });
});

describe("last check before recruiters see the text", () => {
  it("finds direct identifiers, whatever the language of the masking labels", () => {
    expect(findDirectIdentifiers("Nom : Amezrouf\nDéveloppeur")).toEqual(["name_field"]);
    expect(findDirectIdentifiers("Nom : [name hidden]\nTél : […]\nNationalité : [información personal oculta]")).toEqual([]);
    expect(findDirectIdentifiers("Écrire à t.amezrouf@example.org ou au 06 00 00 00 00, github.com/tamez")).toEqual(
      expect.arrayContaining(["email", "phone", "link"]),
    );
    expect(findDirectIdentifiers("Date de naissance : 01/01/1990")).toEqual(["personal_field"]);
    expect(findDirectIdentifiers("01/2019-06/2021 — Développeur, budget de 45 000 €")).toEqual([]);
  });
});
