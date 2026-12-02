-- זריקת קרן (the hidden game at YallaHapoel.com/corner/): its own leaderboard, locked like Derby Day,
-- plus the game in our live stats (log_event / get_stats).
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
--
--  * corner_scores: read by anyone; written only through submit_corner_score() with a one-time
--    ticket from start_corner_game() (works once, within 2 hours).
--  * The score has to fit the game: 5 cups, at most 1,000 a cup, 600 for a cup that missed,
--    the best cup no more than the total, and at least 10 seconds of playing.
--  * Flood limits: one new game per player every 3 s, one score per player per 20 s,
--    at most 30 scores a minute and 600 new games every 10 minutes for everyone.
--  * Names with "מכבי" / "maccabi" are refused.

create table if not exists public.corner_scores (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  player_id   uuid,
  name        text not null check (char_length(btrim(name)) between 1 and 16),
  gate        text not null check (gate in ('שער 2', 'שער 7', 'שער 5', 'שער 13', 'כורסא')),
  score       integer not null check (score between 0 and 5000),
  hits        integer not null check (hits between 0 and 5),
  best        integer not null check (best between 0 and 1000),
  time_s      integer not null check (time_s between 0 and 7200),
  check (name !~* '(מכבי|maccabi)'),
  check (best <= score),
  check (score <= hits * 1000 + (5 - hits) * 600)
);
create index if not exists corner_scores_score_idx on public.corner_scores (score desc, created_at asc);
alter table public.corner_scores enable row level security;
drop policy if exists "read corner scores" on public.corner_scores;
create policy "read corner scores" on public.corner_scores for select to anon, authenticated using (true);
grant select on public.corner_scores to anon, authenticated;
revoke insert, update, delete on public.corner_scores from anon, authenticated;

create table if not exists public.corner_games (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null,
  started_at  timestamptz not null default now(),
  used_at     timestamptz
);
create index if not exists corner_games_player_idx on public.corner_games (player_id, started_at desc);
create index if not exists corner_games_started_idx on public.corner_games (started_at desc);
alter table public.corner_games enable row level security;
revoke all on public.corner_games from anon, authenticated;

