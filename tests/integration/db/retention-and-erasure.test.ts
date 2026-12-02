/**
 * Conservation des données (politique de confidentialité, section 7 ; docs/DATA_RETENTION.md) et
 * droit à l'effacement face aux journaux en ajout seul.
 */
import { describe, expect, it } from "vitest";
import { createCompany, createTestUser, serviceClient, sql } from "../../helpers/supabase";

const accessLog = async (actorId: string | null, createdAt = "now()") =>
  (
    await sql<{ id: string }>(
      `insert into public.data_access_logs (actor_id, actor_kind, resource_type, resource_id, action, created_at)
       values ($1, 'candidate', 'data_export', gen_random_uuid(), 'export', ${createdAt}) returning id::text`,
      [actorId],
    )
  )[0].id;

const auditLog = async (actorId: string | null, createdAt = "now()") =>
  (
    await sql<{ id: string }>(
      `insert into public.admin_audit_logs (actor_id, action, target_type, target_id, created_at)
       values ($1, 'test.retention', 'user', 'x', ${createdAt}) returning id::text`,
      [actorId],
    )
  )[0].id;

const rejected = async (text: string, params: unknown[]) => {
  await expect(sql(text, params)).rejects.toThrow(/append_only_table/);
};

describe("right to erasure with append-only journals", () => {
  it("deletes an account that appears as the author of access-log and audit-log rows, keeping the rows without the author", async () => {
    const user = await createTestUser("candidate");
    const access = await accessLog(user.id);
    const audit = await auditLog(user.id);

    // While the account exists, nobody may erase the author of a journal row.
    await rejected(`update public.data_access_logs set actor_id = null where id = $1`, [access]);
    await rejected(`update public.admin_audit_logs set actor_id = null where id = $1`, [audit]);

    const { error } = await serviceClient.auth.admin.deleteUser(user.id);
    expect(error).toBeNull();
    expect(await sql(`select 1 from public.users where id = $1`, [user.id])).toEqual([]);
    expect(await sql(`select actor_id, action from public.data_access_logs where id = $1`, [access])).toEqual([{ actor_id: null, action: "export" }]);
    expect(await sql(`select actor_id, action from public.admin_audit_logs where id = $1`, [audit])).toEqual([{ actor_id: null, action: "test.retention" }]);

    // The rows stay append-only for any other change.
    await rejected(`update public.data_access_logs set action = 'view' where id = $1`, [access]);
    await rejected(`update public.admin_audit_logs set action = 'test.changed' where id = $1`, [audit]);
    await rejected(`delete from public.admin_audit_logs where id = $1`, [audit]);
  });
});

