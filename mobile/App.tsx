import { StatusBar } from 'expo-status-bar';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { supabase } from './lib/supabase';
import { OnboardingWizard, type OnboardingRole } from './screens/OnboardingWizard';

const roles = ['artist', 'venue', 'booker', 'audience'] as const;
type SignupRole = (typeof roles)[number];
type Profile = {
  display_name: string;
  role: SignupRole | 'staff';
  onboarding_completed: boolean;
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<SignupRole>('artist');
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileLoadAttempt, setProfileLoadAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) setProfile(null);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;

    let active = true;
    setProfile(null);
    setProfileError(null);
    setProfileLoading(true);

    const loadProfile = async () => {
      const selectProfile = () => supabase
        .from('profiles')
        .select('display_name, role, onboarding_completed')
        .eq('id', session.user.id)
        .maybeSingle();

      let result = await selectProfile();

      // Accounts created before the profile trigger was installed can have no
      // profile row. Repair those accounts rather than failing `.single()`.
      if (!result.error && !result.data) {
        const { error: repairError } = await supabase.rpc('ensure_current_user_profile');
        if (repairError) {
          if (active) {
            setProfileError(repairError.message);
            setProfileLoading(false);
          }
          return;
        }
        result = await selectProfile();
      }

      if (!active) return;
      if (result.error) {
        setProfileError(result.error.message);
        setProfileLoading(false);
      } else if (result.data) {
        setProfile(result.data as Profile);
        setProfileLoading(false);
      } else {
        // `supabase db reset` removes auth users, but Expo's AsyncStorage still
        // contains the old JWT. Clear that orphaned local session so the user
        // can create/sign into an account that exists in the reset database.
        await supabase.auth.signOut({ scope: 'local' });
        if (active) {
          setSession(null);
          setProfileLoading(false);
          Alert.alert(
            'Please sign in again',
            'Your saved session belonged to the database before it was reset.',
          );
        }
      }
    };

    void loadProfile();
    return () => { active = false; };
  }, [profileLoadAttempt, session]);

  const signIn = async () => {
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);
    if (error) Alert.alert('Could not sign in', error.message);
  };

  const signUp = async () => {
    setSubmitting(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { role } },
    });
    setSubmitting(false);
    if (error) Alert.alert('Could not create account', error.message);
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.safeArea, styles.centered]}>
        <ActivityIndicator size="large" color="#ff5a3d" />
      </View>
    );
  }

  if (session) {
    if (profileLoading || (!profile && !profileError)) {
      return (
        <View style={[styles.screen, styles.safeArea, styles.centered]}>
          <ActivityIndicator size="large" color="#ff5a3d" />
        </View>
      );
    }

    if (profileError || !profile) {
      return (
        <View style={[styles.screen, styles.safeArea, styles.centered]}>
          <Text style={styles.errorTitle}>We couldn't load your profile.</Text>
          <Text style={styles.errorMessage}>{profileError ?? 'No profile was found for this account.'}</Text>
          <Pressable
            onPress={() => setProfileLoadAttempt((attempt) => attempt + 1)}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Try Again</Text>
          </Pressable>
          <Pressable onPress={() => supabase.auth.signOut({ scope: 'local' })} style={styles.loginButton}>
            <Text style={styles.loginText}>Sign Out</Text>
          </Pressable>
        </View>
      );
    }

    if (!profile.onboarding_completed && profile.role !== 'staff') {
      return (
        <OnboardingWizard
          onComplete={() => setProfile((current) => current ? { ...current, onboarding_completed: true } : current)}
          role={profile.role as OnboardingRole}
          session={session}
        />
      );
    }

    return (
      <View style={[styles.screen, styles.safeArea]}>
        <StatusBar style="light" />
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>YOU'RE ON THE LIST</Text>
          <Text style={styles.title}>Welcome, {profile?.display_name ?? 'music lover'}.</Text>
          <Text style={styles.subtitle}>
            Signed in as {profile.role}
          </Text>
        </View>
        <Pressable style={styles.secondaryButton} onPress={() => supabase.auth.signOut()}>
          <Text style={styles.secondaryButtonText}>Sign Out</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.screen, styles.safeArea]}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.content}
      >
        <View>
          <Text style={styles.logo}>GiG</Text>
          <Text style={styles.title}>Find your next stage.</Text>
          <Text style={styles.subtitle}>Book shows. Build crowds. Make noise.</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor="#7d7a83"
            style={styles.input}
            value={email}
          />
          <TextInput
            autoCapitalize="none"
            autoComplete="password"
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor="#7d7a83"
            secureTextEntry
            style={styles.input}
            value={password}
          />

          <Text style={styles.label}>I am joining as</Text>
          <View style={styles.roleGrid}>
            {roles.map((option) => (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: role === option }}
                key={option}
                onPress={() => setRole(option)}
                style={[styles.roleButton, role === option && styles.roleButtonSelected]}
              >
                <Text style={[styles.roleText, role === option && styles.roleTextSelected]}>
                  {option[0].toUpperCase() + option.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            disabled={submitting}
            onPress={signUp}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>{submitting ? 'Please wait…' : 'Create Account'}</Text>
          </Pressable>
          <Pressable disabled={submitting} onPress={signIn} style={styles.loginButton}>
            <Text style={styles.loginText}>Already have an account? Sign In</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#121116', paddingHorizontal: 24 },
  safeArea: { paddingBottom: 16, paddingTop: Platform.OS === 'android' ? 32 : 48 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  errorTitle: { color: '#f8f5ef', fontSize: 24, fontWeight: '800', textAlign: 'center' },
  errorMessage: { color: '#a9a5af', fontSize: 15, lineHeight: 22, marginBottom: 20, marginTop: 10, textAlign: 'center' },
  content: { flex: 1, justifyContent: 'space-between', paddingBottom: 28, paddingTop: 56 },
  hero: { flex: 1, justifyContent: 'center' },
  logo: { color: '#ff5a3d', fontSize: 58, fontWeight: '900', letterSpacing: -4 },
  eyebrow: { color: '#ff5a3d', fontSize: 13, fontWeight: '800', letterSpacing: 2, marginBottom: 16 },
  title: { color: '#f8f5ef', fontSize: 38, fontWeight: '800', letterSpacing: -1.2, lineHeight: 43 },
  subtitle: { color: '#a9a5af', fontSize: 17, lineHeight: 25, marginTop: 10 },
  form: { gap: 12 },
  input: { backgroundColor: '#211f26', borderColor: '#34313b', borderRadius: 12, borderWidth: 1, color: '#f8f5ef', fontSize: 16, paddingHorizontal: 16, paddingVertical: 15 },
  label: { color: '#a9a5af', fontSize: 13, fontWeight: '700', marginTop: 5, textTransform: 'uppercase' },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleButton: { borderColor: '#4a4652', borderRadius: 20, borderWidth: 1, paddingHorizontal: 15, paddingVertical: 9 },
  roleButtonSelected: { backgroundColor: '#ff5a3d', borderColor: '#ff5a3d' },
  roleText: { color: '#c2bec8', fontWeight: '600' },
  roleTextSelected: { color: '#121116' },
  primaryButton: { alignItems: 'center', backgroundColor: '#ff5a3d', borderRadius: 12, marginTop: 8, padding: 17 },
  primaryButtonText: { color: '#121116', fontSize: 16, fontWeight: '800' },
  secondaryButton: { alignItems: 'center', borderColor: '#ff5a3d', borderRadius: 12, borderWidth: 1, marginBottom: 28, padding: 17 },
  secondaryButtonText: { color: '#ff7259', fontSize: 16, fontWeight: '800' },
  loginButton: { alignItems: 'center', padding: 12 },
  loginText: { color: '#d3cfd8', fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.82 },
});
