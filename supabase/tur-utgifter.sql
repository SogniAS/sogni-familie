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
