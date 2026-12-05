-- ראש בראש ("שחק מול חבר"): live 1-on-1 duels in גלגל המזל נאחס (/wheel/?c=CODE, 3 stages)
-- and in אחרייך הפועל (/?c=CODE, 10 stages, the same stages for both; they meet after stages 2, 5 and 7).
-- Same categories, different names for each player; each spins their own wheel and sees the friend's board live
-- (duel_live, a small snapshot after every move). After every stage each reports their running total. More points wins.
-- One row per room. Nobody reads or writes the table directly: the page goes through the functions
-- below, and each player proves who they are with the random token they got when creating or joining.

create table if not exists public.duel_rooms (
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
  round        integer not null default 1,
  state        text not null default 'waiting' check (state in ('waiting', 'playing', 'done')),
  starts_at    timestamptz,
  host_q       integer not null default 0,
  guest_q      integer not null default 0,
  host_score   integer not null default 0,
  guest_score  integer not null default 0,
  host_seen    timestamptz not null default now(),
  guest_seen   timestamptz,
  host_wins    integer not null default 0,
  guest_wins   integer not null default 0,
  draws        integer not null default 0,
  host_again   boolean not null default false,
  guest_again  boolean not null default false,
  rounds_done  integer not null default 0
);
alter table public.duel_rooms add column if not exists steps integer not null default 3;
alter table public.duel_rooms add column if not exists host_live jsonb;
alter table public.duel_rooms add column if not exists guest_live jsonb;
alter table public.duel_rooms add column if not exists forfeit text;
alter table public.duel_rooms add column if not exists game text not null default 'wheel';   -- 'wheel' (3 stages) or 'acharaich' (10 stages)   -- 'host' or 'guest': who left, when the other took a technical win
alter table public.duel_rooms enable row level security;
revoke all on public.duel_rooms from anon, authenticated;
create index if not exists duel_rooms_created on public.duel_rooms (created_at desc);
create index if not exists duel_rooms_host_player on public.duel_rooms (host_player, created_at desc);

-- what both players see (no tokens)
create or replace function public.duel_view(r public.duel_rooms)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'code', r.code, 'game', r.game, 'steps', r.steps, 'state', r.state, 'round', r.round, 'seed', r.seed,
    'host', r.host_name, 'guest', r.guest_name,
    'host_q', r.host_q, 'guest_q', r.guest_q, 'host_score', r.host_score, 'guest_score', r.guest_score,
    'host_wins', r.host_wins, 'guest_wins', r.guest_wins, 'draws', r.draws,
    'host_again', r.host_again, 'guest_again', r.guest_again, 'host_live', r.host_live, 'guest_live', r.guest_live, 'forfeit', r.forfeit,
    'host_idle', extract(epoch from now() - r.host_seen)::int,
    'guest_idle', case when r.guest_seen is null then null else extract(epoch from now() - r.guest_seen)::int end,
    'starts_in_ms', case when r.starts_at is null then null else (extract(epoch from r.starts_at - now()) * 1000)::int end,
    'expired', r.state = 'waiting' and r.created_at < now() - interval '30 minutes');
$$;

