-- =============================================================================
-- Douze marchés cibles et dix langues d'interface (02/12/2026).
--
-- Langues : allemand (de), italien (it), portugais (pt) et néerlandais de Belgique (nl) rejoignent
-- le français, l'anglais, l'espagnol, l'arabe et le tamazight (latin et tifinagh).
--
-- Marchés : l'Allemagne, l'Italie et le Portugal sont ajoutés FERMÉS (ni consultation, ni
-- inscription, ni publication payante, conformité « à examiner ») : rien n'est ouvert
-- automatiquement. Leur ouverture suit la checklist de conformité du pays (back-office → Pays) et
-- docs/JURIDIQUE.md. La vérification des entreprises s'y fait par le numéro de TVA (VIES).
-- =============================================================================

alter table public.users drop constraint users_locale_check,
  add constraint users_locale_check check (locale in ('fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'ar', 'kab', 'kab-tfng'));
alter table public.email_outbox drop constraint email_outbox_locale_check,
  add constraint email_outbox_locale_check check (locale in ('fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'ar', 'kab', 'kab-tfng'));
alter table public.email_templates drop constraint email_templates_locale_check,
  add constraint email_templates_locale_check check (locale in ('fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'ar', 'kab', 'kab-tfng'));
alter table public.reports drop constraint reports_reporter_locale_check,
  add constraint reports_reporter_locale_check check (reporter_locale is null or reporter_locale in ('fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'ar', 'kab', 'kab-tfng'));
alter table public.countries drop constraint countries_default_locale_check,
  add constraint countries_default_locale_check check (default_locale in ('fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'ar', 'kab', 'kab-tfng'));

insert into public.countries (code, default_currency, default_locale, phone_prefix, registry_identifier_types, sort_order,
                              is_browsable, is_registration_open, is_paid_publishing_enabled, auto_verification_enabled,
                              compliance_status, compliance_notes)
values
  ('DE', 'EUR', 'de', '+49',  array['de_vat'], 10, false, false, false, false, 'review_required',
   'Marché préparé, fermé : voir docs/JURIDIQUE.md (Allemagne).'),
  ('IT', 'EUR', 'it', '+39',  array['it_piva'], 11, false, false, false, false, 'review_required',
   'Marché préparé, fermé : voir docs/JURIDIQUE.md (Italie).'),
  ('PT', 'EUR', 'pt', '+351', array['pt_nipc'], 12, false, false, false, false, 'review_required',
   'Marché préparé, fermé : voir docs/JURIDIQUE.md (Portugal).')
on conflict (code) do nothing;

-- Inscription : la langue choisie est conservée si elle fait partie des langues de l'interface.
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
  if v_locale not in ('fr', 'en', 'es', 'de', 'it', 'pt', 'nl', 'ar', 'kab', 'kab-tfng') then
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

-- Checklist de conformité des trois nouveaux marchés (mêmes points que les neuf premiers).
insert into public.country_compliance_items (country_code, item_key, is_blocking)
select c.code, i.key, i.blocking
from public.countries c
cross join (values
  ('business_presence', true),
  ('placement_regulation', true),
  ('job_ad_rules', true),
  ('language_requirements', true),
  ('data_protection', true),
  ('data_transfers', true),
  ('privacy_representative', true),
  ('commercial_terms', true),
  ('tax_registration', true),
  ('payments_currency', true),
  ('cookies_ecommerce', true),
  ('e_invoicing', false),
  ('accessibility', false),
  ('trademark', false)
) as i(key, blocking)
where c.code in ('DE', 'IT', 'PT')
on conflict (country_code, item_key) do nothing;

-- Modération : motifs en allemand, italien, portugais et néerlandais (texte en minuscules, sans
-- accents). Ils envoient l'annonce à un modérateur ; rien n'est refusé automatiquement.
alter table public.moderation_terms drop constraint moderation_terms_language_check,
  add constraint moderation_terms_language_check check (language in ('fr', 'en', 'es', 'ar', 'de', 'it', 'pt', 'nl'));

insert into public.moderation_terms (code, category, language, pattern, description) values
  -- Deutsch
  ('age', 'discrimination', 'de', '\m(hochstens|maximal|mindestens|unter|uber) [0-9]{2} jahre?\M', 'Altersgrenze'),
  ('age', 'discrimination', 'de', '\m(junges? (team|mann|frau)|junge (manner|frauen|leute))\M', 'Altersbezogene Formulierung'),
  ('gender', 'discrimination', 'de', '\mnur (manner|frauen|mannlich|weiblich)\M', 'Geschlechtsanforderung'),
  ('nationality_origin', 'discrimination', 'de', '\m(nur deutsche|keine auslander|deutsche staatsangehorigkeit (erforderlich|vorausgesetzt))\M', 'Staatsangehörigkeit / Herkunft'),
  ('language_origin', 'discrimination', 'de', '\m(muttersprachler|deutsch als muttersprache)\M', 'Muttersprache verlangt'),
  ('appearance', 'discrimination', 'de', '\m(foto (erforderlich|obligatorisch)|gepflegtes aussehen)\M', 'Aussehen / Foto'),
  ('family_status', 'discrimination', 'de', '\m(ledig|kinderlos|keine kinder|schwanger)\M', 'Familienstand'),
  ('payment_request', 'scam', 'de', '\m(anmeldegebuhr|schulungsgebuhr|vorauszahlung|bearbeitungsgebuhr)\M', 'Zahlung vom Bewerber verlangt'),
  ('apply_elsewhere', 'external_redirect', 'de', '\m(bewerben sie sich|bewirb dich) (auf|uber) unsere (website|webseite|karriereseite)\M', 'Bewerbung außerhalb der Plattform'),
  ('apply_elsewhere', 'external_redirect', 'de', '\m(lebenslauf|bewerbung|unterlagen) (an|per e-?mail)\M', 'Bewerbung außerhalb der Plattform'),
  -- Italiano
  ('age', 'discrimination', 'it', '\m(eta massima|eta minima|massimo [0-9]{2} anni|non oltre i [0-9]{2} anni|under [0-9]{2})\M', 'Limite di età'),
  ('gender', 'discrimination', 'it', '\m(solo|esclusivamente) (uomini|donne|maschi|femmine)\M', 'Requisito di sesso'),
  ('nationality_origin', 'discrimination', 'it', '\m(solo italiani|no stranieri|cittadinanza italiana (obbligatoria|richiesta))\M', 'Nazionalità / origine'),
  ('language_origin', 'discrimination', 'it', '\mmadrelingua\M', 'Madrelingua richiesta'),
  ('appearance', 'discrimination', 'it', '\m(bella presenza|foto obbligatoria)\M', 'Aspetto fisico / foto'),
  ('family_status', 'discrimination', 'it', '\m(nubile|celibe|senza figli|incinta)\M', 'Stato di famiglia'),
  ('payment_request', 'scam', 'it', '\m(quota di iscrizione|pagamento anticipato|costo del corso)\M', 'Pagamento richiesto al candidato'),
  ('apply_elsewhere', 'external_redirect', 'it', '\m(invia|inviare|invii) (il )?(tuo |suo )?(cv|curriculum) (a|via e-?mail)\M', 'Candidatura fuori piattaforma'),
  -- Português
  ('age', 'discrimination', 'pt', '\m(idade (maxima|minima|ate|inferior a|superior a)|ate [0-9]{2} anos|menos de [0-9]{2} anos)\M', 'Limite de idade'),
  ('gender', 'discrimination', 'pt', '\m(apenas|so|somente) (homens|mulheres|sexo masculino|sexo feminino)\M', 'Requisito de sexo'),
  ('nationality_origin', 'discrimination', 'pt', '\m(apenas portugueses|nao estrangeiros|nacionalidade portuguesa obrigatoria)\M', 'Nacionalidade / origem'),
  ('language_origin', 'discrimination', 'pt', '\mlingua materna\M', 'Língua materna exigida'),
  ('appearance', 'discrimination', 'pt', '\m(boa aparencia|boa apresentacao|foto obrigatoria)\M', 'Aparência física / foto'),
  ('family_status', 'discrimination', 'pt', '\m(solteir[oa]s?|sem filhos|gravida)\M', 'Situação familiar'),
  ('payment_request', 'scam', 'pt', '\m(taxa de inscricao|pagamento antecipado|custo de formacao)\M', 'Pagamento pedido ao candidato'),
  ('apply_elsewhere', 'external_redirect', 'pt', '\m(envie|enviar|envia) (o )?(seu |teu )?(cv|curriculo) (para|por e-?mail)\M', 'Candidatura fora da plataforma'),
  -- Nederlands
  ('age', 'discrimination', 'nl', '\m(maximaal|minimaal|niet ouder dan|jonger dan|ouder dan) [0-9]{2} jaar\M', 'Leeftijdsgrens'),
  ('age', 'discrimination', 'nl', '\mjong (team|talent)\M', 'Leeftijdsgebonden formulering'),
  ('gender', 'discrimination', 'nl', '\malleen (mannen|vrouwen)\M', 'Geslachtsvereiste'),
  ('nationality_origin', 'discrimination', 'nl', '\m(geen buitenlanders|alleen belgen|belgische nationaliteit vereist)\M', 'Nationaliteit / afkomst'),
  ('language_origin', 'discrimination', 'nl', '\mmoedertaal\M', 'Moedertaal vereist'),
  ('appearance', 'discrimination', 'nl', '\m(verzorgd uiterlijk|foto verplicht)\M', 'Uiterlijk / foto'),
  ('family_status', 'discrimination', 'nl', '\m(ongehuwd|kinderloos|geen kinderen|zwanger)\M', 'Gezinssituatie'),
  ('payment_request', 'scam', 'nl', '\m(inschrijvingsgeld|inschrijfgeld|vooruitbetaling|opleidingskosten)\M', 'Betaling gevraagd aan kandidaat'),
  ('apply_elsewhere', 'external_redirect', 'nl', '\m(stuur|mail) (je |uw )?(cv|sollicitatie) (naar|via e-?mail)\M', 'Sollicitatie buiten het platform');
