import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';

import {
  AGREEMENT, dateKey, isAvailable, loadAvailability, loadCandidates, paymentCents, showInterval,
  type AvailabilityWindow, type BookingDetails, type BookingPartner,
} from '../lib/booking';
import { supabase } from '../lib/supabase';
import type { ProfileScreenProfile } from './ProfileScreen';

type Props = { profile: ProfileScreenProfile; userId: string };
type Step = 'venue' | 'artist' | 'schedule' | 'details' | 'terms' | 'review' | 'success';
const titles: Record<Step, string> = {
  venue: 'Choose your Venue', artist: 'Choose your Artist', schedule: 'Find your show time',
  details: 'Details & disclosures', terms: 'Terms & conditions', review: 'Review your GiG', success: 'Request submitted!',
};
const emptyDetails: BookingDetails = { sound_gear: '', sound_engineer: '', payment: '', perks: '', cancellation_policy: '' };

function Button({ label, onPress, disabled = false, secondary = false }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}>
    <Text style={secondary ? styles.link : styles.buttonText}>{label}</Text>
  </Pressable>;
}
function Check({ checked, label, onPress }: { checked: boolean; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onPress} style={styles.checkRow}>
    <View style={[styles.checkbox, checked && styles.selected]}><Text style={styles.text}>{checked ? '✓' : ''}</Text></View>
    <Text style={[styles.text, styles.flex]}>{label}</Text>
  </Pressable>;
}
function Field({ label, value, onChange, multiline = false, numeric = false, maxLength = 2000, placeholder }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; numeric?: boolean; maxLength?: number; placeholder?: string;
}) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} multiline={multiline}
      keyboardType={numeric ? 'decimal-pad' : 'default'} maxLength={maxLength} placeholder={placeholder}
      placeholderTextColor="#77747d" style={[styles.input, multiline && styles.multiline]} />
  </View>;
}
function PartnerPicker({ role, selected, onSelect }: { role: 'artist' | 'venue'; selected: BookingPartner | null; onSelect: (partner: BookingPartner) => void }) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<BookingPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [retry, setRetry] = useState(0);
  const term = query.trim();
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = setTimeout(() => {
      loadCandidates(role, term, offset, controller.signal).then((page) => {
        if (controller.signal.aborted) return;
        setRows((previous) => offset === 0 ? page : [...previous, ...page]);
        setHasMore(page.length === 30);
      }).catch(() => { if (!controller.signal.aborted) setError('Could not load profiles. Please try again.'); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, term ? 250 : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [role, term, offset, retry]);
  return <View style={styles.stack}>
    <Text style={styles.muted}>Your previous GiG partners appear first. Search by name or @handle to find someone new.</Text>
    <TextInput accessibilityLabel={`Search ${role}s`} autoCapitalize="none" autoCorrect={false} value={query}
      onChangeText={(value) => { setQuery(value); setOffset(0); setRows([]); setHasMore(false); }}
      placeholder={`Search ${role}s…`} placeholderTextColor="#77747d" style={styles.input} />
    {selected && <Text style={styles.accent}>Selected: {selected.display_name}</Text>}
    {rows.map((partner) => <Pressable key={partner.id} accessibilityRole="radio" accessibilityState={{ checked: selected?.id === partner.id }}
      onPress={() => onSelect(partner)} style={[styles.card, selected?.id === partner.id && styles.selectedBorder]}>
      <View style={styles.row}><View style={styles.flex}><Text style={styles.text}>{partner.display_name}</Text>
        <Text style={styles.muted}>@{partner.handle}</Text></View><Text style={styles.accent}>{selected?.id === partner.id ? '✓' : '+'}</Text></View>
      {partner.previous_partner && <Text style={styles.accent}>Previous GiG partner</Text>}
    </Pressable>)}
    {loading && <ActivityIndicator color="#ff5a3d" />}
    {!!error && <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button label="Try again" secondary onPress={() => setRetry((n) => n + 1)} /></>}
    {!loading && !error && !rows.length && <Text style={styles.muted}>{term ? 'No matching profiles. Try another name or handle.' : `No public ${role}s available yet.`}</Text>}
    {hasMore && !error && <Button label="Load more" secondary disabled={loading} onPress={() => setOffset(rows.length)} />}
  </View>;
}

export function BookGiGScreen({ profile, userId }: Props) {
  const own = { id: userId, handle: profile.handle, display_name: profile.display_name, avatar_url: profile.avatar_url,
    role: profile.role, previous_partner: false } as BookingPartner;
  const steps: Step[] = [...(profile.role !== 'venue' ? ['venue' as const] : []), ...(profile.role !== 'artist' ? ['artist' as const] : []), 'schedule', 'details', 'terms', 'review', 'success'];
  const [step, setStep] = useState<Step>(steps[0]);
  const [artist, setArtist] = useState<BookingPartner | null>(profile.role === 'artist' ? own : null);
  const [venue, setVenue] = useState<BookingPartner | null>(profile.role === 'venue' ? own : null);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [start, setStart] = useState('19:00');
  const [end, setEnd] = useState('21:00');
  const [details, setDetails] = useState<BookingDetails>({ ...emptyDetails });
  const [detailsConfirmed, setDetailsConfirmed] = useState(false);
  const [signer, setSigner] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [windows, setWindows] = useState<AvailabilityWindow[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [availabilityRevision, setAvailabilityRevision] = useState(0);
  const [loadedPair, setLoadedPair] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [requestId, setRequestId] = useState('');
  const [cancelVisible, setCancelVisible] = useState(false);
  const [draftVersion, setDraftVersion] = useState(0);
  const submission = useRef({ payload: '', key: '' });
  const busy = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const pair = artist && venue ? `${artist.id}:${venue.id}` : '';
  const interval = showInterval(day, start, end);
  const availabilityReady = !!pair && loadedPair === pair && !availabilityLoading && !availabilityError;
  const scheduleValid = availabilityReady && !!interval && isAvailable(windows, [artist!.id, venue!.id], interval.startsAt, interval.endsAt);
  const detailsValid = !!details.sound_gear && !!details.sound_engineer && paymentCents(details.payment) !== null
    && !!details.perks.trim() && !!details.cancellation_policy.trim() && detailsConfirmed;
  const termsValid = !!signer.trim() && termsAccepted;
  const stepIndex = steps.indexOf(step);
  const valid = step === 'venue' ? !!venue : step === 'artist' ? !!artist : step === 'schedule' ? scheduleValid
    : step === 'details' ? detailsValid : step === 'terms' ? termsValid : step === 'review' ? scheduleValid && detailsValid && termsValid : true;
  useEffect(() => {
    if (!artist || !venue) return;
    let active = true;
    setAvailabilityLoading(true); setAvailabilityError('');
    loadAvailability(artist.id, venue.id).then((rows) => {
      if (active) { setWindows(rows); setLoadedPair(pair); }
    }).catch(() => { if (active) setAvailabilityError('Could not check availability. Try again before continuing.'); })
      .finally(() => { if (active) setAvailabilityLoading(false); });
    return () => { active = false; };
  }, [artist, venue, pair, availabilityRevision]);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [step]);
  function go(next: Step) { setError(''); setStep(next); }
  function changed() { setTermsAccepted(false); setError(''); }
  function scheduleChanged() { setDetailsConfirmed(false); changed(); }
  function updateDetail<K extends keyof BookingDetails>(key: K, value: BookingDetails[K]) {
    setDetails((current) => ({ ...current, [key]: value })); setDetailsConfirmed(false); changed();
  }
  function reset() {
    setArtist(profile.role === 'artist' ? own : null); setVenue(profile.role === 'venue' ? own : null);
    setDay(''); setStart('19:00'); setEnd('21:00'); setDetails({ ...emptyDetails }); setDetailsConfirmed(false);
    setSigner(''); setTermsAccepted(false); setRequestId(''); setCancelVisible(false); setLoadedPair('');
    setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    setDraftVersion((version) => version + 1);
    scroll.current?.scrollTo({ y: 0, animated: false });
    submission.current = { payload: '', key: '' }; go(steps[0]);
  }
  async function submit() {
    if (!valid || busy.current || !interval || !artist || !venue) return;
    busy.current = true; setSubmitting(true); setError('');
    const payload = { artist_id: artist.id, venue_id: venue.id, starts_at: interval.startsAt.toISOString(), ends_at: interval.endsAt.toISOString(),
      time_zone: timeZone, sound_gear: details.sound_gear, sound_engineer: details.sound_engineer, payment_cents: paymentCents(details.payment),
      perks: details.perks.trim(), cancellation_policy: details.cancellation_policy.trim(), signer_name: signer.trim(),
      details_confirmed: detailsConfirmed, terms_accepted: termsAccepted };
    const serialized = JSON.stringify(payload);
    if (submission.current.payload !== serialized) submission.current = { payload: serialized, key: `${userId}:${Date.now()}:${Math.random().toString(36).slice(2)}` };
    try {
      const { data, error: submitError } = await supabase.rpc('submit_gig_request', { payload: { ...payload, request_key: submission.current.key } });
      if (submitError) throw submitError;
      if (typeof data !== 'string') throw new Error('No request confirmation received. Please retry.');
      setRequestId(data); go('success');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : (reason as { message?: string }).message ?? 'Could not submit your request. Please retry.');
      setAvailabilityRevision((n) => n + 1);
    } finally { busy.current = false; setSubmitting(false); }
  }
  const duration = interval ? `${interval.minutes / 60} hours (${interval.minutes} minutes)` : 'Choose a valid time';
  const scheduleText = interval ? `${interval.startsAt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}\n${start} – ${end}${end <= start ? ' (next day)' : ''}\n${timeZone}` : 'Choose a date and time';
  const reviewCard = (title: string, text: string, target: Step | null) => <View style={styles.card} key={title}>
    <View style={styles.row}><Text style={styles.label}>{title}</Text>{target && <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${title}`} disabled={submitting} onPress={() => go(target)}><Text style={styles.link}>Edit</Text></Pressable>}</View>
    <Text style={styles.text}>{text}</Text>
  </View>;
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.header}><Text style={styles.title}>Book a GiG</Text>{step !== 'success' && <Pressable accessibilityRole="button" disabled={submitting} onPress={() => setCancelVisible(true)}><Text style={styles.link}>Cancel booking</Text></Pressable>}</View>
    <View style={styles.progressSection}>
      <View style={styles.row}><Text style={styles.muted}>{step === 'success' ? 'Complete' : `Step ${stepIndex + 1} of ${steps.length - 1}`}</Text><Text style={styles.accent}>{Math.round(stepIndex / (steps.length - 1) * 100)}%</Text></View>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: steps.length - 1, now: stepIndex }} accessibilityLabel="Booking progress" style={styles.track}><View style={[styles.fill, { width: `${stepIndex / (steps.length - 1) * 100}%` }]} /></View>
    </View>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.heading}>{titles[step]}</Text>
      {(step === 'artist' || step === 'venue') && <PartnerPicker key={`${draftVersion}:${step}`} role={step} selected={step === 'artist' ? artist : venue} onSelect={(partner) => {
        if ((step === 'artist' ? artist : venue)?.id === partner.id) return;
        if (step === 'artist') setArtist(partner); else setVenue(partner);
        setDay(''); setLoadedPair(''); setDetailsConfirmed(false); changed();
      }} />}
      {step === 'schedule' && <View style={styles.stack}>
        <Text style={styles.muted}>{artist?.display_name} × {venue?.display_name}</Text>
        <Text style={styles.muted}>All times are in {timeZone} (your device’s time zone). Shows can be requested up to one year ahead.</Text>
        {availabilityLoading && <ActivityIndicator color="#ff5a3d" />}
        {!!availabilityError && <Text accessibilityRole="alert" style={styles.error}>{availabilityError}</Text>}
        <Button secondary label={availabilityLoading ? 'Checking availability…' : 'Refresh availability'} disabled={availabilityLoading} onPress={() => setAvailabilityRevision((n) => n + 1)} />
        {availabilityReady && <>
          {[artist!, venue!].map((partner) => <Text key={partner.id} style={styles.muted}>{partner.display_name}: {windows.some((w) => w.profile_id === partner.id && w.available) ? 'published availability' : 'availability not published; time is proposed for confirmation'}.</Text>)}
          <BookingCalendar month={month} onMonth={setMonth} day={day} onDay={(value) => { setDay(value); scheduleChanged(); }}
            windows={windows} ids={[artist!.id, venue!.id]} start={start} end={end} />
        </>}
        <View style={styles.row}><View style={styles.flex}><Field label="Start (24-hour HH:MM)" value={start} onChange={(v) => { setStart(v); scheduleChanged(); }} maxLength={5} placeholder="19:00" /></View>
          <View style={styles.flex}><Field label="End (24-hour HH:MM)" value={end} onChange={(v) => { setEnd(v); scheduleChanged(); }} maxLength={5} placeholder="21:00" /></View></View>
        <Text style={styles.muted}>An end time at or before the start finishes the next day. Duration: {duration}.</Text>
        {day && <Text style={styles.accent}>Selected: {day}</Text>}
        {!!day && !scheduleValid && !availabilityLoading && <Text style={styles.error}>This time is unavailable or invalid. Choose a suggested time or adjust the date and times.</Text>}
        {day && availabilityReady && <View style={styles.stack}><Text style={styles.label}>Suggested start times · same duration</Text><View style={styles.wrap}>
          {suggestedSlots(day, start, end, windows, [artist!.id, venue!.id]).map((slot) => <Pressable accessibilityRole="button" key={slot.start} onPress={() => { setStart(slot.start); setEnd(slot.end); scheduleChanged(); }} style={[styles.chip, slot.start === start && styles.selectedBorder]}><Text style={styles.text}>{slot.start}</Text></Pressable>)}
        </View></View>}
      </View>}
      {step === 'details' && <View style={styles.stack}>
        <Text style={styles.muted}>Set the proposed responsibilities. Both parties will review these before confirming the show.</Text>
        {(['sound_gear', 'sound_engineer'] as const).map((key) => <View style={styles.field} key={key}><Text style={styles.label}>{key === 'sound_gear' ? 'Who provides sound gear (amps, microphones, etc.)?' : 'Who provides the sound tech / engineer?'}</Text><View style={styles.row}>
          {(['artist', 'venue'] as const).map((option) => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: details[key] === option }} onPress={() => updateDetail(key, option)} style={[styles.chip, details[key] === option && styles.selectedBorder]}><Text style={styles.text}>{option === 'artist' ? 'Artist' : 'Venue'}</Text></Pressable>)}
        </View></View>)}
        <View style={styles.card}><Text style={styles.label}>Show duration</Text><Text style={styles.text}>{duration}</Text><Button secondary label="Edit date & time" onPress={() => go('schedule')} /></View>
        <Field label="Artist payment (USD)" value={details.payment} numeric maxLength={10} onChange={(v) => updateDetail('payment', v)} placeholder="e.g. 500.00" />
        <Text style={styles.muted}>Enter 0 for an unpaid show. This request does not collect or transfer payment.</Text>
        <Field label="Artist perks / food & drink comps" value={details.perks} multiline onChange={(v) => updateDetail('perks', v)} placeholder="Describe the comps, or enter None." />
        <Field label="Cancellation policy" value={details.cancellation_policy} multiline maxLength={4000} onChange={(v) => updateDetail('cancellation_policy', v)} placeholder="Specify notice, fees, and any exceptions." />
        <Check checked={detailsConfirmed} onPress={() => { setDetailsConfirmed(!detailsConfirmed); changed(); }} label="I have reviewed the sound gear, engineer, duration, payment, perks, and cancellation disclosures." />
      </View>}
      {step === 'terms' && <View style={styles.stack}>
        <View style={styles.card}><Text style={styles.text}>{AGREEMENT}</Text></View>
        <Field label="Your signature (full name)" value={signer} maxLength={200} onChange={(v) => { setSigner(v); setTermsAccepted(false); }} placeholder="Type your full name" />
        <Check checked={termsAccepted} onPress={() => setTermsAccepted(!termsAccepted)} label="I acknowledge this placeholder agreement and sign this proposal. Artist and Venue acceptance is still required." />
      </View>}
      {step === 'review' && <View style={styles.stack}>
        <Text style={styles.muted}>Check every detail before sending. Your GiG remains a request until both parties agree.</Text>
        {reviewCard('Venue', `${venue?.display_name}\n@${venue?.handle}`, profile.role === 'venue' ? null : 'venue')}
        {reviewCard('Artist', `${artist?.display_name}\n@${artist?.handle}`, profile.role === 'artist' ? null : 'artist')}
        {profile.role === 'booker' && <Text style={styles.text}>Booker: {profile.display_name} (@{profile.handle})</Text>}
        {reviewCard('Date & time', `${scheduleText}\nDuration: ${duration}`, 'schedule')}
        {reviewCard('Details & disclosures', `Sound gear: ${details.sound_gear}\nSound engineer: ${details.sound_engineer}\nArtist payment: $${((paymentCents(details.payment) ?? 0) / 100).toFixed(2)} USD\nPerks: ${details.perks}\nCancellation: ${details.cancellation_policy}`, 'details')}
        {reviewCard('Agreement', `Placeholder agreement · v1\nSigned by: ${signer}\nArtist and Venue acceptance pending.`, 'terms')}
        {!termsValid && <Text style={styles.error}>The proposal changed. Review and sign the agreement again.</Text>}
        {!scheduleValid && <Text style={styles.error}>Review the date and time before submitting.</Text>}
        <Text style={styles.muted}>A notification will be sent to the Artist, Venue{profile.role === 'booker' ? ', and you as the Booker' : ', and you'}.</Text>
      </View>}
      {step === 'success' && <View style={styles.stack}>
        <Text style={styles.successMark}>✓</Text><Text style={styles.text}>{artist?.display_name} at {venue?.display_name}</Text>
        <Text style={styles.text}>{scheduleText}</Text><Text style={styles.muted}>Your request was saved and in-app notifications were sent to the Artist, Venue, and sender. The show is awaiting acceptance.</Text>
        <Text selectable style={styles.muted}>Request ID: {requestId}</Text><Button label="Book another GiG" onPress={reset} />
      </View>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </ScrollView>
    {step !== 'success' && <View style={styles.footer}>
      {stepIndex > 0 && <Button secondary label="Back" disabled={submitting} onPress={() => go(steps[stepIndex - 1])} />}
      <View style={styles.flex}><Button label={submitting ? 'Submitting…' : step === 'review' ? 'Submit GiG request' : 'Continue'} disabled={!valid || submitting} onPress={() => step === 'review' ? void submit() : go(steps[stepIndex + 1])} /></View>
    </View>}
    <Modal transparent visible={cancelVisible} animationType="fade" onRequestClose={() => setCancelVisible(false)}>
      <View style={styles.backdrop}><View accessibilityViewIsModal style={[styles.card, styles.dialog]}>
        <Text style={styles.heading}>Start over?</Text><Text style={styles.text}>Cancel this draft and clear all booking details?</Text>
        <Button label="Cancel booking & start over" onPress={reset} /><Button secondary label="Keep booking" onPress={() => setCancelVisible(false)} />
      </View></View>
    </Modal>
  </KeyboardAvoidingView>;
}

function suggestedSlots(day: string, start: string, end: string, windows: AvailabilityWindow[], ids: string[]) {
  const duration = showInterval(day, start, end)?.minutes ?? 120;
  const slots: { start: string; end: string }[] = [];
  for (let minute = 0; minute < 1440; minute += 30) {
    const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    const endMinutes = (minute + duration) % 1440;
    const finish = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`;
    const candidate = showInterval(day, time, finish);
    if (candidate && isAvailable(windows, ids, candidate.startsAt, candidate.endsAt)) slots.push({ start: time, end: finish });
  }
  return slots;
}
function BookingCalendar({ month, onMonth, day, onDay, windows, ids, start, end }: {
  month: Date; onMonth: (date: Date) => void; day: string; onDay: (day: string) => void;
  windows: AvailabilityWindow[]; ids: string[]; start: string; end: string;
}) {
  const today = new Date();
  const maxDate = new Date(today); maxDate.setFullYear(maxDate.getFullYear() + 1);
  const first = month.getDay();
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((first + length) / 7) * 7;
  const shiftMonth = (by: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  return <View style={styles.card}>
    <View style={styles.row}><Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={month <= new Date(today.getFullYear(), today.getMonth(), 1)} onPress={() => shiftMonth(-1)} style={styles.monthButton}><Text style={styles.link}>‹</Text></Pressable>
      <Text style={styles.text}>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={month >= new Date(maxDate.getFullYear(), maxDate.getMonth(), 1)} onPress={() => shiftMonth(1)} style={styles.monthButton}><Text style={styles.link}>›</Text></Pressable></View>
    <View style={styles.calendarGrid}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <Text key={i} style={styles.weekday}>{d}</Text>)}
      {Array.from({ length: cells }, (_, i) => {
        const number = i - first + 1;
        if (number < 1 || number > length) return <View key={i} style={styles.dayCell} />;
        const date = new Date(month.getFullYear(), month.getMonth(), number);
        const key = dateKey(date);
        const manual = showInterval(key, start, end);
        const enabled = key >= dateKey(today) && key <= dateKey(maxDate)
          && ((!!manual && isAvailable(windows, ids, manual.startsAt, manual.endsAt)) || suggestedSlots(key, start, end, windows, ids).length > 0);
        return <Pressable key={i} accessibilityLabel={`${date.toLocaleDateString()}${enabled ? ', time can be requested' : ', unavailable'}`} accessibilityRole="button"
          accessibilityState={{ selected: key === day, disabled: !enabled }} disabled={!enabled} onPress={() => onDay(key)} style={[styles.dayCell, key === day && styles.selected, !enabled && styles.disabled]}>
          <Text style={styles.text}>{number}</Text>{enabled && <View style={styles.dot} />}
        </Pressable>;
      })}
    </View><Text style={styles.muted}>● Time can be requested · dimmed dates unavailable</Text>
  </View>;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1, paddingTop: 42 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 58 },
  title: { color: '#f9f7f2', fontSize: 20, fontWeight: '800' }, heading: { color: '#f9f7f2', fontSize: 25, fontWeight: '800', marginBottom: 18 },
  progressSection: { paddingHorizontal: 20, paddingBottom: 16, gap: 10, borderBottomColor: '#29292f', borderBottomWidth: 1 },
  track: { height: 5, backgroundColor: '#29292f', borderRadius: 3, overflow: 'hidden' }, fill: { height: 5, backgroundColor: '#ff5a3d' },
  content: { padding: 20, paddingBottom: 36 }, stack: { gap: 14 }, row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: 12 }, flex: { flex: 1 },
  text: { color: '#f9f7f2', fontSize: 15, lineHeight: 23 }, muted: { color: '#aaa7ae', fontSize: 13, lineHeight: 20 },
  accent: { color: '#ff8068', fontSize: 13, fontWeight: '700' }, link: { color: '#ff8068', fontSize: 14, fontWeight: '700' }, label: { color: '#c5c1cb', fontSize: 13, fontWeight: '700', lineHeight: 20 },
  card: { backgroundColor: '#19191d', borderColor: '#34313b', borderRadius: 14, borderWidth: 1, padding: 16, gap: 9 },
  field: { gap: 9 }, input: { backgroundColor: '#211f26', borderColor: '#34313b', borderWidth: 1, borderRadius: 10, color: '#f9f7f2', fontSize: 15, padding: 14, minHeight: 48 },
  multiline: { minHeight: 94, textAlignVertical: 'top' }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#45434b', backgroundColor: '#19191d' }, selectedBorder: { borderColor: '#ff5a3d', backgroundColor: '#30201e' },
  checkRow: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingVertical: 10 }, checkbox: { width: 25, height: 25, borderColor: '#77747d', borderWidth: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' }, selected: { backgroundColor: '#b4422e', borderColor: '#ff5a3d' },
  button: { alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: '#ff5a3d', paddingHorizontal: 16, paddingVertical: 14, minHeight: 48 }, buttonText: { color: '#100d0c', fontSize: 14, fontWeight: '800' }, secondary: { backgroundColor: '#211f26' }, disabled: { opacity: 0.35 },
  footer: { flexDirection: 'row', gap: 12, padding: 16, borderTopColor: '#29292f', borderTopWidth: 1 }, error: { color: '#ff9d8b', fontSize: 14, lineHeight: 21, marginTop: 10 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' }, weekday: { width: '14.2857%', textAlign: 'center', color: '#aaa7ae', fontSize: 12, paddingVertical: 8 },
  dayCell: { width: '14.2857%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }, dot: { width: 4, height: 4, backgroundColor: '#65c98c', borderRadius: 2 }, monthButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  successMark: { color: '#65c98c', fontSize: 60, textAlign: 'center' }, backdrop: { flex: 1, backgroundColor: '#000b', justifyContent: 'center', padding: 24 }, dialog: { width: '100%', maxWidth: 440, alignSelf: 'center' },
});
