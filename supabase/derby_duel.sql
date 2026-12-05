-- ראש בראש ב-Derby Day (/derby-day/?c=CODE): a 1-on-1 duel, best of 3, taken in turns.
-- Every round both play the whole game, one after the other, while the other watches live (dd_live: small chunks of
-- what is on the screen, ~8 frames a second). Each round's game uses the room's seed, so both get the same start.
-- The higher score takes the round; 2 rounds take the duel (a round can be drawn: then 3 rounds, and the totals decide a tie).
-- The starter swaps every round.
-- Like duel.sql: one row per room, nobody touches the table directly, each player proves who they are with their token.
-- Run once in the Supabase SQL editor.

create table if not exists public.derby_duel_rooms (
  code         text primary key,
  created_at   timestamptz not null default now(),
  host_name    text not null,
  guest_name   text,
  host_token   uuid not null default gen_random_uuid(),
  guest_token  uuid,
  host_player  uuid,
  guest_player uuid,
  joined_at    timestamptz,
  seed         integer not null,
  round        integer not null default 1,              -- 1 for the first duel, +1 for every "עוד משחק"
  state        text not null default 'waiting' check (state in ('waiting', 'playing', 'done')),
  first        text not null default 'host' check (first in ('host', 'guest')),   -- who starts round 1
  turn         integer not null default 0,              -- 0..5: round turn / 2, and within it the starter (even) or the other (odd)
  turn_at      timestamptz,                             -- when the current turn starts (a short countdown after the last one)
  host_res     jsonb not null default '[]'::jsonb,      -- per round: {s: score, d: escaped, t: seconds, m: metres, k: missions done}
  guest_res    jsonb not null default '[]'::jsonb,
  live         jsonb not null default '[]'::jsonb,      -- the playing player's last chunks: [{s: seq, f: [frames]}]
  host_seen    timestamptz not null default now(),
  guest_seen   timestamptz,
  host_wins    integer not null default 0,
  guest_wins   integer not null default 0,
  draws        integer not null default 0,
  host_again   boolean not null default false,
  guest_again  boolean not null default false,
  forfeit      text,                                    -- 'host' or 'guest': who left, when the other took a technical win
  nudge        integer not null default 0               -- "תזרז אותו": counted up by the watcher
);
alter table public.derby_duel_rooms enable row level security;
revoke all on public.derby_duel_rooms from anon, authenticated;
create index if not exists derby_duel_rooms_created on public.derby_duel_rooms (created_at desc);
create index if not exists derby_duel_rooms_host_player on public.derby_duel_rooms (host_player, created_at desc);

-- whose turn it is: in round g the starter is `first` for even g and the other for odd g
create or replace function public.dd_active(r public.derby_duel_rooms)
returns text language sql immutable as $$
  select case when ((r.turn / 2) % 2 = 0) = (r.turn % 2 = 0) then r.first
              else case when r.first = 'host' then 'guest' else 'host' end end;
$$;

-- rounds won so far: [host, guest], counting only rounds both have played
create or replace function public.dd_rounds(r public.derby_duel_rooms)
returns int[] language sql immutable as $$
  select array[
    coalesce(sum(case when (r.host_res->i->>'s')::int > (r.guest_res->i->>'s')::int then 1 else 0 end), 0)::int,
    coalesce(sum(case when (r.guest_res->i->>'s')::int > (r.host_res->i->>'s')::int then 1 else 0 end), 0)::int]
  from generate_series(0, least(jsonb_array_length(r.host_res), jsonb_array_length(r.guest_res)) - 1) i;
$$;

-- what both players see (no tokens)
create or replace function public.dd_view(r public.derby_duel_rooms)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'code', r.code, 'state', r.state, 'round', r.round, 'seed', r.seed, 'first', r.first, 'turn', r.turn,
    'active', case when r.state = 'playing' then public.dd_active(r) else null end,
    'host', r.host_name, 'guest', r.guest_name, 'host_res', r.host_res, 'guest_res', r.guest_res, 'live', r.live,
    'host_rounds', (public.dd_rounds(r))[1], 'guest_rounds', (public.dd_rounds(r))[2],
    'host_wins', r.host_wins, 'guest_wins', r.guest_wins, 'draws', r.draws,
    'host_again', r.host_again, 'guest_again', r.guest_again, 'forfeit', r.forfeit, 'nudge', r.nudge,
    'host_idle', extract(epoch from now() - r.host_seen)::int,
    'guest_idle', case when r.guest_seen is null then null else extract(epoch from now() - r.guest_seen)::int end,
    'turn_in_ms', case when r.turn_at is null then null else (extract(epoch from r.turn_at - now()) * 1000)::int end,
    'expired', r.state = 'waiting' and r.created_at < now() - interval '30 minutes');
$$;

