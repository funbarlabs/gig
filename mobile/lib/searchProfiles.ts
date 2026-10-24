import { supabase } from './supabase';

export type SearchProfile = {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  role: 'artist' | 'venue' | 'booker';
};

export async function searchProfiles(query: string, limit: number, offset: number, signal: AbortSignal) {
  const { data, error } = await supabase
    .rpc('search_profiles', { search_query: query, result_limit: limit, result_offset: offset })
    .abortSignal(signal);

  if (error) throw error;
  return (data ?? []) as SearchProfile[];
}
