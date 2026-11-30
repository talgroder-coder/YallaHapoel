-- אחרייך הפועל: allow the 10-stage game (up to 10,000 points, 10 stages) on the leaderboard.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.hapoel_scores'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ~ '(points|correct|rounds)'
  loop
    execute format('alter table public.hapoel_scores drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.hapoel_scores alter column rounds set default 10;
alter table public.hapoel_scores
  add constraint hapoel_points_range  check (points between 0 and 10000),
  add constraint hapoel_correct_range check (correct between 0 and 10),
  add constraint hapoel_rounds_range  check (rounds between 1 and 10),
  add constraint hapoel_correct_le_rounds check (correct <= rounds),
  -- a right answer is worth up to 1,000; a stage that counts as wrong can still give a little
  -- (a far-off guess in the right country, or 1 of 3 in the speed round = 300)
  add constraint hapoel_points_plausible check (points <= correct * 1000 + (rounds - correct) * 300);
