-- בעל הבית: the owner-decision game at /owner/, opened from the club logo on the home page.
-- Adds game "owner" and three event names to the live log, and an "owner" block to the dashboard data.
-- log_event and get_stats are redefined whole (same as corner.sql plus the lines marked by "owner").

-- ---------- live stats: בעל הבית (game "owner") ----------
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
                    'corner_car_hint', 'corner_car_caught', 'owner_logo', 'owner_fake', 'owner_suggest',
                    'owner_news_shown', 'owner_news_close',
                    'wheel_hint', 'wheel_bone', 'wheel_swap', 'wheel_double', 'wheel_suggest',
                    'duel_create', 'duel_invite', 'duel_join', 'duel_again', 'promo_click') then
    raise exception 'name' using errcode = '22023';
  end if;
  if p_game not in ('home', 'acharaich', 'derby', 'corner', 'owner', 'wheel', 'duel', 'duel_a', 'true_friend') then raise exception 'game' using errcode = '22023'; end if;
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

-- ---------- בעל הבית: 1-5 logo rating on the end screen ----------
-- Nobody reads or writes the table directly: the page sends a rating through
-- submit_owner_rating and reads only the average and the count.
create table if not exists public.owner_ratings (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  player_id  uuid not null,
  stars      smallint not null check (stars between 1 and 5)
);
alter table public.owner_ratings enable row level security;
revoke all on public.owner_ratings from anon, authenticated;
create index if not exists owner_ratings_player on public.owner_ratings (player_id, created_at desc);

create or replace function public.owner_rating_summary()
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'avg',   coalesce(round(avg(stars)::numeric, 1), 0),
    'count', count(*),
    'dist',  jsonb_build_object('1', count(*) filter (where stars = 1), '2', count(*) filter (where stars = 2),
                                '3', count(*) filter (where stars = 3), '4', count(*) filter (where stars = 4),
                                '5', count(*) filter (where stars = 5)))
  from public.owner_ratings;
$$;
revoke all on function public.owner_rating_summary() from public;
grant execute on function public.owner_rating_summary() to anon, authenticated;

-- One rating per browser per 30 minutes (the page also allows one per session).
create or replace function public.submit_owner_rating(p_player uuid, p_stars integer)
returns jsonb language plpgsql security definer set search_path = public
as $$
begin
  if p_player is null or p_stars is null or p_stars not between 1 and 5 then
    raise exception 'rating' using errcode = '22023';
  end if;
  if not exists (select 1 from public.owner_ratings where player_id = p_player and created_at > now() - interval '30 minutes') then
    insert into public.owner_ratings (player_id, stars) values (p_player, p_stars);
  end if;
  return public.owner_rating_summary();
