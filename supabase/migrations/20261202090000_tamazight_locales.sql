-- =============================================================================
-- Langues de l'interface : tamazight en écriture latine (kab) et en tifinagh (kab-tfng)
-- (02/12/2026). Les comptes, les e-mails, les modèles d'e-mail et les signalements peuvent
-- désormais porter ces langues. Les langues des annonces (jobs.language) et de la modération ne
-- changent pas : elles concernent le texte saisi par les recruteurs.
-- =============================================================================

alter table public.users drop constraint users_locale_check,
  add constraint users_locale_check check (locale in ('fr', 'en', 'es', 'ar', 'kab', 'kab-tfng'));
alter table public.email_outbox drop constraint email_outbox_locale_check,
  add constraint email_outbox_locale_check check (locale in ('fr', 'en', 'es', 'ar', 'kab', 'kab-tfng'));
alter table public.email_templates drop constraint email_templates_locale_check,
  add constraint email_templates_locale_check check (locale in ('fr', 'en', 'es', 'ar', 'kab', 'kab-tfng'));
alter table public.reports drop constraint reports_reporter_locale_check,
  add constraint reports_reporter_locale_check check (reporter_locale is null or reporter_locale in ('fr', 'en', 'es', 'ar', 'kab', 'kab-tfng'));

-- Inscription : la langue choisie est conservée (au lieu de revenir au français).
create or replace function app.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type public.account_type;
  v_locale text := coalesce(nullif(v_meta ->> 'locale', ''), 'fr');
begin
  -- Only two self-service account types exist. Admin rights are never derived from metadata.
  v_type := case v_meta ->> 'account_type' when 'employer' then 'employer'::public.account_type else 'candidate'::public.account_type end;
  if v_locale not in ('fr', 'en', 'es', 'ar', 'kab', 'kab-tfng') then
    v_locale := 'fr';
  end if;

  insert into public.users (id, account_type, email, first_name, last_name, locale, terms_accepted_at, terms_version)
  values (
    new.id,
    v_type,
    coalesce(new.email, ''),
    left(btrim(coalesce(v_meta ->> 'first_name', '')), 100),
    left(btrim(coalesce(v_meta ->> 'last_name', '')), 100),
    v_locale,
    case when (v_meta ->> 'terms_accepted') = 'true' then now() end,
    left(v_meta ->> 'terms_version', 40)
  );

  if v_type = 'candidate' then
    insert into public.candidate_profiles (user_id) values (new.id);
  end if;
  return new;
end;
$$;
