create extension if not exists fuzzystrmatch with schema extensions;
create extension if not exists unaccent with schema extensions;

create function public.bk_norm(t text) returns text language sql immutable set search_path = public, extensions as $$
  select regexp_replace(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, t)), '\s+(jr|sr|ii|iii|iv)\.?\s*$', ''), '[^a-z0-9]', '', 'g')
$$;

create table public.bk_athletes (
  name text primary key,
  norm text generated always as (public.bk_norm(name)) stored,
  tags text[] not null,
  fame int not null default 1
);
create index bk_athletes_norm on public.bk_athletes (norm);
create index bk_athletes_tags on public.bk_athletes using gin (tags);

create table public.bk_prompts (id text primary key, label text not null);

create table public.bk_rooms (
  code text primary key,
  host uuid not null,
  status text not null default 'lobby',
  turn int not null default 0,
  turn_no int not null default 0,
  deadline timestamptz,
  prompt text,
  used text[] not null default '{}',
  asked text[] not null default '{}',
  switch_seat int,
  log jsonb not null default '[]',
  winner uuid,
  created_at timestamptz not null default now()
);

create table public.bk_seats (
  code text not null references public.bk_rooms on delete cascade,
  player uuid not null references public.players on delete cascade,
  seat int not null,
  hearts int not null default 2,
  seen timestamptz not null default now(),
  primary key (code, player)
);

alter table public.bk_athletes enable row level security;
alter table public.bk_prompts enable row level security;
alter table public.bk_rooms enable row level security;
alter table public.bk_seats enable row level security;

create function public.bk_me(p_secret uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from players where secret = p_secret;
  if v is null then raise exception 'Pick a display name first.'; end if;
  return v;
end $$;

create function public.bk_note(p_code text, p_kind text, p_text text) returns void language sql security definer set search_path = public as $$
  update bk_rooms set log = (
    select coalesce(jsonb_agg(e order by i), '[]') from (
      select e, i from jsonb_array_elements(log || jsonb_build_array(jsonb_build_object('kind', p_kind, 'text', p_text))) with ordinality as x(e, i)
      order by i desc limit 6
    ) last
  ) where code = p_code
$$;

create function public.bk_new_prompt(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare v text; v_asked text[];
begin
  select asked into v_asked from bk_rooms where code = p_code;
  select id into v from bk_prompts where id <> all(v_asked) order by random() limit 1;
  if v is null then
    v_asked := '{}';
    select id into v from bk_prompts order by random() limit 1;
  end if;
  if v is null then raise exception 'The questions are still loading. Try again in a few minutes.'; end if;
  update bk_rooms set prompt = v, asked = v_asked || v where code = p_code;
end $$;

create function public.bk_advance(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r bk_rooms; n int; s int; alive int;
begin
  select * into r from bk_rooms where code = p_code;
  select count(*), count(*) filter (where hearts > 0) into n, alive from bk_seats where code = p_code;
  if alive <= 1 then
    update bk_rooms set status = 'over', winner = (select player from bk_seats where code = p_code and hearts > 0 limit 1) where code = p_code;
    return;
  end if;
  s := r.turn;
  for i in 1..n loop
    s := (s + 1) % n;
    if s = r.switch_seat then
      perform bk_new_prompt(p_code);
      r.switch_seat := null;
      update bk_rooms set switch_seat = null where code = p_code;
      perform bk_note(p_code, 'new', 'New question!');
    end if;
    exit when exists (select 1 from bk_seats where code = p_code and seat = s and hearts > 0);
  end loop;
  update bk_rooms set turn = s, turn_no = turn_no + 1, deadline = now() + interval '15 seconds' where code = p_code;
end $$;

create function public.bk_timeout(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r bk_rooms; v_player uuid; v_name text; v_example text;
begin
  select * into r from bk_rooms where code = p_code;
  if r.status <> 'playing' or now() <= r.deadline + interval '1 second' then return; end if;
  update bk_seats set hearts = greatest(hearts - 1, 0) where code = p_code and seat = r.turn returning player into v_player;
  select name into v_name from players where id = v_player;
  select name into v_example from (
    select name from bk_athletes where tags @> array[r.prompt] and norm <> all(r.used) order by fame desc limit 25
  ) top order by random() limit 1;
  perform bk_note(p_code, 'miss', coalesce(v_name, 'A player') || ' ran out of time and lost a heart.' || coalesce(' Could have said ' || v_example || '.', ''));
  update bk_rooms set switch_seat = coalesce(switch_seat, turn) where code = p_code;
  perform bk_advance(p_code);
end $$;

create function public.bk_host(p_secret uuid) returns text language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); v text;
begin
  delete from bk_rooms where created_at < now() - interval '12 hours';
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 24)::int, 1), '') into v from generate_series(1, 4);
    exit when not exists (select 1 from bk_rooms where code = v);
  end loop;
  insert into bk_rooms (code, host) values (v, me);
  insert into bk_seats (code, player, seat) values (v, me, 0);
  return v;
end $$;

create function public.bk_join(p_secret uuid, p_code text) returns text language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = upper(btrim(p_code)) for update;
  if r.code is null then raise exception 'No lobby has that code.'; end if;
  if exists (select 1 from bk_seats where code = r.code and player = me) then return r.code; end if;
  if r.status <> 'lobby' then raise exception 'That game has already started.'; end if;
  if (select count(*) from bk_seats where code = r.code) >= 6 then raise exception 'That lobby is full.'; end if;
  insert into bk_seats (code, player, seat) select r.code, me, coalesce(max(seat), -1) + 1 from bk_seats where code = r.code;
  return r.code;
