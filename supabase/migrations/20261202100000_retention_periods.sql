-- =============================================================================
-- Retention periods announced in the privacy policy (02/12/2026) and applied by run_maintenance:
--   access log 12 months, administrative actions 3 years, reports anonymised 12 months after the
--   decision, data rights requests 3 years after the answer, invoices/payments/refunds 10 years.
-- The administrative journal stays append-only: a row can only be deleted by this purge, which
-- sets app.retention_purge for its own transaction.
-- =============================================================================

create or replace function app.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('app.retention_purge', true) = 'on' and old.created_at < now() - interval '3 years' then
    return old;
  end if;
  raise exception 'append_only_table' using errcode = 'P0001', detail = tg_table_name;
end;
$$;

drop trigger if exists admin_audit_logs_append_only on public.admin_audit_logs;
create trigger admin_audit_logs_append_only before update or delete on public.admin_audit_logs
  for each row execute function app.prevent_audit_mutation();

create or replace function public.run_maintenance()
returns jsonb
language plpgsql volatile
security definer
set search_path = ''
as $$
declare
  r record;
  v_cancel text[] := '{}';
  v_resume_purge jsonb := '[]';
  v_doc_purge jsonb := '[]';
  v_suspended integer := 0;
  v_expired integer := 0;
  v_anonymized integer := 0;
  v_retention_months integer := app.setting_int('retention.applications_months', 24);
  v_free_ended integer := 0;
  v_free_reminders integer := 0;
  v_milestone text;
  v_access_logs integer := 0;
  v_audit_logs integer := 0;
  v_reports integer := 0;
  v_privacy_requests integer := 0;
  v_billing_rows integer := 0;
  v_n integer;