create or replace function public.dd_create(p_name text, p_player uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
declare c text; i int; r public.derby_duel_rooms;
declare n text := left(nullif(btrim(p_name), ''), 20);
begin
  if n is null then raise exception 'name' using errcode = '22023'; end if;
  if p_player is not null and (select count(*) from derby_duel_rooms where host_player = p_player and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'slow down' using errcode = '22023';
  end if;
  delete from derby_duel_rooms where created_at < now() - interval '2 days';
  for attempt in 1..20 loop
    c := '';
    for i in 1..4 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    begin
      insert into derby_duel_rooms (code, host_name, host_player, seed) values (c, n, p_player, floor(random() * 2000000000)::int)
      returning * into r;
      return public.dd_view(r) || jsonb_build_object('token', r.host_token, 'role', 'host');
    exception when unique_violation then
      delete from derby_duel_rooms where code = c and created_at < now() - interval '1 day';
    end;
  end loop;
  raise exception 'busy' using errcode = '22023';
end;
$$;

-- the friend joins: a coin toss picks who starts, and the first turn starts in 6 seconds
create or replace function public.dd_join(p_code text, p_name text, p_player uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.derby_duel_rooms;
declare n text := left(nullif(btrim(p_name), ''), 20);
begin
  if n is null then raise exception 'name' using errcode = '22023'; end if;
  select * into r from derby_duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if r.guest_token is not null then raise exception 'full' using errcode = '22023'; end if;
  if r.created_at < now() - interval '30 minutes' then raise exception 'expired' using errcode = '22023'; end if;
  update derby_duel_rooms set guest_name = n, guest_player = p_player, guest_token = gen_random_uuid(), joined_at = now(), guest_seen = now(),
         state = 'playing', first = case when random() < 0.5 then 'host' else 'guest' end, turn = 0, turn_at = now() + interval '6 seconds'
  where code = r.code returning * into r;
  return public.dd_view(r) || jsonb_build_object('token', r.guest_token, 'role', 'guest');
end;
$$;

-- poll: anyone with the code may look; a player passing their token also marks themselves as still here
create or replace function public.dd_state(p_code text, p_token uuid default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.derby_duel_rooms;
begin
  if p_token is not null then
    update derby_duel_rooms set host_seen = case when host_token = p_token then now() else host_seen end,
                                guest_seen = case when guest_token = p_token then now() else guest_seen end
    where code = upper(btrim(p_code)) and (host_token = p_token or guest_token = p_token);
  end if;
  select * into r from derby_duel_rooms where code = upper(btrim(p_code));
  if not found then return null; end if;
  return public.dd_view(r);
end;
$$;

-- the playing player's screen, a chunk at a time (only the player whose turn it is; the last 10 chunks are kept)
create or replace function public.dd_live(p_code text, p_token uuid, p_turn integer, p_seq integer, p_frames jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
declare r public.derby_duel_rooms; who text;
begin
  if p_frames is null or jsonb_typeof(p_frames) <> 'array' or length(p_frames::text) > 16000 then return; end if;
  select * into r from derby_duel_rooms where code = upper(btrim(p_code)) for update;
  if not found or r.state <> 'playing' or r.turn <> p_turn then return; end if;
  who := case when p_token = r.host_token then 'host' when p_token = r.guest_token then 'guest' else null end;
  if who is null or who <> public.dd_active(r) then return; end if;
  update derby_duel_rooms set
    live = (select coalesce(jsonb_agg(x order by (x->>'s')::int), '[]'::jsonb)
            from (select x from jsonb_array_elements(r.live || jsonb_build_array(jsonb_build_object('s', p_seq, 'f', p_frames))) x
                  order by (x->>'s')::int desc limit 10) q),
    host_seen = case when who = 'host' then now() else host_seen end,
    guest_seen = case when who = 'guest' then now() else guest_seen end
  where code = r.code;
end;
$$;

-- the end of a turn: the player whose turn it is reports their game; the next turn starts in 7 seconds.
-- After each round: 2 round wins end the duel; after 3 rounds it ends anyway (rounds won, then total points)
drop function if exists public.dd_finish(text, uuid, integer, integer, boolean, integer, integer);
create or replace function public.dd_finish(p_code text, p_token uuid, p_turn integer, p_score integer, p_done boolean, p_time integer, p_dist integer, p_missions integer)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.derby_duel_rooms; who text; res jsonb; hs int; gs int; w int[]; hw boolean; gw boolean;
begin
  select * into r from derby_duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  who := case when p_token = r.host_token then 'host' when p_token = r.guest_token then 'guest' else null end;
  if who is null then raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'playing' or r.turn <> p_turn or who <> public.dd_active(r) then return public.dd_view(r); end if;
  res := jsonb_build_object('s', greatest(0, least(coalesce(p_score, 0), 20000)), 'd', coalesce(p_done, false),
                            't', greatest(0, least(coalesce(p_time, 0), 3600)), 'm', greatest(0, least(coalesce(p_dist, 0), 20000)),
                            'k', greatest(0, least(coalesce(p_missions, 0), 6)));
  if who = 'host' then update derby_duel_rooms set host_res = host_res || jsonb_build_array(res), host_seen = now() where code = r.code returning * into r;
  else update derby_duel_rooms set guest_res = guest_res || jsonb_build_array(res), guest_seen = now() where code = r.code returning * into r; end if;
  w := public.dd_rounds(r);
  if r.turn % 2 = 1 and (w[1] >= 2 or w[2] >= 2 or r.turn >= 5) then
    select coalesce(sum((x->>'s')::int), 0) into hs from jsonb_array_elements(r.host_res) x;
    select coalesce(sum((x->>'s')::int), 0) into gs from jsonb_array_elements(r.guest_res) x;
    hw := w[1] > w[2] or (w[1] = w[2] and hs > gs);
    gw := w[2] > w[1] or (w[1] = w[2] and gs > hs);
    update derby_duel_rooms set state = 'done', live = '[]'::jsonb, turn_at = null,
           host_wins = host_wins + hw::int, guest_wins = guest_wins + gw::int, draws = draws + (not hw and not gw)::int
    where code = r.code returning * into r;
  else
    update derby_duel_rooms set turn = turn + 1, live = '[]'::jsonb, turn_at = now() + interval '7 seconds'
    where code = r.code returning * into r;
  end if;
  return public.dd_view(r);
end;
$$;

-- "תזרז אותו": the watcher pokes the player
create or replace function public.dd_nudge(p_code text, p_token uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  update derby_duel_rooms set nudge = nudge + 1
  where code = upper(btrim(p_code)) and state = 'playing' and (host_token = p_token or guest_token = p_token);
end;
$$;

-- technical win: the friend's page has not been heard from for 60 seconds in the middle of a duel
create or replace function public.dd_forfeit(p_code text, p_token uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.derby_duel_rooms; host boolean;
begin
  select * into r from derby_duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if p_token = r.host_token then host := true; elsif p_token = r.guest_token then host := false;
  else raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'playing' then return public.dd_view(r); end if;
  if (host and r.guest_seen > now() - interval '60 seconds') or (not host and r.host_seen > now() - interval '60 seconds') then
    return public.dd_view(r);
  end if;
  update derby_duel_rooms set state = 'done', live = '[]'::jsonb, turn_at = null, forfeit = case when host then 'guest' else 'host' end,
         host_wins = host_wins + host::int, guest_wins = guest_wins + (not host)::int
  where code = r.code returning * into r;
  return public.dd_view(r);
end;
$$;

-- "עוד משחק": when both asked, a new duel with new mini-games; whoever went second last time starts
create or replace function public.dd_again(p_code text, p_token uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.derby_duel_rooms;
begin
  select * into r from derby_duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if p_token is distinct from r.host_token and p_token is distinct from r.guest_token then raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'done' then return public.dd_view(r); end if;
  update derby_duel_rooms set host_again = host_again or p_token = host_token, guest_again = guest_again or p_token = guest_token
  where code = r.code returning * into r;
  if r.host_again and r.guest_again then
    update derby_duel_rooms set round = round + 1, seed = floor(random() * 2000000000)::int, state = 'playing',
           first = case when first = 'host' then 'guest' else 'host' end, turn = 0, turn_at = now() + interval '6 seconds',
           host_res = '[]'::jsonb, guest_res = '[]'::jsonb, live = '[]'::jsonb, forfeit = null, host_again = false, guest_again = false
    where code = r.code returning * into r;
  end if;
  return public.dd_view(r);
end;
$$;

revoke all on function public.dd_active(public.derby_duel_rooms) from public;
revoke all on function public.dd_view(public.derby_duel_rooms) from public;
revoke all on function public.dd_create(text, uuid) from public;
revoke all on function public.dd_join(text, text, uuid) from public;
revoke all on function public.dd_state(text, uuid) from public;
revoke all on function public.dd_live(text, uuid, integer, integer, jsonb) from public;
revoke all on function public.dd_rounds(public.derby_duel_rooms) from public;
revoke all on function public.dd_finish(text, uuid, integer, integer, boolean, integer, integer, integer) from public;
revoke all on function public.dd_nudge(text, uuid) from public;
revoke all on function public.dd_forfeit(text, uuid) from public;
revoke all on function public.dd_again(text, uuid) from public;
grant execute on function public.dd_create(text, uuid) to anon, authenticated;
grant execute on function public.dd_join(text, text, uuid) to anon, authenticated;
grant execute on function public.dd_state(text, uuid) to anon, authenticated;
grant execute on function public.dd_live(text, uuid, integer, integer, jsonb) to anon, authenticated;
grant execute on function public.dd_finish(text, uuid, integer, integer, boolean, integer, integer, integer) to anon, authenticated;
grant execute on function public.dd_nudge(text, uuid) to anon, authenticated;
grant execute on function public.dd_forfeit(text, uuid) to anon, authenticated;
grant execute on function public.dd_again(text, uuid) to anon, authenticated;
