import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

function isValidSupabaseConfig(
  url: string | undefined,
  key: string | undefined
): boolean {
  if (!url || !key) return false;
  if (
    url.includes('your-project-id') ||
    url.startsWith('MY_') ||
    key.startsWith('your_') ||
    key.startsWith('MY_') ||
    key.includes('your_key')
  ) {
    return false;
  }
  return url.startsWith('http://') || url.startsWith('https://');
}

export const isSupabaseConfigured = isValidSupabaseConfig(
  supabaseUrl,
  supabaseKey
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!)
  : null;
