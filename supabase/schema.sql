-- SOGNI Familieplanlegger: database
-- Lim inn hele denne teksten i Supabase: SQL Editor -> New query -> Run.
-- Den kan kjøres flere ganger uten å ødelegge noe.

create extension if not exists pgcrypto;

-- Familier ------------------------------------------------------------------
create table if not exists public.families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  code        text not null unique,
  owner_user  uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- Personer i familien. user_id er tom for barn uten egen innlogging.
create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  name        text not null check (char_length(name) between 1 and 40),
  color       text not null,
  created_at  timestamptz not null default now(),
  unique (family_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

-- Alt familien skriver inn: avtaler, gjøremål, handleliste, middager.
-- Private rader har private = true og owner_user = den som eier dem.
create table if not exists public.items (
  family_id   uuid not null references public.families(id) on delete cascade,
  id          text not null check (char_length(id) <= 64),
  type        text not null check (type in ('event','todo','shop','dinner')),
  private     boolean not null default false,
  owner_user  uuid references auth.users(id) on delete cascade,
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (family_id, id),
  check (not private or owner_user is not null)
);

-- Familiens egne oppskrifter
create table if not exists public.recipes (
  family_id   uuid not null references public.families(id) on delete cascade,
  id          text not null check (char_length(id) <= 64),
  data        jsonb not null,
  primary key (family_id, id)
);

-- Varsler: hvem gjorde hva
create table if not exists public.activity (
  id          bigint generated always as identity primary key,
  family_id   uuid not null references public.families(id) on delete cascade,
  by_member   uuid references public.members(id) on delete set null,
  text        text not null check (char_length(text) <= 200),
  at          bigint not null
);
create index if not exists activity_family_at_idx on public.activity(family_id, at desc);

-- Hjelpefunksjoner -------------------------------------------------------
create or replace function public.is_member(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where family_id = f and user_id = auth.uid())
$$;

create or replace function public.is_owner(f uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from families where id = f and owner_user = auth.uid())
$$;

-- Sperrer (Row Level Security) -------------------------------------------
alter table public.families enable row level security;
alter table public.members  enable row level security;
alter table public.items    enable row level security;
alter table public.recipes  enable row level security;
alter table public.activity enable row level security;

drop policy if exists fam_read   on public.families;
drop policy if exists fam_update on public.families;
create policy fam_read   on public.families for select using (public.is_member(id));
create policy fam_update on public.families for update using (public.is_owner(id)) with check (public.is_owner(id));

drop policy if exists mem_read   on public.members;
drop policy if exists mem_add    on public.members;
drop policy if exists mem_update on public.members;
drop policy if exists mem_delete on public.members;
create policy mem_read   on public.members for select using (public.is_member(family_id));
-- Familien kan legge til personer uten egen innlogging (f.eks. barn).
create policy mem_add    on public.members for insert with check (public.is_member(family_id) and user_id is null
  and (select count(*) from public.members m where m.family_id = members.family_id) < 10);
create policy mem_update on public.members for update using (public.is_member(family_id)) with check (public.is_member(family_id));
-- Eieren kan fjerne personer, og alle kan melde seg selv ut.
create policy mem_delete on public.members for delete using (public.is_owner(family_id) or user_id = auth.uid());

drop policy if exists items_read  on public.items;
drop policy if exists items_write on public.items;
drop policy if exists items_edit  on public.items;
drop policy if exists items_del   on public.items;
create policy items_read  on public.items for select
  using (public.is_member(family_id) and (not private or owner_user = auth.uid()));
create policy items_write on public.items for insert
  with check (public.is_member(family_id) and (not private or owner_user = auth.uid()));
create policy items_edit  on public.items for update
  using (public.is_member(family_id) and (not private or owner_user = auth.uid()))
  with check (public.is_member(family_id) and (not private or owner_user = auth.uid()));
create policy items_del   on public.items for delete
  using (public.is_member(family_id) and (not private or owner_user = auth.uid()));

drop policy if exists rec_all on public.recipes;
create policy rec_all on public.recipes for all
  using (public.is_member(family_id)) with check (public.is_member(family_id));

drop policy if exists act_read on public.activity;
drop policy if exists act_add  on public.activity;
create policy act_read on public.activity for select using (public.is_member(family_id));
create policy act_add  on public.activity for insert with check (public.is_member(family_id));

-- Lage og bli med i familie ---------------------------------------------
create or replace function public.create_family(fname text, myname text)
returns json language plpgsql security definer set search_path = public as $$
declare f uuid; m uuid; c text; tries int := 0; i int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  loop
    -- Familiekode: 6 tegn uten de som er lette å blande (0/O, 1/I/L). Bruker ikke pgcrypto, som ligger i et annet skjema i Supabase.
    c := '';
    for i in 1..6 loop c := c || substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1); end loop;
    exit when char_length(c) = 6 and not exists (select 1 from families where code = c);
    tries := tries + 1; if tries > 20 then raise exception 'code_failed'; end if;
  end loop;
  insert into families(name, code, owner_user) values (trim(fname), c, auth.uid()) returning id into f;
  insert into members(family_id, user_id, name, color) values (f, auth.uid(), trim(myname), '#c4877f') returning id into m;
  return json_build_object('family_id', f, 'member_id', m, 'code', c);
end $$;

create or replace function public.join_family(fcode text, myname text)
returns json language plpgsql security definer set search_path = public as $$
declare f uuid; m uuid; n int;
  colors text[] := array['#c4877f','#7d8fa3','#c9a46a','#8a9a7b','#a8879b','#6f8f8a','#b5856a','#9c8775','#c4877f','#7d8fa3'];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into f from families where code = upper(trim(fcode));
  if f is null then raise exception 'family_not_found'; end if;
  select id into m from members where family_id = f and user_id = auth.uid();
  if m is not null then return json_build_object('family_id', f, 'member_id', m); end if;
  select count(*) into n from members where family_id = f;
  if n >= 10 then raise exception 'family_full'; end if;
  insert into members(family_id, user_id, name, color) values (f, auth.uid(), trim(myname), colors[n + 1]) returning id into m;
  return json_build_object('family_id', f, 'member_id', m);
end $$;

grant execute on function public.create_family(text, text) to authenticated;
grant execute on function public.join_family(text, text) to authenticated;

-- Skoleruta (type 'school') og notater (type 'note') kom til senere: sørg for at de er tillatt også i eldre databaser.
alter table public.items drop constraint if exists items_type_check;
alter table public.items add constraint items_type_check check (type in ('event','todo','shop','dinner','school','note'));

-- Kalenderlenker (Spond, skole, jobb …). Lenken er hemmelig, så bare den som la den inn kan se den.
-- Avtalene fra lenken lagres i items (data.src = feeds.id), så hele familien ser dem.
create table if not exists public.feeds (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  owner_user  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  name        text not null default 'Kalender' check (char_length(name) between 1 and 40),
  url         text not null check (char_length(url) between 10 and 2000),
  private     boolean not null default false,
  last_sync   timestamptz,
  last_status text,
  created_at  timestamptz not null default now()
);
create index if not exists feeds_family_idx on public.feeds(family_id);
alter table public.feeds enable row level security;
drop policy if exists feeds_own on public.feeds;
create policy feeds_own on public.feeds for all
  using (owner_user = auth.uid() and public.is_member(family_id))
  with check (owner_user = auth.uid() and public.is_member(family_id)
    and exists (select 1 from public.members m where m.id = member_id and m.family_id = feeds.family_id));

-- Sanntid: endringer vises med en gang hos alle i familien ----------------
do $$ begin
  begin alter publication supabase_realtime add table public.items;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.recipes;  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.activity; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.members;  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.families; exception when duplicate_object then null; end;
end $$;

-- Tilgang for appen. Nyere Supabase-prosjekter gir ikke dette automatisk til tabeller laget i SQL Editor.
-- Radsperrene (RLS) over bestemmer fortsatt hvem som ser hva.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;

