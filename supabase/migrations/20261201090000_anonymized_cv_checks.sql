-- =============================================================================
-- CV anonymisé : contrôles du serveur avant toute présentation aux recruteurs (01/12/2026)
--
-- Recette du 01/12 : un CV portant une autre identité que le compte gardait son nom en clair
-- dans sa version « anonymisée » (seuls les nom et prénom du compte étaient masqués). Le serveur
-- repère désormais les noms écrits dans le CV lui-même (src/lib/privacy/identity-detect.ts) et
-- contrôle le texte avant de le montrer aux recruteurs.
--
-- 1. Version des contrôles (app.anonymization_engine_version, = ANONYMIZATION_ENGINE_VERSION
--    côté serveur). Un texte validé avec une version antérieure n'est plus montré aux recruteurs
--    tant qu'il n'a pas été contrôlé à nouveau (tâche de maintenance) ou revalidé par le candidat.
-- 2. La validation passe uniquement par le serveur (rôle service), après ses contrôles : le
--    candidat ne peut plus valider directement par l'API de la base.
-- 3. Filet de sécurité de la base : une période « 01/2019-06/2021 » n'est plus prise pour un
--    numéro de téléphone (elle était masquée et empêchait la validation).
-- =============================================================================

alter table public.candidate_resume_versions
  add column anonymized_check_version smallint,
  add column anonymized_checked_at timestamptz,
  add column anonymized_confirmed_flags smallint not null default 0
    check (anonymized_confirmed_flags between 0 and 500);

comment on column public.candidate_resume_versions.anonymized_check_version is
  'Version of the server checks that validated anonymized_text; recruiters only see texts checked with the current version (app.anonymization_engine_version).';
comment on column public.candidate_resume_versions.anonymized_confirmed_flags is
  'Number of items flagged as possible names that the candidate explicitly confirmed were not names (never the values).';

create or replace function app.anonymization_engine_version()
returns smallint
language sql immutable parallel safe
set search_path = ''
as $$ select 2::smallint $$;

comment on function app.anonymization_engine_version() is 'Current version of the anonymised CV checks (src/lib/privacy/anonymized-cv.ts ANONYMIZATION_ENGINE_VERSION).';

-- -----------------------------------------------------------------------------
-- 1. Safety net without false phone numbers
-- -----------------------------------------------------------------------------
create or replace function app.mask_personal_text(p_text text, p_terms text[] default '{}')
returns text
language plpgsql stable parallel safe
set search_path = ''
as $$
declare
  v text := p_text;
  v_term text;
begin
  if v is null or btrim(v) = '' then
    return v;
  end if;
  -- E-mail addresses
  v := regexp_replace(v, '[[:alnum:]._%+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)*\.[[:alpha:]]{2,}', '[…]', 'g');
  -- Links and social profiles
  v := regexp_replace(v, '(https?://|www\.)[^[:space:]]+', '[…]', 'gi');
  v := regexp_replace(v, '\m(linkedin|github|gitlab|twitter|x|facebook|instagram|tiktok|youtube|behance|dribbble|malt|viadeo|t|wa)\.(com|me|fr|io)/[^[:space:]]*', '[…]', 'gi');
  -- Phone numbers and other long numbers (9 digits or more). "/" is not accepted inside a number:
  -- periods such as 2018-2021 or 01/2019-06/2021 are kept (same rule as src/lib/privacy/redact.ts).
  v := regexp_replace(v, '\+?[0-9](?:[ .()-]{0,2}[0-9]){8,}', '[…]', 'g');
  -- @handles
  v := regexp_replace(v, '(^|[[:space:](])@[[:alnum:]_.]{2,}', '\1[…]', 'g');
  -- The person's own names
  foreach v_term in array coalesce(p_terms, '{}') loop
    v := regexp_replace(v, '(?<![[:alnum:]])' || app.name_pattern(v_term) || '(?![[:alnum:]])', '[…]', 'gi');
  end loop;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Draft computed by the server after an upload: the checks start over.
