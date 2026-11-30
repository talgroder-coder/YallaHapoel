-- אחרייך הפועל: lock the leaderboard so scores can only come from a real game.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
--
-- What it does:
--  * Nobody can write to hapoel_scores directly any more (not even with the public key).
--  * A score is saved only through submit_hapoel_score(), which needs a game "ticket"
--    from start_hapoel_game(). Each ticket works once, and only after the game has
--    really been played for a while (40 s minimum, 4 h maximum).
--  * Flood limits: one new game per player every 10 s, one score per player per
--    2 minutes, at most 30 scores a minute and 600 new games every 10 minutes for everyone.
--  * Nicknames with "מכבי" / "maccabi" in them are refused.
--  * delete_hapoel_score(code, id) lets the owner remove a fake row with the private code.

-- ---------- game tickets (private table: no one reads or writes it directly) ----------
create table if not exists public.hapoel_games (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null,
  started_at  timestamptz not null default now(),
  used_at     timestamptz
);
create index if not exists hapoel_games_player_idx on public.hapoel_games (player_id, started_at desc);
create index if not exists hapoel_games_started_idx on public.hapoel_games (started_at desc);
alter table public.hapoel_games enable row level security;
revoke all on public.hapoel_games from anon, authenticated;

create or replace function public.start_hapoel_game(p_player uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare g uuid;
begin
  if p_player is null then raise exception 'player' using errcode = '22023'; end if;
  if exists (select 1 from hapoel_games where player_id = p_player and started_at > now() - interval '10 seconds') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from hapoel_games where started_at > now() - interval '10 minutes') >= 600 then
    raise exception 'busy' using errcode = '22023';
  end if;
  delete from hapoel_games where started_at < now() - interval '2 days';
  insert into hapoel_games (player_id) values (p_player) returning id into g;
  return g;
end;
$$;

create or replace function public.submit_hapoel_score(
  p_game uuid, p_nickname text, p_points integer, p_correct integer, p_rounds integer
)
returns void
language plpgsql security definer set search_path = public
as $$
declare g hapoel_games%rowtype;
declare nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
begin
  select * into g from hapoel_games where id = p_game for update;
  if not found or g.used_at is not null then raise exception 'game' using errcode = '22023'; end if;
  if now() - g.started_at < interval '40 seconds' then raise exception 'too fast' using errcode = '22023'; end if;
  if now() - g.started_at > interval '4 hours' then raise exception 'expired' using errcode = '22023'; end if;
  if lower(nick) ~ '(מכבי|מכב״י|מכב"י|maccabi|makabi|maccabbi|mtfc|mhfc)' then
    raise exception 'nickname' using errcode = '22023';
  end if;
  if exists (select 1 from hapoel_scores where player_id = g.player_id and created_at > now() - interval '2 minutes') then
    raise exception 'slow down' using errcode = '22023';
  end if;
  if (select count(*) from hapoel_scores where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'busy' using errcode = '22023';
  end if;
  update hapoel_games set used_at = now() where id = g.id;
  -- the table's own checks still apply (0–10,000 points, ≤1000 per right answer, etc.)
  insert into hapoel_scores (player_id, nickname, points, correct, rounds, league)
  values (g.player_id, nick, p_points, p_correct, coalesce(p_rounds, 10), 'hapoel');
end;
$$;

-- No more writing straight into the table.
drop policy if exists "add hapoel score" on public.hapoel_scores;
revoke insert, update, delete on public.hapoel_scores from anon, authenticated;

revoke all on function public.start_hapoel_game(uuid) from public;
revoke all on function public.submit_hapoel_score(uuid, text, integer, integer, integer) from public;
grant execute on function public.start_hapoel_game(uuid) to anon, authenticated;
grant execute on function public.submit_hapoel_score(uuid, text, integer, integer, integer) to anon, authenticated;

-- ---------- owner cleanup with the private code ----------
create or replace function public.delete_hapoel_score(code text, p_id bigint)
returns integer
language plpgsql security definer set search_path = public
as $$
declare n integer;
begin
  if encode(sha256(convert_to(code, 'UTF8')), 'hex') <> '6f4333ed5e5d6202a75ae31c0b6b20ff4c71a9a19b9a55225663ca571aaf82db' then
    return 0;
  end if;
  delete from hapoel_scores where id = p_id;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.delete_hapoel_score(text, bigint) from public;
grant execute on function public.delete_hapoel_score(text, bigint) to anon, authenticated;
