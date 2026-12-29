-- Rapporter meldinger i To hjem. Begge foreldre kan bruke det.
-- Lim inn i Supabase: SQL Editor -> New query -> Run. Kan kjøres flere ganger.
-- Leses bare av SOGNI (Table Editor -> child_reports).
create table if not exists public.child_reports (
  id         bigint generated always as identity primary key,
  msg_id     bigint not null,
  family_id  uuid references public.families(id) on delete cascade,
  by_name    text,
  text       text,
  reporter   text not null,
  at         timestamptz not null default now(),
  unique (msg_id, reporter)
);
alter table public.child_reports enable row level security;
revoke all on public.child_reports from anon, authenticated;
grant select, insert, update, delete on public.child_reports to service_role;

create or replace function public.child_report(mid bigint, t text default '')
returns void language plpgsql security definer set search_path = public as $$
declare m public.child_msgs; viaapp boolean;
begin
  select * into m from public.child_msgs where id = mid;
  if not found then raise exception 'not found'; end if;
  viaapp := coalesce(public.is_member(m.family_id), false);
  if not viaapp and not exists (select 1 from public.child_links l where l.token = t and l.member_id = m.member_id) then raise exception 'not found'; end if;
  insert into public.child_reports (msg_id, family_id, by_name, text, reporter)
    values (m.id, m.family_id, m.by_name, m.text, case when viaapp then auth.uid()::text else 'lenke' end) on conflict do nothing;
end $$;
revoke all on function public.child_report(bigint, text) from public;
grant execute on function public.child_report(bigint, text) to anon, authenticated;
notify pgrst, 'reload schema';