drop function if exists public.duel_create(text, uuid);
create or replace function public.duel_create(p_name text, p_player uuid, p_game text default 'wheel')
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
declare c text; i int; r public.duel_rooms;
declare n text := left(nullif(btrim(p_name), ''), 20);
begin
  if n is null then raise exception 'name' using errcode = '22023'; end if;
  if coalesce(p_game, 'wheel') not in ('wheel', 'acharaich') then raise exception 'game' using errcode = '22023'; end if;
  if p_player is not null and (select count(*) from duel_rooms where host_player = p_player and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'slow down' using errcode = '22023';
  end if;
  delete from duel_rooms where created_at < now() - interval '2 days' and state = 'waiting';
  for attempt in 1..20 loop
    c := '';
    for i in 1..4 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    begin
      insert into duel_rooms (code, host_name, host_player, seed, game, steps)
      values (c, n, p_player, floor(random() * 2000000000)::int, coalesce(p_game, 'wheel'), case when p_game = 'acharaich' then 10 else 3 end)
      returning * into r;
      return public.duel_view(r) || jsonb_build_object('token', r.host_token, 'role', 'host');
    exception when unique_violation then
      -- a code from an old room: free it if that room is long finished, else try another code
      delete from duel_rooms where code = c and created_at < now() - interval '1 day';
    end;
  end loop;
  raise exception 'busy' using errcode = '22023';
end;
$$;

create or replace function public.duel_join(p_code text, p_name text, p_player uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.duel_rooms;
declare n text := left(nullif(btrim(p_name), ''), 20);
begin
  if n is null then raise exception 'name' using errcode = '22023'; end if;
  select * into r from duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if r.guest_token is not null then raise exception 'full' using errcode = '22023'; end if;
  if r.created_at < now() - interval '30 minutes' then raise exception 'expired' using errcode = '22023'; end if;
  update duel_rooms set guest_name = n, guest_player = p_player, guest_token = gen_random_uuid(), joined_at = now(),
         guest_seen = now(), state = 'playing', starts_at = now() + interval '5 seconds'
  where code = r.code returning * into r;
  return public.duel_view(r) || jsonb_build_object('token', r.guest_token, 'role', 'guest');
end;
$$;

-- poll: anyone with the code may look; a player passing their token also marks themselves as still here
create or replace function public.duel_state(p_code text, p_token uuid default null)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.duel_rooms;
begin
  if p_token is not null then
    update duel_rooms set host_seen = case when host_token = p_token then now() else host_seen end,
                          guest_seen = case when guest_token = p_token then now() else guest_seen end
    where code = upper(btrim(p_code)) and (host_token = p_token or guest_token = p_token);
  end if;
  select * into r from duel_rooms where code = upper(btrim(p_code));
  if not found then return null; end if;
  return public.duel_view(r);
end;
$$;

-- the board as the player sees it right now (stage, category, letters shown, score, strikes, last message)
create or replace function public.duel_live(p_code text, p_token uuid, p_round integer, p_live jsonb)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_live is null or length(p_live::text) > 1500 then return; end if;
  update duel_rooms set host_live = case when host_token = p_token then p_live else host_live end,
                        guest_live = case when guest_token = p_token then p_live else guest_live end,
                        host_seen = case when host_token = p_token then now() else host_seen end,
                        guest_seen = case when guest_token = p_token then now() else guest_seen end
  where code = upper(btrim(p_code)) and round = p_round and state = 'playing' and (host_token = p_token or guest_token = p_token);
end;
$$;
revoke all on function public.duel_live(text, uuid, integer, jsonb) from public;
grant execute on function public.duel_live(text, uuid, integer, jsonb) to anon, authenticated;

drop function if exists public.duel_answer(text, uuid, integer, integer, integer);
-- after each stage: p_step is how many stages this player has finished (it never goes back), p_total their running score
create or replace function public.duel_progress(p_code text, p_token uuid, p_round integer, p_step integer, p_total integer)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.duel_rooms; host boolean;
declare tot int := greatest(-100000, least(coalesce(p_total, 0), 200000));
begin
  select * into r from duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if p_token = r.host_token then host := true; elsif p_token = r.guest_token then host := false;
  else raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'playing' or r.round <> p_round or p_step is null or p_step < 0 or p_step > r.steps then return public.duel_view(r); end if;
  if host and p_step >= r.host_q then
    update duel_rooms set host_q = p_step, host_score = tot, host_seen = now() where code = r.code returning * into r;
  elsif not host and p_step >= r.guest_q then
    update duel_rooms set guest_q = p_step, guest_score = tot, guest_seen = now() where code = r.code returning * into r;
  end if;
  if r.host_q >= r.steps and r.guest_q >= r.steps then
    update duel_rooms set state = 'done', rounds_done = rounds_done + 1,
           host_wins = host_wins + (host_score > guest_score)::int,
           guest_wins = guest_wins + (guest_score > host_score)::int,
           draws = draws + (host_score = guest_score)::int
    where code = r.code returning * into r;
  end if;
  return public.duel_view(r);
end;
$$;

-- technical win: the friend's page has not been heard from for 90 seconds in the middle of a round
create or replace function public.duel_forfeit(p_code text, p_token uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.duel_rooms; host boolean;
begin
  select * into r from duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if p_token = r.host_token then host := true; elsif p_token = r.guest_token then host := false;
  else raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'playing' then return public.duel_view(r); end if;
  if (host and r.guest_seen > now() - interval '90 seconds') or (not host and r.host_seen > now() - interval '90 seconds') then
    return public.duel_view(r);
  end if;
  update duel_rooms set state = 'done', rounds_done = rounds_done + 1, forfeit = case when host then 'guest' else 'host' end,
         host_wins = host_wins + host::int, guest_wins = guest_wins + (not host)::int
  where code = r.code returning * into r;
  return public.duel_view(r);
end;
$$;
revoke all on function public.duel_forfeit(text, uuid) from public;
grant execute on function public.duel_forfeit(text, uuid) to anon, authenticated;

-- "עוד סיבוב": when both asked, a new round with new questions starts in 5 seconds
create or replace function public.duel_again(p_code text, p_token uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.duel_rooms;
begin
  select * into r from duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if p_token is distinct from r.host_token and p_token is distinct from r.guest_token then raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'done' then return public.duel_view(r); end if;
  update duel_rooms set host_again = host_again or p_token = host_token, guest_again = guest_again or p_token = guest_token
  where code = r.code returning * into r;
  if r.host_again and r.guest_again then
    update duel_rooms set round = round + 1, seed = floor(random() * 2000000000)::int, state = 'playing',
           starts_at = now() + interval '5 seconds', host_q = 0, guest_q = 0, host_score = 0, guest_score = 0, host_live = null, guest_live = null, forfeit = null,
           host_again = false, guest_again = false
    where code = r.code returning * into r;
  end if;
  return public.duel_view(r);
end;
$$;

revoke all on function public.duel_view(public.duel_rooms) from public;
revoke all on function public.duel_create(text, uuid, text) from public;
revoke all on function public.duel_join(text, text, uuid) from public;
revoke all on function public.duel_state(text, uuid) from public;
revoke all on function public.duel_progress(text, uuid, integer, integer, integer) from public;
revoke all on function public.duel_again(text, uuid) from public;
grant execute on function public.duel_create(text, uuid, text) to anon, authenticated;
grant execute on function public.duel_join(text, text, uuid) to anon, authenticated;
grant execute on function public.duel_state(text, uuid) to anon, authenticated;
grant execute on function public.duel_progress(text, uuid, integer, integer, integer) to anon, authenticated;
grant execute on function public.duel_again(text, uuid) to anon, authenticated;
