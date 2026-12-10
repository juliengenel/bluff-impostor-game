create extension if not exists pgcrypto;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{5}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  max_players integer not null default 6 check (max_players between 3 and 6),
  created_at timestamptz not null default now()
);

create table public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 20),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, nickname)
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null unique references public.rooms(id) on delete cascade,
  total_rounds integer not null default 3 check (total_rounds between 1 and 10),
  current_round integer not null default 1,
  phase text not null default 'clue' check (phase in ('clue', 'voting', 'reveal', 'finished')),
  turn_user_id uuid references auth.users(id) on delete set null,
  turn_ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.game_assignments (
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  secret_word text,
  is_impostor boolean not null default false,
  primary key (game_id, user_id)
);

create table public.clues (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  round_number integer not null check (round_number > 0),
  user_id uuid not null references auth.users(id) on delete cascade,
  clue_text text not null check (char_length(clue_text) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (game_id, round_number, user_id)
);

create table public.votes (
  game_id uuid not null references public.games(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  target_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (game_id, voter_id),
  check (voter_id <> target_id)
);

create index room_players_user_idx on public.room_players (user_id, room_id);
create index clues_game_round_idx on public.clues (game_id, round_number);
create index votes_game_idx on public.votes (game_id);

create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.room_players
    where room_id = p_room_id and user_id = auth.uid()
  );
$$;

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.games enable row level security;
alter table public.game_assignments enable row level security;
alter table public.clues enable row level security;
alter table public.votes enable row level security;

create policy "room members can read rooms" on public.rooms for select using (public.is_room_member(id));
create policy "room members can read players" on public.room_players for select using (public.is_room_member(room_id));
create policy "room members can read games" on public.games for select using (public.is_room_member(room_id));
create policy "players can read their own assignment" on public.game_assignments for select using (user_id = auth.uid());
create policy "players can read clues during voting" on public.clues for select using (
  public.is_room_member((select room_id from public.games where id = game_id))
  and (select phase from public.games where id = game_id) in ('voting', 'reveal', 'finished')
);
create policy "players can read their own vote" on public.votes for select using (voter_id = auth.uid());
create policy "players can read revealed votes" on public.votes for select using (
  (select phase from public.games where id = game_id) in ('reveal', 'finished')
  and public.is_room_member((select room_id from public.games where id = game_id))
);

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
  values (upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 5)), auth.uid(), p_max_players)
  returning * into v_room;
  insert into public.room_players (room_id, user_id, nickname)
  values (v_room.id, auth.uid(), trim(p_nickname));
  return jsonb_build_object('room_id', v_room.id, 'code', v_room.code);
end;
$$;

create or replace function public.join_room(p_code text, p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_room from public.rooms where code = upper(trim(p_code)) and status = 'waiting' for update;
  if not found then raise exception 'Room not found or no longer accepting players'; end if;
  if (select count(*) from public.room_players where room_id = v_room.id) >= v_room.max_players then
    raise exception 'Room is full';
  end if;
  insert into public.room_players (room_id, user_id, nickname)
  values (v_room.id, auth.uid(), trim(p_nickname));
  return jsonb_build_object('room_id', v_room.id, 'code', v_room.code);
end;
$$;

create or replace function public.start_game(p_room_id uuid, p_secret_word text default 'Lantern')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games;
  v_impostor uuid;
  v_first_player uuid;
begin
  if not exists (select 1 from public.rooms where id = p_room_id and host_id = auth.uid() and status = 'waiting') then
    raise exception 'Only the room host can start a waiting room';
  end if;
  if (select count(*) from public.room_players where room_id = p_room_id) < 3 then raise exception 'At least 3 players are required'; end if;
  select user_id into v_impostor from public.room_players where room_id = p_room_id order by random() limit 1;
  select user_id into v_first_player from public.room_players where room_id = p_room_id order by joined_at limit 1;
  insert into public.games (room_id, turn_user_id, turn_ends_at) values (p_room_id, v_first_player, now() + interval '40 seconds') returning * into v_game;
  insert into public.game_assignments (game_id, user_id, secret_word, is_impostor)
  select v_game.id, user_id, case when user_id = v_impostor then null else p_secret_word end, user_id = v_impostor
  from public.room_players where room_id = p_room_id;
  update public.rooms set status = 'playing' where id = p_room_id;
  return v_game.id;
end;
$$;

create or replace function public.submit_clue(p_game_id uuid, p_clue text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games;
  v_room_id uuid;
  v_next_user uuid;
begin
  select * into v_game from public.games where id = p_game_id for update;
  if v_game.phase <> 'clue' or v_game.turn_user_id <> auth.uid() then raise exception 'It is not your turn'; end if;
  insert into public.clues (game_id, round_number, user_id, clue_text) values (p_game_id, v_game.current_round, auth.uid(), trim(p_clue));
  select room_id into v_room_id from public.games where id = p_game_id;
  select user_id into v_next_user from public.room_players where room_id = v_room_id and joined_at > (select joined_at from public.room_players where room_id = v_room_id and user_id = auth.uid()) order by joined_at limit 1;
  if v_next_user is not null then
    update public.games set turn_user_id = v_next_user, turn_ends_at = now() + interval '40 seconds' where id = p_game_id;
  elsif v_game.current_round < v_game.total_rounds then
    select user_id into v_next_user from public.room_players where room_id = v_room_id order by joined_at limit 1;
    update public.games set current_round = current_round + 1, turn_user_id = v_next_user, turn_ends_at = now() + interval '40 seconds' where id = p_game_id;
  else
    update public.games set phase = 'voting', turn_user_id = null, turn_ends_at = null where id = p_game_id;
  end if;
end;
$$;

create or replace function public.cast_vote(p_game_id uuid, p_target_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room_id uuid;
  v_player_count integer;
begin
  if not exists (select 1 from public.games where id = p_game_id and phase = 'voting') then raise exception 'Voting is not open'; end if;
  select room_id into v_room_id from public.games where id = p_game_id;
  if not public.is_room_member(v_room_id) then raise exception 'You are not in this room'; end if;
  insert into public.votes (game_id, voter_id, target_id) values (p_game_id, auth.uid(), p_target_id);
  select count(*) into v_player_count from public.room_players where room_id = v_room_id;
  if (select count(*) from public.votes where game_id = p_game_id) >= v_player_count then
    update public.games set phase = 'reveal' where id = p_game_id;
    update public.rooms set status = 'finished' where id = v_room_id;
  end if;
end;
$$;

grant execute on function public.create_room(text, integer) to anon, authenticated;
grant execute on function public.join_room(text, text) to anon, authenticated;
grant execute on function public.start_game(uuid, text) to anon, authenticated;
grant execute on function public.submit_clue(uuid, text) to anon, authenticated;
grant execute on function public.cast_vote(uuid, uuid) to anon, authenticated;