-- -----------------------------------------------------------------------------
create or replace function public.resume_store_anonymized_draft(p_user_id uuid, p_version_id uuid, p_text text, p_summary jsonb default '{}')
returns text
language plpgsql volatile
security definer
set search_path = ''
as $$
declare
  v_user public.users;
  v_text text;
  v_status text;
begin
  select * into v_user from public.users where id = p_user_id;
  if v_user.id is null or not exists (select 1 from public.candidate_resume_versions where id = p_version_id and user_id = p_user_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_text := left(btrim(app.mask_personal_text(coalesce(p_text, ''), app.identity_terms(v_user.first_name, v_user.last_name))), 30000);
  v_status := case when v_text = '' then 'unavailable' else 'to_review' end;
  update public.candidate_resume_versions
     set anonymized_text = nullif(v_text, ''), anonymized_status = v_status,
         anonymized_summary = coalesce(p_summary, '{}'), anonymized_updated_at = now(), anonymized_approved_at = null,
         anonymized_check_version = null, anonymized_checked_at = null, anonymized_confirmed_flags = 0
   where id = p_version_id;
  return v_status;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Validation by the server only, after its checks
-- -----------------------------------------------------------------------------
-- p_approve is true only when the server found nothing left to mask, no direct identifier,
-- and every possible name corrected or confirmed by the candidate (p_confirmed_flags). The
-- database masks the text once more and refuses the approval if it still changes anything.
create or replace function public.resume_review_anonymized_text(
  p_user_id uuid, p_version_id uuid, p_text text, p_approve boolean, p_engine_version smallint, p_confirmed_flags smallint default 0)
returns jsonb
language plpgsql volatile
security definer
set search_path = ''
as $$
declare
  v_user public.users;
  v_input text := left(btrim(coalesce(p_text, '')), 30000);
  v_masked text;
  v_status text;
begin
  select * into v_user from public.users where id = p_user_id;
  if v_user.id is null or v_user.status <> 'active' or v_user.account_type <> 'candidate' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.candidate_resume_versions where id = p_version_id and user_id = v_user.id and file_deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_masked := app.mask_personal_text(v_input, app.identity_terms(v_user.first_name, v_user.last_name));
  v_status := case
    when v_masked = '' then 'unavailable'
    when p_approve and v_masked = v_input and coalesce(p_engine_version, 0) >= app.anonymization_engine_version() then 'approved'
    else 'to_review'
  end;
  update public.candidate_resume_versions
     set anonymized_text = nullif(v_masked, ''), anonymized_status = v_status, anonymized_updated_at = now(),
         anonymized_approved_at = case when v_status = 'approved' then now() end,
         anonymized_check_version = case when v_status = 'approved' then p_engine_version end,
         anonymized_checked_at = now(),
         anonymized_confirmed_flags = case when v_status = 'approved' then greatest(0, least(coalesce(p_confirmed_flags, 0), 500)) else 0 end
   where id = p_version_id;
  return jsonb_build_object('status', v_status, 'changed', v_masked is distinct from v_input);
end;
$$;

comment on function public.resume_review_anonymized_text(uuid, uuid, text, boolean, smallint, smallint) is
  'Saves the anonymised text of a CV version after the server checks (service role only); approves it only if the server asked for it and the database mask changes nothing.';

-- The former entry point stays for the time of the deployment (pages already open), but can
-- no longer approve: the candidate's text is saved for review only.
create or replace function public.resume_save_anonymized_text(p_version_id uuid, p_text text, p_approve boolean)
returns jsonb
language plpgsql volatile
security definer
set search_path = ''
as $$
declare
  v_user public.users;
  v_input text := left(btrim(coalesce(p_text, '')), 30000);
  v_masked text;
  v_status text;
begin
  select * into v_user from public.users where id = auth.uid();
  if v_user.id is null or v_user.status <> 'active' or v_user.account_type <> 'candidate' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.candidate_resume_versions where id = p_version_id and user_id = v_user.id and file_deleted_at is null) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_masked := app.mask_personal_text(v_input, app.identity_terms(v_user.first_name, v_user.last_name));
  v_status := case when v_masked = '' then 'unavailable' else 'to_review' end;
  update public.candidate_resume_versions
     set anonymized_text = nullif(v_masked, ''), anonymized_status = v_status, anonymized_updated_at = now(),
         anonymized_approved_at = null, anonymized_check_version = null, anonymized_checked_at = null, anonymized_confirmed_flags = 0
   where id = p_version_id;
  return jsonb_build_object('status', v_status, 'changed', v_masked is distinct from v_input);
