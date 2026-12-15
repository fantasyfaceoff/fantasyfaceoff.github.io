insert into public.items values
  ('jersey-galaxy','correct',75), ('jersey-dragon','best_day',7), ('flame-pants','best_day',4),
  ('headphones','days',10), ('crown','correct',75), ('viking','streak',10),
  ('gold-kicks','correct',40), ('rocket','streak',14),
  ('football-ball','days',6), ('shades','days',7), ('foam','correct',8),
  ('sparkle','correct',15), ('flames','best_day',5), ('lightning','streak',5), ('orbit','correct',60), ('confetti','best_day',6),
  ('rink','correct',2), ('stadium','days',7), ('fireworks','correct',30), ('space','streak',14), ('vault','correct',150)
on conflict (id) do nothing;

create or replace function public.set_avatar(p_secret uuid, p_avatar jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_stats jsonb := my_stats(p_secret);
  v_look jsonb := '{}';
  v_slot text;
begin
  if v_stats is null then raise exception 'Join the leaderboard first.'; end if;
  foreach v_slot in array array['body','skin','hair','haircolor','jersey','pants','helmet','shoes','extra','aura','backdrop'] loop
    continue when p_avatar ->> v_slot is null;
    if exists (select 1 from items where id = p_avatar ->> v_slot and (v_stats ->> stat)::int < goal) then
      raise exception 'You have not unlocked that yet.';
    end if;
    v_look := v_look || jsonb_build_object(v_slot, left(p_avatar ->> v_slot, 20));
  end loop;
  update players set avatar = v_look where secret = p_secret;
end $$;
