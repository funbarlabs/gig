import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Image,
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
import { GENRES, SCENES } from './OnboardingWizard';
import type { ProfileScreenProfile } from './ProfileScreen';

type Props = {
  profile: ProfileScreenProfile;
  onCancel: () => void;
  onSaved: (profile: ProfileScreenProfile) => void;
};

type Metadata = {
  genres?: string[];
  genres_hosted?: string[];
  scene_types?: string[];
  scene_types_hosted?: string[];
  has_sound_gear?: boolean;
  provides_sound_gear?: boolean;
  artist_perks?: string;
  primary_focus?: 'Artists' | 'Venues' | 'Both';
  [key: string]: unknown;
};

const normalizeHandle = (value: string) => value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30);

export function EditProfileScreen({ onCancel, onSaved, profile }: Props) {
  const initialMetadata = profile.metadata as Metadata;
  const genreKey = profile.role === 'venue' ? 'genres_hosted' : 'genres';
  const sceneKey = profile.role === 'venue' ? 'scene_types_hosted' : 'scene_types';
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [city, setCity] = useState(profile.city ?? '');
  const [state, setState] = useState(profile.state ?? '');
  const [isPublic, setIsPublic] = useState(profile.is_public);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [genres, setGenres] = useState<string[]>((initialMetadata[genreKey] as string[] | undefined) ?? []);
  const [scenes, setScenes] = useState<string[]>((initialMetadata[sceneKey] as string[] | undefined) ?? []);
  const [soundGear, setSoundGear] = useState(Boolean(profile.role === 'venue' ? initialMetadata.provides_sound_gear : initialMetadata.has_sound_gear));
  const [artistPerks, setArtistPerks] = useState(initialMetadata.artist_perks ?? '');
  const [representationScope, setRepresentationScope] = useState(initialMetadata.primary_focus ?? 'Both');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const initial = (displayName || handle || 'G').charAt(0).toUpperCase();

  const toggle = (values: string[], setValues: (values: string[]) => void, value: string) =>
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  const uploadAvatar = async (source: 'camera' | 'library') => {
    if (uploading || saving) return;
    setUploading(true);
    try {
      const permission = source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission required', `Please allow access to your ${source === 'camera' ? 'camera' : 'photos'} to update your picture.`);
        return;
      }
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], base64: true, mediaTypes: ['images'], quality: 0.72 })
        : await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], base64: true, mediaTypes: ['images'], quality: 0.72 });
      if (result.canceled) return;

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw userError ?? new Error('You must be signed in.');
      const asset = result.assets[0];
      if (!asset) throw new Error('No picture was selected. Please try again.');
      const bytes = asset.base64
        ? Uint8Array.from(atob(asset.base64), (character) => character.charCodeAt(0)).buffer
        : asset.file
        ? await asset.file.arrayBuffer()
        : await (await fetch(asset.uri)).arrayBuffer();
      if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('Please choose a picture smaller than 5 MB.');
      // ImagePicker's base64 payload is JPEG data, even when the source asset has another MIME type.
      const contentType = asset.base64 ? 'image/jpeg' : asset.mimeType ?? 'image/jpeg';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
        throw new Error('Please choose a JPEG, PNG, or WebP picture.');
      }
      const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
      const path = `${userData.user.id}/avatar-${Date.now()}.${extension}`;
      const { error } = await supabase.storage.from('avatars').upload(path, bytes, {
        contentType,
        upsert: false,
      });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      setAvatarUrl(data.publicUrl);
    } catch (error) {
      Alert.alert('Could not upload picture', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const chooseAvatarSource = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { cancelButtonIndex: 2, options: ['Choose from library', 'Take photo', 'Cancel'] },
        (index) => { if (index === 0) void uploadAvatar('library'); else if (index === 1) void uploadAvatar('camera'); },
      );
      return;
    }
    Alert.alert('Edit picture or avatar', undefined, [
      { text: 'Choose from library', onPress: () => void uploadAvatar('library') },
      { text: 'Take photo', onPress: () => void uploadAvatar('camera') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const save = async () => {
    const cleanHandle = normalizeHandle(handle);
    if (!displayName.trim()) return Alert.alert('Display name required', 'Enter a name for your profile.');
    if (!/^[a-z0-9_]{3,30}$/.test(cleanHandle)) return Alert.alert('Choose another handle', 'Use 3–30 lowercase letters, numbers, or underscores.');
    setSaving(true);
    const { data: available, error: availabilityError } = await supabase.rpc('is_handle_available', { candidate: cleanHandle });
    if (availabilityError || !available) {
      setSaving(false);
      Alert.alert(availabilityError ? 'Could not check handle' : 'Handle unavailable', availabilityError?.message ?? 'That handle is already in use.');
      return;
    }
    const metadata: Metadata = { ...initialMetadata, [genreKey]: genres, [sceneKey]: scenes };
    if (profile.role === 'artist') metadata.has_sound_gear = soundGear;
    if (profile.role === 'venue') {
      metadata.provides_sound_gear = soundGear;
      metadata.artist_perks = artistPerks.trim();
    }
    if (profile.role === 'booker') metadata.primary_focus = representationScope;
    const updates = {
      avatar_url: avatarUrl,
      bio: bio.trim() || null,
      city: city.trim() || null,
      display_name: displayName.trim(),
      handle: cleanHandle,
      is_public: isPublic,
      metadata,
      state: state.trim().toUpperCase() || null,
    };
    const { error } = await supabase.from('profiles').update(updates).eq('id', (await supabase.auth.getUser()).data.user?.id);
    setSaving(false);
    if (error) Alert.alert('Could not save profile', error.code === '23505' ? 'That handle was just claimed. Try another one.' : error.message);
    else onSaved({ ...profile, ...updates });
  };

  const choices = (label: string, values: string[], setValues: (values: string[]) => void, options: string[]) => (
    <View style={styles.fieldGroup}><Text style={styles.label}>{label}</Text><View style={styles.choices}>{options.map((option) => {
      const selected = values.includes(option);
      return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} key={option} onPress={() => toggle(values, setValues, option)} style={[styles.choice, selected && styles.choiceSelected]}><Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option}</Text></Pressable>;
    })}</View></View>
  );

  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
    <View style={styles.header}>
      <Pressable disabled={saving} hitSlop={10} onPress={onCancel}><Text style={styles.headerAction}>Cancel</Text></Pressable>
      <Text style={styles.title}>Edit Profile</Text>
      <Pressable disabled={saving || uploading} hitSlop={10} onPress={() => void save()}>{saving ? <ActivityIndicator color="#ff5a3d" /> : <Text style={[styles.headerAction, styles.save]}>Save</Text>}</Pressable>
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.pictureBlock}>
        {avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.initial}>{initial}</Text></View>}
        <Pressable disabled={uploading || saving} onPress={chooseAvatarSource} style={styles.pictureButton}>{uploading ? <ActivityIndicator color="#ff5a3d" /> : <Text style={styles.pictureButtonText}>Edit picture or avatar</Text>}</Pressable>
      </View>

      <View style={styles.section}>
        <LabeledInput label="Display Name" onChangeText={setDisplayName} value={displayName} />
        <LabeledInput autoCapitalize="none" autoCorrect={false} label="Handle" onChangeText={(value) => setHandle(normalizeHandle(value))} prefix="@" value={handle} />
        <LabeledInput label="Bio / Description" multiline onChangeText={setBio} value={bio} />
        <Text style={styles.label}>Local Area</Text><View style={styles.row}><TextInput onChangeText={setCity} placeholder="City" placeholderTextColor="#77747d" style={[styles.input, styles.flex]} value={city} /><TextInput autoCapitalize="characters" maxLength={2} onChangeText={(value) => setState(value.toUpperCase())} placeholder="State" placeholderTextColor="#77747d" style={[styles.input, styles.stateInput]} value={state} /></View>
        <View style={styles.switchRow}><View style={styles.flex}><Text style={styles.label}>Public profile</Text><Text style={styles.hint}>Allow people in the GiG community to discover you.</Text></View><Switch onValueChange={setIsPublic} trackColor={{ false: '#45434b', true: '#ff5a3d' }} value={isPublic} /></View>
      </View>

      <View style={styles.section}><Text style={styles.sectionTitle}>Preferences</Text>
        {choices(profile.role === 'venue' ? 'Genres hosted' : profile.role === 'booker' ? 'Genres managed' : 'Genres', genres, setGenres, GENRES)}
        {choices('Music scene types', scenes, setScenes, SCENES)}
        {(profile.role === 'artist' || profile.role === 'venue') && <View style={styles.switchRow}><Text style={styles.label}>{profile.role === 'artist' ? 'I have sound gear' : 'Venue provides sound gear'}</Text><Switch onValueChange={setSoundGear} trackColor={{ false: '#45434b', true: '#ff5a3d' }} value={soundGear} /></View>}
        {profile.role === 'venue' && <LabeledInput label="Perks for Artists" multiline onChangeText={setArtistPerks} value={artistPerks} />}
        {profile.role === 'booker' && <View style={styles.fieldGroup}><Text style={styles.label}>Representation Scope</Text><View style={styles.choices}>{(['Artists', 'Venues', 'Both'] as const).map((scope) => <Pressable accessibilityRole="radio" accessibilityState={{ checked: representationScope === scope }} key={scope} onPress={() => setRepresentationScope(scope)} style={[styles.choice, representationScope === scope && styles.choiceSelected]}><Text style={[styles.choiceText, representationScope === scope && styles.choiceTextSelected]}>{scope}</Text></Pressable>)}</View></View>}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

