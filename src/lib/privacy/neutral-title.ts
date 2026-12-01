/**
 * Intitulés de poste sans marque de genre pour la phase anonyme : « Développeuse web » et
 * « Développeur web » deviennent tous deux « Développement web ». Le domaine et le niveau sont
 * conservés ; rien n'est ajouté.
 *
 * Prudent : la transformation ne s'applique que si le reste de l'intitulé ne contient pas de mot
 * accordé (« Directrice commerciale » resterait sinon « Direction commerciale » mais « Directeur
 * commercial » donnerait « Direction commercial »). Dans le doute, l'intitulé est laissé tel quel.
 * Ne s'applique qu'à l'affichage aux recruteurs pendant la phase anonyme : le profil du candidat,
 * ses diplômes et son CV ne sont pas modifiés.
 */
import { fold } from "./cv-vocabulary";

/** Formes inclusives d'un même mot (« développeur·se », « développeur(se) », « développeur/euse »). */
const INCLUSIVE = "(?:[·.•(/-]?(?:e|se|euse|rice|trice|ère|ere|ne|enne|ice|a)\\)?)?";

/** [radical masculin et féminin (sans accents, minuscules), domaine] — français, espagnol, anglais, arabe. */
const NOUNS: Array<[RegExp, string]> = [
  // Français
  [/^d[ée]veloppeu(?:r|se)/iu, "Développement"],
  [/^programmeu(?:r|se)/iu, "Programmation"],
  [/^ing[ée]nieure?/iu, "Ingénierie"],
  [/^infirmi(?:er|[èe]re)/iu, "Soins infirmiers"],
  [/^aide[- ]soignante?/iu, "Aide aux soins"],
  [/^serveu(?:r|se)/iu, "Service en salle"],
  [/^vendeu(?:r|se)/iu, "Vente"],
  [/^direct(?:eur|rice)/iu, "Direction"],
  [/^pr[ée]sidente?/iu, "Présidence"],
  [/^g[ée]rante?/iu, "Gérance"],
  [/^chef(?:fe)?(?= (?:de |d'|d’|du |des ))/iu, "Responsable"],
  [/^conseill(?:er|[èe]re)/iu, "Conseil"],
  [/^consultante?/iu, "Conseil"],
  [/^format(?:eur|rice)/iu, "Formation"],
  [/^[ée]ducat(?:eur|rice)/iu, "Éducation"],
  [/^coordinat(?:eur|rice)/iu, "Coordination"],
  [/^animat(?:eur|rice)/iu, "Animation"],
  [/^acheteu(?:r|se)/iu, "Achats"],
  [/^audit(?:eur|rice)/iu, "Audit"],
  [/^contr[ôo]leu(?:r|se)/iu, "Contrôle"],
  [/^r[ée]dact(?:eur|rice)/iu, "Rédaction"],
  [/^traduct(?:eur|rice)/iu, "Traduction"],
  [/^enseignante?/iu, "Enseignement"],
  [/^professeure?/iu, "Enseignement"],
  [/^cuisini(?:er|[èe]re)/iu, "Cuisine"],
  [/^boulang(?:er|[èe]re)/iu, "Boulangerie"],
  [/^p[âa]tissi(?:er|[èe]re)/iu, "Pâtisserie"],
  [/^coiffeu(?:r|se)/iu, "Coiffure"],
  [/^caissi(?:er|[èe]re)/iu, "Tenue de caisse"],
  [/^pharmacien(?:ne)?/iu, "Pharmacie"],
  [/^apprentie?/iu, "Apprentissage"],
  [/^alternante?/iu, "Alternance"],
  [/^agente?(?= (?:de |d'|d’|du |des ))/iu, ""],
  // Español
  [/^desarrollador(?:a)?/iu, "Desarrollo"],
  [/^programador(?:a)?/iu, "Programación"],
  [/^ingenier[oa]/iu, "Ingeniería"],
  [/^enfermer[oa]/iu, "Enfermería"],
  [/^camarer[oa]/iu, "Servicio de sala"],
  [/^vendedor(?:a)?/iu, "Ventas"],
  [/^director(?:a)?/iu, "Dirección"],
  [/^diseñador(?:a)?/iu, "Diseño"],
  [/^abogad[oa]/iu, "Abogacía"],
  [/^profesor(?:a)?/iu, "Docencia"],
  [/^cociner[oa]/iu, "Cocina"],
  [/^asesor(?:a)?/iu, "Asesoría"],
  [/^consultor(?:a)?/iu, "Consultoría"],
  [/^administrador(?:a)?/iu, "Administración"],
  [/^jef[ea](?= de )/iu, "Responsable"],
  // English (most titles are already neutral)
  [/^(?:waiter|waitress)/iu, "Food service"],
  [/^sales(?:man|woman)/iu, "Sales"],
  [/^chair(?:man|woman)/iu, "Chair"],
  [/^business(?:man|woman)/iu, "Business"],
  [/^(?:steward|stewardess)/iu, "Cabin crew"],
  [/^(?:foreman|forewoman)/iu, "Supervision"],
  // العربية
  [/^مطورة?/u, "تطوير"],
  [/^مهندسة?/u, "هندسة"],
  [/^ممرضة?/u, "تمريض"],
  [/^مديرة?/u, "إدارة"],
  [/^أستاذة?/u, "تدريس"],
  [/^مصممة?/u, "تصميم"],
];

/**
 * Mots invariables admis après le nom (prépositions, noms de domaine, mots techniques) : tout
 * autre mot en minuscules (adjectif accordé…) empêche la transformation. Les mots à majuscule
 * (React, SAP, BTP) et ceux qui contiennent un chiffre (3D) sont invariables.
 */
const INVARIANT = new Set(
  `de d du des la le les l en et ou a au aux pour avec sur dans par chez para y con of and in for at the on
  web full stack front back end front-end back-end fullstack mobile logiciel logiciels software data cloud devops
  junior senior lead freelance independant it si bi ux ui seo sea crm erp rh hr b2b b2c saas
  projet projets produit produits production maintenance travaux chantier chantiers etudes systemes reseaux
  securite qualite methodes achats logistique transport transports formation recherche developpement
  cuisine salle rayon magasin boutique comptoir caisse nuit jour accueil clientele relation client clients
  ventes vente marketing communication contenu contenus donnees mathematiques francais anglais espagnol
  arabe tamazight histoire geographie sciences physique chimie biologie musique sport sports eps informatique
  bloc operatoire urgences pediatrie psychiatrie reanimation geriatrie domicile ehpad creche ecole college
  lycee universite ecoles gestion controle direction ressources humaines paie finance finances comptabilite
  affaires mission missions equipe equipes insertion entreprise entreprises jeunes enfants adultes patrimoine immobilier
  assurance banque banques vins boissons restaurant restauration hotel hotellerie evenementiel tourisme
  ventas proyecto proyectos sala cocina software datos sistemas redes clientes empresa empresas recursos
  humanos web mobile`
    .split(/\s+/)
    .filter(Boolean),
);

const isInvariant = (word: string) => {
  const w = word.replace(/^[«"“(]+|[»"”),.;:]+$/gu, "");
  if (!w || /\p{N}/u.test(w) || /^[\p{Lu}]/u.test(w) || /^[-–—/&+]$/u.test(w)) return true;
  if (/[\p{Script=Arabic}]/u.test(w)) return /^(?:ال)?(?:ويب|برمجيات|مشاريع|شبكات|بيانات)$/u.test(w);
  const f = fold(w).replace(/^[ldj]'/, "");
  // Adjectifs épicènes (même forme au masculin et au féminin) : technique, bancaire, comptable, juriste…
  if (/(?:ique|aire|able|ible|iste)s?$/.test(f)) return true;
  return INVARIANT.has(f) || f.split(/[-']/).every((p) => !p || INVARIANT.has(p));
};

/** Domaines féminins : l'adjectif qui suivait le nom de métier s'accorde avec eux. */
const FEMININE = new Set([
  "Direction", "Présidence", "Gérance", "Formation", "Éducation", "Coordination", "Animation", "Rédaction", "Traduction",
  "Vente", "Cuisine", "Boulangerie", "Pâtisserie", "Coiffure", "Pharmacie", "Programmation", "Ingénierie", "Alternance",
  "Dirección", "Ingeniería", "Enfermería", "Programación", "Docencia", "Cocina", "Asesoría", "Consultoría", "Administración", "Abogacía",
]);

/** Adjectifs qui s'accordaient avec la personne, juste après le nom : [les deux formes, masculin, féminin]. */
const ADJ_E = "(?:[·.(/-]?e\\)?)?";
const ADJECTIVES: Array<[RegExp, string, string]> = [
  [new RegExp(`^commercial${ADJ_E}$`, "iu"), "commercial", "commerciale"],
  [/^financi(?:er|[èe]re)$/iu, "financier", "financière"],
  [new RegExp(`^g[ée]n[ée]ral${ADJ_E}$`, "iu"), "général", "générale"],
  [/^administrati(?:f|ve)$/iu, "administratif", "administrative"],
  [new RegExp(`^adjoint${ADJ_E}$`, "iu"), "adjoint", "adjointe"],
  [new RegExp(`^r[ée]gional${ADJ_E}$`, "iu"), "régional", "régionale"],
  [new RegExp(`^national${ADJ_E}$`, "iu"), "national", "nationale"],
  [new RegExp(`^international${ADJ_E}$`, "iu"), "international", "internationale"],
  [new RegExp(`^territorial${ADJ_E}$`, "iu"), "territorial", "territoriale"],
  [new RegExp(`^sp[ée]cialis[ée]${ADJ_E}$`, "iu"), "spécialisé", "spécialisée"],
  [new RegExp(`^social${ADJ_E}$`, "iu"), "social", "sociale"],
  [new RegExp(`^m[ée]dical${ADJ_E}$`, "iu"), "médical", "médicale"],
  [new RegExp(`^digital${ADJ_E}$`, "iu"), "digital", "digitale"],
  [/^financier[oa]$/iu, "financiero", "financiera"],
  [/^administrativ[oa]$/iu, "administrativo", "administrativa"],
  [/^t[ée]cnic[oa]$/iu, "técnico", "técnica"],
];

/**
 * Complément après le nom de métier, accordé avec le domaine : le premier mot peut être un
 * adjectif qui s'accordait avec la personne (« Directrice commerciale » → « Direction
 * commerciale »), tous les autres doivent être invariables. Null si la transformation n'est pas sûre.
 */
function complement(words: string[], domain: string): string[] | null {
  const [first, ...others] = words;
  if (first === undefined) return [];
  const adjective = ADJECTIVES.find(([pattern]) => pattern.test(first));
  const head = adjective ? (FEMININE.has(domain) ? adjective[2] : adjective[1]) : first;
  if (!adjective && !isInvariant(first)) return null;
  if (!others.every(isInvariant)) return null;
  return [head, ...others];
}

/** Intitulé sans marque de genre, ou l'intitulé d'origine quand la transformation n'est pas sûre. */
export function neutralJobTitle(title: string | null | undefined): string {
  const original = (title ?? "").trim();
  if (!original) return original;
  for (const [pattern, domain] of NOUNS) {
    const m = new RegExp(pattern.source + INCLUSIVE, pattern.flags).exec(original);
    if (!m) continue;
    const rest = original.slice(m[0].length);
    // Le nom doit être un mot entier (« Directrice » oui, « Directorat » non).
    if (rest && !/^[\s,–—-]/u.test(rest)) return original;
    if (domain === "") {
      // « Agente d'accueil » → « Accueil » : le complément (invariable) devient l'intitulé.
      const words = rest.trim().replace(/^(?:de|d['’]|du|des)\s*/iu, "").split(/\s+/u).filter(Boolean);
      if (!words.length || !words.every(isInvariant)) return original;
      const text = words.join(" ");
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
    const words = complement(rest.trim().split(/\s+/u).filter(Boolean), domain);
    if (!words) return original;
    const separator = rest.match(/^[\s,–—-]*/u)?.[0] || " ";
    return words.length ? `${domain}${separator}${words.join(" ")}`.replace(/\s{2,}/g, " ") : domain;
  }
  return original;
}
