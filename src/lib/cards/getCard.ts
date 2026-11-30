import { getServerSupabase } from './supabase';
import type { Card } from './types';
import { SLUG_PATTERN } from './slug';

export async function getPublishedCard(slug: string): Promise<Card | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const { data, error } = await getServerSupabase()
    .from('cards')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle();
  if (error || !data) return null;
  return data as Card;
}
