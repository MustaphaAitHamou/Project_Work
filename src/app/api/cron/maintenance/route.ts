import { NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { cancelSubscriptionsAtPeriodEnd } from "@/lib/billing/subscriptions";
import { purgeResumeFiles, VERIFICATION_BUCKET } from "@/lib/files/resume-storage";
import { processEmailOutbox } from "@/lib/email/outbox";
import { recheckApprovedAnonymizedCvs } from "@/lib/privacy/anonymized-cv-checks";

export const maxDuration = 60;

/** Hourly: payment grace periods, deadlines, renewal reconciliation, retention purges, expired identity requests, anonymised CV re-checks. */
export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("run_maintenance");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const report = data as {
    cancel_subscription_ids: string[];
    resume_files_to_delete: { version_id: string; storage_path: string }[];
    verification_documents_to_delete: { document_id: string; storage_path: string }[];
  } & Record<string, unknown>;
  const renewals = await cancelSubscriptionsAtPeriodEnd(report.cancel_subscription_ids);
  await purgeResumeFiles(report.resume_files_to_delete);
  if (report.verification_documents_to_delete.length) {
    const del = await admin.storage.from(VERIFICATION_BUCKET).remove(report.verification_documents_to_delete.map((d) => d.storage_path));
    if (!del.error) await admin.rpc("verification_documents_mark_deleted", { p_ids: report.verification_documents_to_delete.map((d) => d.document_id) });
  }
  // Requests to lift an application's anonymity that the candidate did not answer in time.
  const { data: expiredIdentityRequests } = await admin.rpc("expire_identity_requests");
  // Anonymised CVs approved before the current checks: checked again (hidden from recruiters meanwhile).
  const anonymizedCvs = await recheckApprovedAnonymizedCvs(admin, 20).catch((e: unknown) => ({ error: e instanceof Error ? e.message : "error" }));
  const emails = await processEmailOutbox(50);
  return NextResponse.json({
    ...report,
    identity_requests_expired: expiredIdentityRequests ?? 0,
    anonymized_cvs_rechecked: anonymizedCvs,
    renewals_stopped: renewals.done.length,
    renewals_failed: renewals.failed.length,
    emails,
  });
}
