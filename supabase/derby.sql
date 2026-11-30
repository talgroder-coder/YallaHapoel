-- Derby Day (the hidden game at YallaHapoel.com/derby-day/): its own leaderboard.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Lives in the same Supabase project as אחרייך הפועל, in a separate table.

create table if not exists public.derby_scores (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(btrim(name)) between 1 and 16),
  gate        text not null check (gate in ('שער 2', 'שער 7', 'שער 5', 'שער 13', 'כורסא')),
  score       integer not null check (score between 0 and 20000),
  missions    integer not null check (missions between 0 and 6),
  time_s      integer not null check (time_s between 0 and 3600),
  won         boolean not null default false,
  check (name !~* '(מכבי|maccabi)')
);
create index if not exists derby_scores_score_idx on public.derby_scores (score desc, created_at asc);

alter table public.derby_scores enable row level security;
drop policy if exists "read derby scores" on public.derby_scores;
create policy "read derby scores" on public.derby_scores for select to anon, authenticated using (true);
drop policy if exists "add derby score" on public.derby_scores;
create policy "add derby score" on public.derby_scores for insert to anon, authenticated
  with check (created_at > now() - interval '5 minutes' and created_at <= now() + interval '1 minute');
grant select, insert on public.derby_scores to anon, authenticated;
revoke update, delete on public.derby_scores from anon, authenticated;
