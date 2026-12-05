-- How many people played head-to-head ("שחקו נגד חבר"), across all the games together:
-- גלגל המזל נאחס and אחרייך הפועל (duel_rooms.game) and Derby Day (derby_duel_rooms).
-- A person counts once they were in a room that a friend joined (joined_at set), as host or as guest.
-- The same person in several rooms or games counts once (player id from the site, or the room token if none).
-- Read by the stats page with the same private code as get_stats. Run once in the Supabase SQL editor.

create or replace function public.duel_people(code text, days integer default 1)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare since timestamptz;
declare r jsonb;
begin
  if encode(sha256(convert_to(coalesce(code, ''), 'UTF8')), 'hex') <> 'c9cb337aa5b5581d429f09cc5c297f0d1059758045982b8565d37279271d2ab9' then
    raise exception 'code' using errcode = '28000';
  end if;
  since := case when coalesce(days, 1) <= 1
                then (date_trunc('day', now() at time zone 'Asia/Jerusalem')) at time zone 'Asia/Jerusalem'
                else now() - make_interval(days => least(days, 365)) end;
  with rooms as (
    select game, joined_at, coalesce(host_player::text, host_token::text) as host, coalesce(guest_player::text, guest_token::text) as guest
      from duel_rooms where joined_at is not null
    union all
    select 'derby', joined_at, coalesce(host_player::text, host_token::text), coalesce(guest_player::text, guest_token::text)
      from derby_duel_rooms where joined_at is not null
  ),
  people as (
    select game, joined_at, host as who from rooms union all select game, joined_at, guest from rooms where guest is not null
  )
  select jsonb_build_object(
    'people',        (select count(distinct who) from people),
    'people_period', (select count(distinct who) from people where joined_at >= since),
    'duels',         (select count(*) from rooms),
    'duels_period',  (select count(*) from rooms where joined_at >= since),
    'by_game',       (select coalesce(jsonb_object_agg(game, jsonb_build_object('people', p, 'duels', d)), '{}'::jsonb) from (
                        select g.game, (select count(distinct who) from people x where x.game = g.game) p, (select count(*) from rooms x where x.game = g.game) d
                          from (select distinct game from rooms) g) y),
    'first',         (select min(joined_at) from rooms)
  ) into r;
  return r;
end $$;

revoke all on function public.duel_people(text, integer) from public;
grant execute on function public.duel_people(text, integer) to anon, authenticated;
