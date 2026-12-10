create or replace function public.create_room(p_nickname text, p_max_players integer default 6)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  insert into public.rooms (code, host_id, max_players)
  values (upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5)), auth.uid(), p_max_players)
  returning * into v_room;
  insert into public.room_players (room_id, user_id, nickname)
  values (v_room.id, auth.uid(), trim(p_nickname));
  return jsonb_build_object('room_id', v_room.id, 'code', v_room.code);
end;
$$;
