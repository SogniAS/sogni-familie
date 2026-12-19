-- Abonnement kjøpt i App Store (og senere Google Play / Vipps).
-- Lim inn i Supabase: SQL Editor -> New query -> Run. Kan kjøres flere ganger.
create table if not exists public.store_subs (
  original_tx  text primary key,
  family_id    uuid references public.families(id) on delete set null,
  user_id      uuid references auth.users(id) on delete set null,
  store        text not null default 'apple',
  product      text not null,
  expires_at   timestamptz,
  status       text not null default 'active',
  env          text,
  updated_at   timestamptz not null default now()
);
create index if not exists store_subs_family_idx on public.store_subs(family_id);
alter table public.store_subs enable row level security;

-- Alle i familien kan se familiens abonnement. Bare serveren (service role) kan skrive.
drop policy if exists store_subs_read on public.store_subs;
create policy store_subs_read on public.store_subs for select to authenticated
  using (exists (select 1 from public.members m where m.family_id = store_subs.family_id and m.user_id = auth.uid()));
grant select on public.store_subs to authenticated;
grant all on public.store_subs to service_role;
