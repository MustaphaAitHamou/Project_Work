/**
 * Mise en forme du CV anonymisé : repère les rubriques que le CV contient déjà (profil,
 * compétences, expériences, formation, diplômes et certifications, autres) pour l'afficher de
 * façon lisible. Rien n'est inventé ni réécrit : chaque ligne du texte validé par le candidat
 * apparaît une fois, telle quelle ; seules les rubriques reconnues sont regroupées dans un
 * ordre habituel. Sans rubrique reconnue, le texte est montré tel quel, par paragraphes.
 */
import { fold } from "./cv-vocabulary";

export type CvSectionKind = "profile" | "skills" | "experience" | "education" | "certifications" | "other";
/** Rubriques d'identité ou de contact : rattachées à l'en-tête (leur contenu est masqué). */
type HeadingKind = CvSectionKind | "contact";

/** Ordre d'affichage des rubriques. */
export const CV_SECTION_ORDER: readonly CvSectionKind[] = ["profile", "skills", "experience", "education", "certifications", "other"];

const HEADINGS: Record<HeadingKind, string[]> = {
  profile: [
    "profil", "profil professionnel", "mon profil", "a propos", "a propos de moi", "presentation", "resume", "resume professionnel",
    "synthese", "accroche", "objectif", "objectif professionnel", "projet professionnel", "summary", "professional summary",
    "profile", "professional profile", "about", "about me", "objective", "career objective", "perfil", "perfil profesional",
    "sobre mi", "resumen", "resumen profesional", "objetivo", "objetivo profesional", "ملخص", "نبذة", "الملف الشخصي", "الهدف المهني",
    "amaɣnu", "amaɣnu n uxeddim", "agzul",
  ],
  skills: [
    "competences", "competences techniques", "competences cles", "competences professionnelles", "competences informatiques",
    "competences transversales", "savoir faire", "savoir etre", "savoir-faire", "savoir-etre", "aptitudes", "atouts", "qualites",
    "outils", "outils maitrises", "logiciels", "informatique", "environnement technique", "stack technique", "technologies",
    "skills", "technical skills", "key skills", "hard skills", "soft skills", "core competencies", "competencies", "tools",
    "habilidades", "competencias", "conocimientos", "herramientas", "المهارات", "الكفاءات", "المهارات التقنية", "timusniwin", "tamusni",
  ],
  experience: [
    "experience", "experiences", "experience professionnelle", "experiences professionnelles", "parcours professionnel", "parcours",
    "emplois", "historique professionnel", "stages", "missions", "work experience", "professional experience", "experience history",
    "employment", "employment history", "career history", "internships", "experiencia", "experiencias", "experiencia profesional",
    "experiencia laboral", "trayectoria profesional", "practicas", "الخبرة", "الخبرات", "الخبرة المهنية", "الخبرات المهنية",
    "tirmit", "tirmitin", "tirmitin n uxeddim",
  ],
  education: [
    "formation", "formations", "formation academique", "formation initiale", "formation continue", "cursus", "etudes", "scolarite",
    "parcours academique", "parcours scolaire", "education", "academic background", "studies", "training", "formacion",
    "formacion academica", "estudios", "educacion", "التعليم", "التكوين", "المسار الدراسي", "المؤهلات العلمية", "taɣuri", "asileɣ",
  ],
  certifications: [
    "diplomes", "diplome", "diplomes et certifications", "certifications", "certification", "certificats", "habilitations",
    "diplomas", "certificates", "licenses and certifications", "licences and certifications", "qualifications", "titulos",
    "certificaciones", "titulaciones", "الشهادات", "الدبلومات", "igerdasen", "agerdas",
  ],
  other: [
    "langues", "competences linguistiques", "languages", "idiomas", "centres d'interet", "centres d interet", "interets", "loisirs",
    "hobbies", "interests", "activites", "activites extra-professionnelles", "benevolat", "engagements", "volunteering",
    "voluntariado", "projets", "projets personnels", "projects", "realisations", "achievements", "publications", "prix",
    "distinctions", "awards", "references", "referencias", "divers", "autres", "informations complementaires",
    "additional information", "informacion adicional", "otros", "permis", "mobilite", "disponibilite", "اللغات", "الهوايات",
    "المراجع", "معلومات إضافية", "tutlayin", "tutlayt",
  ],
  contact: [
    "contact", "contacts", "coordonnees", "informations personnelles", "infos personnelles", "etat civil", "personal details",
    "personal information", "contact details", "datos personales", "contacto", "معلومات شخصية", "المعلومات الشخصية", "الاتصال",
  ],
};

const HEADING_INDEX = new Map<string, HeadingKind>();
for (const [kind, list] of Object.entries(HEADINGS) as [HeadingKind, string[]][]) for (const h of list) HEADING_INDEX.set(fold(h), kind);

