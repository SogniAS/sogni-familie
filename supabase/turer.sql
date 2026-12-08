-- Turer og utflukter: del en tur med venner via lenke (/tur.html?t=...).
-- Vennen trenger ikke appen. De ser bare denne ene turen, kan svare om de blir med og legge til ting å oppleve.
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

create or replace function public.trip_view(t text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'text', i.data->>'text', 'url', i.data->>'url', 'place', i.data->>'place', 'when', i.data->>'when',
    'from', i.data->>'from', 'to', i.data->>'to', 'note', i.data->>'note', 'ideas', coalesce(i.data->'ideas', '[]'::jsonb),
    'guests', coalesce(i.data->'guests', '{}'::jsonb),
    'family', (select coalesce(json_agg(json_build_object('name', m.name, 'v', i.data->'going'->>(m.id::text))), '[]'::json)
               from public.members m where m.family_id = i.family_id and i.data->'going' ? (m.id::text)))
  from public.trip_links l join public.items i on i.family_id = l.family_id and i.id = l.item_id
  where l.token = t;
$$;
revoke all on function public.trip_view(text) from public;
grant execute on function public.trip_view(text) to anon, authenticated;

-- act: 'svar' (arg = 'ja'|'kanskje'|'nei'|'' for å fjerne), 'ide' (arg = tekst), url valgfri
create or replace function public.trip_do(t text, act text, who text, arg text, url text default '')
returns void language plpgsql security definer set search_path = public as $$
declare l public.trip_links; d jsonb; nm text := left(trim(coalesce(who, '')), 30); a text := left(trim(coalesce(arg, '')), 80); u text := left(trim(coalesce(url, '')), 400);
begin
  select * into l from public.trip_links where token = t;
  if not found then raise exception 'not found'; end if;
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
revoke all on function public.trip_do(text, text, text, text, text) from public;
grant execute on function public.trip_do(text, text, text, text, text) to anon, authenticated;
