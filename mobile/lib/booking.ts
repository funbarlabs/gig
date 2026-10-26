import { supabase } from './supabase';
import type { SearchProfile } from './searchProfiles';

export type BookingPartner = SearchProfile & { previous_partner: boolean };
export type AvailabilityWindow = { profile_id: string; starts_at: string; ends_at: string; available: boolean };
export type BookingDetails = {
  sound_gear: 'artist' | 'venue' | '';
  sound_engineer: 'artist' | 'venue' | '';
  payment: string;
  perks: string;
  cancellation_policy: string;
};
export const AGREEMENT = 'Placeholder agreement · v1\n\nThe Artist and Venue will review the proposed show time, sound responsibilities, payment, perks, and cancellation policy. Submitting this request records the sender’s acknowledgement of these proposed terms. The show is pending until both Artist and Venue agree. Each party’s signature will be collected during acceptance. This placeholder will be replaced with the final GiG agreement.';

export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function showInterval(day: string, start: string, end: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || ![start, end].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return null;
  const [year, month, date] = day.split('-').map(Number);
  const [hour, minute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);
  const startsAt = new Date(year, month - 1, date, hour, minute);
  const endsAt = new Date(year, month - 1, date + (end <= start ? 1 : 0), endHour, endMinute);
  // Reject local times skipped by daylight-saving transitions.
  if (startsAt.getHours() !== hour || startsAt.getMinutes() !== minute
    || endsAt.getHours() !== endHour || endsAt.getMinutes() !== endMinute) return null;
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60000;
  if (minutes <= 0 || minutes > 1440) return null;
  return { startsAt, endsAt, minutes };
}
export function isAvailable(windows: AvailabilityWindow[], ids: string[], start: Date, end: Date, now = new Date()) {
  const latest = new Date(now); latest.setFullYear(latest.getFullYear() + 1);
  if (start <= now || start > latest || end <= start || end.getTime() - start.getTime() > 86400000) return false;
  return ids.every((id) => {
    const own = windows.filter((window) => window.profile_id === id && new Date(window.ends_at) > now);
    const published = own.filter((window) => window.available);
    return !own.some((window) => !window.available && new Date(window.starts_at) < end && new Date(window.ends_at) > start)
      && (!published.length || published.some((window) => new Date(window.starts_at) <= start && new Date(window.ends_at) >= end));
  });
}
export function paymentCents(value: string) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value.trim())) return null;
  const cents = Math.round(Number(value) * 100);
  return cents <= 999999999 ? cents : null;
}
export async function loadCandidates(role: 'artist' | 'venue', query: string, offset: number, signal: AbortSignal) {
  const { data, error } = await supabase.rpc('booking_candidates', {
    candidate_role: role, search_query: query, result_offset: offset,
  }).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as BookingPartner[];
}
export async function loadAvailability(artist: string, venue: string) {
  const { data, error } = await supabase.rpc('get_booking_availability', { artist, venue });
  if (error) throw error;
  return (data ?? []) as AvailabilityWindow[];
}
