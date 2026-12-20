-- Applied to NWNotesy after the initial setup.
begin;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
create index if not exists "NOTESY_user_id_idx" on public."NOTESY" (user_id);
commit;
