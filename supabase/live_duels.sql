-- Head-to-head games happening right now, in all three games, for the stats page's "Live 1v1" card.
-- A room is live when a friend joined and someone was seen in it in the last 10 minutes.
-- Only the room codes and names: the page then watches a room through the games' own public state calls
-- (duel_state / dd_state), which never change anything without a player's token.
-- Read by the stats page with the same private code as get_stats. Run once in the Supabase SQL editor. Read-only.

create or replace function public.live_duels(code text)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare r jsonb;
begin
  if encode(sha256(convert_to(coalesce(code, ''), 'UTF8')), 'hex') <> 'c9cb337aa5b5581d429f09cc5c297f0d1059758045982b8565d37279271d2ab9' then
    raise exception 'code' using errcode = '28000';
  end if;
  select coalesce(jsonb_agg(x order by x->>'seen' desc), '[]'::jsonb) into r from (
    select jsonb_build_object('game', game, 'code', d.code, 'host', host_name, 'guest', guest_name, 'state', state, 'round', round,
             'host_wins', host_wins, 'guest_wins', guest_wins, 'joined', joined_at,
             'seen', greatest(host_seen, coalesce(guest_seen, host_seen))) as x
      from duel_rooms d
     where joined_at is not null and state <> 'waiting' and greatest(host_seen, coalesce(guest_seen, host_seen)) > now() - interval '10 minutes'
    union all
    select jsonb_build_object('game', 'derby', 'code', d.code, 'host', host_name, 'guest', guest_name, 'state', state, 'round', round,
             'host_wins', host_wins, 'guest_wins', guest_wins, 'joined', joined_at,
             'seen', greatest(host_seen, coalesce(guest_seen, host_seen)))
      from derby_duel_rooms d
     where joined_at is not null and state <> 'waiting' and greatest(host_seen, coalesce(guest_seen, host_seen)) > now() - interval '10 minutes'
  ) t;
  return r;
end $$;

revoke all on function public.live_duels(text) from public;
grant execute on function public.live_duels(text) to anon, authenticated;
