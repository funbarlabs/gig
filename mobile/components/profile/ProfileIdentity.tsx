import { Image, StyleSheet, Text, View } from 'react-native';

export type ProfileRole = 'artist' | 'venue' | 'booker' | 'audience' | 'staff';

type Props = {
  avatarUrl: string | null;
  bio: string | null;
  displayName: string;
  handle: string;
  role: ProfileRole;
};

export function ProfileIdentity({ avatarUrl, bio, displayName, handle, role }: Props) {
  const initial = (displayName || handle || 'G').charAt(0).toUpperCase();
  const gigLabel = role === 'audience' ? 'Attended' : 'GiGs';

  return (
    <View style={styles.profileSection}>
      <View style={styles.identity}>
        {avatarUrl
          ? <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          : <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.initial}>{initial}</Text></View>}
        <View style={styles.identityDetails}>
          <Text numberOfLines={1} style={styles.name}>{displayName}</Text>
          <Text style={styles.handle}>@{handle}</Text>
          <View style={styles.badge}><Text style={styles.badgeText}>{role.toUpperCase()}</Text></View>
          <View style={styles.stats}>
            {[['0', gigLabel], ['0', 'Followers'], ['0', 'Following']].map(([value, label]) => (
              <View key={label} style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>
            ))}
          </View>
        </View>
      </View>
      <Text style={styles.bio}>{bio || 'No bio yet.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  profileSection: { paddingHorizontal: 20, paddingTop: 20 },
  identity: { alignItems: 'center', flexDirection: 'row', gap: 18 },
  avatar: { borderRadius: 49, height: 98, width: 98 },
  avatarPlaceholder: { alignItems: 'center', backgroundColor: '#29282e', borderColor: '#45434b', borderWidth: 1, justifyContent: 'center' },
  initial: { color: '#ff5a3d', fontSize: 38, fontWeight: '800' },
  identityDetails: { alignItems: 'flex-start', flex: 1 },
  name: { color: '#f9f7f2', fontSize: 24, fontWeight: '800' },
  handle: { color: '#9c99a2', fontSize: 13, marginBottom: 8, marginTop: 2 },
  badge: { backgroundColor: '#3b211d', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { color: '#ff8068', fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  stats: { alignSelf: 'stretch', flexDirection: 'row', marginTop: 14 },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { color: '#f9f7f2', fontSize: 17, fontWeight: '800' },
  statLabel: { color: '#aaa6af', fontSize: 11, marginTop: 2 },
  bio: { color: '#d5d1d8', fontSize: 14, lineHeight: 20, marginTop: 22 },
});