type InputProps = React.ComponentProps<typeof TextInput> & { label: string; prefix?: string };
function LabeledInput({ label, multiline, prefix, ...props }: InputProps) {
  return <View style={styles.fieldGroup}><Text style={styles.label}>{label}</Text><View style={[styles.inputWrap, multiline && styles.textArea]}>{prefix && <Text style={styles.prefix}>{prefix}</Text>}<TextInput multiline={multiline} placeholderTextColor="#77747d" style={[styles.innerInput, multiline && styles.multilineInput]} {...props} /></View></View>;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1 },
  header: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', minHeight: 96, paddingHorizontal: 20, paddingTop: 38 },
  headerAction: { color: '#d5d1d8', fontSize: 16 }, save: { color: '#ff6b50', fontWeight: '800' }, title: { color: '#f9f7f2', fontSize: 17, fontWeight: '800' },
  content: { paddingBottom: 50 }, pictureBlock: { alignItems: 'center', paddingVertical: 24 }, avatar: { borderRadius: 54, height: 108, width: 108 }, avatarPlaceholder: { alignItems: 'center', backgroundColor: '#29282e', borderColor: '#45434b', borderWidth: 1, justifyContent: 'center' }, initial: { color: '#ff5a3d', fontSize: 42, fontWeight: '800' }, pictureButton: { minHeight: 38, paddingHorizontal: 16, paddingTop: 13 }, pictureButtonText: { color: '#ff745b', fontSize: 14, fontWeight: '800' },
  section: { borderTopColor: '#29292f', borderTopWidth: StyleSheet.hairlineWidth, gap: 18, padding: 20 }, sectionTitle: { color: '#f9f7f2', fontSize: 19, fontWeight: '800' }, fieldGroup: { gap: 8 }, label: { color: '#d5d1d8', fontSize: 14, fontWeight: '700' }, hint: { color: '#85818b', fontSize: 12, lineHeight: 17, marginTop: 3 },
  input: { backgroundColor: '#19191d', borderColor: '#36353c', borderRadius: 10, borderWidth: 1, color: '#f9f7f2', fontSize: 15, paddingHorizontal: 14, paddingVertical: 13 }, inputWrap: { alignItems: 'center', backgroundColor: '#19191d', borderColor: '#36353c', borderRadius: 10, borderWidth: 1, flexDirection: 'row', paddingHorizontal: 14 }, innerInput: { color: '#f9f7f2', flex: 1, fontSize: 15, paddingVertical: 13 }, prefix: { color: '#85818b', fontSize: 15 }, textArea: { alignItems: 'flex-start', minHeight: 104 }, multilineInput: { minHeight: 100, textAlignVertical: 'top' }, row: { flexDirection: 'row', gap: 10 }, flex: { flex: 1 }, stateInput: { width: 90 }, switchRow: { alignItems: 'center', flexDirection: 'row', gap: 16, justifyContent: 'space-between', paddingVertical: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { borderColor: '#45434b', borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 }, choiceSelected: { backgroundColor: '#ff5a3d', borderColor: '#ff5a3d' }, choiceText: { color: '#c2bec8', fontSize: 13, fontWeight: '600' }, choiceTextSelected: { color: '#121116' },
});
