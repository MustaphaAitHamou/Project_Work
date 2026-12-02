-- =============================================================================
-- Right to erasure and append-only journals (02/12/2026).
--
-- Deleting an account deletes public.users, and the foreign keys of the journals
-- (data_access_logs.actor_id, admin_audit_logs.actor_id: ON DELETE SET NULL) then empty the
-- author of the rows. The append-only triggers refused that update, so the deletion of any
-- account that had downloaded a CV, exported its data or acted as an administrator failed.
--
-- The only change now allowed to an existing journal row is this pseudonymisation: actor_id
-- becomes null, nothing else changes, and the author's account no longer exists. Any other
-- update or deletion is still refused (admin_audit_logs: deletion only by the retention purge).
-- =============================================================================

create or replace function app.is_deleted_actor_erasure(old_row jsonb, new_row jsonb)
returns boolean
language sql stable
security definer
set search_path = ''
as $$
  select old_row ->> 'actor_id' is not null
     and new_row ->> 'actor_id' is null
     and (old_row - 'actor_id') = (new_row - 'actor_id')
     and not exists (select 1 from public.users u where u.id = (old_row ->> 'actor_id')::uuid);
$$;

revoke all on function app.is_deleted_actor_erasure(jsonb, jsonb) from public, anon, authenticated;

create or replace function app.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and app.is_deleted_actor_erasure(to_jsonb(old), to_jsonb(new)) then
    return new;
  end if;
  if tg_op = 'DELETE' and current_setting('app.retention_purge', true) = 'on' and old.created_at < now() - interval '3 years' then
    return old;
  end if;
  raise exception 'append_only_table' using errcode = 'P0001', detail = tg_table_name;
end;
$$;

create or replace function app.prevent_access_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app.is_deleted_actor_erasure(to_jsonb(old), to_jsonb(new)) then
    return new;
  end if;
  raise exception 'append_only_table' using errcode = 'P0001', detail = tg_table_name;
end;
$$;

drop trigger if exists data_access_logs_append_only on public.data_access_logs;
create trigger data_access_logs_append_only before update on public.data_access_logs
  for each row execute function app.prevent_access_log_mutation();
