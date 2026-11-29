-- אחרייך הפועל (YallaHapoel.com): its own leaderboard and suggestion box.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Lives in the same Supabase project as matchdaywalk.com, in separate tables.

-- ---------- leaderboard ----------
create table if not exists public.hapoel_scores (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  player_id   uuid not null,
  nickname    text not null check (char_length(btrim(nickname)) between 1 and 20),
  points      integer not null check (points between 0 and 7000),
  correct     integer not null check (correct between 0 and 7),
  rounds      integer not null default 7 check (rounds between 1 and 7),
  league      text not null default 'hapoel' check (char_length(league) <= 10),
  check (correct <= rounds),
  check (points <= correct * 1000 + (rounds - correct) * 150)
);
create index if not exists hapoel_scores_points_idx on public.hapoel_scores (points desc, created_at asc);
create index if not exists hapoel_scores_created_idx on public.hapoel_scores (created_at desc);
alter table public.hapoel_scores enable row level security;
drop policy if exists "read hapoel scores" on public.hapoel_scores;
create policy "read hapoel scores" on public.hapoel_scores for select to anon, authenticated using (true);
drop policy if exists "add hapoel score" on public.hapoel_scores;
create policy "add hapoel score" on public.hapoel_scores for insert to anon, authenticated
  with check (created_at > now() - interval '5 minutes' and created_at <= now() + interval '1 minute');
grant select, insert on public.hapoel_scores to anon, authenticated;
revoke update, delete on public.hapoel_scores from anon, authenticated;

-- ---------- suggestion box (add only; read with the private code) ----------
create table if not exists public.hapoel_suggestions (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  player_id   uuid,
  name        text check (name is null or char_length(name) <= 20),
  message     text not null check (char_length(btrim(message)) between 2 and 1000),
  stage       smallint check (stage between 1 and 7),
  lang        text check (lang is null or char_length(lang) <= 5),
  countries   text check (countries is null or char_length(countries) <= 10),
  fan_club    text check (fan_club is null or char_length(fan_club) <= 30)
);
alter table public.hapoel_suggestions enable row level security;
drop policy if exists "add hapoel suggestion" on public.hapoel_suggestions;
create policy "add hapoel suggestion" on public.hapoel_suggestions for insert to anon, authenticated
  with check (created_at > now() - interval '5 minutes');
grant insert on public.hapoel_suggestions to anon, authenticated;
revoke select, update, delete on public.hapoel_suggestions from anon, authenticated;

create or replace function public.get_hapoel_suggestions(code text, since timestamptz default '-infinity')
returns setof public.hapoel_suggestions
language sql security definer set search_path = public
as $$
  select * from public.hapoel_suggestions
  where encode(sha256(convert_to(code, 'UTF8')), 'hex') = '6f4333ed5e5d6202a75ae31c0b6b20ff4c71a9a19b9a55225663ca571aaf82db'
    and created_at >= since
  order by created_at desc
  limit 500;
$$;
revoke all on function public.get_hapoel_suggestions(text, timestamptz) from public;
grant execute on function public.get_hapoel_suggestions(text, timestamptz) to anon, authenticated;
