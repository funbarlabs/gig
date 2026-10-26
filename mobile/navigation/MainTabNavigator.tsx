import { useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BookGiGScreen } from '../screens/BookGiGScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { MapScreen } from '../screens/MapScreen';
import { ProfileScreen, type ProfileScreenProfile } from '../screens/ProfileScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';

type TabName = 'Home' | 'Map' | 'Book a GiG' | 'Search' | 'Profile';

type Props = {
  userId: string;
  profile: ProfileScreenProfile;
  onSignOut: () => Promise<void>;
  onProfileChange: (profile: ProfileScreenProfile) => void;
};

const tabIcons: Record<TabName, { active: string; inactive: string }> = {
  Home: { active: '⌂', inactive: '⌂' },
  Map: { active: '', inactive: '' },
  'Book a GiG': { active: '✚', inactive: '+' },
  Search: { active: '⌕', inactive: '⌕' },
  Profile: { active: '', inactive: '' },
};

function MapPinIcon({ selected }: { selected: boolean }) {
  return (
    <View style={[styles.pin, selected && styles.selectedIconBorder]}>
      <View style={[styles.pinCenter, selected && styles.selectedIconBackground]} />
    </View>
  );
}

function PersonIcon({ selected }: { selected: boolean }) {
  return (
    <View style={styles.personIcon}>
      <View style={[styles.personHead, selected && styles.selectedIconBackground]} />
      <View style={[styles.personBody, selected && styles.selectedIconBorder]} />
    </View>
  );
}

export function MainTabNavigator({ profile, userId, onProfileChange, onSignOut }: Props) {
  const [activeTab, setActiveTab] = useState<TabName>('Home');
  const [editingProfile, setEditingProfile] = useState(false);
  const canBook = profile.role === 'artist' || profile.role === 'venue' || profile.role === 'booker' || profile.role === 'staff';
  const tabs = useMemo<TabName[]>(() => canBook
    ? ['Home', 'Map', 'Book a GiG', 'Search', 'Profile']
    : ['Home', 'Map', 'Search', 'Profile'], [canBook]);

  // A role refresh can remove the booking destination while it is selected.
  useEffect(() => {
    if (!tabs.includes(activeTab)) setActiveTab('Home');
  }, [activeTab, tabs]);

  const renderScreen = () => {
    switch (activeTab) {
      case 'Map': return <MapScreen />;
      case 'Book a GiG': return null;
      case 'Search': return <SearchScreen ownHandle={profile.handle} onViewOwnProfile={() => setActiveTab('Profile')} />;
      case 'Profile': return <ProfileScreen onEdit={() => setEditingProfile(true)} onSignOut={onSignOut} profile={profile} />;
      default: return <HomeScreen />;
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {/* Keep the draft (including search, calendar, and scroll position) alive across tabs. */}
      {canBook && <View style={[styles.screen, (activeTab !== 'Book a GiG' || editingProfile) && styles.hidden]}>
        <BookGiGScreen key={`${userId}:${profile.role}`} profile={profile} userId={userId} />
      </View>}
      {editingProfile ? <EditProfileScreen onCancel={() => setEditingProfile(false)} onSaved={(nextProfile) => { onProfileChange(nextProfile); setEditingProfile(false); }} profile={profile} /> : <>
      {activeTab !== 'Book a GiG' && <View style={styles.screen}>{renderScreen()}</View>}
      <View accessibilityRole="tablist" style={styles.tabBar}>
        {tabs.map((tab) => {
          const selected = activeTab === tab;
          const bookingTab = tab === 'Book a GiG';
          return (
            <Pressable
              accessibilityLabel={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={styles.tab}
            >
              <View style={[styles.iconWrap, bookingTab && styles.bookingIconWrap]}>
                {tab === 'Map' ? <MapPinIcon selected={selected} /> : tab === 'Profile' ? <PersonIcon selected={selected} /> : (
                  <Text style={[styles.icon, selected && styles.selectedIcon, bookingTab && styles.bookingIcon]}>
                    {tabIcons[tab][selected ? 'active' : 'inactive']}
                  </Text>
                )}
              </View>
              <Text numberOfLines={1} style={[styles.label, selected && styles.selectedLabel]}>{tab}</Text>
            </Pressable>
          );
        })}
      </View>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#0b0b0d', flex: 1 },
  screen: { flex: 1 },
  hidden: { display: 'none' },
  tabBar: { alignItems: 'center', backgroundColor: '#121216', borderTopColor: '#29292f', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', minHeight: 76, paddingBottom: 8, paddingTop: 8 },
  tab: { alignItems: 'center', flex: 1, gap: 3, justifyContent: 'center', minWidth: 0 },
  iconWrap: { alignItems: 'center', height: 28, justifyContent: 'center', width: 32 },
  bookingIconWrap: { backgroundColor: '#ff5a3d', borderRadius: 16 },
  icon: { color: '#8d8d96', fontSize: 24, lineHeight: 27 },
  selectedIcon: { color: '#f9f7f2' },
  bookingIcon: { color: '#0b0b0d', fontSize: 22, fontWeight: '900' },
  pin: { borderColor: '#8d8d96', borderRadius: 11, borderWidth: 2, height: 22, transform: [{ rotate: '45deg' }], width: 22 },
  pinCenter: { backgroundColor: '#8d8d96', borderRadius: 3, height: 6, left: 6, position: 'absolute', top: 6, width: 6 },
  personIcon: { alignItems: 'center', height: 26, justifyContent: 'flex-end', width: 26 },
  personHead: { backgroundColor: '#8d8d96', borderRadius: 5, height: 10, position: 'absolute', top: 1, width: 10 },
  personBody: { borderColor: '#8d8d96', borderRadius: 9, borderWidth: 2, height: 13, width: 21 },
  selectedIconBackground: { backgroundColor: '#f9f7f2' },
  selectedIconBorder: { borderColor: '#f9f7f2' },
  label: { color: '#8d8d96', fontSize: 10, fontWeight: '600', maxWidth: '100%' },
  selectedLabel: { color: '#f9f7f2' },
});
