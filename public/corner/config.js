// זריקת קרן leaderboard: the same Supabase project, table corner_scores (supabase/corner.sql).
// The publishable key is meant to be public; row level security allows only reading scores and adding new ones.
window.YALLA_CONFIG = {
  supabaseUrl: 'https://sphylbpcfxfiivzajpdu.supabase.co',
  supabaseKey: 'sb_publishable_mPRJs91szPHamdVLkOXajw_n5Ud4f9J',
  table: 'corner_scores',
  locked: true      // scores go through start_corner_game / submit_corner_score (supabase/corner.sql)
};
