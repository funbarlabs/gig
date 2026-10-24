import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ProfileActions } from '../components/profile/ProfileActions';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { ProfileIdentity, type ProfileRole } from '../components/profile/ProfileIdentity';

export type ProfileScreenProfile = {
  avatar_url: string | null;
  bio: string | null;
  display_name: string;
  handle: string;
  role: ProfileRole;
  city: string | null;
  state: string | null;
  is_public: boolean;
  metadata: Record<string, unknown>;
};

export type PublicProfile = Pick<ProfileScreenProfile, 'avatar_url' | 'bio' | 'display_name' | 'handle' | 'role'>;
type Props = { profile: PublicProfile } & (
  | { mode?: 'owner'; onEdit: () => void; onSignOut: () => Promise<void> }
  | { mode: 'visitor'; following: boolean; followPending: boolean; onToggleFollow: () => void; followerCount: number; followingCount: number }
);
type ProfileTab = 'gigs' | 'calendar' | 'wallet';

const profileTabs: { icon: string; key: ProfileTab; label: string }[] = [
  { icon: '▦', key: 'gigs', label: 'GiGs' },
  { icon: '▣', key: 'calendar', label: 'Calendar' },
  { icon: '$', key: 'wallet', label: 'Wallet' },
];

export const getProfileTabs = (role: ProfileRole) =>
  profileTabs.filter((tab) => role !== 'audience' || tab.key !== 'wallet');

const calendarDays = Array.from({ length: 35 }, (_, index) => index < 2 || index > 31 ? null : index - 1);

export function ProfileScreen(props: Props) {
  const { profile } = props;
  const isVisitor = props.mode === 'visitor';
  const [activeTab, setActiveTab] = useState<ProfileTab>('gigs');
  const profileUrl = useMemo(() => `https://gig.app/${profile.handle}`, [profile.handle]);
  const visibleTabs = getProfileTabs(profile.role).filter((tab) => !isVisitor || tab.key !== 'wallet');

  useEffect(() => {
    if (profile.role === 'audience' && activeTab === 'wallet') setActiveTab('gigs');
  }, [activeTab, profile.role]);

  const shareProfile = async () => {
    try {
      await Share.share({ message: `Check out @${profile.handle} on GiG: ${profileUrl}`, url: profileUrl });
    } catch {
      Alert.alert('Could not share profile', 'Please try again.');
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {props.mode !== 'visitor' && <ProfileHeader handle={profile.handle} onSignOut={props.onSignOut} />}
        <ProfileIdentity avatarUrl={profile.avatar_url} bio={profile.bio} displayName={profile.display_name} handle={profile.handle} role={profile.role} followerCount={props.mode === 'visitor' ? props.followerCount : undefined} followingCount={props.mode === 'visitor' ? props.followingCount : undefined} />
        <ProfileActions label={props.mode === 'visitor' ? (props.followPending ? 'Please wait…' : props.following ? 'Following' : 'Follow') : 'Edit Profile'} disabled={props.mode === 'visitor' && props.followPending} onAction={props.mode === 'visitor' ? props.onToggleFollow : props.onEdit} onShare={() => void shareProfile()} />

        <View accessibilityRole="tablist" style={styles.profileTabs}>
          {visibleTabs.map((tab) => {
            const selected = activeTab === tab.key;
            return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} key={tab.key} onPress={() => setActiveTab(tab.key)} style={[styles.profileTab, selected && styles.activeProfileTab]}>
              <Text style={[styles.profileTabIcon, selected && styles.activeProfileTabText]}>{tab.icon}</Text>
              <Text style={[styles.profileTabLabel, selected && styles.activeProfileTabText]}>{tab.label}</Text>
            </Pressable>;
          })}
        </View>

        {activeTab === 'gigs' && <GiGsTab />}
        {activeTab === 'calendar' && <CalendarTab role={profile.role} />}
        {activeTab === 'wallet' && !isVisitor && profile.role !== 'audience' && <WalletTab />}
      </ScrollView>
    </View>
  );
}

function GiGsTab() {
  return <View style={styles.gigGrid}>{Array.from({ length: 9 }, (_, index) => <View key={index} style={[styles.gigTile, { backgroundColor: index % 3 === 1 ? '#242329' : '#19191d' }]}><Text style={styles.gigTileIcon}>♪</Text><Text style={styles.gigTileText}>GiG {index + 1}</Text></View>)}</View>;
}

function CalendarTab({ role }: { role: ProfileRole }) {
  const isAudience = role === 'audience';

  return <View style={styles.tabContent}>
    <View style={styles.calendarHeader}><Text style={styles.sectionTitle}>September 2026</Text><Text style={styles.monthControls}>‹  ›</Text></View>
    <View style={styles.weekRow}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekDay}>{day}</Text>)}</View>
    <View style={styles.calendarGrid}>{calendarDays.map((day, index) => <View key={index} style={styles.dayCell}>{day && <><Text style={styles.dayText}>{day}</Text>{[7, 12, 19, 25].includes(day) && <View style={styles.bookedDot} />}{[9, 16, 23, 30].includes(day) && <View style={styles.availableDot} />}</>}</View>)}</View>
    <View style={styles.legend}><View style={styles.bookedDot} /><Text style={styles.legendText}>{isAudience ? 'Saved / RSVP' : 'Booked'}</Text><View style={styles.availableDot} /><Text style={styles.legendText}>{isAudience ? 'Attended' : 'Available'}</Text></View>
  </View>;
}

