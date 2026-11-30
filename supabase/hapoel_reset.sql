-- אחרייך הפועל: empty טבלת האדומים for a fresh start.
-- The old scores are copied to hapoel_scores_archive first (one archive table; each run adds that run's rows).
-- Paste into Supabase → SQL Editor → New query → Run.
create table if not exists public.hapoel_scores_archive (like public.hapoel_scores including all);
alter table public.hapoel_scores_archive add column if not exists archived_at timestamptz not null default now();
alter table public.hapoel_scores_archive enable row level security;
revoke all on public.hapoel_scores_archive from anon, authenticated;
insert into public.hapoel_scores_archive overriding system value select s.*, now() from public.hapoel_scores s;
delete from public.hapoel_scores;
select (select count(*) from public.hapoel_scores) as left_on_board,
       (select count(*) from public.hapoel_scores_archive) as kept_in_archive;
