import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseUrl.startsWith('http')) {
  throw new Error('Invalid Supabase URL. Make sure it starts with https://');
}

if (!supabaseAnonKey) {
  throw new Error('Supabase ANON key is missing.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

