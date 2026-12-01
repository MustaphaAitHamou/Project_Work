import { extractCvText } from "@/lib/files/extract-text";
import { findCvNames, findIdentitySuspects, findPersonNameMentions, suspectsFingerprint, type IdentitySuspect } from "./identity-detect";
import { findDirectIdentifiers, redactPersonalData, redactionTotal, type DirectIdentifier, type RedactionLabels, type RedactionResult } from "./redact";

/**
 * Version of the checks applied before a CV version is shown to recruiters. Must equal
 * app.anonymization_engine_version() in the database (migration 20261201090000): approvals made
 * with an older version stay hidden from recruiters until they are checked again.
 *   1 — names of the account only (until 01/12/2026).
 *   2 — names found in the CV itself, direct identifiers re-checked on the server, suspicious
 *       names to be corrected or explicitly confirmed by the candidate.
 */
export const ANONYMIZATION_ENGINE_VERSION = 2;

export interface CvOwner {
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
}

export interface AnonymizedCvDraft extends RedactionResult {
  /** "unavailable" when no text could be read (scanned or image-only file). */
  status: "to_review" | "unavailable";
}

const known = (owner: CvOwner) => [owner.email, owner.phone].filter((v): v is string => Boolean(v && v.trim()));

/**
 * Builds the anonymised version of a CV: text of the body only (no photo, no file
 * name, no document properties), then removal of personal data. The candidate
 * reviews it before recruiters can read it.
 */
export async function buildAnonymizedCv(
  file: Uint8Array,
  type: "pdf" | "docx",
  owner: CvOwner,
  labels: RedactionLabels,
): Promise<AnonymizedCvDraft> {
  const raw = await extractCvText(file, type);
  if (!raw) return { text: "", counts: {}, status: "unavailable" };
  return { ...anonymizeCvText(raw, owner, labels), status: "to_review" };
}

/**
 * First anonymised version, from the text of the file: the names of the account, every name
 * found in the CV (certain or probable) and every « Prénom Nom » are masked. Masking a little too
 * much here is on purpose: the candidate can put back what is not a name, and is asked to
 * confirm it.
 */
export function anonymizeCvText(text: string, owner: CvOwner, labels: RedactionLabels): RedactionResult {
  const fromCv = findCvNames(text).map((n) => n.value);
  const mentions = findPersonNameMentions(text).map((m) => m.value);
  return redactPersonalData(text, { names: [owner.firstName, owner.lastName, ...fromCv, ...mentions], knownValues: known(owner), labels });
}

export interface AnonymizedReview {
  /** The text as it will be saved (masked again). */
  result: RedactionResult;
  /** Items masked during this check (the candidate must review the text again). */
  masked: number;
  /** Direct identifiers still present after masking: validation impossible (should not happen). */
  direct: DirectIdentifier[];
  /** What still looks like a person's name: to correct, or to confirm explicitly. */
  suspects: IdentitySuspect[];
  fingerprint: string;
}

/**
 * Server-side check of the text the candidate validates. Whatever the candidate typed:
 * - the names of the account and the names certainly found in the CV file (or in this text)
 *   are masked again, with contact details and personal fields;
 * - what still looks like a name is returned as « suspects ».
 * `original` is the text of the CV file (null when unreadable): the CV's own identity can
 * differ from the account's.
 */
export function reviewAnonymizedText(edited: string, owner: CvOwner, original: string | null, labels: RedactionLabels): AnonymizedReview {
  const certain = [...(original ? findCvNames(original) : []), ...findCvNames(edited)].filter((n) => n.confidence === "certain").map((n) => n.value);
  const result = redactPersonalData(edited, { names: [owner.firstName, owner.lastName, ...certain], knownValues: known(owner), labels });
  const suspects = findIdentitySuspects(result.text, labels.name);
  return {
    result,
    masked: redactionTotal(result.counts),
    direct: findDirectIdentifiers(result.text),
    suspects,
    fingerprint: suspectsFingerprint(suspects),
  };
}

/**
 * Validation decision: nothing newly masked, no direct identifier, and every suspicious name
 * either corrected or confirmed by the candidate (same list as the one shown).
 */
export function reviewDecision(review: AnonymizedReview, confirmedFingerprint: string | null): "approve" | "masked" | "blocked" | "confirm" {
  if (review.direct.length > 0) return "blocked";
  if (review.masked > 0) return "masked";
  if (review.suspects.length > 0 && confirmedFingerprint !== review.fingerprint) return "confirm";
  return "approve";
}
