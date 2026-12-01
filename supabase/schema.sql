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