/** Rubrique annoncée par cette ligne (« EXPÉRIENCES PROFESSIONNELLES », « Formation : »), sinon null. */
export function sectionHeading(line: string): HeadingKind | null {
  const text = line
    .trim()
    .replace(/^[#>*•▪■◆►\-–—\s]+/u, "")
    .replace(/[\s:：.\-–—]+$/u, "");
  if (!text || text.length > 60 || /\p{N}/u.test(text)) return null;
  const key = fold(text).replace(/\s*&\s*/g, " et ").replace(/\s+/g, " ");
  return HEADING_INDEX.get(key) ?? HEADING_INDEX.get(key.replace(/['’]/g, " ")) ?? null;
}

export type CvBlock = { type: "paragraph"; lines: string[] } | { type: "list"; items: string[] };
export interface CvEntryGroup {
  /** Ligne qui commence par une période (« 01/2019-06/2021 — Développeur ») : titre d'une expérience ou d'une formation. */
  title: string | null;
  blocks: CvBlock[];
}
export interface CvSubsection {
  /** Titre de rubrique tel qu'écrit dans le CV. */
  heading: string;
  entries: CvEntryGroup[];
}
export interface CvSection {
  kind: CvSectionKind;
  parts: CvSubsection[];
}
export interface StructuredCv {
  /** Lignes avant la première rubrique (titre du poste, mentions masquées). */
  header: CvEntryGroup[];
  sections: CvSection[];
  /** Aucune rubrique reconnue : le texte est montré tel quel. */
  plain: boolean;
}

const BULLET = /^\s*[•\-–*▪●◦►✓✔·○■◆→]\s+/u;
const MONTHS =
  "janv(?:ier)?|f[ée]v(?:rier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|d[ée]c(?:embre)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:tember)?|october|november|december|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre";
const PERIOD = new RegExp(
  `^\\s*(?:(?:de|du|depuis|from|since|desde|entre)\\s+)?(?:(?:\\d{1,2}[/.-])?(?:19|20)\\d{2}|(?:${MONTHS})\\.?\\s+(?:19|20)\\d{2})(?=$|[^\\p{N}])`,
  "iu",
);

/** Découpe le texte validé en rubriques (sans rien ajouter ni retirer). */
export function structureCv(input: string): StructuredCv {
  const lines = input.replace(/\r\n?/g, "\n").split("\n");
  const header: CvEntryGroup[] = [];
  const byKind = new Map<CvSectionKind, CvSubsection[]>();
  let current: CvEntryGroup[] = header;
  let found = false;

  const group = () => {
    if (current.length === 0) current.push({ title: null, blocks: [] });
    return current[current.length - 1];
  };
  let blank = true;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      blank = true;
      continue;
    }
    const kind = sectionHeading(line);
    if (kind) {
      if (kind === "contact") {
        current = header;
      } else {
        found = true;
        const sub: CvSubsection = { heading: line.trim().replace(/[\s:：]+$/u, ""), entries: [] };
        const list = byKind.get(kind) ?? [];
        list.push(sub);
        byKind.set(kind, list);
        current = sub.entries;
      }
      blank = true;
      continue;
    }
    if (PERIOD.test(line) && current !== header) {
      current.push({ title: line.trim(), blocks: [] });
      blank = true;
      continue;
    }
    const g = group();
    const last = g.blocks[g.blocks.length - 1];
    if (BULLET.test(line)) {
      const item = line.replace(BULLET, "").trim();
      if (last?.type === "list" && !blank) last.items.push(item);
      else g.blocks.push({ type: "list", items: [item] });
    } else if (last?.type === "paragraph" && !blank) {
      last.lines.push(line.trim());
    } else {
      g.blocks.push({ type: "paragraph", lines: [line.trim()] });
    }
    blank = false;
  }
  const sections = CV_SECTION_ORDER.filter((k) => byKind.has(k)).map((kind) => ({ kind, parts: byKind.get(kind)! }));
  return { header: header.filter((g) => g.title || g.blocks.length), sections, plain: !found };
}

/** Toutes les lignes affichées, dans l'ordre d'affichage (sert à vérifier que rien n'est perdu ni ajouté). */
export function structuredLines(cv: StructuredCv): string[] {
  const out: string[] = [];
  const entries = (groups: CvEntryGroup[]) => {
    for (const g of groups) {
      if (g.title) out.push(g.title);
      for (const b of g.blocks) out.push(...(b.type === "list" ? b.items : b.lines));
    }
  };
  entries(cv.header);
  for (const s of cv.sections) for (const p of s.parts) {
    out.push(p.heading);
    entries(p.entries);
  }
  return out;
}

/** Mentions masquées dans le texte (« [nom masqué] »), à afficher discrètement. */
export const MASKED_MENTION = /(\[[^\]\n]{1,60}\])/u;
