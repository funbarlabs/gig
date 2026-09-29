import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export type ProfileScreenProfile = {
  avatar_url: string | null;
  bio: string | null;
  display_name: string;
  handle: string;
  role: 'artist' | 'venue' | 'booker' | 'audience' | 'staff';
};

type Props = { profile: ProfileScreenProfile; onSignOut: () => Promise<void> };

export function ProfileScreen({ profile, onSignOut }: Props) {
  const initial = (profile.display_name || profile.handle || 'G').charAt(0).toUpperCase();
  const signOut = () => {
    Alert.alert('Sign out of GiG?', 'You can sign back in at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void onSignOut() },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <View style={styles.topBar}><Text style={styles.handle}>@{profile.handle}</Text><Text style={styles.menu}>☰</Text></View>
      <View style={styles.identity}>
        {profile.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.initial}>{initial}</Text></View>}
        <View style={styles.nameBlock}><Text style={styles.name}>{profile.display_name}</Text><View style={styles.badge}><Text style={styles.badgeText}>{profile.role.toUpperCase()}</Text></View></View>
      </View>
      <Text style={styles.bio}>{profile.bio || 'No bio yet.'}</Text>
      <Pressable accessibilityRole="button" onPress={() => Alert.alert('Coming soon', 'Profile editing will be available soon.')} style={styles.editButton}><Text style={styles.editText}>Edit Profile</Text></Pressable>
      <View style={styles.divider} />
      <View style={styles.placeholderGrid}>{[1, 2, 3, 4, 5, 6].map((item) => <View key={item} style={styles.tile} />)}</View>
      <Pressable accessibilityRole="button" onPress={signOut} style={styles.signOutButton}><Text style={styles.signOutText}>Sign Out</Text></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1 },
  content: { paddingBottom: 28, paddingTop: 42 },
  topBar: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', height: 58, justifyContent: 'space-between', paddingHorizontal: 20 },
  handle: { color: '#f9f7f2', fontSize: 20, fontWeight: '800' },
  menu: { color: '#f9f7f2', fontSize: 24 },
  identity: { alignItems: 'center', flexDirection: 'row', gap: 18, padding: 20 },
  avatar: { borderRadius: 45, height: 90, width: 90 },
  avatarPlaceholder: { alignItems: 'center', backgroundColor: '#29282e', borderColor: '#45434b', borderWidth: 1, justifyContent: 'center' },
  initial: { color: '#ff5a3d', fontSize: 34, fontWeight: '800' },
  nameBlock: { alignItems: 'flex-start', flex: 1, gap: 8 },
  name: { color: '#f9f7f2', fontSize: 22, fontWeight: '800' },
  badge: { backgroundColor: '#3b211d', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  badgeText: { color: '#ff7a61', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  bio: { color: '#d5d1d8', fontSize: 14, lineHeight: 20, paddingHorizontal: 20 },
  editButton: { alignItems: 'center', borderColor: '#44424a', borderRadius: 9, borderWidth: 1, margin: 20, paddingVertical: 10 },
  editText: { color: '#f9f7f2', fontSize: 14, fontWeight: '700' },
  divider: { backgroundColor: '#29292f', height: StyleSheet.hairlineWidth },
  placeholderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, paddingTop: 2 },
  tile: { aspectRatio: 1, backgroundColor: '#18181c', flexBasis: '32.8%' },
  signOutButton: { alignItems: 'center', marginHorizontal: 20, marginTop: 28, padding: 12 },
  signOutText: { color: '#ff7258', fontSize: 15, fontWeight: '700' },
});
