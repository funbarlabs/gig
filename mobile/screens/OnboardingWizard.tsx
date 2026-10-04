import type { Session } from '@supabase/supabase-js';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { supabase } from '../lib/supabase';

export const GENRES = ['Rock', 'Pop', 'Hip-Hop', 'Electronic', 'Country', 'Jazz', 'Folk', 'Metal'];
export const SCENES = ['All ages', 'DIY', 'Nightlife', 'Festivals', 'Listening room'];

export type OnboardingRole = 'artist' | 'venue' | 'booker' | 'audience';

type Props = {
  role: OnboardingRole;
  session: Session;
  onComplete: () => void;
};

type FormState = {
  handle: string;
  fullName: string;
  bio: string;
  city: string;
  state: string;
  address: string;
  isPublic: boolean;
  genres: string[];
  scenes: string[];
  soundGear: boolean;
  artistPerks: string;
  representationScope: 'Artists' | 'Venues' | 'Both';
};

const stepTitles: Record<OnboardingRole, string[]> = {
  audience: ['Handle & Bio', 'Location', 'Music Preferences'],
  artist: ['Artist Identity', 'Location', 'Music & Scene Info'],
  venue: ['Venue Identity', 'Address & Location', 'Hosting Specs'],
  booker: ['Booker Identity', 'Representation Scope', 'Managed Styles'],
};

const normalizeHandle = (value: string) => value.toLowerCase().replace(/[^a-z0-9_]/g, '');