end $$;

create function public.bk_leave(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms; mine int;
begin
  select * into r from bk_rooms where code = p_code for update;
  select seat into mine from bk_seats where code = p_code and player = me;
  if r.code is null or mine is null then return; end if;
  if r.status = 'playing' then
    update bk_seats set hearts = 0, seen = now() - interval '1 day' where code = p_code and player = me;
    perform bk_note(p_code, 'miss', (select name from players where id = me) || ' left the game.');
    if r.turn = mine then
      update bk_rooms set switch_seat = coalesce(switch_seat, mine) where code = p_code;
      perform bk_advance(p_code);
    elsif (select count(*) from bk_seats where code = p_code and hearts > 0) <= 1 then
      perform bk_advance(p_code);
    end if;
  else
    delete from bk_seats where code = p_code and player = me;
  end if;
  update bk_rooms set host = coalesce((select player from bk_seats where code = p_code and player <> me order by seen > now() - interval '1 minute' desc, seat limit 1), host)
    where code = p_code and host = me;
  delete from bk_rooms where code = p_code and not exists (select 1 from bk_seats where code = p_code);
end $$;

create function public.bk_start(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me then raise exception 'Only the leader can start.'; end if;
  if r.status <> 'lobby' then return; end if;
  if (select count(*) from bk_seats where code = p_code) < 2 then raise exception 'You need at least 2 players.'; end if;
  update bk_seats s set seat = o.n, hearts = 2
    from (select player, (row_number() over (order by seat))::int - 1 as n from bk_seats where code = p_code) o
    where s.code = p_code and s.player = o.player;
  update bk_rooms set status = 'playing', turn = 0, turn_no = turn_no + 1, used = '{}', switch_seat = null, winner = null, log = '[]',
    deadline = now() + interval '18 seconds' where code = p_code;
  perform bk_new_prompt(p_code);
end $$;

create function public.bk_again(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me or r.status <> 'over' then return; end if;
  delete from bk_seats where code = p_code and seen < now() - interval '45 seconds';
  update bk_seats set hearts = 2 where code = p_code;
  update bk_rooms set status = 'lobby', log = '[]', winner = null where code = p_code;
end $$;

create function public.bk_answer(p_secret uuid, p_code text, p_answer text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := bk_me(p_secret); r bk_rooms; x text; v_name text; v_norm text;
begin
  select * into r from bk_rooms where code = p_code for update;
  perform bk_timeout(p_code);
  select * into r from bk_rooms where code = p_code;
  if r.status is distinct from 'playing' or not exists (select 1 from bk_seats where code = p_code and player = me and seat = r.turn) then
    return jsonb_build_object('ok', false, 'reason', 'It is not your turn.');
  end if;
  x := bk_norm(left(p_answer, 60));
  select name, norm into v_name, v_norm from bk_athletes where norm = x and tags @> array[r.prompt] order by fame desc limit 1;
  if v_name is null and length(x) >= 8 then
    select name, norm into v_name, v_norm from bk_athletes
      where tags @> array[r.prompt] and abs(length(norm) - length(x)) <= 1 and extensions.levenshtein(norm, x) <= 1
      order by norm = any(r.used), fame desc limit 1;
  end if;
  if v_name is null then
    return jsonb_build_object('ok', false, 'reason', 'Not a match. Use first and last name.');
  end if;
  if v_norm = any(r.used) then
    return jsonb_build_object('ok', false, 'reason', v_name || ' was already said.');
  end if;
  update bk_rooms set used = used || v_norm where code = p_code;
  perform bk_note(p_code, 'ok', (select name from players where id = me) || ': ' || v_name);
  perform bk_advance(p_code);
  return jsonb_build_object('ok', true);
end $$;

create function public.bk_state(p_secret uuid, p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.code is null or not exists (select 1 from bk_seats where code = p_code and player = me) then return null; end if;
  update bk_seats set seen = now() where code = p_code and player = me;
  if r.status = 'lobby' then
    delete from bk_seats where code = p_code and seen < now() - interval '45 seconds';
  end if;
  if not exists (select 1 from bk_seats where code = p_code and player = r.host and seen > now() - interval '45 seconds') then
    update bk_rooms set host = me where code = p_code;
  end if;
  perform bk_timeout(p_code);
  select * into r from bk_rooms where code = p_code;
  return jsonb_build_object(
    'code', r.code,
    'status', r.status,
    'leader', r.host = me,
    'turnNo', r.turn_no,
    'left', greatest(0, extract(epoch from r.deadline - now())),
    'prompt', (select label from bk_prompts where id = r.prompt),
    'log', r.log,
    'winner', (select name from players where id = r.winner),
    'players', (select jsonb_agg(jsonb_build_object(
        'name', p.name, 'avatar', p.avatar, 'hearts', s.hearts, 'me', p.id = me, 'leader', p.id = r.host,
        'turn', r.status = 'playing' and s.seat = r.turn) order by s.seat)
      from bk_seats s join players p on p.id = s.player where s.code = p_code)
  );
end $$;

revoke execute on function public.bk_me(uuid), public.bk_note(text, text, text), public.bk_new_prompt(text), public.bk_advance(text), public.bk_timeout(text) from public, anon, authenticated;
grant execute on function public.bk_host(uuid), public.bk_join(uuid, text), public.bk_leave(uuid, text), public.bk_start(uuid, text), public.bk_again(uuid, text), public.bk_answer(uuid, text, text), public.bk_state(uuid, text) to anon;
grant select, insert, update, delete on public.bk_athletes, public.bk_prompts to service_role;
grant execute on function public.bk_norm(text) to service_role;
