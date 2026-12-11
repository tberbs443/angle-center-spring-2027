-- A dedicated read-only credential for the private Google Apps Script.
create table if not exists public.calendar_sync_credentials (
 id boolean primary key default true check(id), key_hash text not null
);
alter table public.calendar_sync_credentials enable row level security;
revoke all on public.calendar_sync_credentials from anon, authenticated;
create or replace function public.angle_calendar_sync_snapshot(sync_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.calendar_sync_credentials where key_hash=pg_catalog.md5(sync_key)) then
   raise exception 'Not authorized' using errcode='42501';
 end if;
 return (select pg_catalog.jsonb_build_object('revision',revision,'events',events) from public.calendar_plan where id='spring-2027');
end;
$$;
revoke all on function public.angle_calendar_sync_snapshot(text) from public;
grant execute on function public.angle_calendar_sync_snapshot(text) to anon;