export function OnboardingWizard({ role, session, onComplete }: Props) {
  const defaultHandle = useMemo(() => {
    const prefix = normalizeHandle(session.user.email?.split('@')[0] ?? 'musicfan').slice(0, 25);
    return `${prefix || 'musicfan'}${Math.floor(1000 + Math.random() * 9000)}`;
  }, [session.user.email]);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>({
    handle: defaultHandle,
    fullName: '',
    bio: '',
    city: '',
    state: '',
    address: '',
    isPublic: true,
    genres: [],
    scenes: [],
    soundGear: false,
    artistPerks: '',
    representationScope: 'Both',
  });
  const titles = stepTitles[role];

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const toggleChoice = (key: 'genres' | 'scenes', value: string) => {
    const values = form[key];
    update(key, values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);
  };

  const validateIdentity = async () => {
    if (!/^[a-z0-9_]{3,30}$/.test(form.handle)) {
      Alert.alert('Choose another handle', 'Use 3–30 lowercase letters, numbers, or underscores.');
      return false;
    }
    if (role !== 'audience' && !form.fullName.trim()) {
      Alert.alert('Name required', `Enter your ${role === 'artist' ? 'artist or band' : role === 'venue' ? 'venue' : 'agency or booker'} name.`);
      return false;
    }
    const { data, error } = await supabase.rpc('is_handle_available', { candidate: form.handle });
    if (error) {
      Alert.alert('Could not check handle', error.message);
      return false;
    }
    if (!data) {
      Alert.alert('Handle unavailable', 'That handle is already in use. Try another one.');
      return false;
    }
    return true;
  };

  const save = async () => {
    setSaving(true);
    const roleMetadata = role === 'booker'
      ? { genres: form.genres, scene_types: form.scenes, primary_focus: form.representationScope }
      : role === 'venue'
        ? { genres_hosted: form.genres, scene_types_hosted: form.scenes, provides_sound_gear: form.soundGear, artist_perks: form.artistPerks.trim() }
        : role === 'artist'
          ? { genres: form.genres, scene_types: form.scenes, has_sound_gear: form.soundGear }
          : { genres: form.genres, scene_types: form.scenes };
    const { error } = await supabase.from('profiles').update({
      handle: form.handle,
      full_name: form.fullName.trim() || null,
      display_name: form.fullName.trim() || form.handle,
      bio: form.bio.trim() || null,
      city: form.city.trim() || null,
      state: form.state.trim() || null,
      address: role === 'venue' ? form.address.trim() || null : null,
      is_public: form.isPublic,
      metadata: roleMetadata,
      onboarding_completed: true,
    }).eq('id', session.user.id);
    setSaving(false);
    if (error) Alert.alert('Could not finish setup', error.code === '23505' ? 'That handle was just claimed. Try another one.' : error.message);
    else onComplete();
  };

  const advance = async () => {
    if (step === 0 && !(await validateIdentity())) return;
    if (step === titles.length - 1) await save();
    else setStep((current) => current + 1);
  };

  const choiceList = (label: string, key: 'genres' | 'scenes', choices: string[]) => (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>{choices.map((choice) => {
        const selected = form[key].includes(choice);
        return <Pressable key={choice} onPress={() => toggleChoice(key, choice)} style={[styles.choice, selected && styles.choiceSelected]}>
          <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{choice}</Text>
        </Pressable>;
      })}</View>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>SET UP YOUR {role.toUpperCase()} PROFILE</Text>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${((step + 1) / titles.length) * 100}%` }]} /></View>
        <Text style={styles.stepCount}>Step {step + 1} of {titles.length}</Text>
        <Text style={styles.title}>{titles[step]}</Text>

        {step === 0 && <View style={styles.form}>
          {role !== 'audience' && <TextInput onChangeText={(value) => update('fullName', value)} placeholder={role === 'artist' ? 'Artist / band name' : role === 'venue' ? 'Venue name' : 'Agency / booker name'} placeholderTextColor="#7d7a83" style={styles.input} value={form.fullName} />}
          <TextInput autoCapitalize="none" autoCorrect={false} onChangeText={(value) => update('handle', normalizeHandle(value))} placeholder="Handle" placeholderTextColor="#7d7a83" style={styles.input} value={form.handle} />
          <Text style={styles.hint}>Your unique profile URL will use this handle.</Text>
          <TextInput multiline onChangeText={(value) => update('bio', value)} placeholder="Tell the scene about yourself (optional)" placeholderTextColor="#7d7a83" style={[styles.input, styles.textArea]} value={form.bio} />
          <View style={styles.switchRow}><View><Text style={styles.label}>Public profile</Text><Text style={styles.hint}>Let the GiG community discover you.</Text></View><Switch onValueChange={(value) => update('isPublic', value)} trackColor={{ false: '#4a4652', true: '#ff5a3d' }} value={form.isPublic} /></View>
        </View>}

        {step === 1 && role !== 'booker' && <View style={styles.form}>
          {role === 'venue' && <TextInput onChangeText={(value) => update('address', value)} placeholder="Full street address" placeholderTextColor="#7d7a83" style={styles.input} value={form.address} />}
          <TextInput onChangeText={(value) => update('city', value)} placeholder="City" placeholderTextColor="#7d7a83" style={styles.input} value={form.city} />
          <TextInput autoCapitalize="characters" maxLength={2} onChangeText={(value) => update('state', value.toUpperCase())} placeholder="State" placeholderTextColor="#7d7a83" style={styles.input} value={form.state} />
        </View>}

        {step === 1 && role === 'booker' && <View style={styles.form}><Text style={styles.label}>Primary focus</Text><View style={styles.choices}>{(['Artists', 'Venues', 'Both'] as const).map((scope) => <Pressable key={scope} onPress={() => update('representationScope', scope)} style={[styles.choice, form.representationScope === scope && styles.choiceSelected]}><Text style={[styles.choiceText, form.representationScope === scope && styles.choiceTextSelected]}>{scope}</Text></Pressable>)}</View></View>}

        {step === 2 && <View style={styles.form}>
          {choiceList(role === 'venue' ? 'Genres hosted' : role === 'booker' ? 'Genres managed' : 'Genres', 'genres', GENRES)}
          {choiceList(role === 'venue' ? 'Scene types hosted' : role === 'booker' ? 'Scene types managed' : 'Scene types', 'scenes', SCENES)}
          {(role === 'artist' || role === 'venue') && <View style={styles.switchRow}><Text style={styles.label}>{role === 'artist' ? 'I have sound gear' : 'Venue provides sound gear'}</Text><Switch onValueChange={(value) => update('soundGear', value)} trackColor={{ false: '#4a4652', true: '#ff5a3d' }} value={form.soundGear} /></View>}
          {role === 'venue' && <TextInput multiline onChangeText={(value) => update('artistPerks', value)} placeholder="Artist perks (drinks, parking, green room…)" placeholderTextColor="#7d7a83" style={[styles.input, styles.textArea]} value={form.artistPerks} />}
        </View>}

        <View style={styles.actions}>
          {step > 0 && <Pressable disabled={saving} onPress={() => setStep((current) => current - 1)} style={styles.backButton}><Text style={styles.backText}>Back</Text></Pressable>}
          <Pressable disabled={saving} onPress={advance} style={styles.primaryButton}>{saving ? <ActivityIndicator color="#121116" /> : <Text style={styles.primaryText}>{step === titles.length - 1 ? 'Finish Setup' : 'Continue'}</Text>}</Pressable>
        </View>
        {step > 0 && <Pressable disabled={saving} onPress={advance} style={styles.skipButton}><Text style={styles.skipText}>Skip for Now</Text></Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121116' },
  content: { flexGrow: 1, padding: 24, paddingBottom: 40, paddingTop: 56 },
  eyebrow: { color: '#ff5a3d', fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  progressTrack: { backgroundColor: '#34313b', borderRadius: 4, height: 6, marginTop: 18, overflow: 'hidden' },
  progressFill: { backgroundColor: '#ff5a3d', height: '100%' },
  stepCount: { color: '#8f8a96', fontSize: 13, marginTop: 12 },
  title: { color: '#f8f5ef', fontSize: 34, fontWeight: '800', marginBottom: 28, marginTop: 5 },
  form: { gap: 14 },
  fieldGroup: { gap: 10, marginBottom: 8 },
  input: { backgroundColor: '#211f26', borderColor: '#34313b', borderRadius: 12, borderWidth: 1, color: '#f8f5ef', fontSize: 16, paddingHorizontal: 16, paddingVertical: 15 },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  label: { color: '#d3cfd8', fontSize: 14, fontWeight: '700' },
  hint: { color: '#8f8a96', fontSize: 13, lineHeight: 18 },
  switchRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { borderColor: '#4a4652', borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  choiceSelected: { backgroundColor: '#ff5a3d', borderColor: '#ff5a3d' },
  choiceText: { color: '#c2bec8', fontWeight: '600' },
  choiceTextSelected: { color: '#121116' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 'auto', paddingTop: 34 },
  primaryButton: { alignItems: 'center', backgroundColor: '#ff5a3d', borderRadius: 12, flex: 1, padding: 17 },
  primaryText: { color: '#121116', fontSize: 16, fontWeight: '800' },
  backButton: { alignItems: 'center', borderColor: '#4a4652', borderRadius: 12, borderWidth: 1, padding: 17 },
  backText: { color: '#d3cfd8', fontWeight: '700' },
  skipButton: { alignItems: 'center', padding: 14 },
  skipText: { color: '#a9a5af', fontSize: 14, fontWeight: '600' },
});
