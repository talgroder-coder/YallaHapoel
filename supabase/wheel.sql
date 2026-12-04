-- גלגל המזל של הפועל: the hidden wheel game at /wheel/.
--  * wheel_scores: read by anyone; written only through submit_wheel_score() with a one-time
--    ticket from start_wheel_game(), like the corner game.
--  * log_event / get_stats: game "wheel" joins the live stats (both redefined in owner.sql; run that file after this one
--    whenever they change, so the two stay one definition).

create table if not exists public.wheel_games (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null,
  started_at  timestamptz not null default now(),
  used_at     timestamptz
);
create index if not exists wheel_games_player_idx on public.wheel_games (player_id, started_at desc);
create index if not exists wheel_games_started_idx on public.wheel_games (started_at desc);
alter table public.wheel_games enable row level security;
revoke all on public.wheel_games from anon, authenticated;

create table if not exists public.wheel_scores (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  player_id   uuid,
  name        text not null check (char_length(btrim(name)) between 1 and 16),
  score       integer not null check (score between 0 and 5000000),
  solved      integer not null check (solved between 0 and 5),
  time_s      integer not null check (time_s between 0 and 7200),
  check (name !~* '(מכבי|maccabi)')
);
-- "כפול או כלום" can double the score once a stage (from stage 2): allow up to 16x
alter table public.wheel_scores drop constraint if exists wheel_scores_score_check;
alter table public.wheel_scores add constraint wheel_scores_score_check check (score between 0 and 5000000);
-- the gate the player sits in, as in Derby Day
alter table public.wheel_scores add column if not exists gate text;
alter table public.wheel_scores drop constraint if exists wheel_scores_gate_check;
alter table public.wheel_scores add constraint wheel_scores_gate_check check (gate is null or gate in ('שער 2', 'שער 7', 'שער 5', 'שער 13', 'כורסא'));
create index if not exists wheel_scores_score_idx on public.wheel_scores (score desc, created_at asc);
alter table public.wheel_scores enable row level security;
drop policy if exists "read wheel scores" on public.wheel_scores;
create policy "read wheel scores" on public.wheel_scores for select to anon, authenticated using (true);
grant select on public.wheel_scores to anon, authenticated;
revoke insert, update, delete on public.wheel_scores from anon, authenticated;

create or replace function public.start_wheel_game(p_player uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare g uuid;
begin
  if p_player is null then raise exception 'player' using errcode = '22023'; end if;
  if exists (select 1 from wheel_games where player_id = p_player and started_at > now() - interval '3 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from wheel_games where started_at > now() - interval '10 minutes') >= 600 then
    raise exception 'busy' using errcode = '22023';
  end if;
  delete from wheel_games where started_at < now() - interval '2 days';
  insert into wheel_games (player_id) values (p_player) returning id into g;
  return g;
end;
$$;

drop function if exists public.submit_wheel_score(uuid, text, integer, integer, integer);
create or replace function public.submit_wheel_score(p_game uuid, p_name text, p_gate text, p_score integer, p_solved integer, p_time integer)
returns void
language plpgsql security definer set search_path = public
as $$
declare g wheel_games%rowtype;
declare nm text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
declare elapsed numeric;
begin
  select * into g from wheel_games where id = p_game for update;
  if not found or g.used_at is not null then raise exception 'game' using errcode = '22023'; end if;
  elapsed := extract(epoch from now() - g.started_at);
  if elapsed > 7200 then raise exception 'expired' using errcode = '22023'; end if;
  -- 5 stages with at least one spin each: never under 20 seconds
  if p_time is null or p_time < 20 or p_time > elapsed + 5 then raise exception 'time' using errcode = '22023'; end if;
  if p_solved is null or p_solved < 0 or p_solved > 5 then raise exception 'solved' using errcode = '22023'; end if;
  -- a solved stage is worth at most ~30,000 (every letter at 1,000 plus the solve bonus); an unsolved one 0;
  -- "כפול או כלום" may double the total up to 4 times (stages 2-5)
  if p_score is null or p_score < 0 or p_score > p_solved * 30000 * 16 then raise exception 'score' using errcode = '22023'; end if;
  if p_gate is null or p_gate not in ('שער 2', 'שער 7', 'שער 5', 'שער 13', 'כורסא') then raise exception 'gate' using errcode = '22023'; end if;
  if lower(nm) ~ '(מכבי|מכב״י|מכב"י|maccabi|makabi|maccabbi|mtfc|mhfc)' then
    raise exception 'name' using errcode = '22023';
  end if;
  if exists (select 1 from wheel_scores where player_id = g.player_id and created_at > now() - interval '20 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from wheel_scores where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'busy' using errcode = '22023';
  end if;
  update wheel_games set used_at = now() where id = g.id;
  insert into wheel_scores (player_id, name, gate, score, solved, time_s) values (g.player_id, nm, p_gate, p_score, p_solved, p_time);
end;
$$;
revoke all on function public.start_wheel_game(uuid) from public;
revoke all on function public.submit_wheel_score(uuid, text, text, integer, integer, integer) from public;
grant execute on function public.start_wheel_game(uuid) to anon, authenticated;
grant execute on function public.submit_wheel_score(uuid, text, text, integer, integer, integer) to anon, authenticated;
