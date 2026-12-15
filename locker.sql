-- Run once, after supabase.sql. Unlock rules must match ITEMS in avatar.js.
alter table public.players add column avatar jsonb not null default '{}';

create table public.items (id text primary key, stat text not null, goal int not null);
alter table public.items enable row level security;
insert into public.items values
  ('jersey-blue', 'correct', 1), ('jersey-red', 'days', 3), ('jersey-gold', 'best_day', 4), ('jersey-ice', 'streak', 7),
  ('jeans', 'correct', 3), ('track', 'days', 5), ('gold-pants', 'correct', 50),
  ('cap', 'correct', 5), ('hockey', 'correct', 10), ('football', 'streak', 3), ('gold-helmet', 'best_day', 5),
  ('sneakers', 'days', 2), ('skates', 'correct', 25),
  ('eyeblack', 'days', 4), ('stick', 'best_day', 3), ('trophy', 'correct', 100);

create function public.my_stats(p_secret uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select id, avatar from players where secret = p_secret),
  mine as (select * from picks where player_id = (select id from me)),
  runs as (
    select game_date - (row_number() over (order by game_date))::int as run
    from (select distinct game_date from mine) d
  )
  select jsonb_build_object(
    'avatar', avatar,
    'correct', (select count(*) from mine where result = 'won'),
    'best_day', coalesce((select max(n) from (select count(*) as n from mine where result = 'won' group by game_date) w), 0),
    'days', (select count(distinct game_date) from mine),
    'streak', coalesce((select max(n) from (select count(*) as n from runs group by run) r), 0)
  ) from me
$$;

create function public.set_avatar(p_secret uuid, p_avatar jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_stats jsonb := my_stats(p_secret);
  v_look jsonb := '{}';
  v_slot text;
begin
  if v_stats is null then raise exception 'Join the leaderboard first.'; end if;
  foreach v_slot in array array['body', 'jersey', 'pants', 'helmet', 'shoes', 'extra'] loop
    continue when p_avatar ->> v_slot is null;
    if exists (select 1 from items where id = p_avatar ->> v_slot and (v_stats ->> stat)::int < goal) then
      raise exception 'You have not unlocked that yet.';
    end if;
    v_look := v_look || jsonb_build_object(v_slot, left(p_avatar ->> v_slot, 20));
  end loop;
  update players set avatar = v_look where secret = p_secret;
end $$;

drop function public.leaderboard(date);
create function public.leaderboard(p_month date default null)
returns table (name text, correct int, best_streak int, current_streak int, avatar jsonb)
language sql stable security definer set search_path = public as $$
  with played as (
    select distinct player_id, game_date from picks
  ), runs as (
    select player_id, game_date,
      game_date - (row_number() over (partition by player_id order by game_date))::int as run
    from played
  ), inrange as (
    select player_id, run, count(*)::int as len from runs
    where p_month is null or date_trunc('month', game_date) = date_trunc('month', p_month)
    group by player_id, run
  ), best as (
    select player_id, max(len) as best_streak from inrange group by player_id
  ), live as (
    select player_id, count(*)::int as current_streak from runs
    group by player_id, run
    having max(game_date) >= (now() at time zone 'America/New_York')::date - 1
  ), wins as (
    select player_id, count(*)::int as correct from picks
    where result = 'won' and (p_month is null or date_trunc('month', game_date) = date_trunc('month', p_month))
    group by player_id
  )
  select p.name, coalesce(w.correct, 0), b.best_streak, coalesce(l.current_streak, 0), p.avatar
  from best b
  join players p on p.id = b.player_id
  left join wins w on w.player_id = p.id
  left join live l on l.player_id = p.id
  order by 2 desc, 3 desc, 1
  limit 100
$$;

grant execute on function public.my_stats, public.set_avatar, public.leaderboard to anon;
