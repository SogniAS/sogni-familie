-- Varsler til riktig tid. Kjør én gang i Supabase: SQL Editor -> lim inn alt -> Run. Trygt å kjøre flere ganger.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Hva som er sendt, så ingen får samme varsel to ganger. Bare serveren har tilgang.
create table if not exists public.push_log (key text primary key, at timestamptz not null default now());
alter table public.push_log enable row level security;
revoke all on public.push_log from public, anon, authenticated;
grant all on public.push_log to service_role;

-- Hemmelig nøkkel som lages her, så bare databasen kan starte utsendingen.
create table if not exists public.cron_key (id int primary key default 1 check (id = 1), key text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
alter table public.cron_key enable row level security;
revoke all on public.cron_key from public, anon, authenticated;
grant select on public.cron_key to service_role;
insert into public.cron_key (id) values (1) on conflict (id) do nothing;

-- Hvert 5. minutt: send det som skal ut nå.
select cron.schedule('sogni-varsler', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://sogni-familie.pages.dev/api/varsler',
    headers := jsonb_build_object('content-type', 'application/json', 'x-sogni-cron', (select key from public.cron_key where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000)
$$);
-- Hver natt: rydd bort gamle rader.
select cron.schedule('sogni-varsler-rydd', '15 3 * * *', $$
  delete from public.push_log where at < now() - interval '5 days';
  delete from cron.job_run_details where end_time < now() - interval '5 days';
$$);

notify pgrst, 'reload schema';
select 'Ferdig! Varslene er satt opp.' as svar;
