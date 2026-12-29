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
