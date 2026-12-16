alter table public.bk_seats add column said text, add column said_ok boolean, add column said_n int not null default 0;

create function public.bk_say(p_code text, p_player uuid, p_text text, p_ok boolean) returns void language sql security definer set search_path = public as $$
  update bk_seats set said = p_text, said_ok = p_ok, said_n = said_n + 1 where code = p_code and player = p_player
$$;
revoke execute on function public.bk_say(text, uuid, text, boolean) from public, anon, authenticated;

create or replace function public.bk_answer(p_secret uuid, p_code text, p_answer text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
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
    perform bk_say(p_code, me, btrim(left(p_answer, 40)), false);
    return jsonb_build_object('ok', false, 'reason', 'Not a match. Use first and last name.');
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
    select name from bk_athletes where tags @> array[r.prompt] and norm <> all(r.used) order by fame desc limit 25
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
      select name, norm from bk_athletes where tags @> array[r.prompt] and norm <> all(r.used) order by fame desc limit 60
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

create or replace function public.bk_start(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me then raise exception 'Only the leader can start.'; end if;
  if r.status <> 'lobby' then return; end if;
  if (select count(*) from bk_seats where code = p_code) < 2 then raise exception 'You need at least 2 players.'; end if;
  update bk_seats s set seat = o.n, hearts = 2, said = null, said_ok = null
    from (select player, (row_number() over (order by seat))::int - 1 as n from bk_seats where code = p_code) o
    where s.code = p_code and s.player = o.player;
  update bk_rooms set status = 'playing', turn = 0, turn_no = turn_no + 1, used = '{}', switch_seat = null, winner = null, log = '[]',
    deadline = now() + interval '18 seconds' where code = p_code;
  perform bk_new_prompt(p_code);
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