begin
  -- One run at a time: a second, concurrent call returns at once.
  if not pg_try_advisory_xact_lock(hashtext('tamurt_jobs.run_maintenance')) then
    return jsonb_build_object('skipped', 'already_running');
  end if;

  -- 0. Launch offer over: free adverts without subscription are suspended (state kept apart
  -- from payment, moderation and voluntary closing). They already stopped being public at
  -- the exact end instant; this records it, once, and tells the company.
  update public.jobs j set free_until = null
   where j.status = 'active' and j.free_until is not null and j.free_until <= now()
     and exists (select 1 from public.subscriptions s where s.job_id = j.id and s.status in ('active', 'trialing', 'past_due'));
  for r in
    select j.id, j.company_id, j.title from public.jobs j
     where j.status = 'active' and j.free_until is not null and j.free_until <= now()
     for update skip locked
  loop
    update public.jobs set status = 'suspended', suspended_at = now(), suspension_reason = 'free_period_ended'
     where id = r.id and status = 'active';
    perform app.enqueue_company_email(r.company_id, 'free_period_ended', jsonb_build_object('job_title', r.title, 'job_id', r.id),
                                      'free_period_ended:' || r.id, 'billing');
    v_free_ended := v_free_ended + 1;
  end loop;

  -- 0 bis. Reminders 30 and 7 days before the end of a company's free adverts, once per
  -- company, milestone and end date (an extended offer gets its own reminders).
  for r in
    select j.company_id, min(j.free_until) as until from public.jobs j
     where j.status = 'active' and j.free_until is not null
       and j.free_until > now() and j.free_until <= now() + interval '30 days'
     group by j.company_id
  loop
    v_milestone := case when r.until <= now() + interval '7 days' then 'd7' else 'd30' end;
    perform app.enqueue_company_email(r.company_id, 'free_period_ending',
      jsonb_build_object('free_until', r.until, 'days_left', ceil(extract(epoch from r.until - now()) / 86400)),
      'free_period_ending:' || v_milestone || ':' || r.company_id || ':' || extract(epoch from r.until)::bigint, 'billing');
    v_free_reminders := v_free_reminders + 1;
  end loop;

  -- 1. Payment grace period elapsed -> suspend the advert (reactivated automatically when paid)
  for r in
    select j.id, j.company_id, j.title from public.subscriptions s join public.jobs j on j.id = s.job_id
    where s.status = 'past_due' and s.grace_until < now() and j.status = 'active'
  loop
    update public.jobs set status = 'suspended', suspended_at = now(), suspension_reason = 'payment_failed' where id = r.id;
    perform app.enqueue_company_email(r.company_id, 'job_suspended_payment', jsonb_build_object('job_title', r.title, 'job_id', r.id),
                                      'job_suspended_payment:' || r.id || ':' || current_date, 'billing');
    v_suspended := v_suspended + 1;
  end loop;

  -- 2. Application deadline passed -> the advert is no longer open; renewal stops
  for r in select id from public.jobs where status = 'active' and application_deadline < current_date loop
    update public.jobs set status = 'expired', expired_at = now() where id = r.id;
    perform app.close_open_applications(r.id, 'system');
    v_cancel := v_cancel || app.request_subscription_cancellation(r.id);
    v_expired := v_expired + 1;
  end loop;

  -- 3. Reconciliation: adverts no longer active whose renewal has not been stopped yet
  select v_cancel || coalesce(array_agg(s.stripe_subscription_id), '{}') into v_cancel
    from public.subscriptions s join public.jobs j on j.id = s.job_id
   where s.status in ('active', 'trialing', 'past_due', 'unpaid', 'paused') and not s.cancel_at_period_end
     and s.stripe_subscription_id is not null
     and (s.cancel_requested_at is not null or j.status in ('closed', 'expired', 'rejected'));

  -- 4. Retention: anonymise applications of adverts closed for longer than the retention period
  with targets as (
    select a.id from public.applications a join public.jobs j on j.id = a.job_id
    where a.anonymized_at is null
      and (
        (j.status in ('closed', 'expired', 'rejected') and coalesce(j.closed_at, j.expired_at, j.updated_at) < now() - make_interval(months => v_retention_months))
        or a.created_at < now() - make_interval(months => v_retention_months + 12)
      )
  )
  update public.applications a set
    candidate_snapshot = jsonb_build_object('anonymized', true),
    resume_version_id = null,
    candidate_id = null,
    anonymized_at = now()
  from targets t where a.id = t.id;
  get diagnostics v_anonymized = row_count;

  -- 5. Resume files no longer referenced by any live application (deleted CVs / replaced versions)
  select coalesce(jsonb_agg(jsonb_build_object('version_id', v.id, 'storage_path', v.storage_path)), '[]') into v_resume_purge
    from public.candidate_resume_versions v
    join public.candidate_resumes rr on rr.id = v.resume_id
   where v.file_deleted_at is null
     and (rr.deleted_at is not null or v.id is distinct from rr.current_version_id)
     and not exists (select 1 from public.applications a where a.resume_version_id = v.id and a.status <> 'withdrawn' and a.anonymized_at is null);

  -- 6. Verification documents past their retention date
  select coalesce(jsonb_agg(jsonb_build_object('document_id', d.id, 'storage_path', d.storage_path)), '[]') into v_doc_purge
    from public.company_verification_documents d
   where d.file_deleted_at is null and d.purge_after < now();

  -- 7. Housekeeping
  delete from public.rate_limits where window_start < now() - interval '2 days';
  update public.stripe_events set payload = null where payload is not null and received_at < now() - interval '90 days';
  delete from public.email_outbox where (status = 'sent' and sent_at < now() - interval '90 days')
                                     or (status in ('failed', 'cancelled') and created_at < now() - interval '30 days' and attempts >= 8);
  delete from public.notifications where read_at is not null and read_at < now() - interval '180 days';
  delete from public.company_verifications where purge_after < now();

  -- 8. Retention of logs and records (privacy policy, section 7; docs/DATA_RETENTION.md)
  -- Access log (CV downloads, exports): 12 months (CNIL recommendation on logging).
  delete from public.data_access_logs where created_at < now() - interval '12 months';
  get diagnostics v_access_logs = row_count;
  -- Administrative actions: 3 years. The table is append-only; only this purge may delete.
  perform set_config('app.retention_purge', 'on', true);
  delete from public.admin_audit_logs where created_at < now() - interval '3 years';
  get diagnostics v_audit_logs = row_count;
  perform set_config('app.retention_purge', 'off', true);
  -- Reports: anonymised 12 months after the decision (author and free text erased).
  update public.reports set reporter_id = null, reporter_email = null, details = null, resolution_note = null
   where status in ('resolved', 'dismissed') and handled_at < now() - interval '12 months'
     and (reporter_id is not null or reporter_email is not null or details is not null or resolution_note is not null);
  get diagnostics v_reports = row_count;
  -- Data rights requests: 3 years after the answer.
  delete from public.privacy_requests
   where status in ('completed', 'rejected') and coalesce(handled_at, created_at) < now() - interval '3 years';
  get diagnostics v_privacy_requests = row_count;
  -- Invoices, payments and refunds: 10 years (accounting and tax obligations).
  delete from public.refunds where created_at < now() - interval '10 years';
  get diagnostics v_n = row_count;
  v_billing_rows := v_n;
  delete from public.payments where created_at < now() - interval '10 years';
  get diagnostics v_n = row_count;
  v_billing_rows := v_billing_rows + v_n;
  delete from public.invoices where created_at < now() - interval '10 years';
  get diagnostics v_n = row_count;
  v_billing_rows := v_billing_rows + v_n;

  return jsonb_build_object(
    'free_period_ended', v_free_ended,
    'free_period_reminders', v_free_reminders,
    'suspended_for_payment', v_suspended,
    'expired_by_deadline', v_expired,
    'applications_anonymized', v_anonymized,
    'cancel_subscription_ids', to_jsonb(array(select distinct unnest(v_cancel))),
    'resume_files_to_delete', v_resume_purge,
    'verification_documents_to_delete', v_doc_purge,
    'retention', jsonb_build_object('access_logs', v_access_logs, 'audit_logs', v_audit_logs, 'reports_anonymized', v_reports,
                                    'privacy_requests', v_privacy_requests, 'billing_rows', v_billing_rows)
  );
end;
$$;
