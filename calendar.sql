-- How many other players got fewer right than you on a day.
create function public.day_standing(p_secret uuid, p_date date, p_correct int) returns jsonb
language sql stable security definer set search_path = public as $$
  with scores as (
    select player_id, count(*) filter (where result = 'won') as correct from picks
    where game_date = p_date and player_id is distinct from (select id from players where secret = p_secret)
    group by player_id
  )
  select jsonb_build_object('others', count(*), 'beaten', count(*) filter (where correct < p_correct)) from scores
$$;
grant execute on function public.day_standing(uuid, date, int) to anon;
