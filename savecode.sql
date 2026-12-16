-- A save code is the player's private key. This looks up whose it is.
create function public.restore_account(p_secret uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', name, 'avatar', avatar) from players where secret = p_secret
$$;
grant execute on function public.restore_account(uuid) to anon;
