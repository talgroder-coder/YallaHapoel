// Public settings for the shared leaderboard (Supabase).
// The publishable key is meant to be public: it ships inside the website
// anyway, and the table's row level security allows only reading scores and
// adding new ones. Never put the secret / service_role key here.
// Build settings VITE_SUPABASE_URL / VITE_SUPABASE_KEY override these.
export const SUPABASE_URL = 'https://sphylbpcfxfiivzajpdu.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_mPRJs91szPHamdVLkOXajw_n5Ud4f9J';
