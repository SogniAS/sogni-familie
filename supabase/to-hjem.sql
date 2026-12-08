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
