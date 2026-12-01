import "server-only";
import { getTranslations } from "next-intl/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { RESUME_BUCKET } from "@/lib/files/resume-storage";
import { detectType } from "@/lib/files/validate";
import { routing } from "@/i18n/routing";
import { ANONYMIZATION_ENGINE_VERSION, buildAnonymizedCv, reviewAnonymizedText, reviewDecision, type AnonymizedReview } from "./anonymized-cv";
import { labelsForLocale, loadCandidateForChecks, loadOriginalCvText } from "./anonymized-cv-checks";
import { redactionLabels } from "./labels";

export interface CvOwnerAccount {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  locale: string;
}

/**
 * Computes the anonymised draft of a CV version and stores it for the candidate to
 * review (service role; the database re-checks that the version belongs to the user
 * and masks the text a second time). Returns the stored status.
 */
export async function storeAnonymizedDraft(
  owner: CvOwnerAccount,
  versionId: string,
  file: Uint8Array,
  type: "pdf" | "docx",
): Promise<"to_review" | "unavailable"> {
  const admin = createAdminClient();
  const locale = (routing.locales as readonly string[]).includes(owner.locale) ? owner.locale : routing.defaultLocale;
  const [t, { data: profile }] = await Promise.all([
    getTranslations({ locale, namespace: "anonymity" }),
    admin.from("candidate_profiles").select("phone").eq("user_id", owner.id).maybeSingle(),
  ]);
  const draft = await buildAnonymizedCv(
    file,
    type,
    { firstName: owner.firstName, lastName: owner.lastName, email: owner.email, phone: profile?.phone },
    redactionLabels((key) => t(key)),
  );
  const { data, error } = await admin.rpc("resume_store_anonymized_draft", {
    p_user_id: owner.id,
    p_version_id: versionId,
    p_text: draft.text,
    p_summary: draft.counts,
  });
  if (error) throw new Error(`store anonymized draft: ${error.message}`);
  return data === "unavailable" ? "unavailable" : "to_review";
}

/** Same, from the file already stored (CV uploaded before anonymisation existed). */
export async function regenerateAnonymizedDraft(owner: CvOwnerAccount, versionId: string): Promise<"to_review" | "unavailable"> {
  const admin = createAdminClient();
  const { data: version } = await admin
    .from("candidate_resume_versions")
    .select("storage_path, file_deleted_at")
    .eq("id", versionId)
    .eq("user_id", owner.id)
    .maybeSingle();
  if (!version || version.file_deleted_at) throw new Error("version not found");
  const { data: blob, error } = await admin.storage.from(RESUME_BUCKET).download(version.storage_path);
  if (error || !blob) throw new Error(`resume download: ${error?.message}`);
  const buf = new Uint8Array(await blob.arrayBuffer());
  const type = detectType(buf);
  if (type !== "pdf" && type !== "docx") throw new Error("unexpected file type");
  return storeAnonymizedDraft(owner, versionId, buf, type);
}

export type ValidationOutcome =
  | { status: "approved" | "unavailable"; review: AnonymizedReview }
  /** Saved for review: something was masked again, a direct identifier remains, or names to confirm. */
  | { status: "masked" | "blocked" | "confirm"; review: AnonymizedReview };

/**
 * Validation of the anonymised text by the candidate, checked on the server: names of the
 * account and names written in the CV file are masked again, direct identifiers block the
 * validation, and what still looks like a name must be corrected or confirmed (the confirmation
 * covers only the list shown, through its fingerprint). The text is always saved (masked), and
 * approved only when every check passes; the database masks it once more.
 * Throws if the original file cannot be read (no validation without the checks).
 */
export async function validateAnonymizedText(
  userId: string,
  versionId: string,
  text: string,
  locale: string,
  confirmedFingerprint: string | null,
): Promise<ValidationOutcome> {
  const admin = createAdminClient();
  const [owner, { data: version }] = await Promise.all([
    loadCandidateForChecks(admin, userId),
    admin.from("candidate_resume_versions").select("storage_path, file_deleted_at").eq("id", versionId).eq("user_id", userId).maybeSingle(),
  ]);
  if (!owner || !version || version.file_deleted_at) throw new Error("version not found");
  const original = await loadOriginalCvText(admin, version.storage_path);
  const labels = labelsForLocale(locale);
  const review = reviewAnonymizedText(text, owner, original, labels);
  const decision = reviewDecision(review, confirmedFingerprint);
  const { data, error } = await admin.rpc("resume_review_anonymized_text", {
    p_user_id: userId,
    p_version_id: versionId,
    p_text: review.result.text,
    p_approve: decision === "approve",
    p_engine_version: ANONYMIZATION_ENGINE_VERSION,
    p_confirmed_flags: decision === "approve" ? review.suspects.length : 0,
  });
  if (error) throw new Error(`review anonymized text: ${error.message}`);
  const stored = (data as { status: string }).status;
  if (stored === "approved") return { status: "approved", review };
  if (stored === "unavailable") return { status: "unavailable", review };
  // The database refused the approval (its own mask changed the text): treat as masked again.
  return { status: decision === "approve" ? "masked" : decision, review };
}
