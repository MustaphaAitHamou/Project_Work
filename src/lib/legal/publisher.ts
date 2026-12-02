/**
 * Informations publiques de l'éditeur (content/legal/publisher.json), insérées dans les textes
 * juridiques à la place des repères {{clé}}.
 *
 * Règle : une information inconnue n'est jamais remplacée par un texte provisoire. La ligne qui
 * la contient n'est simplement pas affichée, et l'information manquante est listée par
 * `missingLaunchFacts()` (script `npm run legal:check`, bloquant avant la mise en production).
 */
import publisher from "../../../content/legal/publisher.json";

export type PublisherFacts = {
  company: string;
  correspondenceAddress: string;
  stateRegistration: string | null;
  registeredOffice: string | null;
  ein: string | null;
  phone: string | null;
  contactEmail: string | null;
  privacyEmail: string | null;
  publicationDirector: string | null;
  euRepresentative: string | null;
  ukRepresentative: string | null;
  databaseRegion: string | null;
};

export const PUBLISHER: PublisherFacts = publisher as PublisherFacts;

const TOKEN = /\{\{\s*([a-zA-Z]+)\s*\}\}/g;

/**
 * Remplace les repères {{clé}} par les informations de l'éditeur. Une ligne dont un repère n'a
 * pas de valeur est retirée ; un repère inconnu fait échouer le rendu (erreur de rédaction).
 */
export function fillLegalTemplate(markdown: string, facts: PublisherFacts = PUBLISHER): string {
  const lines = markdown.split("\n");
  const out: string[] = [];
  for (const line of lines) {
    let drop = false;
    const filled = line.replace(TOKEN, (_, key: string) => {
      if (!(key in facts)) throw new Error(`unknown legal token: ${key}`);
      const value = facts[key as keyof PublisherFacts];
      if (value === null || value === "") {
        drop = true;
        return "";
      }
      return value;
    });
    if (!drop) out.push(filled);
  }
  // Pas de lignes vides en double après le retrait d'un paragraphe.
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

/** Repères utilisés dans un texte (pour les tests et le contrôle de complétude). */
export function legalTokens(markdown: string): string[] {
  return [...markdown.matchAll(TOKEN)].map((m) => m[1]);
}

/**
 * Informations exigées avant l'ouverture publique (mentions légales françaises — LCEN, art. 1-1 ;
 * règlement (UE) 2022/2065, art. 12 et 13 ; RGPD, art. 27). Voir docs/JURIDIQUE.md.
 */
export const LAUNCH_REQUIRED: readonly { key: keyof PublisherFacts; why: string }[] = [
  { key: "registeredOffice", why: "LCEN art. 1-1 : adresse du siège (registered office au Nouveau-Mexique)" },
  { key: "phone", why: "LCEN art. 1-1 : numéro de téléphone de l'éditeur" },
  { key: "publicationDirector", why: "LCEN art. 1-1 : nom du directeur de la publication" },
  { key: "contactEmail", why: "Règlement (UE) 2022/2065, art. 11 et 12 : point de contact électronique ; contestation des décisions" },
  { key: "privacyEmail", why: "RGPD : moyen de contact pour les demandes relatives aux données (en plus du formulaire de l'espace)" },
  { key: "euRepresentative", why: "Règlement (UE) 2022/2065, art. 13, et RGPD, art. 27 : représentant dans l'Union (sauf établissement dans l'UE)" },
  { key: "ukRepresentative", why: "RGPD britannique, art. 27 : représentant au Royaume-Uni (marché GB)" },
  { key: "databaseRegion", why: "Localisation du projet Supabase de production (à créer dans l'Union européenne)" },
];

export function missingLaunchFacts(facts: PublisherFacts = PUBLISHER) {
  return LAUNCH_REQUIRED.filter(({ key }) => !facts[key]);
}