create or replace function public.start_corner_game(p_player uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare g uuid;
begin
  if p_player is null then raise exception 'player' using errcode = '22023'; end if;
  if exists (select 1 from corner_games where player_id = p_player and started_at > now() - interval '3 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from corner_games where started_at > now() - interval '10 minutes') >= 600 then
    raise exception 'busy' using errcode = '22023';
  end if;
  delete from corner_games where started_at < now() - interval '2 days';
  insert into corner_games (player_id) values (p_player) returning id into g;
  return g;
end;
$$;

create or replace function public.submit_corner_score(
  p_game uuid, p_name text, p_gate text, p_score integer, p_hits integer, p_best integer, p_time integer
)
returns void
language plpgsql security definer set search_path = public
as $$
declare g corner_games%rowtype;
declare nm text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
declare elapsed numeric;
begin
  select * into g from corner_games where id = p_game for update;
  if not found or g.used_at is not null then raise exception 'game' using errcode = '22023'; end if;
  elapsed := extract(epoch from now() - g.started_at);
  if elapsed > 7200 then raise exception 'expired' using errcode = '22023'; end if;
  if p_time is null or p_time < 10 or p_time > elapsed + 5 then raise exception 'time' using errcode = '22023'; end if;
  if p_hits is null or p_hits < 0 or p_hits > 5 then raise exception 'hits' using errcode = '22023'; end if;
  if p_best is null or p_best < 0 or p_best > 1000 then raise exception 'best' using errcode = '22023'; end if;
  if p_hits > 0 and p_best < 800 then raise exception 'best' using errcode = '22023'; end if;
  if p_score is null or p_score < p_best or p_score > p_hits * 1000 + (5 - p_hits) * 600 or p_score > p_best * 5 then
    raise exception 'score' using errcode = '22023';
  end if;
  if lower(nm) ~ '(מכבי|מכב״י|מכב"י|maccabi|makabi|maccabbi|mtfc|mhfc)' then
    raise exception 'name' using errcode = '22023';
  end if;
  if exists (select 1 from corner_scores where player_id = g.player_id and created_at > now() - interval '20 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from corner_scores where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'busy' using errcode = '22023';
  end if;
  update corner_games set used_at = now() where id = g.id;
  insert into corner_scores (player_id, name, gate, score, hits, best, time_s)
  values (g.player_id, nm, p_gate, p_score, p_hits, p_best, p_time);
end;
$$;
revoke all on function public.start_corner_game(uuid) from public;
revoke all on function public.submit_corner_score(uuid, text, text, integer, integer, integer, integer) from public;
grant execute on function public.start_corner_game(uuid) to anon, authenticated;
grant execute on function public.submit_corner_score(uuid, text, text, integer, integer, integer, integer) to anon, authenticated;

-- ---------- live stats: the new game and the black car ----------
create or replace function public.log_event(
  p_name text, p_game text, p_player uuid, p_session uuid,
  p_value integer default null, p_label text default null, p_source text default null, p_device text default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_name not in ('visit', 'game_start', 'game_end', 'play_again', 'stage', 'game_abandon', 'score_saved',
                    'board_open', 'howto_open', 'car_hint', 'car_caught', 'support_click', 'share_click',
                    'corner_car_hint', 'corner_car_caught') then
    raise exception 'name' using errcode = '22023';
  end if;
  if p_game not in ('home', 'acharaich', 'derby', 'corner') then raise exception 'game' using errcode = '22023'; end if;
  if p_session is null then raise exception 'session' using errcode = '22023'; end if;
  if (select count(*) from site_events where session = p_session and created_at > now() - interval '10 minutes') >= 120 then
    return;                                         -- quietly drop a flood
  end if;
  insert into site_events (name, game, player, session, value, label, source, device)
  values (p_name, p_game, p_player, p_session,
          case when p_value is null then null else greatest(-1, least(p_value, 100000)) end,
          left(nullif(btrim(p_label), ''), 40), left(nullif(btrim(p_source), ''), 20), left(nullif(btrim(p_device), ''), 10));
end;
$$;
revoke all on function public.log_event(text, text, uuid, uuid, integer, text, text, text) from public;
grant execute on function public.log_event(text, text, uuid, uuid, integer, text, text, text) to anon, authenticated;

create or replace function public.get_stats(code text, days integer default 1)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare since timestamptz;
declare r jsonb;
begin
  if encode(sha256(convert_to(coalesce(code, ''), 'UTF8')), 'hex') <> 'c9cb337aa5b5581d429f09cc5c297f0d1059758045982b8565d37279271d2ab9' then
    raise exception 'code' using errcode = '28000';
  end if;
  -- "today" starts at midnight in Israel; otherwise the last N days
  since := case when coalesce(days, 1) <= 1
                then (date_trunc('day', now() at time zone 'Asia/Jerusalem')) at time zone 'Asia/Jerusalem'
                else now() - make_interval(days => least(days, 365)) end;
  with ev as (select * from site_events where created_at >= since),
  ends as (select * from ev where name = 'game_end'),
  starts as (select * from ev where name = 'game_start'),
  firsts as (select player, min(created_at) as first_seen from site_events where player is not null group by player)
  select jsonb_build_object(
    'since', since,
    'now', now(),
    'live', jsonb_build_object(
      'visits_5m',  (select count(distinct session) from site_events where created_at > now() - interval '5 minutes'),
      'visits_30m', (select count(distinct session) from site_events where created_at > now() - interval '30 minutes'),
      'playing_5m', (select count(distinct session) from site_events where created_at > now() - interval '5 minutes' and name in ('game_start', 'stage')),
      'by_game_5m', (select coalesce(jsonb_object_agg(game, n), '{}'::jsonb) from (select game, count(distinct session) n from site_events where created_at > now() - interval '5 minutes' group by game) x)
    ),
    'visitors',  (select count(distinct player) from ev where name = 'visit'),
    'returning', (select count(distinct e.player) from ev e join firsts f using (player) where e.name = 'visit' and f.first_seen < since),
    'visits',    (select count(distinct session) from ev where name = 'visit'),
    'games', (select coalesce(jsonb_object_agg(game, g), '{}'::jsonb) from (
      select s.game, jsonb_build_object(
        'starts',      (select count(*) from starts x where x.game = s.game),
        'players',     (select count(distinct player) from starts x where x.game = s.game),
        'finishes',    (select count(*) from ends x where x.game = s.game),
        'wins',        (select count(*) from ends x where x.game = s.game and x.label = 'won'),
        'abandons',    (select count(*) from ev x where x.game = s.game and x.name = 'game_abandon'),
        'play_again',  (select count(*) from ev x where x.game = s.game and x.name = 'play_again'),
        'saves',       (select count(*) from ev x where x.game = s.game and x.name = 'score_saved'),
        'avg_secs',    (select round(avg(value)) from ends x where x.game = s.game and value between 1 and 7200),
        'median_secs', (select percentile_cont(0.5) within group (order by value) from ends x where x.game = s.game and value between 1 and 7200),
        'stages',      (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(value, 0)::text k, count(*) n from ev x where x.game = s.game and x.name = 'stage' group by 1) y),
        'caught_at',   (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select split_part(label, '@', 2) k, count(*) n from ends x where x.game = s.game and x.label like 'caught@%' group by 1) y),
        'left_at',     (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(value, 0)::text k, count(*) n from ev x where x.game = s.game and x.name = 'game_abandon' group by 1) y),
        'results',     (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(label, '?') k, count(*) n from ev x where x.game = s.game and x.name = 'stage' group by 1) y)
      ) g
      from (values ('acharaich'), ('derby'), ('corner')) s(game)
    ) z),
    'car', jsonb_build_object(
      'hints',  (select count(*) from ev where name = 'car_hint'),
      'caught', (select count(*) from ev where name = 'car_caught'),
      'caught_before_hint', (select count(*) from ev where name = 'car_caught' and label = 'early')
    ),
    'corner_car', jsonb_build_object(
      'hints',  (select count(*) from ev where name = 'corner_car_hint'),
      'caught', (select count(*) from ev where name = 'corner_car_caught'),
      'caught_before_hint', (select count(*) from ev where name = 'corner_car_caught' and label = 'early')
    ),
    'support', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(label, 'other') k, count(*) n from ev where name = 'support_click' group by 1) x),
    'shares', (select count(*) from ev where name = 'share_click'),
    'board_opens', (select count(*) from ev where name = 'board_open'),
    'howto_opens', (select count(*) from ev where name = 'howto_open'),
    'sources', (select coalesce(jsonb_object_agg(src, n), '{}'::jsonb) from (select coalesce(source, 'direct') src, count(distinct session) n from ev where name = 'visit' group by 1) x),
    'devices', (select coalesce(jsonb_object_agg(dev, n), '{}'::jsonb) from (select coalesce(device, '?') dev, count(distinct session) n from ev where name = 'visit' group by 1) x),
    'hourly', (select coalesce(jsonb_agg(jsonb_build_array(h, v, s) order by h), '[]'::jsonb) from (
       select date_trunc('hour', created_at at time zone 'Asia/Jerusalem') h,
              count(distinct session) filter (where name = 'visit') v,
              count(*) filter (where name = 'game_start') s
       from site_events where created_at > now() - interval '24 hours' group by 1) x),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('t', created_at, 'n', name, 'g', game, 'v', value, 'l', label) order by created_at desc), '[]'::jsonb)
               from (select * from site_events order by created_at desc limit 25) x)
  ) into r;
  return r;
end;
$$;
revoke all on function public.get_stats(text, integer) from public;
grant execute on function public.get_stats(text, integer) to anon, authenticated;
