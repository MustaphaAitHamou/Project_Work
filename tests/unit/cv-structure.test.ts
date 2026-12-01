import { describe, expect, it } from "vitest";
import { sectionHeading, structureCv, structuredLines } from "@/lib/privacy/cv-structure";

// Texte anonymisé fictif, tel que validé par un candidat.
const CV = `[nom masqué]
Développeuse React / TypeScript
[e-mail masqué] · [téléphone masqué]

PROFIL
Six ans d'expérience en interfaces accessibles.

COMPÉTENCES TECHNIQUES
React
TypeScript
Accessibilité (RGAA)

Soft skills
- Pédagogie
- Travail en équipe

EXPÉRIENCES PROFESSIONNELLES
01/2021-06/2024 — Lead développeuse, Hamounet SAS, Lyon
• Encadrement de 4 personnes
• Refonte du design system
2018 - 2021 Développeuse front-end, Durandal Conseil
Applications métier pour l'industrie.

FORMATION
Master informatique — Université Claude Bernard Lyon 1 (2015)

Langues :
Anglais courant, kabyle, arabe

CERTIFICATIONS
Opquast (2022)`;

describe("structureCv", () => {
  const cv = structureCv(CV);

  it("recognises the sections the CV already has, and keeps the header apart", () => {
    expect(cv.plain).toBe(false);
    expect(cv.sections.map((s) => s.kind)).toEqual(["profile", "skills", "experience", "education", "certifications", "other"]);
    expect(cv.header[0].blocks[0]).toEqual({
      type: "paragraph",
      lines: ["[nom masqué]", "Développeuse React / TypeScript", "[e-mail masqué] · [téléphone masqué]"],
    });
  });

  it("groups several headings of the same kind, keeping their own titles", () => {
    const skills = cv.sections.find((s) => s.kind === "skills")!;
    expect(skills.parts.map((p) => p.heading)).toEqual(["COMPÉTENCES TECHNIQUES", "Soft skills"]);
    expect(skills.parts[1].entries[0].blocks[0]).toEqual({ type: "list", items: ["Pédagogie", "Travail en équipe"] });
  });

  it("turns lines starting with a period into entry titles, with their bullets and text", () => {
    const exp = cv.sections.find((s) => s.kind === "experience")!.parts[0].entries;
    expect(exp.map((e) => e.title)).toEqual(["01/2021-06/2024 — Lead développeuse, Hamounet SAS, Lyon", "2018 - 2021 Développeuse front-end, Durandal Conseil"]);
    expect(exp[0].blocks).toEqual([{ type: "list", items: ["Encadrement de 4 personnes", "Refonte du design system"] }]);
    expect(exp[1].blocks).toEqual([{ type: "paragraph", lines: ["Applications métier pour l'industrie."] }]);
  });

  it("invents nothing and loses nothing: every line of the text is shown once", () => {
    const strip = (l: string) => l.replace(/^\s*[•\-–*▪●◦►✓✔·○■◆→]\s+/u, "").replace(/[\s:：]+$/u, "").trim();
    const source = CV.split("\n").map(strip).filter(Boolean).sort();
    expect(structuredLines(cv).map(strip).sort()).toEqual(source);
  });

  it("shows a text without any known heading as it is", () => {
    const plain = structureCv("Assistante administrative depuis 2015.\nAccueil, agenda, facturation.\n\nAnglais courant.");
    expect(plain.plain).toBe(true);
    expect(plain.sections).toEqual([]);
    expect(structuredLines(plain)).toEqual(["Assistante administrative depuis 2015.", "Accueil, agenda, facturation.", "Anglais courant."]);
  });

  it("reads headings in the four languages, with or without colon, and ignores sentences", () => {
    expect(sectionHeading("Work experience")).toBe("experience");
    expect(sectionHeading("FORMACIÓN ACADÉMICA:")).toBe("education");
    expect(sectionHeading("الخبرات المهنية")).toBe("experience");
    expect(sectionHeading("Compétences & savoir-être")).toBeNull();
    expect(sectionHeading("Centres d'intérêt")).toBe("other");
    expect(sectionHeading("Coordonnées")).toBe("contact");
    expect(sectionHeading("Formation des équipes au nouvel outil")).toBeNull();
    expect(sectionHeading("Expérience 2019")).toBeNull();
  });
});
