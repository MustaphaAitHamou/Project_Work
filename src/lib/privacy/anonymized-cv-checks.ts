/**
 * Contrôles du serveur sur les CV anonymisés, partagés par les actions du candidat, la tâche de
 * maintenance et le script de re-contrôle (scripts/recheck-anonymized-cvs.ts). Reçoit un client
 * Supabase « service » : à n'appeler qu'après avoir vérifié qui agit.
 *
 * Journaux : uniquement des identifiants techniques et des nombres, jamais de texte du CV.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createTranslator } from "next-intl";
import type { Database } from "@/lib/supabase/database.types";
import { RESUME_BUCKET } from "@/lib/files/buckets";
import { detectType } from "@/lib/files/validate";
import { extractCvText } from "@/lib/files/extract-text";
import fr from "../../../messages/fr.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import de from "../../../messages/de.json";
import it from "../../../messages/it.json";
import pt from "../../../messages/pt.json";
import nl from "../../../messages/nl.json";
import ar from "../../../messages/ar.json";
import kab from "../../../messages/kab.json";
import kabTfng from "../../../messages/kab-tfng.json";
import { ANONYMIZATION_ENGINE_VERSION, reviewAnonymizedText, type CvOwner } from "./anonymized-cv";
import { redactionLabels } from "./labels";
import type { RedactionLabels } from "./redact";

type Admin = SupabaseClient<Database>;

const MESSAGES = { fr, en, es, de, it, pt, nl, ar, kab, "kab-tfng": kabTfng } as const;

/** Libellés de masquage dans la langue du candidat (« [nom masqué] »). */
export function labelsForLocale(locale: string): RedactionLabels {
  const l = (locale in MESSAGES ? locale : "fr") as keyof typeof MESSAGES;
  const t = createTranslator({ locale: l, messages: MESSAGES[l] as typeof fr, namespace: "anonymity" });
  return redactionLabels((key) => t(key));
}

export class OriginalCvUnavailable extends Error {}

/**
 * Texte du fichier CV d'origine (« » pour un CV scanné ou une image). Sert à retrouver l'identité
 * écrite dans le CV, qui peut différer de celle du compte. Erreur si le fichier ne peut pas être
 * lu : le contrôle échoue alors fermé (pas de validation).
 */
export async function loadOriginalCvText(admin: Admin, storagePath: string): Promise<string> {
  const { data: blob, error } = await admin.storage.from(RESUME_BUCKET).download(storagePath);
  if (error || !blob) throw new OriginalCvUnavailable(`resume download failed (${error?.message ?? "empty"})`);
  const buf = new Uint8Array(await blob.arrayBuffer());
  const type = detectType(buf);
  if (type !== "pdf" && type !== "docx") return "";
  try {
    return await extractCvText(buf, type);
  } catch {
    return "";
  }
}

export interface CandidateForChecks extends CvOwner {
  id: string;
  locale: string;
}

/** Compte, téléphone du profil et langue du candidat, pour les contrôles. */
export async function loadCandidateForChecks(admin: Admin, userId: string): Promise<CandidateForChecks | null> {
  const [{ data: user }, { data: profile }] = await Promise.all([
    admin.from("users").select("id, first_name, last_name, email, locale").eq("id", userId).maybeSingle(),
    admin.from("candidate_profiles").select("phone").eq("user_id", userId).maybeSingle(),
  ]);
  if (!user) return null;
  return { id: user.id, firstName: user.first_name ?? "", lastName: user.last_name ?? "", email: user.email, phone: profile?.phone ?? null, locale: user.locale ?? "fr" };
}

export interface RecheckReport {
  /** Versions examinées. */
  examined: number;
  /** Validées et propres : de nouveau visibles des recruteurs. */
  checked: number;
  /** Renvoyées au candidat pour vérification (masquage ou nom possible détecté). */
  sentBack: number;
  /** Modifiées par le candidat entre-temps. */
  skipped: number;
  /** Non contrôlées (fichier illisible ou erreur) : restent masquées aux recruteurs, réessayées plus tard. */
  failed: number;
  /** Versions encore à contrôler après ce passage. */
  remaining: number;
}

/**
 * Contrôle à nouveau les versions validées avant la version actuelle des contrôles (procédure de
 * correction des versions existantes). Tant qu'une version n'est pas contrôlée, les recruteurs ne
 * voient pas son texte (recruiter_get_application) : rien n'est exposé pendant la correction.
 * `dryRun` : audit sans écriture (compte ce qui serait rendu visible ou renvoyé au candidat).
 */
export async function recheckApprovedAnonymizedCvs(admin: Admin, limit = 20, { dryRun = false } = {}): Promise<RecheckReport> {
  const report: RecheckReport = { examined: 0, checked: 0, sentBack: 0, skipped: 0, failed: 0, remaining: 0 };
  const outdated = `anonymized_check_version.is.null,anonymized_check_version.lt.${ANONYMIZATION_ENGINE_VERSION}`;
  const { data: versions, error } = await admin
    .from("candidate_resume_versions")
    .select("id, user_id, storage_path, anonymized_text, anonymized_updated_at")
    .eq("anonymized_status", "approved")
    .is("file_deleted_at", null)
    .or(outdated)
    .order("anonymized_updated_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(`recheck query failed: ${error.message}`);
  for (const v of versions ?? []) {
    report.examined++;
    try {
      const owner = await loadCandidateForChecks(admin, v.user_id);
      if (!owner) throw new Error("owner not found");
      const original = await loadOriginalCvText(admin, v.storage_path);
      const review = reviewAnonymizedText(v.anonymized_text ?? "", owner, original, labelsForLocale(owner.locale));
      const stillValid = review.masked === 0 && review.direct.length === 0 && review.suspects.length === 0;
      if (dryRun) {
        // Audit only: what a real pass would do, nothing written.
        if (stillValid) report.checked++;
        else report.sentBack++;
        continue;
      }
      const { data, error: rpcError } = await admin.rpc("resume_recheck_anonymized", {
        p_version_id: v.id,
        p_seen_updated_at: v.anonymized_updated_at!,
        p_text: review.result.text,
        p_engine_version: ANONYMIZATION_ENGINE_VERSION,
        p_still_valid: stillValid,
      });
      if (rpcError) throw new Error(rpcError.message);
      if (data === "checked") report.checked++;
      else if (data === "to_review") report.sentBack++;
      else report.skipped++;
    } catch (e) {
      report.failed++;
      console.error("anonymized cv recheck failed", v.id, e instanceof Error ? e.message : "error");
    }
  }
  const { count } = await admin
    .from("candidate_resume_versions")
    .select("id", { count: "exact", head: true })
    .eq("anonymized_status", "approved")
    .is("file_deleted_at", null)
    .or(outdated);
  report.remaining = count ?? 0;
  return report;
}
