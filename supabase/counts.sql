-- Play counts for the home page: how many games were started on the site, per game, and how many fans came.
-- Totals only, from site_events (stats.sql): no players, no sessions, nothing per person.
-- Run once in the Supabase SQL editor. Safe to run more than once.

create or replace function public.game_counts()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'games', coalesce((select jsonb_object_agg(game, n)
                       from (select game, count(*) as n from site_events where name = 'game_start' group by game) g), '{}'::jsonb),
    'total', (select count(*) from site_events where name = 'game_start'),
    'fans',  (select count(distinct player) from site_events where player is not null),
    'since', (select min(created_at)::date from site_events));
$$;
revoke all on function public.game_counts() from public;
grant execute on function public.game_counts() to anon, authenticated;
