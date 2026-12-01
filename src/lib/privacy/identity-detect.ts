/**
 * Détection des noms de personnes dans le texte d'un CV, indépendamment du compte.
 *
 * Le CV peut porter une autre identité ou une autre orthographe que le compte (constaté en
 * recette : compte fictif, CV au nom d'une autre personne). Le masquage ne peut donc pas se
 * limiter aux prénom et nom du compte. Sources utilisées, de la plus sûre à la moins sûre :
 * - les libellés (« Nom : … », « Prénom : … », « Name: … », « Apellidos: … », « الاسم: … ») ;
 * - l'en-tête du CV (premières lignes), quand un segment a la forme d'un nom : 2 à 4 mots à
 *   majuscule initiale ou en capitales, sans chiffre, sans mot de métier ni de rubrique ;
 * - l'adresse e-mail et les liens de profil (« amelie.durand@… », « linkedin.com/in/… ») ;
 * - un prénom connu suivi d'un nom (« Karim HADDAD »), partout dans le texte.
 *
 * Heuristique : elle ne peut pas tout trouver ni éviter toute fausse alerte. D'où trois niveaux :
 * - « certain » : masqué automatiquement, à chaque enregistrement, sans possibilité de le garder ;
 * - « probable » : masqué dans la première version ; s'il réapparaît, il est signalé ;
 * - « suspect » (sur le texte final) : la validation exige que le candidat le corrige ou confirme
 *   explicitement que ce n'est pas un nom.
 *
 * Aucune valeur détectée n'est journalisée ni stockée en dehors du texte du candidat.
 */
import { AMBIGUOUS_FIRST_NAMES, FIRST_NAMES } from "./first-names";
import {
  FAMOUS_NAMES,
  GENERIC_EMAIL_PARTS,
  INSTITUTION_WORDS,
  INSTITUTION_WORDS_AR,
  NOT_NAME_WORDS,
  NOT_NAME_WORDS_AR,
  PARTICLES,
  fold,
} from "./cv-vocabulary";
import { sectionHeading } from "./cv-structure";

/** Lignes non vides examinées en haut du CV (bloc d'identité). */
export const HEADER_SCAN_LINES = 10;

/** « Nom : valeur » et équivalents ; groupe 4 = la valeur. */
export const NAME_LABEL = new RegExp(
  "^(\\s*[-•*]?\\s*)(" +
    [
      "nom\\s*/\\s*pr[ée]noms?",
      "pr[ée]noms?\\s*/\\s*nom",
      "nom(?:\\s+(?:de\\s+famille|d['’]usage|de\\s+naissance|complet|et\\s+pr[ée]noms?))?",
      "pr[ée]noms?(?:\\s+et\\s+nom)?",
      "identit[ée]",
      "(?:full|first|last|given|family|middle)\\s+names?",
      "surname",
      "forenames?",
      "name",
      "nombres?(?:\\s+completo|\\s+y\\s+apellidos?)?",
      "apellidos?",
      "nome",
      "cognome",
      "sobrenome",
      "vorname",
      "nachname",
      "isem",
      "الاسم(?:\\s+الكامل|\\s+و\\s*اللقب|\\s+الأول)?",
      "الإسم",
      "اللقب",
      "اسم\\s+العائلة",
    ].join("|") +
    ")(\\s*[:：]\\s*)(.+)$",
  "iu",
);

