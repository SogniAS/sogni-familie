-- Familier som alltid er gratis i iPhone-appen (ingen betalingsmur).
-- Bare den som kan kjøre SQL i Supabase kan legge til eller fjerne familier. Appen kan bare lese sin egen familie.
create table if not exists public.free_families (
  family_id  uuid primary key references public.families(id) on delete cascade,
  why        text,
  at         timestamptz not null default now()
);
alter table public.free_families enable row level security;
drop policy if exists free_families_read on public.free_families;
create policy free_families_read on public.free_families for select to authenticated
  using (exists (select 1 from public.members m where m.family_id = free_families.family_id and m.user_id = auth.uid()));
grant select on public.free_families to authenticated;
grant all on public.free_families to service_role;