end;
$$;

comment on function public.resume_save_anonymized_text(uuid, text, boolean) is 'Deprecated (01/12/2026): saves for review only; validation goes through the server (resume_review_anonymized_text).';

-- -----------------------------------------------------------------------------
-- 4. Second check of the versions approved before the current checks (maintenance)
-- -----------------------------------------------------------------------------
-- p_still_valid: the server found the approved text clean with the current checks; it becomes
-- visible to recruiters again. Otherwise the re-masked text goes back to the candidate for
-- review (it is no longer shown to recruiters) and the candidate is told. Nothing is done if
-- the candidate saved the version in between (p_seen_updated_at).
create or replace function public.resume_recheck_anonymized(
  p_version_id uuid, p_seen_updated_at timestamptz, p_text text, p_engine_version smallint, p_still_valid boolean)
returns text
language plpgsql volatile
security definer
set search_path = ''
as $$
declare
  v_version public.candidate_resume_versions;
  v_user public.users;
  v_text text;
begin
  if coalesce(p_engine_version, 0) < app.anonymization_engine_version() then
    raise exception 'outdated_checks' using errcode = 'P0001';
  end if;
  select * into v_version from public.candidate_resume_versions where id = p_version_id for update;
  if v_version.id is null or v_version.anonymized_status <> 'approved' or v_version.file_deleted_at is not null
     or v_version.anonymized_updated_at is distinct from p_seen_updated_at then
    return 'skipped';
  end if;
  if p_still_valid then
    update public.candidate_resume_versions
       set anonymized_check_version = p_engine_version, anonymized_checked_at = now()
     where id = p_version_id;
    return 'checked';
  end if;
  select * into v_user from public.users where id = v_version.user_id;
  v_text := left(btrim(app.mask_personal_text(coalesce(p_text, ''), app.identity_terms(v_user.first_name, v_user.last_name))), 30000);
  update public.candidate_resume_versions
     set anonymized_text = nullif(v_text, ''), anonymized_status = case when v_text = '' then 'unavailable' else 'to_review' end,
         anonymized_updated_at = now(), anonymized_approved_at = null, anonymized_check_version = null,
         anonymized_checked_at = now(), anonymized_confirmed_flags = 0
   where id = p_version_id;
  perform app.notify(v_version.user_id, 'anonymized_cv_recheck', jsonb_build_object('version_id', p_version_id));
  perform app.enqueue_email(v_version.user_id, 'anonymized_cv_recheck', jsonb_build_object('version_id', p_version_id),
    'anonymized_cv_recheck:' || p_version_id || ':' || p_engine_version);
  return 'to_review';
end;
$$;

comment on function public.resume_recheck_anonymized(uuid, timestamptz, text, smallint, boolean) is
  'Maintenance: marks an approved anonymised CV as checked with the current version, or sends it back to the candidate for review (service role only).';

-- -----------------------------------------------------------------------------
-- 5. Recruiters: the anonymised text only once checked with the current version
-- -----------------------------------------------------------------------------
create or replace function public.recruiter_get_application(p_application_id uuid)
returns jsonb
language plpgsql volatile
security definer
set search_path = ''
as $$
declare
  v_app public.applications;
  v_job record;
  v_reveal public.application_identity_reveals;
  v_granted boolean;
  v_identity jsonb;
  v_version public.candidate_resume_versions;
  v_cooldown integer := app.setting_int('anonymity.request_cooldown_days', 30);
  v_effective public.identity_reveal_status;
  v_next_request timestamptz;
  v_checked boolean;