describe("retention periods applied by run_maintenance", () => {
  it("purges the access log after 12 months, administrative actions after 3 years, rights requests 3 years after the answer and billing records after 10 years; anonymises reports 12 months after the decision", async () => {
    const company = await createCompany();
    const accessOld = await accessLog(null, "now() - interval '13 months'");
    const accessRecent = await accessLog(null, "now() - interval '11 months'");
    const auditOld = await auditLog(null, "now() - interval '3 years 1 day'");
    const auditRecent = await auditLog(null, "now() - interval '2 years'");
    // Outside the purge, even an old administrative row cannot be deleted.
    await rejected(`delete from public.admin_audit_logs where id = $1`, [auditOld]);

    const [reportOld] = await sql<{ id: string }>(
      `insert into public.reports (reason, status, reporter_email, details, resolution_note, handled_at, created_at)
       values ('fraud', 'resolved', 'reporter@example.test', 'details', 'note', now() - interval '13 months', now() - interval '14 months') returning id`,
    );
    const [reportRecent] = await sql<{ id: string }>(
      `insert into public.reports (reason, status, reporter_email, details, handled_at)
       values ('fraud', 'dismissed', 'reporter@example.test', 'details', now() - interval '6 months') returning id`,
    );
    const [reportOpen] = await sql<{ id: string }>(
      `insert into public.reports (reason, status, reporter_email, details, created_at)
       values ('scam', 'open', 'reporter@example.test', 'details', now() - interval '2 years') returning id`,
    );

    const [requestOld] = await sql<{ id: string }>(
      `insert into public.privacy_requests (email, type, status, handled_at, created_at)
       values ('old@example.test', 'export', 'completed', now() - interval '3 years 1 day', now() - interval '3 years 2 days') returning id`,
    );
    const [requestRecent] = await sql<{ id: string }>(
      `insert into public.privacy_requests (email, type, status, handled_at) values ('recent@example.test', 'other', 'rejected', now() - interval '1 year') returning id`,
    );

    const suffix = `${Date.now()}`;
    const [paymentOld] = await sql<{ id: string }>(
      `insert into public.payments (company_id, stripe_invoice_id, amount, currency, status, created_at)
       values ($1, $2, 595, 'eur', 'succeeded', now() - interval '10 years 1 day') returning id`,
      [company.companyId, `in_old_${suffix}`],
    );
    await sql(
      `insert into public.refunds (company_id, payment_id, stripe_refund_id, amount, currency, created_at)
       values ($1, $2, $3, 595, 'eur', now() - interval '10 years 1 day')`,
      [company.companyId, paymentOld.id, `re_old_${suffix}`],
    );
    await sql(`insert into public.invoices (company_id, stripe_invoice_id, created_at) values ($1, $2, now() - interval '10 years 1 day')`, [
      company.companyId,
      `in_old_${suffix}`,
    ]);
    const [paymentRecent] = await sql<{ id: string }>(
      `insert into public.payments (company_id, stripe_invoice_id, amount, currency, status, created_at)
       values ($1, $2, 595, 'eur', 'succeeded', now() - interval '9 years') returning id`,
      [company.companyId, `in_recent_${suffix}`],
    );

    const { data, error } = await serviceClient.rpc("run_maintenance");
    expect(error).toBeNull();
    const retention = (data as { retention: Record<string, number> }).retention;
    expect(retention.access_logs).toBeGreaterThanOrEqual(1);
    expect(retention.audit_logs).toBeGreaterThanOrEqual(1);
    expect(retention.reports_anonymized).toBeGreaterThanOrEqual(1);
    expect(retention.privacy_requests).toBeGreaterThanOrEqual(1);
    expect(retention.billing_rows).toBeGreaterThanOrEqual(3);

    const ids = async (table: string, list: string[]) =>
      (await sql<{ id: string }>(`select id::text from public.${table} where id::text = any($1) order by id`, [list])).map((r) => r.id);
    expect(await ids("data_access_logs", [accessOld, accessRecent])).toEqual([accessRecent]);
    expect(await ids("admin_audit_logs", [auditOld, auditRecent])).toEqual([auditRecent]);
    expect(await ids("privacy_requests", [requestOld.id, requestRecent.id])).toEqual([requestRecent.id]);
    expect(await sql(`select count(*)::int as n from public.payments where stripe_invoice_id = any($1)`, [[`in_old_${suffix}`]])).toEqual([{ n: 0 }]);
    expect(await sql(`select count(*)::int as n from public.refunds where stripe_refund_id = $1`, [`re_old_${suffix}`])).toEqual([{ n: 0 }]);
    expect(await sql(`select count(*)::int as n from public.invoices where stripe_invoice_id = $1`, [`in_old_${suffix}`])).toEqual([{ n: 0 }]);
    expect(await ids("payments", [paymentRecent.id])).toEqual([paymentRecent.id]);

    const report = async (id: string) =>
      (await sql(`select status::text, reason::text, reporter_email, details, resolution_note from public.reports where id = $1`, [id]))[0];
    // The decision itself (status, reason) is kept; the author and the free text are erased.
    expect(await report(reportOld.id)).toEqual({ status: "resolved", reason: "fraud", reporter_email: null, details: null, resolution_note: null });
    expect(await report(reportRecent.id)).toMatchObject({ reporter_email: "reporter@example.test", details: "details" });
    expect(await report(reportOpen.id)).toMatchObject({ status: "open", reporter_email: "reporter@example.test" });
  });
});