function WalletTab() {
  return <View style={styles.tabContent}>
    <View style={styles.balanceCard}><Text style={styles.balanceLabel}>CURRENT GiG BALANCE</Text><Text style={styles.balance}>$0.00</Text><Text style={styles.balanceHint}>Ready to transfer</Text></View>
    <View style={styles.walletActions}><Pressable style={styles.primaryButton}><Text style={styles.primaryButtonText}>Transfer</Text></Pressable><Pressable style={styles.primaryButton}><Text style={styles.primaryButtonText}>Add Money</Text></Pressable></View>
    <Pressable style={styles.bankingButton}><Text style={styles.actionText}>Edit Banking Info</Text></Pressable>
    <Text style={styles.transactionHeading}>Upcoming & Past Transactions</Text>
    {[['Upcoming payout', 'Pending', '$0.00'], ['Last GiG payment', 'No transactions yet', '$0.00']].map(([title, subtitle, amount]) => <View key={title} style={styles.transaction}><View><Text style={styles.transactionTitle}>{title}</Text><Text style={styles.transactionSubtitle}>{subtitle}</Text></View><Text style={styles.transactionAmount}>{amount}</Text></View>)}
  </View>;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#0b0b0d', flex: 1 }, content: { paddingBottom: 36, paddingTop: 42 },
  actionText: { color: '#f9f7f2', fontSize: 13, fontWeight: '700' },
  profileTabs: { borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, borderTopColor: '#29292f', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row' }, profileTab: { alignItems: 'center', borderBottomColor: 'transparent', borderBottomWidth: 2, flex: 1, gap: 3, paddingVertical: 11 }, activeProfileTab: { borderBottomColor: '#ff5a3d' }, profileTabIcon: { color: '#77747d', fontSize: 18 }, profileTabLabel: { color: '#77747d', fontSize: 11, fontWeight: '700' }, activeProfileTabText: { color: '#f9f7f2' },
  gigGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 2 }, gigTile: { alignItems: 'center', aspectRatio: 1, borderColor: '#0b0b0d', borderWidth: 1, justifyContent: 'center', width: '33.333%' }, gigTileIcon: { color: '#ff5a3d', fontSize: 24 }, gigTileText: { color: '#8e8b94', fontSize: 10, marginTop: 5 },
  tabContent: { padding: 20 }, calendarHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 }, sectionTitle: { color: '#f9f7f2', fontSize: 18, fontWeight: '800' }, monthControls: { color: '#ff745b', fontSize: 28 }, weekRow: { flexDirection: 'row' }, weekDay: { color: '#77747d', flex: 1, fontSize: 11, fontWeight: '800', textAlign: 'center' }, calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }, dayCell: { alignItems: 'center', height: 47, justifyContent: 'center', width: '14.285%' }, dayText: { color: '#e9e6ec', fontSize: 13 }, bookedDot: { backgroundColor: '#ff5a3d', borderRadius: 3, height: 6, marginTop: 4, width: 6 }, availableDot: { backgroundColor: '#65c98c', borderRadius: 3, height: 6, marginTop: 4, width: 6 }, legend: { alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 12 }, legendText: { color: '#9c99a2', fontSize: 11, marginRight: 10 },
  balanceCard: { alignItems: 'center', backgroundColor: '#19191d', borderColor: '#2d2c32', borderRadius: 14, borderWidth: 1, padding: 24 }, balanceLabel: { color: '#8e8b94', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, balance: { color: '#f9f7f2', fontSize: 34, fontWeight: '800', marginTop: 7 }, balanceHint: { color: '#77747d', fontSize: 11, marginTop: 4 }, walletActions: { flexDirection: 'row', gap: 10, marginTop: 12 }, primaryButton: { alignItems: 'center', backgroundColor: '#ff5a3d', borderRadius: 9, flex: 1, paddingVertical: 12 }, primaryButtonText: { color: '#100d0c', fontSize: 13, fontWeight: '800' }, bankingButton: { alignItems: 'center', borderColor: '#45434b', borderRadius: 9, borderWidth: 1, marginTop: 10, paddingVertical: 12 }, transactionHeading: { color: '#f9f7f2', fontSize: 16, fontWeight: '800', marginBottom: 6, marginTop: 26 }, transaction: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 15 }, transactionTitle: { color: '#e9e6ec', fontSize: 13, fontWeight: '700' }, transactionSubtitle: { color: '#77747d', fontSize: 11, marginTop: 3 }, transactionAmount: { color: '#e9e6ec', fontSize: 13, fontWeight: '800' },
});
