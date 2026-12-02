-- YallaHapoel live stats: our own event log for the dashboard at yallahapoel.com/stats/.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
--
--  * site_events: one row per event (visit, game start/end, play again, the hidden car, ...).
--    Anonymous: a random player id kept on the device and a random id per visit. No names, no IPs.
--  * log_event(): the only way in (the public key can't read or write the table directly).
--    Allowed names and games only, values clamped, at most 120 events per visit every 10 minutes.
--  * get_stats(code): everything the dashboard shows, only with the private code.

create table if not exists public.site_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null,
  game        text not null,
  player      uuid,
  session     uuid,
  value       integer,
  label       text,
  source      text,
  device      text
);
create index if not exists site_events_time_idx on public.site_events (created_at desc);
create index if not exists site_events_name_idx on public.site_events (name, game, created_at desc);
create index if not exists site_events_session_idx on public.site_events (session, created_at desc);
alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;

create or replace function public.log_event(
  p_name text, p_game text, p_player uuid, p_session uuid,
  p_value integer default null, p_label text default null, p_source text default null, p_device text default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if p_name not in ('visit', 'game_start', 'game_end', 'play_again', 'stage', 'game_abandon', 'score_saved',
                    'board_open', 'howto_open', 'car_hint', 'car_caught', 'support_click', 'share_click') then
    raise exception 'name' using errcode = '22023';
  end if;
  if p_game not in ('home', 'acharaich', 'derby') then raise exception 'game' using errcode = '22023'; end if;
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
        'left_at',     (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(value, 0)::text k, count(*) n from ev x where x.game = s.game and x.name = 'game_abandon' group by 1) y)
      ) g
      from (values ('acharaich'), ('derby')) s(game)
    ) z),
    'car', jsonb_build_object(
      'hints',  (select count(*) from ev where name = 'car_hint'),
      'caught', (select count(*) from ev where name = 'car_caught'),
      'caught_before_hint', (select count(*) from ev where name = 'car_caught' and label = 'early')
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