const TITLE_LINE = /^(?:curriculum\s+vitae|curriculum|cv|resume|resume\s+de\s+carriere|hoja\s+de\s+vida|السيرة\s+الذاتية|سيرة\s+ذاتية)$/u;
const SEGMENT_SPLIT = /\s*(?:[|•·▪●◦◆■►✦⋅,;/\t]|\s[-–—]\s|[–—]|\s{3,})\s*/u;
const CASED_TOKEN = /^\p{Lu}[\p{L}\p{M}'’-]*$/u;
const INITIAL = /^\p{Lu}\.$/u;
const CASELESS_TOKEN = /^[\p{Script=Arabic}\p{Script=Tifinagh}\p{M}]{2,}$/u;
const LEADING_CIVILITY = /^(?:m\.|mr\.?|mrs\.?|ms\.?|mme\.?|mlle\.?|monsieur|madame|mademoiselle|sr\.|sra\.|srta\.|dr\.?)\s+(?=\p{Lu})/iu;
const EMAIL_LOCAL = /([\p{L}\p{N}._%+-]+)@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;
const PROFILE_SLUG = /(?:linkedin\.com\/in|github\.com|gitlab\.com|twitter\.com|x\.com|instagram\.com|facebook\.com|behance\.net|dribbble\.com|viadeo\.com\/p)\/([\p{L}\p{N}._-]+)/giu;
const WORD = /[\p{L}\p{M}][\p{L}\p{M}'’.-]*/gu;

const isAllCaps = (t: string) => /\p{Lu}.*\p{Lu}/u.test(t) && t === t.toUpperCase();
const normalize = (s: string) =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/[   ]/g, " ")
    .replace(/[ \t]+\n/g, "\n");

export interface NameShape {
  /** Mots du nom, particules exclues, tels qu'écrits. */
  core: string[];
  /** Les mêmes, en minuscules sans accents. */
  folded: string[];
  /** Au moins un mot en capitales (« DURAND »). */
  caps: boolean;
  /** Capitales et majuscule initiale mêlées (« Amélie DURAND ») : convention d'un nom de personne. */
  mixed: boolean;
  /** Un prénom connu (y compris ambigu). */
  dict: boolean;
  /** Un prénom connu et non ambigu. */
  dictStrict: boolean;
}

const isFirstName = (f: string) => FIRST_NAMES.has(f) || f.split(/[-']/).some((p) => FIRST_NAMES.has(p));
const isStrictFirstName = (f: string) => (FIRST_NAMES.has(f) && !AMBIGUOUS_FIRST_NAMES.has(f)) || f.split(/[-']/).some((p) => FIRST_NAMES.has(p) && !AMBIGUOUS_FIRST_NAMES.has(p));

/** Le segment a-t-il la forme d'un nom de personne ? (« Amélie DURAND-LEFÈVRE », « Karim Ben Ali ») */
export function nameShape(segment: string): NameShape | null {
  const s = segment
    .trim()
    .replace(/[.,;:]+$/u, "")
    .replace(LEADING_CIVILITY, "");
  if (s.length < 3 || s.length > 60) return null;
  // Chiffres, symboles, mentions masquées (crochets) : pas un nom.
  if (/[\p{N}@#[\](){}<>=+*_\\/"«»“”|•·:;!?%&$€£]|\p{Co}/u.test(s)) return null;
  const tokens = s.split(/\s+/u);
  if (tokens.length < 2 || tokens.length > 6) return null;
  const core: string[] = [];
  let caps = false;
  let title = false;
  let cased = false;
  let caseless = false;
  for (const raw of tokens) {
    const tok = raw.replace(/^[dl]['’](?=\p{Lu})/u, "");
    const f = fold(tok);
    if (PARTICLES.has(f) || /^[dl]'$/.test(f)) continue;
    if (INITIAL.test(tok)) {
      core.push(tok);
      cased = true;
      title = true;
      continue;
    }
    if (CASELESS_TOKEN.test(tok)) {
      if (NOT_NAME_WORDS_AR.has(tok)) return null;
      core.push(tok);
      caseless = true;
      continue;
    }
    if (!CASED_TOKEN.test(tok) || tok.endsWith("-")) return null;
    const parts = f.split(/[-']/).filter(Boolean);
    if (parts.some((p) => NOT_NAME_WORDS.has(p)) || NOT_NAME_WORDS.has(f.replace(/['-]/g, ""))) return null;
    core.push(tok);
    cased = true;
    if (isAllCaps(tok)) caps = true;
    else title = true;
  }
  if (core.length < 2 || core.length > 4 || (cased && caseless)) return null;
  if (core.every((t) => INITIAL.test(t))) return null;
  const folded = core.map((t) => fold(t).replace(/\.$/, ""));
  if (FAMOUS_NAMES.has(folded.slice(0, 2).join(" "))) return null;
  return {
    core,
    folded,
    caps,
    mixed: caps && title,
    dict: folded.some(isFirstName),
    dictStrict: folded.some(isStrictFirstName),
  };
}

export type NameConfidence = "certain" | "probable";
export interface CvName {
  /** Le nom tel qu'écrit dans le CV. */
  value: string;
  confidence: NameConfidence;
  /** Ligne (à partir de 1), 0 pour un nom tiré d'une adresse e-mail. */
  line: number;
}

/** Segments d'une ligne (« Amélie DURAND — Développeuse React | Paris »). */
const segments = (line: string) => line.split(SEGMENT_SPLIT).filter((x) => x.trim());

/** Parties d'adresses e-mail et de liens de profil (« amelie.durand75 » → amelie, durand). */
function emailParts(text: string): { tokens: string[][]; locals: string[] } {
  const tokens: string[][] = [];
  const locals: string[] = [];
  for (const m of [...text.matchAll(EMAIL_LOCAL), ...text.matchAll(PROFILE_SLUG)]) {
    const local = fold(m[1]);
    locals.push(local.replace(/[^a-z]/g, ""));
    tokens.push(local.split(/[^a-z]+/).filter((t) => t.length >= 3 && !GENERIC_EMAIL_PARTS.has(t) && !NOT_NAME_WORDS.has(t) && !PARTICLES.has(t)));
  }
  return { tokens, locals };
}

interface HeaderSegment {
  line: number;
  /** Rang de la ligne parmi les lignes de contenu de l'en-tête (0 = la première). */
  position: number;
  shape: NameShape;
}

function headerSegments(lines: string[]): HeaderSegment[] {
  const out: HeaderSegment[] = [];
  let position = 0;
  let seen = 0;
  for (let i = 0; i < lines.length && seen < HEADER_SCAN_LINES; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    seen++;
    if (TITLE_LINE.test(fold(line).trim())) continue;
    // The identity block ends where the first section starts (« PROFIL », « EXPÉRIENCES »).
    const heading = sectionHeading(line);
    if (heading && heading !== "contact") break;
    if (heading) continue;
    for (const seg of segments(line)) {
      const shape = nameShape(seg);
      if (shape) out.push({ line: i + 1, position, shape });
    }
    position++;
  }
  return out;
}

/**
 * Noms présents dans le CV : « certain » (à masquer toujours) ou « probable » (à masquer dans la
 * première version, à signaler ensuite).
 */
export function findCvNames(input: string): CvName[] {
  const text = normalize(input);
  const lines = text.split("\n");
  const out: CvName[] = [];
  // 1. Libellés « Nom : … ».
  lines.forEach((line, i) => {
    const m = NAME_LABEL.exec(line);
    if (!m) return;
    const value = m[4].replace(/[.,;]+$/u, "").trim();
    if (value && !/[\p{N}@]/u.test(value) && value.split(/\s+/).length <= 6) out.push({ value, confidence: "certain", line: i + 1 });
  });
  // 2. Adresse e-mail et liens de profil : avec un prénom connu, toutes leurs parties sont des noms.
  const email = emailParts(text);
  for (const parts of email.tokens) {
    if (parts.some((t) => isStrictFirstName(t))) for (const t of parts) out.push({ value: t, confidence: "certain", line: 0 });
  }
  const emailTokens = new Set(email.tokens.flat());
  // 3. En-tête : segment en forme de nom.
  const header = headerSegments(lines);
  for (const { line, position, shape } of header) {
    const emailMatch = shape.folded.some(
      (f) => f.length >= 3 && (emailTokens.has(f) || (f.length >= 4 && email.locals.some((local) => local.includes(f.replace(/[^a-z]/g, ""))))),
    );
    const certain = shape.dict || shape.mixed || emailMatch;
    const probable = position < 2 || shape.caps;
    if (certain || probable) out.push({ value: shape.core.join(" "), confidence: certain ? "certain" : "probable", line });
  }
  // 4. Ligne isolée « Prénom NOM » ailleurs dans le CV (signature, bloc de contact en colonne).
  const headerLines = new Set(header.map((h) => h.line));
  lines.forEach((line, i) => {
    if (headerLines.has(i + 1)) return;
    const shape = nameShape(line);
    if (shape && (shape.dictStrict || (shape.dict && shape.mixed))) out.push({ value: shape.core.join(" "), confidence: "certain", line: i + 1 });
  });
  return dedupe(out);
}

function dedupe(names: CvName[]): CvName[] {
  const best = new Map<string, CvName>();
  for (const n of names) {
    const key = fold(n.value);
    const prev = best.get(key);
    if (!prev || (prev.confidence === "probable" && n.confidence === "certain")) best.set(key, n);
  }
  return [...best.values()];
}

export interface NameMention {
  value: string;
  line: number;
}

const isNameWord = (tok: string) => {
  if (!CASED_TOKEN.test(tok) || tok.length < 2) return false;
  const f = fold(tok);
  return !PARTICLES.has(f) && !f.split(/[-']/).some((p) => NOT_NAME_WORDS.has(p));
};

/**
 * « Prénom Nom » dans le texte : un prénom connu (non ambigu) suivi d'un mot à majuscule, ou un
 * nom en capitales suivi d'un prénom (« DURAND Amélie »). Ignoré sur les lignes qui nomment un
 * établissement ou un lieu (« Université Claude Bernard », « rue Victor Hugo »).
 */
export function findPersonNameMentions(input: string): NameMention[] {
  const out: NameMention[] = [];
  normalize(input)
    .split("\n")
    .forEach((line, i) => {
      const words = [...line.matchAll(WORD)].map((m) => ({ text: m[0].replace(/[.'’-]+$/u, ""), start: m.index, end: m.index + m[0].length }));
      const foldedLine = new Set(words.map((w) => fold(w.text)));
      if ([...INSTITUTION_WORDS].some((w) => foldedLine.has(w)) || INSTITUTION_WORDS_AR.some((w) => line.includes(w))) return;
      for (let k = 0; k + 1 < words.length; k++) {
        const a = words[k];
        const b = words[k + 1];
        // Les deux mots doivent se suivre (un espace, sans ponctuation entre eux).
        if (!/^ {1,2}$/.test(line.slice(a.end, b.start))) continue;
        const fa = fold(a.text);
        const fb = fold(b.text);
        if (FAMOUS_NAMES.has(`${fa} ${fb}`)) continue;
        const forward = isStrictFirstName(fa) && !isAllCaps(a.text) && CASED_TOKEN.test(a.text) && isNameWord(b.text);
        const backward = isAllCaps(b.text) === false && isStrictFirstName(fb) && CASED_TOKEN.test(b.text) && isAllCaps(a.text) && isNameWord(a.text);
        if (!forward && !backward) continue;
        // Un nom composé ou à particule peut continuer (« Karim Ben Ali », « Marie de La Fontaine »).
        let end = b.end;
        let j = k + 2;
        while (j < words.length && j <= k + 4 && /^ {1,2}$/.test(line.slice(words[j - 1].end, words[j].start))) {
          const w = words[j];
          const fw = fold(w.text);
          if (PARTICLES.has(fw) && j + 1 < words.length) {
            j++;
            continue;
          }
          if (!isNameWord(w.text) || isStrictFirstName(fw)) break;
          end = w.end;
          j++;
        }
        out.push({ value: line.slice(a.start, end).replace(/[.'’-]+$/u, ""), line: i + 1 });
        k = j - 1;
      }
    });
  return out;
}

export type SuspectKind = "header_name" | "person_name";
export interface IdentitySuspect {
  kind: SuspectKind;
  /** Ligne du texte (à partir de 1). */
  line: number;
  /** Extrait du texte du candidat, montré au candidat seulement (jamais journalisé). */
  excerpt: string;
}

/**
 * Ce qui, dans le texte final, ressemble encore au nom d'une personne : en-tête en forme de nom,
 * « Prénom Nom » dans le texte, mot à majuscule collé à un nom masqué. La validation exige
 * que le candidat le corrige ou confirme que ce n'est pas un nom.
 */
export function findIdentitySuspects(input: string, maskedNameLabel?: string): IdentitySuspect[] {
  const text = normalize(input);
  const lines = text.split("\n");
  const out: IdentitySuspect[] = [];
  for (const { line, position, shape } of headerSegments(lines)) {
    if (shape.dict || shape.caps || position < 2) out.push({ kind: "header_name", line, excerpt: shape.core.join(" ") });
  }
  for (const m of findPersonNameMentions(text)) out.push({ kind: "person_name", line: m.line, excerpt: m.value });
  lines.forEach((line, i) => {
    const shape = nameShape(line);
    if (shape && shape.dict) out.push({ kind: "person_name", line: i + 1, excerpt: shape.core.join(" ") });
  });
  // Un reste de nom à côté d'une mention masquée (« [nom masqué] DURAND »).
  if (maskedNameLabel) {
    const label = maskedNameLabel.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
    const near = new RegExp(`${label}[ \\t]+(\\p{Lu}[\\p{L}\\p{M}'’-]+)|(\\p{Lu}[\\p{L}\\p{M}'’-]+)[ \\t]+${label}`, "gu");
    lines.forEach((line, i) => {
      for (const m of line.matchAll(near)) {
        const word = m[1] ?? m[2];
        if (isNameWord(word)) out.push({ kind: "person_name", line: i + 1, excerpt: word });
      }
    });
  }
  const seen = new Set<string>();
  return out.filter((s) => {
    const key = `${s.line}:${fold(s.excerpt)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Empreinte d'une liste de signalements : la confirmation du candidat ne vaut que pour ce qui lui
 * a été montré (si le texte change et qu'un nouveau signalement apparaît, il faut confirmer à nouveau).
 */
export function suspectsFingerprint(suspects: readonly IdentitySuspect[]): string {
  const key = suspects
    .map((s) => `${s.kind}:${fold(s.excerpt)}`)
    .sort()
    .join("|");
  let h = 0x811c9dc5;
  for (const ch of key) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${suspects.length}-${h.toString(16)}`;
}
