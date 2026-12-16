alter table public.bk_athletes add column same text;
alter table public.bk_prompts add column level text not null default 'easy', add column kind text not null default 'number', add column made bigint not null default 0;
update public.bk_prompts set level = 'hard' where id ~ '^num:[0-9]+$' and split_part(id, ':', 2)::int > 35 and id <> 'num:44';
create index bk_prompts_level on public.bk_prompts (level, kind);
alter table public.bk_rooms add column level text not null default 'easy';
create table public.bk_seen (player uuid not null references public.players on delete cascade, prompt text not null, primary key (player, prompt));
alter table public.bk_seen enable row level security;

create or replace function public.bk_new_prompt(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r bk_rooms; v text;
begin
  select * into r from bk_rooms where code = p_code;
  with fresh as (
    select p.id, p.kind from bk_prompts p
    where p.level = r.level and p.id <> all(r.asked)
      and not exists (select 1 from bk_seen s join bk_seats t on t.player = s.player where t.code = p_code and not t.bot and s.prompt = p.id)
  ), one as (
    select kind from (select distinct kind from fresh) k order by random() limit 1
  )
  select id into v from fresh where kind = (select kind from one) order by random() limit 1;
  if v is null then
    select id into v from bk_prompts where level = r.level and id <> coalesce(r.prompt, '') order by random() limit 1;
  end if;
  if v is null then raise exception 'The questions are still loading. Try again in a few minutes.'; end if;
  update bk_rooms set prompt = v, asked = asked || v where code = p_code;
  insert into bk_seen (player, prompt) select player, v from bk_seats where code = p_code and not bot on conflict do nothing;
end $$;

create function public.bk_set_level(p_secret uuid, p_code text, p_level text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me or r.status <> 'lobby' or p_level not in ('easy', 'hard') then return; end if;
  update bk_rooms set level = p_level where code = p_code;
end $$;
grant execute on function public.bk_set_level(uuid, text, text) to anon;
create or replace function public.bk_answer(p_secret uuid, p_code text, p_answer text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := bk_me(p_secret); r bk_rooms; x text; v_name text; v_norm text; v_same text;
begin
  select * into r from bk_rooms where code = p_code for update;
  perform bk_timeout(p_code);
  select * into r from bk_rooms where code = p_code;
  if r.status is distinct from 'playing' or not exists (select 1 from bk_seats where code = p_code and player = me and seat = r.turn) then
    return jsonb_build_object('ok', false, 'reason', 'It is not your turn.');
  end if;
  x := bk_norm(left(p_answer, 60));
  select name, norm, same into v_name, v_norm, v_same from bk_athletes where norm = x and tags @> array[r.prompt] order by fame desc limit 1;
  if v_name is null and length(x) >= 8 then
    select name, norm, same into v_name, v_norm, v_same from bk_athletes
      where tags @> array[r.prompt] and abs(length(norm) - length(x)) <= 1 and extensions.levenshtein(norm, x) <= 1
      order by coalesce(same, norm) = any(r.used), fame desc limit 1;
  end if;
  if v_name is null then
    perform bk_say(p_code, me, btrim(left(p_answer, 40)), false);
    return jsonb_build_object('ok', false, 'reason', 'Not a match. Use first and last name.');
  end if;
  if v_same is not null then
    v_norm := v_same;
    select name into v_name from bk_athletes where norm = v_same and same is null and tags @> array[r.prompt] limit 1;
  end if;
  if v_norm = any(r.used) then
    perform bk_say(p_code, me, v_name, false);
    return jsonb_build_object('ok', false, 'reason', v_name || ' was already said.');
  end if;
  update bk_rooms set used = used || v_norm where code = p_code;
  perform bk_say(p_code, me, v_name, true);
  perform bk_note(p_code, 'ok', (select name from players where id = me) || ': ' || v_name);
  perform bk_advance(p_code);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.bk_timeout(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r bk_rooms; v_player uuid; v_name text; v_example text;
begin
  select * into r from bk_rooms where code = p_code;
  if r.status <> 'playing' or now() <= r.deadline + interval '1 second' then return; end if;
  update bk_seats set hearts = greatest(hearts - 1, 0) where code = p_code and seat = r.turn returning player into v_player;
  perform bk_say(p_code, v_player, 'Out of time', false);
  select name into v_name from players where id = v_player;
  select name into v_example from (
    select name from bk_athletes where tags @> array[r.prompt] and same is null and norm <> all(r.used) order by fame desc limit 25
  ) top order by random() limit 1;
  perform bk_note(p_code, 'miss', coalesce(v_name, 'A player') || ' ran out of time and lost a heart.' || coalesce(' Could have said ' || v_example || '.', ''));
  update bk_rooms set switch_seat = coalesce(switch_seat, turn) where code = p_code;
  perform bk_advance(p_code);
end $$;

create or replace function public.bk_bot_turn(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r bk_rooms; v_player uuid; v_bot text; v_name text; v_norm text;
begin
  select * into r from bk_rooms where code = p_code;
  if r.status <> 'playing' then return; end if;
  select s.player, p.name into v_player, v_bot from bk_seats s join players p on p.id = s.player where s.code = p_code and s.seat = r.turn and s.bot;
  if v_player is null then return; end if;
  if 15 - extract(epoch from r.deadline - now()) < 3 + r.turn_no % 4 then return; end if;
  if random() >= least(0.45, 0.06 + 0.012 * cardinality(r.used)) then
    select name, norm into v_name, v_norm from (
      select name, norm from bk_athletes where tags @> array[r.prompt] and same is null and norm <> all(r.used) order by fame desc limit 60
    ) top order by random() limit 1;
  end if;
  if v_name is null then
    update bk_seats set hearts = greatest(hearts - 1, 0) where code = p_code and player = v_player;
    perform bk_say(p_code, v_player, 'No idea!', false);
    perform bk_note(p_code, 'miss', v_bot || ' blanked and lost a heart.');
    update bk_rooms set switch_seat = coalesce(switch_seat, turn) where code = p_code;
  else
    update bk_rooms set used = used || v_norm where code = p_code;
    perform bk_say(p_code, v_player, v_name, true);
    perform bk_note(p_code, 'ok', v_bot || ': ' || v_name);
  end if;
  perform bk_advance(p_code);
end $$;

create or replace function public.bk_state(p_secret uuid, p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.code is null or not exists (select 1 from bk_seats where code = p_code and player = me) then return null; end if;
  update bk_seats set seen = now() where code = p_code and player = me;
  if r.status = 'lobby' then
    delete from bk_seats where code = p_code and not bot and seen < now() - interval '45 seconds';
  end if;
  if not exists (select 1 from bk_seats where code = p_code and player = r.host and seen > now() - interval '45 seconds') then
    update bk_rooms set host = me where code = p_code;
  end if;
  perform bk_bot_turn(p_code);
  perform bk_timeout(p_code);
  select * into r from bk_rooms where code = p_code;
  return jsonb_build_object(
    'code', r.code,
    'status', r.status,
    'level', r.level,
    'leader', r.host = me,
    'turnNo', r.turn_no,
    'left', greatest(0, extract(epoch from r.deadline - now())),
    'prompt', (select label from bk_prompts where id = r.prompt),
    'log', r.log,
    'winner', (select name from players where id = r.winner),
    'players', (select jsonb_agg(jsonb_build_object(
        'name', p.name, 'avatar', p.avatar, 'hearts', s.hearts, 'me', p.id = me, 'leader', p.id = r.host, 'bot', s.bot,
        'said', s.said, 'saidOk', s.said_ok, 'saidN', s.said_n,
        'turn', r.status = 'playing' and s.seat = r.turn) order by s.seat)
      from bk_seats s join players p on p.id = s.player where s.code = p_code)
  );
end $$;
