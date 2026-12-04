-- ראש בראש: a live 1-on-1 duel at /duel/ (10 questions from אחרייך הפועל, the same for both players).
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
alter table public.duel_rooms enable row level security;
revoke all on public.duel_rooms from anon, authenticated;
create index if not exists duel_rooms_created on public.duel_rooms (created_at desc);
create index if not exists duel_rooms_host_player on public.duel_rooms (host_player, created_at desc);

-- what both players see (no tokens)
create or replace function public.duel_view(r public.duel_rooms)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'code', r.code, 'state', r.state, 'round', r.round, 'seed', r.seed,
    'host', r.host_name, 'guest', r.guest_name,
    'host_q', r.host_q, 'guest_q', r.guest_q, 'host_score', r.host_score, 'guest_score', r.guest_score,
    'host_wins', r.host_wins, 'guest_wins', r.guest_wins, 'draws', r.draws,
    'host_again', r.host_again, 'guest_again', r.guest_again,
    'host_idle', extract(epoch from now() - r.host_seen)::int,
    'guest_idle', case when r.guest_seen is null then null else extract(epoch from now() - r.guest_seen)::int end,
    'starts_in_ms', case when r.starts_at is null then null else (extract(epoch from r.starts_at - now()) * 1000)::int end,
    'expired', r.state = 'waiting' and r.created_at < now() - interval '30 minutes');
$$;

create or replace function public.duel_create(p_name text, p_player uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
declare c text; i int; r public.duel_rooms;
declare n text := left(nullif(btrim(p_name), ''), 20);
begin
  if n is null then raise exception 'name' using errcode = '22023'; end if;
  if p_player is not null and (select count(*) from duel_rooms where host_player = p_player and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'slow down' using errcode = '22023';
  end if;
  delete from duel_rooms where created_at < now() - interval '2 days' and state = 'waiting';
  for attempt in 1..20 loop
    c := '';
    for i in 1..4 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    begin
      insert into duel_rooms (code, host_name, host_player, seed) values (c, n, p_player, floor(random() * 2000000000)::int)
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

-- one answered question: p_q is 1..10 and must be the next one; points 0..1000 (100 per second left)
create or replace function public.duel_answer(p_code text, p_token uuid, p_round integer, p_q integer, p_points integer)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare r public.duel_rooms; host boolean;
declare pts int := greatest(0, least(coalesce(p_points, 0), 1000));
begin
  select * into r from duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'no room' using errcode = 'P0002'; end if;
  if p_token = r.host_token then host := true; elsif p_token = r.guest_token then host := false;
  else raise exception 'token' using errcode = '28000'; end if;
  if r.state <> 'playing' or r.round <> p_round or now() < r.starts_at - interval '1 second' then return public.duel_view(r); end if;
  if host and p_q = r.host_q + 1 and p_q <= 10 then
    update duel_rooms set host_q = p_q, host_score = host_score + pts, host_seen = now() where code = r.code returning * into r;
  elsif not host and p_q = r.guest_q + 1 and p_q <= 10 then
    update duel_rooms set guest_q = p_q, guest_score = guest_score + pts, guest_seen = now() where code = r.code returning * into r;
  end if;
  if r.host_q = 10 and r.guest_q = 10 then
    update duel_rooms set state = 'done', rounds_done = rounds_done + 1,
           host_wins = host_wins + (host_score > guest_score)::int,
           guest_wins = guest_wins + (guest_score > host_score)::int,
           draws = draws + (host_score = guest_score)::int
    where code = r.code returning * into r;
  end if;
  return public.duel_view(r);
end;
$$;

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
           starts_at = now() + interval '5 seconds', host_q = 0, guest_q = 0, host_score = 0, guest_score = 0,
           host_again = false, guest_again = false
    where code = r.code returning * into r;
  end if;
  return public.duel_view(r);
end;
$$;

revoke all on function public.duel_view(public.duel_rooms) from public;
revoke all on function public.duel_create(text, uuid) from public;
revoke all on function public.duel_join(text, text, uuid) from public;
revoke all on function public.duel_state(text, uuid) from public;
revoke all on function public.duel_answer(text, uuid, integer, integer, integer) from public;
revoke all on function public.duel_again(text, uuid) from public;
grant execute on function public.duel_create(text, uuid) to anon, authenticated;
grant execute on function public.duel_join(text, text, uuid) to anon, authenticated;
grant execute on function public.duel_state(text, uuid) to anon, authenticated;
grant execute on function public.duel_answer(text, uuid, integer, integer, integer) to anon, authenticated;
grant execute on function public.duel_again(text, uuid) to anon, authenticated;