end;
$$;
revoke all on function public.submit_owner_rating(uuid, integer) from public;
grant execute on function public.submit_owner_rating(uuid, integer) to anon, authenticated;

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
      'by_game_5m', (select coalesce(jsonb_object_agg(game, n), '{}'::jsonb) from (select game, count(distinct session) n from site_events where created_at > now() - interval '5 minutes' group by game) x),
      -- in a game right now: a visit whose latest event in that game (last 10 minutes) is a start or a stage, not an end or a leave
      'playing_by_game', (select coalesce(jsonb_object_agg(game, n), '{}'::jsonb) from (
         select game, count(*) n from (
           select distinct on (session, game) session, game, name from site_events
           where created_at > now() - interval '10 minutes' and game <> 'home'
           order by session, game, created_at desc) last_ev
         where name in ('game_start', 'stage') group by game) x)
    ),
    'visitors',  (select count(distinct player) from ev where name = 'visit'),
    'returning', (select count(distinct e.player) from ev e join firsts f using (player) where e.name = 'visit' and f.first_seen < since),
    'visits',    (select count(distinct session) from ev where name = 'visit'),
    -- the last 8 weeks (Sunday to Saturday, Israel time): visitors, how many had visited before that week,
    -- and how many came back on another day within the same week
    'weekly', (select coalesce(jsonb_agg(jsonb_build_object('w', wk, 'visitors', v, 'returning', rt, 'multi_day', md) order by wk), '[]'::jsonb) from (
       select pw.wk, count(*) v, count(*) filter (where (f.first_seen at time zone 'Asia/Jerusalem') < pw.wk) rt, count(*) filter (where pw.d > 1) md
       from (select player, wk, count(distinct dday) d from (
               select player, (created_at at time zone 'Asia/Jerusalem')::date dday,
                      date_trunc('week', (created_at at time zone 'Asia/Jerusalem') + interval '1 day') - interval '1 day' wk
               from site_events where name = 'visit' and player is not null and created_at > now() - interval '8 weeks') a
             group by player, wk) pw
       join firsts f using (player) group by pw.wk) x),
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
      from (values ('acharaich'), ('derby'), ('corner'), ('owner'), ('wheel'), ('duel'), ('duel_a'), ('true_friend')) s(game)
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
    'owner', jsonb_build_object(
      'logo',     (select count(*) from ev where name = 'owner_logo'),
      'fake',     (select count(*) from ev where name = 'owner_fake'),
      'fake_players', (select count(distinct player) from ev where name = 'owner_fake'),
      'fake_at',  (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(value, 0)::text k, count(*) n from ev where name = 'owner_fake' group by 1) y),
      'suggest',  (select count(*) from ev where name = 'owner_suggest'),
      -- the one-time "שמענו אתכם" popup: shown, and closed (label x / outside / esc)
      'news_shown', (select count(*) from ev where name = 'owner_news_shown'),
      'news_close', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(label, '?') k, count(*) n from ev where name = 'owner_news_close' group by 1) y),
      'rating',   public.owner_rating_summary(),
      'rated_in_period', (select count(*) from public.owner_ratings where created_at >= since)
    ),
    -- גלגל המזל נאחס: the help buttons and "כפול או כלום"
    'wheel', jsonb_build_object(
      'hint',   (select count(*) from ev where name = 'wheel_hint'),
      'bone',   (select count(*) from ev where name = 'wheel_bone'),
      'swap',   (select count(*) from ev where name = 'wheel_swap'),
      'double_hit',  (select count(*) from ev where name = 'wheel_double' and label = 'hit'),
      'double_miss', (select count(*) from ev where name = 'wheel_double' and label = 'miss'),
      'suggest', (select count(*) from ev where name = 'wheel_suggest'),
      'car',    (select count(distinct session) from ev where name = 'visit' and game = 'wheel' and source = 'home_car'),
      'board',  (select count(*) from public.wheel_scores where created_at >= since)
    ),
    -- ראש בראש: rooms opened, invitations sent, friends who joined, rounds played to the end
    'duel', jsonb_build_object(
      'rooms',     (select count(*) from public.duel_rooms where created_at >= since),
      -- the same counts per game ('wheel', 'acharaich')
      'by_game',   (select coalesce(jsonb_object_agg(game, jsonb_build_object('rooms', rooms, 'joined', joined, 'rounds', rounds, 'rematches', rematches)), '{}'::jsonb) from (
                      select game, count(*) filter (where created_at >= since) rooms, count(*) filter (where joined_at >= since) joined,
                             coalesce(sum(rounds_done) filter (where coalesce(joined_at, created_at) >= since), 0) rounds,
                             coalesce(sum(greatest(round - 1, 0)) filter (where coalesce(joined_at, created_at) >= since), 0) rematches
                      from public.duel_rooms group by game) g),
      'rooms_from', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(label, '?') k, count(*) n from ev where name = 'duel_create' group by 1) y),
      'invites',   (select count(*) from ev where name = 'duel_invite'),
      'invite_by', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(label, '?') k, count(*) n from ev where name = 'duel_invite' group by 1) y),
      'inviters',  (select count(distinct player) from ev where name = 'duel_invite'),
      'link_opens', (select count(distinct session) from ev where name = 'visit' and source = 'duel_invite'),
      'joined',    (select count(*) from public.duel_rooms where joined_at >= since),
      'rounds',    (select coalesce(sum(rounds_done), 0) from public.duel_rooms where coalesce(joined_at, created_at) >= since),
      'rematches', (select coalesce(sum(greatest(round - 1, 0)), 0) from public.duel_rooms where coalesce(joined_at, created_at) >= since),
      'players',   (select count(distinct p) from (select host_player p from public.duel_rooms where joined_at >= since
                                                    union select guest_player from public.duel_rooms where joined_at >= since) x where p is not null)
    ),
    -- banners for גלגל המזל נאחס: clicks by place (owner_end, acharaich_s2, acharaich_s4), arrivals on the wheel
    -- with ?src=promo_<place>, and how many of those visits then started a wheel game (alone or against a friend)
    'promo', jsonb_build_object(
      'clicks',   (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select coalesce(label, '?') k, count(*) n from ev where name = 'promo_click' group by 1) y),
      'arrived',  (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select substr(source, 7) k, count(distinct session) n from ev where name = 'visit' and game = 'wheel' and source like 'promo_%' group by 1) y),
      'played',   (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
                     select substr(v.source, 7) k, count(distinct v.session) n from ev v
                     where v.name = 'visit' and v.game = 'wheel' and v.source like 'promo_%'
                       and exists (select 1 from ev g where g.session = v.session and g.name = 'game_start' and g.game in ('wheel', 'duel'))
                     group by 1) y)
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
               from (select * from site_events order by created_at desc limit 25) x),
    -- suggestion box messages in the period, from אחרייך הפועל and בעל הבית (countries = 'owner')
    'suggestions', (select coalesce(jsonb_agg(jsonb_build_object('t', created_at, 'm', message, 'n', name, 's', stage,
                      'g', case when countries in ('owner', 'wheel') then countries else 'acharaich' end) order by created_at desc), '[]'::jsonb)
                    from (select * from hapoel_suggestions where created_at >= since order by created_at desc limit 200) x)
  ) into r;
  return r;
end;
$$;
revoke all on function public.get_stats(text, integer) from public;
grant execute on function public.get_stats(text, integer) to anon, authenticated;