begin
  v_app := app.recruiter_application(p_application_id);
  select j.id, j.title, j.required_skills into v_job from public.jobs j where j.id = v_app.job_id;
  select r.* into v_reveal from public.application_identity_reveals r
   where r.application_id = v_app.id order by r.requested_at desc limit 1;
  v_effective := case when v_reveal.id is null then null else app.reveal_effective_status(v_reveal.status, v_reveal.expires_at) end;
  v_granted := app.identity_access_granted(v_app.id);
  if v_effective in ('refused', 'revoked') then
    v_next_request := coalesce(v_reveal.revoked_at, v_reveal.responded_at, v_reveal.requested_at) + make_interval(days => v_cooldown);
  end if;

  if v_granted then
    select i.identity into v_identity from public.application_identities i where i.application_id = v_app.id;
    -- Trace identity views (at most once a day per recruiter and application).
    if not exists (
      select 1 from public.data_access_logs l
      where l.resource_type = 'application_identity' and l.resource_id = v_app.id and l.action = 'view'
        and l.actor_id = auth.uid() and l.created_at > now() - interval '1 day') then
      insert into public.data_access_logs (actor_id, actor_kind, resource_type, resource_id, action)
      values (auth.uid(), 'recruiter', 'application_identity', v_app.id, 'view');
    end if;
  end if;

  if v_app.resume_version_id is not null then
    select * into v_version from public.candidate_resume_versions where id = v_app.resume_version_id;
  end if;
  v_checked := v_version.id is not null
               and v_version.anonymized_status = 'approved'
               and v_version.file_deleted_at is null
               and coalesce(v_version.anonymized_check_version, 0) >= app.anonymization_engine_version();

  return jsonb_build_object(
    'id', v_app.id,
    'alias', v_app.public_alias,
    'status', v_app.status,
    'created_at', v_app.created_at,
    'recruiter_rating', v_app.recruiter_rating,
    'is_archived', v_app.is_archived,
    'job', jsonb_build_object('id', v_job.id, 'title', v_job.title, 'required_skills', to_jsonb(coalesce(v_job.required_skills, '{}'))),
    'profile', v_app.candidate_snapshot,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('to_status', h.to_status, 'actor', h.actor, 'created_at', h.created_at) order by h.created_at, h.id)
      from public.application_status_history h where h.application_id = v_app.id), '[]'::jsonb),
    'reveal', jsonb_build_object(
      'status', coalesce(v_effective::text, 'none'),
      'origin', v_reveal.origin,
      'requested_at', v_reveal.requested_at,
      'expires_at', v_reveal.expires_at,
      'responded_at', v_reveal.responded_at,
      'revoked_at', v_reveal.revoked_at,
      'can_request', not v_granted
                     and v_app.status not in ('withdrawn', 'rejected')
                     and coalesce(v_effective::text, 'none') not in ('pending', 'accepted')
                     and (v_next_request is null or v_next_request <= now()),
      'next_request_at', case when v_next_request > now() then v_next_request end),
    'identity', case when v_granted then v_identity end,
    'resume', jsonb_build_object(
      'available', v_version.id is not null and v_version.file_deleted_at is null,
      'downloadable', v_granted and v_version.id is not null and v_version.file_deleted_at is null,
      -- Approved but not yet checked with the current server checks: hidden ("rechecking").
      'anonymized_status', case
        when v_version.anonymized_status = 'approved' and not v_checked then 'rechecking'
        else v_version.anonymized_status end,
      'anonymized_text', case when v_checked then v_version.anonymized_text end)
  );
end;
$$;

comment on function public.recruiter_get_application(uuid) is 'One application for its recruiters: professional profile, anonymised CV (approved by the candidate and checked by the server with the current checks), history, reveal state; identity only while disclosure is granted.';

-- -----------------------------------------------------------------------------
-- 6. Privileges (deny by default, see rls_and_grants)
-- -----------------------------------------------------------------------------
revoke execute on function
  app.anonymization_engine_version(),
  public.resume_review_anonymized_text(uuid, uuid, text, boolean, smallint, smallint),
  public.resume_recheck_anonymized(uuid, timestamptz, text, smallint, boolean)
from public, anon, authenticated;

grant execute on function
  app.anonymization_engine_version(),
  public.resume_review_anonymized_text(uuid, uuid, text, boolean, smallint, smallint),
  public.resume_recheck_anonymized(uuid, timestamptz, text, smallint, boolean)
to service_role;