-- Slett kontoen min (kreves av Google Play og App Store) ---------------------
-- Eier du en familie der andre også logger inn, får den som ble med først eierskapet, så familien ikke forsvinner for de andre.
-- Er du alene om innlogging i familien, slettes hele familien med alt innhold.
-- Dine private avtaler og kalenderlenker slettes. Navnet ditt blir liggende i familien som en person uten innlogging, til familien fjerner det.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare u uuid := auth.uid(); r record; heir uuid;
begin
  if u is null then raise exception 'not_signed_in'; end if;
  for r in select id from public.families where owner_user = u loop
    select m.user_id into heir from public.members m
      where m.family_id = r.id and m.user_id is not null and m.user_id <> u
      order by m.created_at limit 1;
    if heir is null then
      delete from public.families where id = r.id;
    else
      update public.families set owner_user = heir where id = r.id;
    end if;
  end loop;
  delete from public.items where owner_user = u;
  delete from public.feeds where owner_user = u;
  update public.members set user_id = null where user_id = u;
  delete from auth.users where id = u;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Del barnets plan med den andre forelderen -----------------------------------
-- En hemmelig lenke viser BARE barnets egne avtaler og hvor barnet bor. Ingenting annet fra familien.
create table if not exists public.child_links (
  token      text primary key check (char_length(token) between 24 and 64),
  family_id  uuid not null references public.families(id) on delete cascade,
  member_id  uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (member_id)
);
alter table public.child_links enable row level security;
drop policy if exists cl_all on public.child_links;
create policy cl_all on public.child_links for all
  using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, delete on public.child_links to authenticated;

create or replace function public.child_plan(t text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', m.name, 'color', m.color,
    'items', coalesce((select json_agg(i.data) from public.items i
      where i.family_id = l.family_id and not i.private
        and ((i.type = 'event' and i.data->>'who' = m.id::text and coalesce(i.data->>'busy','false') <> 'true')
          or (i.type = 'note' and i.data->>'kind' = 'homes' and i.data->>'who' = m.id::text))), '[]'::json))
  from public.child_links l join public.members m on m.id = l.member_id
  where l.token = t and l.family_id = m.family_id;
$$;
revoke all on function public.child_plan(text) from public;
grant execute on function public.child_plan(text) to anon, authenticated;
-- Felles side for delte barn: meldinger og avtaler fra begge foreldre, og varsler.
-- Kjøres ETTER del-barnets-plan.sql (tabellen child_links må finnes).

-- Meldinger om barnet. by_user er tom når meldingen kommer fra den delte lenken.
create table if not exists public.child_msgs (
  id         bigint generated always as identity primary key,
  family_id  uuid not null references public.families(id) on delete cascade,
  member_id  uuid not null references public.members(id) on delete cascade,
  by_name    text not null check (char_length(by_name) between 1 and 40),
  by_user    uuid references auth.users(id) on delete set null,
  by_link    boolean not null default false,
  text       text not null check (char_length(text) between 1 and 500),
  notified   boolean not null default false,
  at         timestamptz not null default now()
);
create index if not exists child_msgs_member_idx on public.child_msgs(member_id, at desc);
alter table public.child_msgs enable row level security;
drop policy if exists cm_read on public.child_msgs;
drop policy if exists cm_add  on public.child_msgs;
drop policy if exists cm_del  on public.child_msgs;
create policy cm_read on public.child_msgs for select using (public.is_member(family_id));
create policy cm_add  on public.child_msgs for insert with check (public.is_member(family_id) and by_user = auth.uid() and not by_link and not notified);
create policy cm_del  on public.child_msgs for delete using (public.is_member(family_id) and by_user = auth.uid());
grant select, insert, delete on public.child_msgs to authenticated;

-- Varsler til den andre forelderen (de som bruker lenken). Leses bare av serveren.
create table if not exists public.child_subs (
  endpoint   text primary key check (char_length(endpoint) <= 1000),
  token      text not null references public.child_links(token) on delete cascade,
  sub        jsonb not null,
  name       text,
  at         timestamptz not null default now()
);
alter table public.child_subs enable row level security;

-- Det lenken viser: barnets avtaler, to hjem og de siste meldingene.
create or replace function public.child_plan(t text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', m.name, 'color', m.color,
    'items', coalesce((select json_agg(i.data || jsonb_build_object('id', i.id)) from public.items i
      where i.family_id = l.family_id and not i.private
        and ((i.type = 'event' and i.data->>'who' = m.id::text and coalesce(i.data->>'busy','false') <> 'true')
          or (i.type = 'note' and i.data->>'kind' = 'homes' and i.data->>'who' = m.id::text))), '[]'::json),
    'msgs', coalesce((select json_agg(x order by x.at) from (select c.id, c.by_name, c.by_link, c.text, c.at from public.child_msgs c
      where c.member_id = m.id order by c.at desc limit 60) x), '[]'::json))
  from public.child_links l join public.members m on m.id = l.member_id
  where l.token = t and l.family_id = m.family_id;
$$;

-- Den andre forelderen skriver en melding via lenken.
create or replace function public.child_post(t text, who text, msg text)
returns bigint language plpgsql security definer set search_path = public as $$
declare l record; nid bigint;
begin
  select * into l from public.child_links where token = t;
  if l is null then raise exception 'bad_link'; end if;
  if (select count(*) from public.child_msgs where member_id = l.member_id and by_link and at > now() - interval '1 hour') >= 30 then raise exception 'too_many'; end if;
  insert into public.child_msgs (family_id, member_id, by_name, by_link, text)
    values (l.family_id, l.member_id, left(coalesce(nullif(trim(who),''),'Den andre forelderen'),40), true, left(trim(msg),500))
    returning id into nid;
  return nid;
end $$;

-- Den andre forelderen legger inn en avtale for barnet via lenken.
create or replace function public.child_add_event(t text, who text, txt text, d date, tm text)
returns text language plpgsql security definer set search_path = public as $$
declare l record; nid text := 'lk-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
begin
  select * into l from public.child_links where token = t;
  if l is null then raise exception 'bad_link'; end if;
  if (select count(*) from public.items where family_id = l.family_id and id like 'lk-%' and updated_at > now() - interval '1 hour') >= 30 then raise exception 'too_many'; end if;
  insert into public.items (family_id, id, type, private, data) values (l.family_id, nid, 'event', false,
    jsonb_build_object('type','event','text',left(trim(txt),80),'date',d::text,'time',coalesce(nullif(tm,''),''),'who',l.member_id::text,
      'byName',left(coalesce(nullif(trim(who),''),'Den andre forelderen'),40),'byLink',true,'done',false,'remind',0,'at',(extract(epoch from now())*1000)::bigint));
  return nid;
end $$;

-- Slå varsler av og på for lenken.
create or replace function public.child_subscribe(t text, s jsonb, who text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.child_links where token = t) then raise exception 'bad_link'; end if;
  if coalesce(s->>'endpoint','') !~ '^https://' then raise exception 'bad_sub'; end if;
  insert into public.child_subs (endpoint, token, sub, name) values (s->>'endpoint', t, s, left(who,40))
    on conflict (endpoint) do update set token = excluded.token, sub = excluded.sub, name = excluded.name, at = now();
end $$;
create or replace function public.child_unsubscribe(t text, ep text)
returns void language sql security definer set search_path = public as $$
  delete from public.child_subs where token = t and endpoint = ep;
$$;

revoke all on function public.child_plan(text), public.child_post(text,text,text), public.child_add_event(text,text,text,date,text),
  public.child_subscribe(text,jsonb,text), public.child_unsubscribe(text,text) from public;
grant execute on function public.child_plan(text), public.child_post(text,text,text), public.child_add_event(text,text,text,date,text),
  public.child_subscribe(text,jsonb,text), public.child_unsubscribe(text,text) to anon, authenticated;

-- Barnas app ----------------------------------------------------------------
-- Hvert barn kan få sin egen enkle app på sin egen mobil, via en hemmelig lenke (ingen e-post trengs).
-- De voksne velger i appen hva barnet får se (notat 'kid-<barnets id>' med feats).
-- Barnet ser BARE sitt eget: egne avtaler og familiens felles avtaler, rutiner, oppgaver, gjøremål, lekser, osv.
-- Private ting vises aldri.

