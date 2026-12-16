create table public.bk_wins (
  id bigint generated always as identity primary key,
  player uuid not null references public.players on delete cascade,
  won_at timestamptz not null default now()
);
alter table public.bk_wins enable row level security;

create function public.bk_record_win() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into bk_wins (player) values (new.winner);
  return new;
end $$;
revoke execute on function public.bk_record_win() from public, anon, authenticated;

create trigger bk_win after update of status on public.bk_rooms
  for each row when (old.status = 'playing' and new.status = 'over' and new.winner is not null)
  execute function public.bk_record_win();

insert into public.bk_wins (player) select winner from public.bk_rooms where status = 'over' and winner is not null;

create function public.bk_leaders(p_month date default null)
returns table (name text, wins int, avatar jsonb)
language sql stable security definer set search_path = public as $$
  select p.name, count(*)::int, p.avatar
  from bk_wins w join players p on p.id = w.player
  where p_month is null or date_trunc('month', w.won_at at time zone 'America/New_York') = date_trunc('month', p_month)
  group by p.id
  order by 2 desc, 1
  limit 50
$$;
grant execute on function public.bk_leaders(date) to anon;
