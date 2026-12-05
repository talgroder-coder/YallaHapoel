// Derby Day leaderboard: the same Supabase project as אחרייך הפועל, table derby_scores (supabase/derby.sql).
// The publishable key is meant to be public; row level security allows only reading scores and adding new ones.
window.YALLA_CONFIG = {
  supabaseUrl: 'https://sphylbpcfxfiivzajpdu.supabase.co',
  supabaseKey: 'sb_publishable_mPRJs91szPHamdVLkOXajw_n5Ud4f9J',
  table: 'derby_scores',
  locked: true,     // scores go through start_derby_game / submit_derby_score (supabase/derby_secure.sql)
  duel: true        // the 'שחק מול חבר · ראש בראש' button (supabase/derby_duel.sql is in place)
};