create table if not exists public.kid_links (
  token      text primary key check (char_length(token) between 24 and 64),
  family_id  uuid not null references public.families(id) on delete cascade,
  member_id  uuid not null references public.members(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (member_id)
);
alter table public.kid_links enable row level security;
drop policy if exists kl_all on public.kid_links;
create policy kl_all on public.kid_links for all
  using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, delete on public.kid_links to authenticated;

-- Er funksjonen slått på for barnet? (alt er på hvis de voksne ikke har slått det av)
create or replace function public.kid_feat(f jsonb, k text) returns boolean language sql immutable as $$
  select coalesce(f->>k, 'true') <> 'false';
$$;

-- Det barnets app viser.
create or replace function public.kid_view(t text)
returns json language plpgsql stable security definer set search_path = public as $$
declare l record; m record; f jsonb; res json;
begin
  select * into l from public.kid_links where token = t;
  if l is null then return null; end if;
  select * into m from public.members where id = l.member_id and family_id = l.family_id;
  if m is null then return null; end if;
  f := coalesce((select i.data->'feats' from public.items i where i.family_id = l.family_id and i.id = 'kid-' || m.id::text), '{}'::jsonb);
  select json_build_object('name', m.name, 'color', m.color, 'mid', m.id, 'feats', f,
    'members', (select json_agg(json_build_object('id', x.id, 'name', x.name, 'color', x.color)) from public.members x where x.family_id = l.family_id),
    'recipes', case when kid_feat(f, 'middag') then coalesce((select json_object_agg(r.id, r.data->>'n') from public.recipes r where r.family_id = l.family_id), '{}'::json) else '{}'::json end,
    'items', coalesce((select json_agg(
        case when i.id = 'wish-' || m.id::text
          then jsonb_set(i.data, '{list}', (select coalesce(jsonb_agg(e - 'got' - 'by'), '[]'::jsonb) from jsonb_array_elements(coalesce(i.data->'list', '[]'::jsonb)) e))
          else i.data end || jsonb_build_object('id', i.id, 'type', i.type))
      from public.items i
      where i.family_id = l.family_id and not i.private and (
           (i.type = 'event' and kid_feat(f, 'plan') and i.data->>'who' in (m.id::text, 'alle') and coalesce(i.data->>'busy', 'false') <> 'true')
        or (i.type = 'todo' and kid_feat(f, 'oppgaver') and i.data->>'who' = m.id::text)
        or (i.type = 'note' and i.data->>'kind' = 'routine' and i.data->>'who' = m.id::text and kid_feat(f, 'rutiner'))
        or (i.type = 'note' and i.data->>'kind' = 'chore' and i.data->>'who' in (m.id::text, 'alle') and kid_feat(f, 'oppgaver'))
        or (i.type = 'note' and i.id = 'wal-' || m.id::text and kid_feat(f, 'oppgaver'))
        or (i.type = 'note' and i.data->>'kind' = 'homework' and i.data->>'who' = m.id::text and kid_feat(f, 'lekser'))
        or (i.type = 'dinner' and kid_feat(f, 'middag') and i.data->>'date' between to_char(current_date - 1, 'YYYY-MM-DD') and to_char(current_date + 8, 'YYYY-MM-DD'))
        or (i.type = 'note' and i.data->>'kind' = 'bday' and kid_feat(f, 'bursdager'))
        or (i.type = 'note' and i.data->>'kind' = 'homes' and i.data->>'who' = m.id::text and kid_feat(f, 'tohjem'))
        or (i.type = 'note' and i.id = 'wish-' || m.id::text and kid_feat(f, 'onsker'))
        or (i.type = 'note' and i.id = 'screen-' || m.id::text and kid_feat(f, 'skjerm'))
        or (i.type = 'note' and i.id = 'gear' and kid_feat(f, 'utstyr'))
      )), '[]'::json)) into res;
  return res;
end $$;
revoke all on function public.kid_view(text) from public;
grant execute on function public.kid_view(text) to anon, authenticated;

-- Det barnet kan gjøre: krysse av rutiner, oppgaver, gjøremål og lekser, legge inn lekser og ønsker.
create or replace function public.kid_do(t text, act text, iid text, arg jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare l record; it record; m uuid; mname text; f jsonb; ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  today text := to_char((now() at time zone 'Europe/Oslo')::date, 'YYYY-MM-DD');
  done jsonb; n int; stars int := 0; why text; msg text; w record; lg jsonb; txt text;
begin
  select * into l from public.kid_links where token = t;
  if l is null then raise exception 'bad_link'; end if;
  m := l.member_id; select name into mname from public.members where id = m;
  f := coalesce((select i.data->'feats' from public.items i where i.family_id = l.family_id and i.id = 'kid-' || m::text), '{}'::jsonb);
  if (select count(*) from public.activity where family_id = l.family_id and by_member = m and at > ms - 3600000) >= 120 then raise exception 'too_many'; end if;

  if act = 'rout' and kid_feat(f, 'rutiner') then
    select * into it from public.items where family_id = l.family_id and id = iid and type = 'note' and data->>'kind' = 'routine' and data->>'who' = m::text;
    if it is null then raise exception 'not_found'; end if;
    n := (arg->>'i')::int;
    if n is null or n < 0 or n >= jsonb_array_length(it.data->'steps') then raise exception 'bad'; end if;
    done := case when it.data->>'day' = today then coalesce(it.data->'done', '[]'::jsonb) else '[]'::jsonb end;
    if done @> to_jsonb(n) then
      done := (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(done) e where e <> to_jsonb(n));
    else
      done := done || to_jsonb(n);
      if jsonb_array_length(done) = jsonb_array_length(it.data->'steps') then stars := 1; why := (it.data->>'text') || 'srutinen';
        msg := 'fullførte ' || lower(it.data->>'text') || 'srutinen'; end if;
    end if;
    update public.items set data = data || jsonb_build_object('day', today, 'done', done, 'at', ms), updated_at = now() where family_id = l.family_id and id = iid;

  elsif act = 'chore' and kid_feat(f, 'oppgaver') then
    select * into it from public.items where family_id = l.family_id and id = iid and type = 'note' and data->>'kind' = 'chore' and data->>'who' in (m::text, 'alle');
    if it is null then raise exception 'not_found'; end if;
    done := case when it.data->>'day' = today then coalesce(it.data->'doneBy', '[]'::jsonb) else '[]'::jsonb end;
    if done @> to_jsonb(m::text) then return; end if;
    update public.items set data = data || jsonb_build_object('day', today, 'doneBy', done || to_jsonb(m::text), 'at', ms), updated_at = now() where family_id = l.family_id and id = iid;
    stars := greatest(0, least(5, coalesce((it.data->>'n')::int, 1))); why := it.data->>'text';
    msg := 'fikk ' || stars || case when stars = 1 then ' stjerne' else ' stjerner' end || ' for «' || (it.data->>'text') || '»';

  elsif act = 'todo' and kid_feat(f, 'oppgaver') then
    update public.items set data = data || jsonb_build_object('done', coalesce((arg->>'on')::boolean, true)), updated_at = now()
      where family_id = l.family_id and id = iid and type = 'todo' and not private and data->>'who' = m::text returning * into it;
    if it is null then raise exception 'not_found'; end if;
    if (it.data->>'done')::boolean then msg := 'fullførte «' || (it.data->>'text') || '»'; end if;

  elsif act = 'hw' and kid_feat(f, 'lekser') then
    update public.items set data = data || jsonb_build_object('done', coalesce((arg->>'on')::boolean, true), 'at', ms), updated_at = now()
      where family_id = l.family_id and id = iid and type = 'note' and data->>'kind' = 'homework' and data->>'who' = m::text returning * into it;
    if it is null then raise exception 'not_found'; end if;
    if (it.data->>'done')::boolean then msg := 'er ferdig med leksen «' || (it.data->>'text') || '»'; end if;

  elsif act = 'hwadd' and kid_feat(f, 'lekser') then
    txt := left(trim(coalesce(arg->>'text', '')), 80);
    if txt = '' or coalesce(arg->>'due', '') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'bad'; end if;
    if (select count(*) from public.items where family_id = l.family_id and type = 'note' and data->>'kind' = 'homework' and data->>'who' = m::text) >= 300 then raise exception 'too_many'; end if;
    insert into public.items (family_id, id, type, private, data) values (l.family_id, 'hw-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12), 'note', false,
      jsonb_build_object('type', 'note', 'kind', 'homework', 'text', txt, 'due', arg->>'due', 'subj', left(coalesce(arg->>'subj', ''), 30), 'who', m::text, 'done', false, 'by', m::text, 'byKid', true, 'at', ms));
    msg := 'la inn leksen «' || txt || '»';

  elsif act = 'screen' and kid_feat(f, 'skjerm') then
    n := coalesce((arg->>'min')::int, 0);
    if n not in (-15, 15, 30) then raise exception 'bad'; end if;
    select * into it from public.items where family_id = l.family_id and id = 'screen-' || m::text;
    if it is null then
      insert into public.items (family_id, id, type, private, data) values (l.family_id, 'screen-' || m::text, 'note', false,
        jsonb_build_object('type', 'note', 'kind', 'screen', 'text', 'Skjermtid', 'who', m::text, 'limit', 60, 'wlimit', 120, 'rules', '[]'::jsonb, 'log', jsonb_build_object(today, greatest(0, n)), 'at', ms));
    else
      update public.items set data = jsonb_set(data, '{log}', coalesce(data->'log', '{}'::jsonb) || jsonb_build_object(today, greatest(0, coalesce((data->'log'->>today)::int, 0) + n))) || jsonb_build_object('at', ms), updated_at = now()
        where family_id = l.family_id and id = it.id;
    end if;

  elsif act = 'wishadd' and kid_feat(f, 'onsker') then
    txt := left(trim(coalesce(arg->>'text', '')), 80);
    if txt = '' then raise exception 'bad'; end if;
    select * into it from public.items where family_id = l.family_id and id = 'wish-' || m::text;
    if it is null then
      insert into public.items (family_id, id, type, private, data) values (l.family_id, 'wish-' || m::text, 'note', false,
        jsonb_build_object('type', 'note', 'kind', 'wish', 'text', 'Ønskeliste', 'who', m::text, 'list', jsonb_build_array(jsonb_build_object('t', txt)), 'by', m::text, 'at', ms));
    else
      if jsonb_array_length(coalesce(it.data->'list', '[]'::jsonb)) >= 60 then raise exception 'too_many'; end if;
      update public.items set data = data || jsonb_build_object('list', coalesce(data->'list', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', txt)), 'at', ms), updated_at = now()
        where family_id = l.family_id and id = it.id;
    end if;
    msg := 'ønsker seg ' || txt;
  else
    raise exception 'not_allowed';
  end if;

  if stars > 0 then
    select * into w from public.items where family_id = l.family_id and id = 'wal-' || m::text;
    if w is null then
      insert into public.items (family_id, id, type, private, data) values (l.family_id, 'wal-' || m::text, 'note', false,
        jsonb_build_object('type', 'note', 'kind', 'wallet', 'text', 'Stjerner', 'who', m::text, 'rate', 5, 'log', jsonb_build_array(jsonb_build_object('t', left(why, 50), 'n', stars, 'at', ms)), 'by', m::text, 'at', ms));
    else
      lg := coalesce(w.data->'log', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', left(why, 50), 'n', stars, 'at', ms));
      if jsonb_array_length(lg) > 200 then lg := (select jsonb_agg(e order by o) from jsonb_array_elements(lg) with ordinality x(e, o) where o > jsonb_array_length(lg) - 200); end if;
      update public.items set data = data || jsonb_build_object('log', lg, 'at', ms), updated_at = now() where family_id = l.family_id and id = w.id;
    end if;
  end if;
  if msg is not null then
    insert into public.activity (family_id, by_member, text, at) values (l.family_id, m, left(msg, 200), ms);
  end if;
end $$;
revoke all on function public.kid_do(text, text, text, jsonb) from public;
grant execute on function public.kid_do(text, text, text, jsonb) to anon, authenticated;

-- Kjøreliste ------------------------------------------------------------------
-- En kjøreliste for en aktivitet som deles med andre familier via en hemmelig lenke (/kjoring.html?t=…).
-- slots: [{d: dato, t: klokke, dit: navn, hjem: navn}]
create table if not exists public.carpools (
  token      text primary key check (char_length(token) between 24 and 64),
  family_id  uuid not null references public.families(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 60),
  slots      jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.carpools enable row level security;
drop policy if exists cp_all on public.carpools;
create policy cp_all on public.carpools for all using (public.is_member(family_id)) with check (public.is_member(family_id));
grant select, insert, update, delete on public.carpools to authenticated;

create or replace function public.carpool_get(t text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('title', c.title, 'slots', c.slots) from public.carpools c where c.token = t;
$$;
revoke all on function public.carpool_get(text) from public;
grant execute on function public.carpool_get(text) to anon, authenticated;

-- Skriv deg på (eller av) én gang. Bare ledige plasser kan tas.
create or replace function public.carpool_take(t text, i int, role text, who text)
returns void language plpgsql security definer set search_path = public as $$
declare c record; cur text; nm text := left(trim(coalesce(who, '')), 30);
begin
  if role not in ('dit', 'hjem') then raise exception 'bad'; end if;
  select * into c from public.carpools where token = t for update;
  if c is null then raise exception 'bad_link'; end if;
  if i < 0 or i >= jsonb_array_length(c.slots) then raise exception 'bad'; end if;
  cur := coalesce(c.slots->i->>role, '');
  if nm <> '' and cur <> '' and cur <> nm then raise exception 'taken'; end if;
  update public.carpools set slots = jsonb_set(slots, array[i::text, role], to_jsonb(nm)) where token = t;
end $$;
revoke all on function public.carpool_take(text, int, text, text) from public;
grant execute on function public.carpool_take(text, int, text, text) to anon, authenticated;
-- To hjem for begge foreldre ------------------------------------------------
-- Den andre forelderen (via den delte lenken) kan be om bytte, svare på bytte, legge inn delte utgifter og gjøre opp.
-- Hver handling skrives også som en melding, så begge får varsel og alt står i samme samtale.

-- Det lenken viser: barnets avtaler, to hjem, delte utgifter, barnets info (uten pass) og de siste meldingene.
create or replace function public.child_plan(t text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('name', m.name, 'color', m.color,
    'items', coalesce((select json_agg(case when i.data->>'kind' = 'info' then (i.data - 'pass' - 'dates' - 'annet') else i.data end || jsonb_build_object('id', i.id)) from public.items i
      where i.family_id = l.family_id and not i.private
        and ((i.type = 'event' and i.data->>'who' = m.id::text and coalesce(i.data->>'busy','false') <> 'true')
          or (i.type = 'note' and i.data->>'kind' in ('homes','cexp') and i.data->>'who' = m.id::text)
          or (i.type = 'note' and i.id = 'info-' || m.id::text))), '[]'::json),
    'msgs', coalesce((select json_agg(x order by x.at) from (select c.id, c.by_name, c.by_link, c.text, c.at from public.child_msgs c
      where c.member_id = m.id order by c.at desc limit 60) x), '[]'::json))
  from public.child_links l join public.members m on m.id = l.member_id
  where l.token = t and l.family_id = m.family_id;
$$;

create or replace function public.child_homes(t text, who text, act text, arg jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare l record; h record; nm text; msg text; rid text; r jsonb; hn text; nid bigint; ms bigint := (extract(epoch from now())*1000)::bigint;
  f text; tt text; amt int; tot int := 0;
begin
  select * into l from public.child_links where token = t;
  if l is null then raise exception 'bad_link'; end if;
  if (select count(*) from public.child_msgs where member_id = l.member_id and by_link and at > now() - interval '1 hour') >= 30 then raise exception 'too_many'; end if;
  nm := left(coalesce(nullif(trim(who),''),'Den andre forelderen'),40);
  select * into h from public.items where family_id = l.family_id and type = 'note' and data->>'kind' = 'homes' and data->>'who' = l.member_id::text and not private limit 1 for update;

  if act = 'req' then
    if h is null then raise exception 'no_homes'; end if;
    f := arg->>'from'; tt := arg->>'to';
    if f !~ '^\d{4}-\d\d-\d\d$' or tt !~ '^\d{4}-\d\d-\d\d$' or tt < f or arg->>'at' not in ('a','b') then raise exception 'bad_arg'; end if;
    rid := substr(md5(random()::text || clock_timestamp()::text), 1, 10);
    hn := case when arg->>'at' = 'b' then h.data->>'b' else h.data->>'a' end;
    r := jsonb_build_object('id', rid, 'from', f, 'to', tt, 'at', arg->>'at', 'why', left(coalesce(arg->>'why',''),40), 'byName', nm, 'byLink', true, 'st', 'wait', 'ts', ms);
    update public.items set data = jsonb_set(data, '{req}', (select coalesce(jsonb_agg(e), '[]'::jsonb) from (select e from jsonb_array_elements(coalesce(data->'req','[]'::jsonb)) e offset greatest(jsonb_array_length(coalesce(data->'req','[]'::jsonb)) - 29, 0)) s) || jsonb_build_array(r)), updated_at = now()
      where family_id = l.family_id and id = h.id;
    msg := '🔁 Ber om bytte' || coalesce(nullif(': ' || (arg->>'why'), ': '), '') || ' ' || to_char(f::date, 'DD.MM') || case when tt <> f then '–' || to_char(tt::date, 'DD.MM') else '' end || ', hos ' || coalesce(hn,'') || '. Svar Ja eller Nei i appen.';

  elsif act = 'ans' then
    if h is null then raise exception 'no_homes'; end if;
    select e into r from jsonb_array_elements(coalesce(h.data->'req','[]'::jsonb)) e where e->>'id' = arg->>'id' and e->>'st' = 'wait' and coalesce((e->>'byLink')::boolean, false) = false;
    if r is null then raise exception 'not_found'; end if;
    update public.items set data = jsonb_set(data, '{req}', (select jsonb_agg(case when e->>'id' = r->>'id' then e || jsonb_build_object('st', case when (arg->>'yes')::boolean then 'yes' else 'no' end, 'ansBy', nm) else e end) from jsonb_array_elements(data->'req') e))
        || case when (arg->>'yes')::boolean then jsonb_build_object('ex', coalesce(data->'ex','[]'::jsonb) || jsonb_build_array(jsonb_build_object('from', r->>'from', 'to', r->>'to', 'at', r->>'at', 'why', coalesce(nullif(r->>'why',''),'Bytte')))) else '{}'::jsonb end,
      updated_at = now() where family_id = l.family_id and id = h.id;
    msg := case when (arg->>'yes')::boolean then '✅ Ja til bytte ' else '❌ Nei til bytte ' end || to_char((r->>'from')::date, 'DD.MM') || case when r->>'to' <> r->>'from' then '–' || to_char((r->>'to')::date, 'DD.MM') else '' end
      || case when coalesce(arg->>'note','') <> '' then ': ' || left(arg->>'note', 120) else '' end;

  elsif act = 'exp' then
    amt := (arg->>'amount')::int;
    if coalesce(trim(arg->>'text'),'') = '' or amt is null or amt <= 0 or amt > 1000000 or arg->>'paid' not in ('a','b') or (arg->>'date') !~ '^\d{4}-\d\d-\d\d$' then raise exception 'bad_arg'; end if;
    if coalesce(arg->>'img','') <> '' and (arg->>'img' !~ '^data:image/jpeg;base64,' or length(arg->>'img') > 300000) then raise exception 'bad_img'; end if;
    rid := 'lx-' || substr(md5(random()::text || clock_timestamp()::text), 1, 12);
    insert into public.items (family_id, id, type, private, data) values (l.family_id, rid, 'note', false, jsonb_build_object('type','note','kind','cexp','who', l.member_id::text,
      'text', left(trim(arg->>'text'),60), 'amount', amt, 'date', arg->>'date', 'paid', arg->>'paid', 'share', least(greatest(coalesce((arg->>'share')::int, 50), 0), 100),
      'img', nullif(arg->>'img',''), 'byName', nm, 'byLink', true, 'settled', false, 'at', ms));
    msg := '🧾 Ny utgift: ' || left(trim(arg->>'text'),60) || ', ' || amt || ' kr';

  elsif act = 'settle' then
    update public.items set data = data || jsonb_build_object('settled', true, 'settledAt', ms), updated_at = now()
      where family_id = l.family_id and type = 'note' and data->>'kind' = 'cexp' and data->>'who' = l.member_id::text and coalesce((data->>'settled')::boolean, false) = false;
    msg := '🤝 Utgiftene er gjort opp';

  else raise exception 'bad_act'; end if;

  insert into public.child_msgs (family_id, member_id, by_name, by_link, text) values (l.family_id, l.member_id, nm, true, left(msg, 500)) returning id into nid;
  return json_build_object('msg', nid);
end $$;
revoke all on function public.child_homes(text, text, text, jsonb) from public;
grant execute on function public.child_homes(text, text, text, jsonb) to anon, authenticated;
-- Turer og utflukter: del en tur med venner via lenke (/tur.html?t=...).
-- Vennen trenger ikke appen. De ser bare denne ene turen, kan svare om de blir med, legge til ting å oppleve,
-- fylle på og krysse av i turens handleliste og huskeliste, og chatte med dem som er med.
-- Lim inn i Supabase: SQL Editor -> New query -> Run. Kan kjøres flere ganger.
create table if not exists public.trip_links (
  token      text primary key check (char_length(token) between 24 and 64),
  family_id  uuid not null references public.families(id) on delete cascade,
  item_id    text not null,
  created_by uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (family_id, item_id)
);
alter table public.trip_links enable row level security;
drop policy if exists tl_all on public.trip_links;
-- Bare medlemmer av familien, og bare for turer de selv kan se (private turer: bare eieren).
create policy tl_all on public.trip_links for all
  using (public.is_member(family_id) and exists (select 1 from public.items i where i.family_id = trip_links.family_id and i.id = trip_links.item_id
    and (not i.private or i.owner_user = auth.uid())))
  with check (public.is_member(family_id) and exists (select 1 from public.items i where i.family_id = trip_links.family_id and i.id = trip_links.item_id
    and i.data->>'kind' = 'tur' and (not i.private or i.owner_user = auth.uid())));
grant select, insert, delete on public.trip_links to authenticated;

-- Chat på turen: familien (by_user) og venner via lenken (by_guest = tilfeldig id på vennens telefon).
create table if not exists public.trip_msgs (
  id         bigint generated always as identity primary key,
  family_id  uuid not null,
  item_id    text not null,
  by_name    text not null check (char_length(by_name) between 1 and 40),
  by_user    uuid references auth.users(id) on delete set null,
  by_guest   text check (by_guest ~ '^[a-f0-9]{32}$'),
  text       text not null check (char_length(text) between 1 and 500),
  notified   boolean not null default false,
  at         timestamptz not null default now(),
  foreign key (family_id, item_id) references public.items(family_id, id) on delete cascade
);
create index if not exists trip_msgs_item_idx on public.trip_msgs(family_id, item_id, at desc);
-- Venner familien har blokkert på en tur
create table if not exists public.trip_blocks (
  family_id  uuid not null,
  item_id    text not null,
  guest      text not null check (guest ~ '^[a-f0-9]{32}$'),
  name       text,
  at         timestamptz not null default now(),
  primary key (family_id, item_id, guest),
  foreign key (family_id, item_id) references public.items(family_id, id) on delete cascade
);
-- Rapporterte meldinger. Leses bare av SOGNI (Table Editor -> trip_reports).
create table if not exists public.trip_reports (
  id         bigint generated always as identity primary key,
  msg_id     bigint not null,
  family_id  uuid references public.families(id) on delete cascade,
  item_id    text,
  by_name    text,
  text       text,
  reporter   text not null,
  at         timestamptz not null default now(),
  unique (msg_id, reporter)
);
-- Varsler til venner som bruker lenken. Leses bare av serveren.
create table if not exists public.trip_subs (
  endpoint   text primary key check (char_length(endpoint) <= 1000),
  token      text not null references public.trip_links(token) on delete cascade,
  guest      text not null,
  sub        jsonb not null,
  at         timestamptz not null default now()
);
alter table public.trip_msgs enable row level security;
alter table public.trip_blocks enable row level security;
alter table public.trip_reports enable row level security;
alter table public.trip_subs enable row level security;
revoke all on public.trip_reports, public.trip_subs from anon, authenticated;
grant select, insert, update, delete on public.trip_msgs, public.trip_blocks, public.trip_reports, public.trip_subs to service_role;

-- Kan den som er logget inn se turen? (private turer: bare eieren)
create or replace function public.trip_mine(fid uuid, iid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_member(fid) and exists (select 1 from public.items i where i.family_id = fid and i.id = iid and i.data->>'kind' = 'tur' and (not i.private or i.owner_user = auth.uid()));
$$;
revoke all on function public.trip_mine(uuid, text) from public, anon;
grant execute on function public.trip_mine(uuid, text) to authenticated;
drop policy if exists tm_read on public.trip_msgs;
drop policy if exists tm_add  on public.trip_msgs;
drop policy if exists tm_del  on public.trip_msgs;
create policy tm_read on public.trip_msgs for select using (public.trip_mine(family_id, item_id));
create policy tm_add  on public.trip_msgs for insert with check (public.trip_mine(family_id, item_id) and by_user = auth.uid() and by_guest is null and not notified);
create policy tm_del  on public.trip_msgs for delete using (public.trip_mine(family_id, item_id) and (by_user = auth.uid() or by_guest is not null));
grant select, insert, delete on public.trip_msgs to authenticated;
drop policy if exists tb_all on public.trip_blocks;
create policy tb_all on public.trip_blocks for all using (public.trip_mine(family_id, item_id)) with check (public.trip_mine(family_id, item_id));
grant select, insert, delete on public.trip_blocks to authenticated;

-- Navnet hentes fra familien (ingen kan utgi seg for en annen i familien), og grove trusler og hatord stoppes.
create or replace function public.trip_msg_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.text := left(trim(new.text), 500);
  if new.by_user is not null then
    new.by_name := left(coalesce((select m.name from public.members m where m.family_id = new.family_id and m.user_id = new.by_user limit 1), new.by_name), 40);
  end if;
  if new.text ~* '\m(neger|negere|negre|nigger|niggers|nigga|pakkis|pakkiser|jævla (jøde|muslim|homo|soper)|drep deg( selv)?|ta livet av deg|heng deg selv|jeg skal (drepe|voldta) deg|kill yourself)\M' then raise exception 'bad_words'; end if;
  return new;
end $$;
revoke all on function public.trip_msg_check() from public, anon, authenticated;
drop trigger if exists trip_msg_check on public.trip_msgs;
create trigger trip_msg_check before insert on public.trip_msgs for each row execute function public.trip_msg_check();

create or replace function public.trip_blocked(fid uuid, iid text, g text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_blocks b where b.family_id = fid and b.item_id = iid and b.guest = g);
$$;
revoke all on function public.trip_blocked(uuid, text, text) from public, anon, authenticated;

-- Turens lister (handleliste = 'shop', huskeliste = 'pack') slik vennen ser dem: tekst, avkrysning og navnet på den som la det til.
create or replace function public.trip_list_view(fid uuid, l jsonb)
returns json language sql stable set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', e->>'id', 'text', e->>'text', 'done', coalesce((e->>'done')::boolean, false),
    'by', coalesce(e->>'byName', (select m.name from public.members m where m.family_id = fid and m.id::text = e->>'by'), ''),
    'guest', e ? 'byName') order by n), '[]'::json)
  from jsonb_array_elements(case when jsonb_typeof(l) = 'array' then l else '[]'::jsonb end) with ordinality x(e, n);
$$;
revoke all on function public.trip_list_view(uuid, jsonb) from public, anon, authenticated;

drop function if exists public.trip_view(text);
create or replace function public.trip_view(t text, g text default '')
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'text', i.data->>'text', 'url', i.data->>'url', 'place', i.data->>'place', 'when', i.data->>'when',
    'from', i.data->>'from', 'to', i.data->>'to', 'note', i.data->>'note', 'ideas', coalesce(i.data->'ideas', '[]'::jsonb),
    'guests', coalesce(i.data->'guests', '{}'::jsonb),
    'shop', public.trip_list_view(i.family_id, i.data->'shop'), 'pack', public.trip_list_view(i.family_id, i.data->'pack'),
    'msgs', (select coalesce(json_agg(json_build_object('id', x.id, 'name', x.by_name, 'text', x.text, 'at', x.at, 'guest', x.by_guest is not null,
               'mine', g <> '' and x.by_guest is not distinct from g) order by x.at, x.id), '[]'::json)
             from (select * from public.trip_msgs c where c.family_id = i.family_id and c.item_id = i.id order by c.at desc, c.id desc limit 100) x),
    'family', (select coalesce(json_agg(json_build_object('name', m.name, 'v', i.data->'going'->>(m.id::text))), '[]'::json)
               from public.members m where m.family_id = i.family_id and i.data->'going' ? (m.id::text)))
  from public.trip_links l join public.items i on i.family_id = l.family_id and i.id = l.item_id
  where l.token = t and not public.trip_blocked(l.family_id, l.item_id, g);
$$;
revoke all on function public.trip_view(text, text) from public;
grant execute on function public.trip_view(text, text) to anon, authenticated;

-- act: 'svar' (arg = 'ja'|'kanskje'|'nei'|'' for å fjerne), 'ide' (arg = tekst), url valgfri
drop function if exists public.trip_do(text, text, text, text, text);
create or replace function public.trip_do(t text, act text, who text, arg text, url text default '', g text default '')
returns void language plpgsql security definer set search_path = public as $$
declare l public.trip_links; d jsonb; nm text := left(trim(coalesce(who, '')), 30); a text := left(trim(coalesce(arg, '')), 80); u text := left(trim(coalesce(url, '')), 400);
begin
  select * into l from public.trip_links where token = t;
  if not found or public.trip_blocked(l.family_id, l.item_id, g) then raise exception 'not found'; end if;
  if nm = '' then raise exception 'name'; end if;
  select data into d from public.items where family_id = l.family_id and id = l.item_id for update;
  if d is null then raise exception 'not found'; end if;
  if act = 'svar' then
    if a = '' then d := jsonb_set(d, '{guests}', coalesce(d->'guests', '{}'::jsonb) - nm);
    elsif a in ('ja', 'kanskje', 'nei') then
      if jsonb_typeof(d->'guests') = 'object' and (select count(*) from jsonb_object_keys(d->'guests')) >= 30 and not (d->'guests' ? nm) then raise exception 'full'; end if;
      d := jsonb_set(d, '{guests}', coalesce(d->'guests', '{}'::jsonb) || jsonb_build_object(nm, a));
    else raise exception 'bad'; end if;
  elsif act = 'ide' then
    if a = '' then raise exception 'empty'; end if;
    if jsonb_array_length(coalesce(d->'ideas', '[]'::jsonb)) >= 60 then raise exception 'full'; end if;
    if u <> '' and u !~* '^https?://[^\s<>"]+$' then u := ''; end if;
    d := jsonb_set(d, '{ideas}', coalesce(d->'ideas', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('id', md5(random()::text || clock_timestamp()::text), 'text', a, 'url', u, 'done', false, 'byName', nm)));
  else raise exception 'bad'; end if;
  update public.items set data = d, updated_at = now() where family_id = l.family_id and id = l.item_id;
end $$;
revoke all on function public.trip_do(text, text, text, text, text, text) from public;
grant execute on function public.trip_do(text, text, text, text, text, text) to anon, authenticated;

-- Handleliste og huskeliste for turen. Én endring om gangen, så to som krysser av samtidig ikke overskriver hverandre.
-- act: 'add' (arg = tekst), 'done' (arg = '1'|'0'), 'del'. lst: 'shop'|'pack'. guest = navnet på vennen, mid = medlem i familien.
create or replace function public.trip_list_apply(d jsonb, act text, lst text, lid text, arg text, guest text, mid text)
returns jsonb language plpgsql set search_path = public as $$
declare l jsonb; a text := left(trim(coalesce(arg, '')), 80);
begin
  if lst is null or lst not in ('shop', 'pack') then raise exception 'bad'; end if;
  l := case when jsonb_typeof(d->lst) = 'array' then d->lst else '[]'::jsonb end;
  if act = 'add' then
    if a = '' then raise exception 'empty'; end if;
    if jsonb_array_length(l) >= 150 then raise exception 'full'; end if;
    l := l || jsonb_build_array(jsonb_build_object('id', md5(random()::text || clock_timestamp()::text), 'text', a, 'done', false)
      || case when guest is null then jsonb_build_object('by', mid) else jsonb_build_object('byName', guest) end);
  elsif act = 'done' then
    select coalesce(jsonb_agg(case when e->>'id' = lid then e || jsonb_build_object('done', a = '1') else e end order by n), '[]'::jsonb)
      into l from jsonb_array_elements(l) with ordinality x(e, n);
  elsif act = 'del' then
    -- Vennen kan bare fjerne det som er lagt til via lenken.
    select coalesce(jsonb_agg(e order by n), '[]'::jsonb) into l from jsonb_array_elements(l) with ordinality x(e, n)
      where not (e->>'id' is not distinct from lid and (guest is null or e ? 'byName'));
  else raise exception 'bad'; end if;
  return d || jsonb_build_object(lst, l);
end $$;
revoke all on function public.trip_list_apply(jsonb, text, text, text, text, text, text) from public, anon, authenticated;

-- Vennen, via lenken
create or replace function public.trip_list_do(t text, who text, act text, lst text, lid text default '', arg text default '', g text default '')
returns void language plpgsql security definer set search_path = public as $$
declare l public.trip_links; d jsonb; nm text := left(trim(coalesce(who, '')), 30);
begin
  select * into l from public.trip_links where token = t;
  if not found or public.trip_blocked(l.family_id, l.item_id, g) then raise exception 'not found'; end if;
  if nm = '' and act = 'add' then raise exception 'name'; end if;
  select data into d from public.items where family_id = l.family_id and id = l.item_id and data->>'kind' = 'tur' for update;
  if d is null then raise exception 'not found'; end if;
  update public.items set data = public.trip_list_apply(d, act, lst, lid, arg, nm, null), updated_at = now() where family_id = l.family_id and id = l.item_id;
end $$;
revoke all on function public.trip_list_do(text, text, text, text, text, text, text) from public;
grant execute on function public.trip_list_do(text, text, text, text, text, text, text) to anon, authenticated;

-- Familien, i appen (private turer: bare eieren)
create or replace function public.trip_list_mine(fid uuid, iid text, act text, lst text, lid text default '', arg text default '')
returns void language plpgsql security definer set search_path = public as $$
declare d jsonb; me text;
begin
  select m.id::text into me from public.members m where m.family_id = fid and m.user_id = auth.uid() limit 1;
  if me is null then raise exception 'not found'; end if;
  select data into d from public.items where family_id = fid and id = iid and data->>'kind' = 'tur' and (not private or owner_user = auth.uid()) for update;
  if d is null then raise exception 'not found'; end if;
  update public.items set data = public.trip_list_apply(d, act, lst, lid, arg, null, me), updated_at = now() where family_id = fid and id = iid;
end $$;
revoke all on function public.trip_list_mine(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.trip_list_mine(uuid, text, text, text, text, text) to authenticated;

-- Vennen skriver i chatten
create or replace function public.trip_post(t text, g text, who text, msg text)
returns bigint language plpgsql security definer set search_path = public as $$
declare l public.trip_links; nid bigint; nm text := left(trim(coalesce(who, '')), 30);
begin
  select * into l from public.trip_links where token = t;
  if not found or public.trip_blocked(l.family_id, l.item_id, g) then raise exception 'not found'; end if;
  if nm = '' then raise exception 'name'; end if;
  if coalesce(g, '') !~ '^[a-f0-9]{32}$' or trim(coalesce(msg, '')) = '' then raise exception 'bad'; end if;
  if (select count(*) from public.trip_msgs where family_id = l.family_id and item_id = l.item_id and by_guest is not null and at > now() - interval '1 hour') >= 120 then raise exception 'too_many'; end if;
  insert into public.trip_msgs (family_id, item_id, by_name, by_guest, text) values (l.family_id, l.item_id, nm, g, left(trim(msg), 500)) returning id into nid;
  return nid;
end $$;

-- Vennen sletter sin egen melding
create or replace function public.trip_unpost(t text, g text, mid bigint)
returns void language sql security definer set search_path = public as $$
  delete from public.trip_msgs m using public.trip_links l where l.token = t and m.id = mid and m.family_id = l.family_id and m.item_id = l.item_id and m.by_guest = g;
$$;

-- Rapporter en melding til SOGNI. Familien er logget inn, vennen bruker lenken.
create or replace function public.trip_report(mid bigint, t text default '', g text default '')
returns void language plpgsql security definer set search_path = public as $$
declare m public.trip_msgs;
begin
  select * into m from public.trip_msgs where id = mid;
  if not found then raise exception 'not found'; end if;
  if not coalesce(public.trip_mine(m.family_id, m.item_id), false)
     and not exists (select 1 from public.trip_links l where l.token = t and l.family_id = m.family_id and l.item_id = m.item_id) then raise exception 'not found'; end if;
  insert into public.trip_reports (msg_id, family_id, item_id, by_name, text, reporter)
    values (m.id, m.family_id, m.item_id, m.by_name, m.text, coalesce(auth.uid()::text, left(nullif(g, ''), 32), 'lenke')) on conflict do nothing;
end $$;

-- Slå varsler av og på for vennen
create or replace function public.trip_subscribe(t text, g text, s jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare l public.trip_links;
begin
  select * into l from public.trip_links where token = t;
  if not found or public.trip_blocked(l.family_id, l.item_id, g) then raise exception 'not found'; end if;
  if coalesce(g, '') !~ '^[a-f0-9]{32}$' or coalesce(s->>'endpoint', '') !~ '^https://' then raise exception 'bad'; end if;
  if (select count(*) from public.trip_subs where token = t) >= 40 then raise exception 'full'; end if;
  insert into public.trip_subs (endpoint, token, guest, sub) values (s->>'endpoint', t, g, s)
    on conflict (endpoint) do update set token = excluded.token, guest = excluded.guest, sub = excluded.sub, at = now();
end $$;
create or replace function public.trip_unsubscribe(t text, ep text)
returns void language sql security definer set search_path = public as $$
  delete from public.trip_subs where token = t and endpoint = ep;
$$;
revoke all on function public.trip_post(text, text, text, text), public.trip_unpost(text, text, bigint), public.trip_report(bigint, text, text),
  public.trip_subscribe(text, text, jsonb), public.trip_unsubscribe(text, text) from public;
grant execute on function public.trip_post(text, text, text, text), public.trip_unpost(text, text, bigint), public.trip_report(bigint, text, text),
  public.trip_subscribe(text, text, jsonb), public.trip_unsubscribe(text, text) to anon, authenticated;

-- Så nettsiden ser de nye funksjonene med en gang
notify pgrst, 'reload schema';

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
-- Utgifter på delte turer: hvem har betalt, kvittering (lite bilde), lik deling og oppgjør.
-- Pengene går rett mellom vennene i Vipps. SOGNI tar ikke imot og ser ikke betalingene.
-- Lim inn i Supabase: SQL Editor -> New query -> Run. Kan kjøres flere ganger. Krever turer.sql (allerede kjørt).
create table if not exists public.trip_exps (
  id         bigint generated always as identity primary key,
  family_id  uuid not null,
  item_id    text not null,
  kind       text not null check (kind in ('exp', 'pay')),      -- utgift eller oppgjør
  payer      text not null check (char_length(payer) <= 40),    -- 'm:<medlem-id>' eller 'g:<navn på venn>'
  payee      text check (char_length(payee) <= 40),             -- bare oppgjør: hvem som fikk pengene
  split      jsonb not null default '[]'::jsonb,                -- bare utgift: hvem den deles likt på
  amt        integer not null check (amt between 1 and 100000000), -- øre
  text       text not null default '' check (char_length(text) <= 60),
  img        text check (img is null or (char_length(img) <= 300000 and img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')),
  by_user    uuid references auth.users(id) on delete set null,
  by_guest   text check (by_guest ~ '^[a-f0-9]{32}$'),
  at         timestamptz not null default now(),
  foreign key (family_id, item_id) references public.items(family_id, id) on delete cascade
);
create index if not exists trip_exps_item_idx on public.trip_exps(family_id, item_id, id);
-- Vipps-nummer, valgfritt. Hver person legger inn sitt eget.
create table if not exists public.trip_phones (
  family_id  uuid not null,
  item_id    text not null,
  person     text not null check (char_length(person) <= 40),
  phone      text not null check (phone ~ '^[49][0-9]{7}$'),
  by_guest   text check (by_guest ~ '^[a-f0-9]{32}$'),
  at         timestamptz not null default now(),
  primary key (family_id, item_id, person),
  foreign key (family_id, item_id) references public.items(family_id, id) on delete cascade
);
alter table public.trip_exps enable row level security;
alter table public.trip_phones enable row level security;
-- Ingen leser eller skriver rett i tabellene, bare gjennom funksjonene under.
revoke all on public.trip_exps, public.trip_phones from anon, authenticated;
grant select, insert, update, delete on public.trip_exps, public.trip_phones to service_role;

create or replace function public.trip_money_json(fid uuid, iid text, g text)
returns json language sql stable set search_path = public as $$
  select json_build_object(
    'exps', (select coalesce(json_agg(json_build_object('id', e.id, 'kind', e.kind, 'payer', e.payer, 'to', e.payee, 'split', e.split, 'amt', e.amt, 'text', e.text,
               'img', e.img is not null, 'at', e.at, 'mine', g <> '' and e.by_guest is not distinct from g) order by e.id), '[]'::json)
             from public.trip_exps e where e.family_id = fid and e.item_id = iid),
    'phones', (select coalesce(json_object_agg(p.person, p.phone), '{}'::json) from public.trip_phones p where p.family_id = fid and p.item_id = iid),
    -- De som har svart på turen, og de som er med i en utgift
    'people', (select coalesce(json_agg(json_build_object('k', 'm:' || m.id, 'n', m.name, 'ja', i.data->'going'->>(m.id::text) = 'ja', 'adult', m.user_id is not null) order by m.name), '[]'::json)
               from public.members m, public.items i where m.family_id = fid and i.family_id = fid and i.id = iid
                 and (i.data->'going'->>(m.id::text) in ('ja', 'kanskje') or exists (select 1 from public.trip_exps e where e.family_id = fid and e.item_id = iid
                   and (e.payer = 'm:' || m.id or e.payee = 'm:' || m.id or e.split ? ('m:' || m.id))))));
$$;
revoke all on function public.trip_money_json(uuid, text, text) from public, anon, authenticated;

-- Er dette en person på turen? Medlem av familien, eller navnet på en venn.
create or replace function public.trip_person_ok(fid uuid, p text) returns boolean
language sql stable set search_path = public as $$
  select coalesce(p ~ '^g:.{1,30}$' or exists (select 1 from public.members m where m.family_id = fid and 'm:' || m.id = p), false);
$$;
revoke all on function public.trip_person_ok(uuid, text) from public, anon, authenticated;

-- Felles kontroll og lagring. Kalles bare av de to funksjonene under.
create or replace function public.trip_money_add(fid uuid, iid text, x jsonb, usr uuid, g text)
returns bigint language plpgsql set search_path = public as $$
declare nid bigint; k text := x->>'kind'; a integer; s jsonb := '[]'::jsonb; im text := nullif(x->>'img', ''); tx text := left(trim(coalesce(x->>'text', '')), 60);
begin
  if coalesce(x->>'amt', '') !~ '^[0-9]{1,9}$' then raise exception 'bad'; end if;
  a := (x->>'amt')::integer;
  perform 1 from public.items where family_id = fid and id = iid and data->>'kind' = 'tur' for update;
  if not found then raise exception 'not found'; end if;
  if a < 1 or a > 100000000 or not public.trip_person_ok(fid, x->>'payer') then raise exception 'bad'; end if;
  if (select count(*) from public.trip_exps where family_id = fid and item_id = iid) >= 300 then raise exception 'full'; end if;
  if k = 'exp' then
    if tx = '' or jsonb_typeof(x->'split') is distinct from 'array' then raise exception 'bad'; end if;
    select coalesce(jsonb_agg(distinct v), '[]'::jsonb) into s from jsonb_array_elements_text(x->'split') v;
    if jsonb_array_length(s) not between 1 and 40 or exists (select 1 from jsonb_array_elements_text(s) v where not public.trip_person_ok(fid, v)) then raise exception 'bad'; end if;
    if im is not null and (select count(*) from public.trip_exps where family_id = fid and item_id = iid and img is not null) >= 60 then raise exception 'full'; end if;
    insert into public.trip_exps (family_id, item_id, kind, payer, split, amt, text, img, by_user, by_guest)
      values (fid, iid, 'exp', x->>'payer', s, a, tx, im, usr, g) returning id into nid;
  elsif k = 'pay' then
    if not public.trip_person_ok(fid, x->>'to') or x->>'to' = x->>'payer' then raise exception 'bad'; end if;
    -- Trykker begge «betalt» samtidig, skal det bare telle én gang
    select id into nid from public.trip_exps where family_id = fid and item_id = iid and kind = 'pay' and payer = x->>'payer' and payee = x->>'to' and amt = a and at > now() - interval '2 minutes' limit 1;
    if nid is null then
      insert into public.trip_exps (family_id, item_id, kind, payer, payee, amt, by_user, by_guest) values (fid, iid, 'pay', x->>'payer', x->>'to', a, usr, g) returning id into nid;
    end if;
  else raise exception 'bad'; end if;
  return nid;
end $$;
revoke all on function public.trip_money_add(uuid, text, jsonb, uuid, text) from public, anon, authenticated;

-- Vennen, via lenken. act: 'view', 'add' (x = utgiften), 'del' (x.id), 'img' (x.id), 'phone' (x.phone, tom = fjern)
create or replace function public.trip_money(t text, g text, who text default '', act text default 'view', x jsonb default '{}'::jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare l public.trip_links; me text := 'g:' || left(trim(coalesce(who, '')), 30);
begin
  select * into l from public.trip_links where token = t;
  if not found or public.trip_blocked(l.family_id, l.item_id, g) then raise exception 'not found'; end if;
  if act = 'view' then return public.trip_money_json(l.family_id, l.item_id, coalesce(g, '')); end if;
  if act = 'img' then return to_json((select e.img from public.trip_exps e where e.id = (x->>'id')::bigint and e.family_id = l.family_id and e.item_id = l.item_id)); end if;
  if coalesce(g, '') !~ '^[a-f0-9]{32}$' then raise exception 'bad'; end if;
  if act = 'del' then
    delete from public.trip_exps e where e.id = (x->>'id')::bigint and e.family_id = l.family_id and e.item_id = l.item_id and e.by_guest = g;
    return null;
  end if;
  if me = 'g:' then raise exception 'name'; end if;
  if act = 'add' then
    -- Vennen legger bare inn det hen selv har betalt eller fått
    if x->>'payer' is distinct from me and not (x->>'kind' = 'pay' and x->>'to' is not distinct from me) then raise exception 'bad'; end if;
    if (select count(*) from public.trip_exps where family_id = l.family_id and item_id = l.item_id and by_guest is not null and at > now() - interval '1 hour') >= 40 then raise exception 'too_many'; end if;
    return to_json(public.trip_money_add(l.family_id, l.item_id, x, null, g));
  elsif act = 'phone' then
    -- Bare telefonen som la inn nummeret, kan endre det, så ingen kan bytte det ut for en annen
    if exists (select 1 from public.trip_phones p where p.family_id = l.family_id and p.item_id = l.item_id and p.person = me and p.by_guest is distinct from g) then raise exception 'taken'; end if;
    if coalesce(x->>'phone', '') = '' then delete from public.trip_phones p where p.family_id = l.family_id and p.item_id = l.item_id and p.person = me; return null; end if;
    if (select count(*) from public.trip_phones p where p.family_id = l.family_id and p.item_id = l.item_id) >= 60 then raise exception 'full'; end if;
    insert into public.trip_phones (family_id, item_id, person, phone, by_guest) values (l.family_id, l.item_id, me, x->>'phone', g)
      on conflict (family_id, item_id, person) do update set phone = excluded.phone, at = now() where trip_phones.by_guest = excluded.by_guest;
    return null;
  end if;
  raise exception 'bad';
end $$;
revoke all on function public.trip_money(text, text, text, text, jsonb) from public;
grant execute on function public.trip_money(text, text, text, text, jsonb) to anon, authenticated;

-- Familien, i appen (private turer: bare eieren)
create or replace function public.trip_money_mine(fid uuid, iid text, act text default 'view', x jsonb default '{}'::jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare me text;
begin
  if not coalesce(public.trip_mine(fid, iid), false) then raise exception 'not found'; end if;
  select 'm:' || m.id into me from public.members m where m.family_id = fid and m.user_id = auth.uid() limit 1;
  if act = 'view' then return public.trip_money_json(fid, iid, ''); end if;
  if act = 'img' then return to_json((select e.img from public.trip_exps e where e.id = (x->>'id')::bigint and e.family_id = fid and e.item_id = iid)); end if;
  if act = 'del' then delete from public.trip_exps e where e.id = (x->>'id')::bigint and e.family_id = fid and e.item_id = iid; return null; end if;
  if act = 'add' then return to_json(public.trip_money_add(fid, iid, x, auth.uid(), null)); end if;
  if act = 'phone' then
    -- Eget nummer, eller fjerne nummeret til en venn (for eksempel når vennen har fått ny telefon)
    if coalesce(x->>'phone', '') = '' then
      delete from public.trip_phones p where p.family_id = fid and p.item_id = iid and p.person = coalesce(x->>'person', me) and (p.person = me or p.person like 'g:%'); return null; end if;
    insert into public.trip_phones (family_id, item_id, person, phone) values (fid, iid, me, x->>'phone') on conflict (family_id, item_id, person) do update set phone = excluded.phone, at = now();
    return null;
  end if;
  raise exception 'bad';
end $$;
revoke all on function public.trip_money_mine(uuid, text, text, jsonb) from public, anon;
grant execute on function public.trip_money_mine(uuid, text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- ---------- Gratis familier (betalingsmur-unntak) ----------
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
