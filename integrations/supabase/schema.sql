-- Shared semester plan. Membership is managed by the project owner in SQL.
create table public.calendar_members (email text primary key check(email = lower(email)));
alter table public.calendar_members enable row level security;
create policy own_membership on public.calendar_members for select to authenticated
 using (email = lower((select auth.jwt()->>'email')));
insert into public.calendar_members values ('tberbic@mail.endicott.edu'), ('tberbic@gmail.com');

create table public.calendar_plan (
 id text primary key check(id='spring-2027'),
 events jsonb not null check(jsonb_typeof(events)='array' and jsonb_array_length(events)<=300 and octet_length(events::text)<500000),
 revision bigint not null default 1,
 updated_at timestamptz not null default now()
);
alter table public.calendar_plan enable row level security;
create policy members_read on public.calendar_plan for select to authenticated
 using (exists(select 1 from public.calendar_members where email=lower((select auth.jwt()->>'email'))));
create policy members_update on public.calendar_plan for update to authenticated
 using (exists(select 1 from public.calendar_members where email=lower((select auth.jwt()->>'email'))))
 with check (exists(select 1 from public.calendar_members where email=lower((select auth.jwt()->>'email'))));
create function public.calendar_revision() returns trigger language plpgsql set search_path='' as $$
begin new.revision:=old.revision+1;new.updated_at:=now();return new;end;$$;
create trigger calendar_revision before update on public.calendar_plan for each row execute function public.calendar_revision();
-- Clients update with id AND last-read revision; stale concurrent edits affect zero rows.
revoke all on public.calendar_members from anon;
revoke all on public.calendar_plan from anon;
grant select on public.calendar_members to authenticated;
grant select,update on public.calendar_plan to authenticated;
