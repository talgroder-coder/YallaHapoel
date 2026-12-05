-- The home page A/B test: a = the games grid, b = the feed with one game open.
-- analytics.js marks each home visit '/ ab:a' or '/ ab:b'. A person belongs to the version of their first such visit;
-- what they did afterwards (any time since) is counted for that version.
-- Read by the stats page with the same private code as get_stats. Run once in the Supabase SQL editor. Read-only.

create or replace function public.ab_results(code text)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare r jsonb;
begin
  if encode(sha256(convert_to(coalesce(code, ''), 'UTF8')), 'hex') <> 'c9cb337aa5b5581d429f09cc5c297f0d1059758045982b8565d37279271d2ab9' then
    raise exception 'code' using errcode = '28000';
  end if;
  with seen as (
    select distinct on (player) player, right(label, 1) as v, created_at as t
      from site_events
     where name = 'visit' and label in ('/ ab:a', '/ ab:b') and player is not null
     order by player, created_at
  ),
  per as (
    select s.v, s.player,
      coalesce(bool_or(e.name = 'game_start'), false) as played,
      coalesce(bool_or(e.name = 'game_start' and e.game not in ('acharaich', 'duel_a')), false) as other,
      coalesce(bool_or(e.name = 'support_click'), false) as support,
      coalesce(bool_or(e.name in ('duel_create', 'duel_join')), false) as duel,
      coalesce(bool_or(e.name = 'share_click'), false) as shared,
      count(e.*) filter (where e.name = 'game_start') as games
    from seen s
    left join site_events e on e.player = s.player and e.created_at >= s.t
      and e.name in ('game_start', 'support_click', 'duel_create', 'duel_join', 'share_click')
    group by s.v, s.player
  )
  select jsonb_build_object(
    'since', (select min(t) from seen),
    'v', coalesce((select jsonb_object_agg(v, x) from (
           select v, jsonb_build_object('people', count(*), 'played', count(*) filter (where played), 'other', count(*) filter (where other),
                                        'support', count(*) filter (where support), 'duel', count(*) filter (where duel),
                                        'shared', count(*) filter (where shared), 'games', sum(games)) x
             from per group by v) y), '{}'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.ab_results(text) from public;
grant execute on function public.ab_results(text) to anon, authenticated;
