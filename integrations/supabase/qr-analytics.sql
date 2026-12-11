-- QR code link registry and scan analytics for Angle Center Spring 2027.

create table if not exists public.qr_links (
  code text primary key check (char_length(code) between 1 and 80 and code ~ '^[a-zA-Z0-9_-]+$'),
  label text not null check (char_length(label) between 1 and 120),
  location text not null default '' check (char_length(location) <= 120),
  destination text not null default 'dashboard.html' check (char_length(destination) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.qr_scans (
  id bigint generated always as identity primary key,
  code text not null check (char_length(code) between 1 and 80),
  destination text not null default '' check (char_length(destination) <= 500),
  device_type text not null default 'unknown' check (device_type in ('mobile', 'tablet', 'desktop', 'unknown')),
  scanned_at timestamptz not null default now()
);

create index if not exists qr_scans_code_idx on public.qr_scans (code);
create index if not exists qr_scans_scanned_at_idx on public.qr_scans (scanned_at desc);

alter table public.qr_links enable row level security;
alter table public.qr_scans enable row level security;

drop policy if exists "members_all_qr_links" on public.qr_links;
create policy "members_all_qr_links" on public.qr_links
  for all to authenticated
  using (exists (select 1 from public.calendar_members where email = lower((select auth.jwt() ->> 'email'))))
  with check (exists (select 1 from public.calendar_members where email = lower((select auth.jwt() ->> 'email'))));

drop policy if exists "members_read_qr_scans" on public.qr_scans;
create policy "members_read_qr_scans" on public.qr_scans
  for select to authenticated
  using (exists (select 1 from public.calendar_members where email = lower((select auth.jwt() ->> 'email'))));

create or replace function public.record_qr_scan(
  p_code text,
  p_destination text default '',
  p_device text default 'unknown'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_dest text;
  v_device text;
begin
  v_code := left(regexp_replace(coalesce(trim(p_code), ''), '[^a-zA-Z0-9_-]', '', 'g'), 80);
  if v_code = '' then
    v_code := 'direct';
  end if;

  select destination into v_dest from public.qr_links where code = v_code;
  if v_dest is null or v_dest = '' then
    v_dest := coalesce(nullif(trim(p_destination), ''), 'dashboard.html');
  end if;

  if not (v_dest ~ '^https://' or (v_dest !~ '^//' and v_dest !~ '^[a-zA-Z]+:')) then
    v_dest := 'dashboard.html';
  end if;

  v_device := case lower(coalesce(p_device, 'unknown'))
    when 'mobile' then 'mobile'
    when 'tablet' then 'tablet'
    when 'desktop' then 'desktop'
    else 'unknown'
  end;

  insert into public.qr_scans (code, destination, device_type)
  values (v_code, left(v_dest, 500), v_device);

  return v_dest;
end;
$$;

revoke all on function public.record_qr_scan(text, text, text) from public;
grant execute on function public.record_qr_scan(text, text, text) to anon, authenticated;
