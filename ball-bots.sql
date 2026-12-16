create table public.bk_bots (player uuid primary key references public.players on delete cascade);
alter table public.bk_bots enable row level security;
alter table public.bk_seats add column bot boolean not null default false;

with made as (
  insert into public.players (secret, name, avatar)
  select gen_random_uuid(), v.name, v.avatar::jsonb from (values
    ('CPU Rex', '{"skin":"tone3","hair":"buzz","haircolor":"black"}'),
    ('CPU Nova', '{"skin":"tone1","hair":"ponytail","haircolor":"blonde"}'),
    ('CPU Dash', '{"skin":"tone5","hair":"curly","haircolor":"black"}'),
    ('CPU Blitz', '{"skin":"tone2","hair":"swoop","haircolor":"ginger"}'),
    ('CPU Ace', '{"skin":"tone4","hair":"long","haircolor":"platinum"}')
  ) v(name, avatar)
  returning id
)
insert into public.bk_bots (player) select id from made;

create function public.bk_add_bot(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me then raise exception 'Only the leader can add bots.'; end if;
  if r.status <> 'lobby' then return; end if;
  if (select count(*) from bk_seats where code = p_code) >= 6 then raise exception 'That lobby is full.'; end if;
  insert into bk_seats (code, player, seat, bot)
    select p_code, b.player, (select coalesce(max(seat), -1) + 1 from bk_seats where code = p_code), true
    from bk_bots b where b.player not in (select player from bk_seats where code = p_code)
    order by random() limit 1;
end $$;

create function public.bk_remove_bot(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me or r.status <> 'lobby' then return; end if;
  delete from bk_seats where code = p_code and player = (select player from bk_seats where code = p_code and bot order by seat desc limit 1);
end $$;

create function public.bk_bot_turn(p_code text) returns void language plpgsql security definer set search_path = public as $$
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
    perform bk_note(p_code, 'miss', v_bot || ' blanked and lost a heart.');
    update bk_rooms set switch_seat = coalesce(switch_seat, turn) where code = p_code;
  else
    update bk_rooms set used = used || v_norm where code = p_code;
    perform bk_note(p_code, 'ok', v_bot || ': ' || v_name);
  end if;
  perform bk_advance(p_code);
end $$;

create or replace function public.bk_record_win() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from bk_seats where code = new.code and bot) then
    insert into bk_wins (player) values (new.winner);
  end if;
  return new;
end $$;

create or replace function public.bk_leave(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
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
  update bk_rooms set host = coalesce((select player from bk_seats where code = p_code and player <> me and not bot order by seen > now() - interval '1 minute' desc, seat limit 1), host)
    where code = p_code and host = me;
  delete from bk_rooms where code = p_code and not exists (select 1 from bk_seats where code = p_code and not bot);
end $$;

create or replace function public.bk_again(p_secret uuid, p_code text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := bk_me(p_secret); r bk_rooms;
begin
  select * into r from bk_rooms where code = p_code for update;
  if r.host is distinct from me or r.status <> 'over' then return; end if;
  delete from bk_seats where code = p_code and not bot and seen < now() - interval '45 seconds';
  update bk_seats set hearts = 2 where code = p_code;
  update bk_rooms set status = 'lobby', log = '[]', winner = null where code = p_code;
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
        'turn', r.status = 'playing' and s.seat = r.turn) order by s.seat)
      from bk_seats s join players p on p.id = s.player where s.code = p_code)
  );
end $$;

revoke execute on function public.bk_bot_turn(text) from public, anon, authenticated;
grant execute on function public.bk_add_bot(uuid, text), public.bk_remove_bot(uuid, text) to anon;
