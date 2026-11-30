-- Derby Day: lock the leaderboard so scores can only come from a real game.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Run supabase/derby.sql first.
--
-- What it does:
--  * Nobody can write to derby_scores directly any more (not even with the public key).
--  * A score is saved only through submit_derby_score(), which needs a game "ticket"
--    from start_derby_game(). Each ticket works once, within 2 hours.
--  * The score has to fit the game: the time played can't be longer than the time
--    since the ticket was issued, and the points must add up (1,000 a mission, the
--    escape bonus only for a win, and running metres no faster than a sprint).
--  * Flood limits: one new game per player every 3 s, one score per player per 20 s,
--    at most 30 scores a minute and 600 new games every 10 minutes for everyone.
--  * Names with "מכבי" / "maccabi" in them are refused (the table checks that too).

create table if not exists public.derby_games (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null,
  started_at  timestamptz not null default now(),
  used_at     timestamptz
);
create index if not exists derby_games_player_idx on public.derby_games (player_id, started_at desc);
create index if not exists derby_games_started_idx on public.derby_games (started_at desc);
alter table public.derby_games enable row level security;
revoke all on public.derby_games from anon, authenticated;

alter table public.derby_scores add column if not exists player_id uuid;

create or replace function public.start_derby_game(p_player uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare g uuid;
begin
  if p_player is null then raise exception 'player' using errcode = '22023'; end if;
  if exists (select 1 from derby_games where player_id = p_player and started_at > now() - interval '3 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from derby_games where started_at > now() - interval '10 minutes') >= 600 then
    raise exception 'busy' using errcode = '22023';
  end if;
  delete from derby_games where started_at < now() - interval '2 days';
  insert into derby_games (player_id) values (p_player) returning id into g;
  return g;
end;
$$;

create or replace function public.submit_derby_score(
  p_game uuid, p_name text, p_gate text, p_score integer, p_missions integer, p_time integer, p_won boolean
)
returns void
language plpgsql security definer set search_path = public
as $$
declare g derby_games%rowtype;
declare nm text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
declare elapsed numeric;
declare bonus integer;
begin
  select * into g from derby_games where id = p_game for update;
  if not found or g.used_at is not null then raise exception 'game' using errcode = '22023'; end if;
  elapsed := extract(epoch from now() - g.started_at);
  if elapsed > 7200 then raise exception 'expired' using errcode = '22023'; end if;
  if p_time is null or p_time < 0 or p_time > elapsed + 5 then raise exception 'time' using errcode = '22023'; end if;
  if p_missions is null or p_missions < 0 or p_missions > 6 then raise exception 'missions' using errcode = '22023'; end if;
  if p_won and p_missions < 1 then raise exception 'won' using errcode = '22023'; end if;
  -- score = 1,000 a mission + (win: 1,500 + 10 a second under 5 minutes) + metres run (at most ~34 m a second)
  bonus := case when p_won then 1500 + greatest(0, (300 - p_time) * 10) else 0 end;
  if p_score is null or p_score < 0 or p_score > p_missions * 1000 + bonus + p_time * 35 + 40 then
    raise exception 'score' using errcode = '22023';
  end if;
  if lower(nm) ~ '(מכבי|מכב״י|מכב"י|maccabi|makabi|maccabbi|mtfc|mhfc)' then
    raise exception 'name' using errcode = '22023';
  end if;
  if exists (select 1 from derby_scores where player_id = g.player_id and created_at > now() - interval '20 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from derby_scores where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'busy' using errcode = '22023';
  end if;
  update derby_games set used_at = now() where id = g.id;
  -- the table's own checks still apply (name length, gate list, ranges)
  insert into derby_scores (player_id, name, gate, score, missions, time_s, won)
  values (g.player_id, nm, p_gate, p_score, p_missions, p_time, coalesce(p_won, false));
end;
$$;

-- No more writing straight into the table.
drop policy if exists "add derby score" on public.derby_scores;
revoke insert, update, delete on public.derby_scores from anon, authenticated;

revoke all on function public.start_derby_game(uuid) from public;
revoke all on function public.submit_derby_score(uuid, text, text, integer, integer, integer, boolean) from public;
grant execute on function public.start_derby_game(uuid) to anon, authenticated;
grant execute on function public.submit_derby_score(uuid, text, text, integer, integer, integer, boolean) to anon, authenticated;
