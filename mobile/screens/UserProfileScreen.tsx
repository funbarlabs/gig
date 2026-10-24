import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { supabase } from '../lib/supabase';
import { ProfileScreen, type PublicProfile } from './ProfileScreen';

type ViewedProfile = PublicProfile & {
  id: string;
  is_following: boolean;
  follower_count: number;
  following_count: number;
};

export function UserProfileScreen({ profileId, onSignIn }: { profileId: string; onSignIn: () => void }) {
  const [profile, setProfile] = useState<ViewedProfile | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [followPending, setFollowPending] = useState(false);
  const followInFlight = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) onSignIn();
    });
    return () => { mounted.current = false; data.subscription.unsubscribe(); };
  }, [onSignIn]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setProfile(null);
    const load = async () => {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) { if (active) onSignIn(); return; }
        // Search opens the current user's editable profile directly instead.
        if (auth.user.id === profileId) { if (active) onSignIn(); return; }
        const { data, error: profileError } = await supabase.rpc('get_public_profile', { profile_id: profileId }).maybeSingle();
        if (profileError) throw profileError;
        if (active) {
          setViewerId(auth.user.id);
          setProfile(data as ViewedProfile | null);
        }
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [attempt, profileId, onSignIn]);

  const toggleFollow = async () => {
    if (!profile || !viewerId || followInFlight.current) return;
    followInFlight.current = true;
    setFollowPending(true);
    try {
      const { error: followError } = profile.is_following
        ? await supabase.from('profile_follows').delete().eq('follower_id', viewerId).eq('following_id', profile.id)
        : await supabase.from('profile_follows').upsert({ follower_id: viewerId, following_id: profile.id }, { onConflict: 'follower_id,following_id', ignoreDuplicates: true });
      if (followError) throw followError;
      if (mounted.current) setProfile({ ...profile, is_following: !profile.is_following, follower_count: Math.max(0, Number(profile.follower_count) + (profile.is_following ? -1 : 1)) });
    } catch {
      if (mounted.current) Alert.alert('Could not update follow', 'Please check your connection and try again.');
    } finally {
      followInFlight.current = false;
      if (mounted.current) setFollowPending(false);
    }
  };

  if (loading) return <View style={styles.status}><ActivityIndicator accessibilityLabel="Loading profile" color="#ff5a3d" /></View>;
  if (!profile) return <View accessibilityLiveRegion="polite" style={styles.status}>
    <Text style={styles.title}>{error ? 'Couldn’t load profile' : 'Profile unavailable'}</Text>
    <Text style={styles.message}>{error ? 'Check your connection and try again.' : 'This profile may be private or no longer available.'}</Text>
    {error && <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable>}
  </View>;

  return <ProfileScreen mode="visitor" profile={profile} following={profile.is_following} followPending={followPending} onToggleFollow={() => void toggleFollow()} followerCount={profile.follower_count} followingCount={profile.following_count} />;
}

const styles = StyleSheet.create({
  status: { alignItems: 'center', backgroundColor: '#0b0b0d', flex: 1, justifyContent: 'center', padding: 28 },
  title: { color: '#f9f7f2', fontSize: 20, fontWeight: '700' },
  message: { color: '#aaa7ae', fontSize: 14, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  retry: { padding: 16 },
  retryText: { color: '#ff8068', fontSize: 14, fontWeight: '700' },
});
