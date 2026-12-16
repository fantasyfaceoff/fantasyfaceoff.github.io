-- A bot gets 2 or 3 answers right in a row at most, then it has to miss.
alter table public.bk_seats add column streak int not null default 0, add column streak_max int not null default 2 + floor(random() * 2)::int;

create or replace function public.bk_start(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me then raise exception 'Only the leader can start.'; end if;
  if r.status <> 'lobby' then return; end if;
  if (select count(*) from bk_seats where code = p_code) < 2 then raise exception 'You need at least 2 players.'; end if;
  update bk_seats s set seat = o.n, hearts = 2, said = null, said_ok = null, streak = 0, streak_max = 2 + floor(random() * 2)::int
    from (select player, (row_number() over (order by seat))::int - 1 as n from bk_seats where code = p_code) o
    where s.code = p_code and s.player = o.player;
  update bk_rooms set status = 'playing', turn = 0, turn_no = turn_no + 1, used = '{}', switch_seat = null, winner = null, log = '[]',
    deadline = now() + interval '18 seconds' where code = p_code;
  perform bk_new_prompt(p_code);
end $$;

create or replace function public.bk_bot_turn(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r bk_rooms; v_player uuid; v_bot text; v_name text; v_norm text; v_streak int; v_max int;
begin
  select * into r from bk_rooms where code = p_code;
  if r.status <> 'playing' then return; end if;
  select s.player, p.name, s.streak, s.streak_max into v_player, v_bot, v_streak, v_max from bk_seats s join players p on p.id = s.player where s.code = p_code and s.seat = r.turn and s.bot;
  if v_player is null then return; end if;
  if 15 - extract(epoch from r.deadline - now()) < 3 + r.turn_no % 4 then return; end if;
  if v_streak < v_max and random() >= least(0.45, 0.06 + 0.012 * cardinality(r.used)) then
    select name, norm into v_name, v_norm from (
      select name, norm from bk_athletes where tags @> array[r.prompt] and same is null and norm <> all(r.used) order by fame desc limit 60
    ) top order by random() limit 1;
  end if;
  if v_name is null then
    update bk_seats set hearts = greatest(hearts - 1, 0), streak = 0, streak_max = 2 + floor(random() * 2)::int where code = p_code and player = v_player;
    perform bk_say(p_code, v_player, 'No idea!', false);
    perform bk_note(p_code, 'miss', v_bot || ' blanked and lost a heart.');
    update bk_rooms set switch_seat = coalesce(switch_seat, turn) where code = p_code;
  else
    update bk_seats set streak = streak + 1 where code = p_code and player = v_player;
    update bk_rooms set used = used || v_norm where code = p_code;
    perform bk_say(p_code, v_player, v_name, true);
    perform bk_note(p_code, 'ok', v_bot || ': ' || v_name);
  end if;
  perform bk_advance(p_code);
end $$;
