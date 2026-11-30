// Supabase clients for the cards. Public (anon) key only; row-level security protects the data.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function env() {
  const url = import.meta.env.PUBLIC_SUPABASE_URL;
  const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY must be set (see .env.example).');
  }
  return { url, key };
}

let browserClient: SupabaseClient | null = null;

/** One shared client in the browser, so the sign-in session is kept. */
export function getBrowserSupabase(): SupabaseClient {
  if (browserClient) return browserClient;
  const { url, key } = env();
  browserClient = createClient(url, key);
  return browserClient;
}

/** A fresh, session-less client for server routes (public card reads). */
export function getServerSupabase(): SupabaseClient {
  const { url, key } = env();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
