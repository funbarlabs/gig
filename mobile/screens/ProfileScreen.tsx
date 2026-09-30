import { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type ProfileScreenProfile = {
  avatar_url: string | null;
  bio: string | null;
  display_name: string;
  handle: string;
  role: 'artist' | 'venue' | 'booker' | 'audience' | 'staff';
};

type Props = { profile: ProfileScreenProfile; onSignOut: () => Promise<void> };
type ProfileTab = 'gigs' | 'calendar' | 'wallet';
type Notification = { id: number; message: string; time: string; read: boolean };

const profileTabs: { icon: string; key: ProfileTab; label: string }[] = [
  { icon: '▦', key: 'gigs', label: 'GiGs' },
  { icon: '▣', key: 'calendar', label: 'Calendar' },
  { icon: '▤', key: 'wallet', label: 'Wallet' },
];

const calendarDays = Array.from({ length: 35 }, (_, index) => index < 2 || index > 31 ? null : index - 1);

function BellIcon() {
  return (
    <View style={styles.bellIcon}>
      <View style={styles.bellHandle} />
      <View style={styles.bellBody} />
      <View style={styles.bellRim} />
      <View style={styles.bellClapper} />
    </View>
  );
}

export function ProfileScreen({ profile, onSignOut }: Props) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('gigs');
  const [drawer, setDrawer] = useState<'notifications' | 'settings' | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([
    { id: 1, message: 'Your booking request was received.', time: '5m', read: false },
    { id: 2, message: 'You have a new follower.', time: '2h', read: false },
    { id: 3, message: 'Your profile is ready to share.', time: 'Yesterday', read: true },
  ]);
  const initial = (profile.display_name || profile.handle || 'G').charAt(0).toUpperCase();
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const profileUrl = useMemo(() => `https://gig.app/${profile.handle}`, [profile.handle]);

  const signOut = () => {
    setDrawer(null);
    Alert.alert('Sign out of GiG?', 'You can sign back in at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void onSignOut() },
    ]);
  };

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
        <View style={styles.topBar}>
          <Text style={styles.topHandle}>@{profile.handle}</Text>
          <View style={styles.headerActions}>
            <Pressable accessibilityLabel="Notifications" accessibilityRole="button" hitSlop={10} onPress={() => setDrawer('notifications')} style={styles.headerButton}>
              <BellIcon />
              {unreadCount > 0 && <View style={styles.notificationBadge}><Text style={styles.notificationBadgeText}>{unreadCount}</Text></View>}
            </Pressable>
            <Pressable accessibilityLabel="Settings" accessibilityRole="button" hitSlop={10} onPress={() => setDrawer('settings')} style={styles.headerButton}>
              <Text style={styles.menuIcon}>☰</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.profileSection}>
          <View style={styles.identity}>
            {profile.avatar_url
              ? <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
              : <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.initial}>{initial}</Text></View>}
            <View style={styles.identityDetails}>
              <Text numberOfLines={1} style={styles.name}>{profile.display_name}</Text>
              <Text style={styles.handle}>@{profile.handle}</Text>
              <View style={styles.badge}><Text style={styles.badgeText}>{profile.role.toUpperCase()}</Text></View>
              <View style={styles.stats}>
                {[['0', 'GiGs'], ['0', 'Followers'], ['0', 'Following']].map(([value, label]) => (
                  <View key={label} style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>
                ))}
              </View>
            </View>
          </View>
          <Text style={styles.bio}>{profile.bio || 'No bio yet.'}</Text>
          <View style={styles.actionRow}>
            <Pressable accessibilityRole="button" onPress={() => Alert.alert('Coming soon', 'Profile editing will be available soon.')} style={styles.actionButton}><Text style={styles.actionText}>Edit Profile</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => void shareProfile()} style={styles.actionButton}><Text style={styles.actionText}>Share Profile</Text></Pressable>
          </View>
        </View>

        <View accessibilityRole="tablist" style={styles.profileTabs}>
          {profileTabs.map((tab) => {
            const selected = activeTab === tab.key;
            return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} key={tab.key} onPress={() => setActiveTab(tab.key)} style={[styles.profileTab, selected && styles.activeProfileTab]}>
              <Text style={[styles.profileTabIcon, selected && styles.activeProfileTabText]}>{tab.icon}</Text>
              <Text style={[styles.profileTabLabel, selected && styles.activeProfileTabText]}>{tab.label}</Text>
            </Pressable>;
          })}
        </View>

        {activeTab === 'gigs' && <GiGsTab />}
        {activeTab === 'calendar' && <CalendarTab />}
        {activeTab === 'wallet' && <WalletTab />}
      </ScrollView>

      <Modal animationType="slide" onRequestClose={() => setDrawer(null)} transparent visible={drawer !== null}>
        <View style={styles.modalRoot}>
          <Pressable accessibilityLabel="Close drawer" onPress={() => setDrawer(null)} style={styles.modalBackdrop} />
          <View style={styles.drawer}>
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>{drawer === 'notifications' ? 'Notifications' : 'Settings'}</Text>
              <Pressable accessibilityLabel="Close" hitSlop={10} onPress={() => setDrawer(null)}><Text style={styles.closeIcon}>×</Text></Pressable>
            </View>
            {drawer === 'notifications' ? notifications.map((notification) => (
              <Pressable key={notification.id} onPress={() => setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read: true } : item))} style={[styles.notification, !notification.read && styles.unreadNotification]}>
                <View style={[styles.readDot, !notification.read && styles.unreadDot]} />
                <View style={styles.notificationCopy}><Text style={styles.notificationText}>{notification.message}</Text><Text style={styles.notificationTime}>{notification.time} · {notification.read ? 'Read' : 'Unread'}</Text></View>
              </Pressable>
            )) : (
              <Pressable accessibilityRole="button" onPress={signOut} style={styles.settingItem}><Text style={styles.signOutIcon}>→</Text><Text style={styles.signOutText}>Sign Out</Text></Pressable>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function GiGsTab() {
  return <View style={styles.gigGrid}>{Array.from({ length: 9 }, (_, index) => <View key={index} style={[styles.gigTile, { backgroundColor: index % 3 === 1 ? '#242329' : '#19191d' }]}><Text style={styles.gigTileIcon}>♪</Text><Text style={styles.gigTileText}>GiG {index + 1}</Text></View>)}</View>;
}

function CalendarTab() {
  return <View style={styles.tabContent}>
    <View style={styles.calendarHeader}><Text style={styles.sectionTitle}>September 2026</Text><Text style={styles.monthControls}>‹  ›</Text></View>
    <View style={styles.weekRow}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekDay}>{day}</Text>)}</View>
    <View style={styles.calendarGrid}>{calendarDays.map((day, index) => <View key={index} style={styles.dayCell}>{day && <><Text style={styles.dayText}>{day}</Text>{[7, 12, 19, 25].includes(day) && <View style={styles.bookedDot} />}{[9, 16, 23, 30].includes(day) && <View style={styles.availableDot} />}</>}</View>)}</View>
    <View style={styles.legend}><View style={styles.bookedDot} /><Text style={styles.legendText}>Booked</Text><View style={styles.availableDot} /><Text style={styles.legendText}>Available</Text></View>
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
  topBar: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', height: 58, justifyContent: 'space-between', paddingHorizontal: 20 },
  topHandle: { color: '#f9f7f2', fontSize: 20, fontWeight: '800' }, headerActions: { alignItems: 'center', flexDirection: 'row', gap: 14 }, headerButton: { alignItems: 'center', height: 36, justifyContent: 'center', position: 'relative', width: 36 },
  bellIcon: { alignItems: 'center', height: 27, justifyContent: 'center', position: 'relative', width: 25 }, bellHandle: { borderColor: '#f9f7f2', borderRadius: 4, borderWidth: 2, height: 6, position: 'absolute', top: 1, width: 7 }, bellBody: { borderColor: '#f9f7f2', borderRadius: 9, borderWidth: 2, height: 17, position: 'absolute', top: 5, width: 18 }, bellRim: { backgroundColor: '#f9f7f2', borderRadius: 1, bottom: 4, height: 2, position: 'absolute', width: 23 }, bellClapper: { backgroundColor: '#f9f7f2', borderRadius: 3, bottom: 0, height: 5, position: 'absolute', width: 5 }, menuIcon: { color: '#f9f7f2', fontSize: 28 }, notificationBadge: { alignItems: 'center', backgroundColor: '#ff5a3d', borderColor: '#0b0b0d', borderRadius: 9, borderWidth: 2, height: 18, justifyContent: 'center', position: 'absolute', right: 0, top: 0, minWidth: 18 }, notificationBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  profileSection: { padding: 20 }, identity: { alignItems: 'center', flexDirection: 'row', gap: 18 }, avatar: { borderRadius: 49, height: 98, width: 98 }, avatarPlaceholder: { alignItems: 'center', backgroundColor: '#29282e', borderColor: '#45434b', borderWidth: 1, justifyContent: 'center' }, initial: { color: '#ff5a3d', fontSize: 38, fontWeight: '800' }, identityDetails: { alignItems: 'flex-start', flex: 1 }, name: { color: '#f9f7f2', fontSize: 24, fontWeight: '800' }, handle: { color: '#9c99a2', fontSize: 13, marginBottom: 8, marginTop: 2 }, badge: { backgroundColor: '#3b211d', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 }, badgeText: { color: '#ff8068', fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  stats: { alignSelf: 'stretch', flexDirection: 'row', marginTop: 14 }, stat: { alignItems: 'center', flex: 1 }, statValue: { color: '#f9f7f2', fontSize: 17, fontWeight: '800' }, statLabel: { color: '#aaa6af', fontSize: 11, marginTop: 2 }, bio: { color: '#d5d1d8', fontSize: 14, lineHeight: 20, marginTop: 22 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 20 }, actionButton: { alignItems: 'center', borderColor: '#45434b', borderRadius: 9, borderWidth: 1, flex: 1, paddingVertical: 11 }, actionText: { color: '#f9f7f2', fontSize: 13, fontWeight: '700' },
  profileTabs: { borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, borderTopColor: '#29292f', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row' }, profileTab: { alignItems: 'center', borderBottomColor: 'transparent', borderBottomWidth: 2, flex: 1, gap: 3, paddingVertical: 11 }, activeProfileTab: { borderBottomColor: '#ff5a3d' }, profileTabIcon: { color: '#77747d', fontSize: 18 }, profileTabLabel: { color: '#77747d', fontSize: 11, fontWeight: '700' }, activeProfileTabText: { color: '#f9f7f2' },
  gigGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 2 }, gigTile: { alignItems: 'center', aspectRatio: 1, borderColor: '#0b0b0d', borderWidth: 1, justifyContent: 'center', width: '33.333%' }, gigTileIcon: { color: '#ff5a3d', fontSize: 24 }, gigTileText: { color: '#8e8b94', fontSize: 10, marginTop: 5 },
  tabContent: { padding: 20 }, calendarHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 }, sectionTitle: { color: '#f9f7f2', fontSize: 18, fontWeight: '800' }, monthControls: { color: '#ff745b', fontSize: 28 }, weekRow: { flexDirection: 'row' }, weekDay: { color: '#77747d', flex: 1, fontSize: 11, fontWeight: '800', textAlign: 'center' }, calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }, dayCell: { alignItems: 'center', height: 47, justifyContent: 'center', width: '14.285%' }, dayText: { color: '#e9e6ec', fontSize: 13 }, bookedDot: { backgroundColor: '#ff5a3d', borderRadius: 3, height: 6, marginTop: 4, width: 6 }, availableDot: { backgroundColor: '#65c98c', borderRadius: 3, height: 6, marginTop: 4, width: 6 }, legend: { alignItems: 'center', flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: 12 }, legendText: { color: '#9c99a2', fontSize: 11, marginRight: 10 },
  balanceCard: { alignItems: 'center', backgroundColor: '#19191d', borderColor: '#2d2c32', borderRadius: 14, borderWidth: 1, padding: 24 }, balanceLabel: { color: '#8e8b94', fontSize: 10, fontWeight: '800', letterSpacing: 1 }, balance: { color: '#f9f7f2', fontSize: 34, fontWeight: '800', marginTop: 7 }, balanceHint: { color: '#77747d', fontSize: 11, marginTop: 4 }, walletActions: { flexDirection: 'row', gap: 10, marginTop: 12 }, primaryButton: { alignItems: 'center', backgroundColor: '#ff5a3d', borderRadius: 9, flex: 1, paddingVertical: 12 }, primaryButtonText: { color: '#100d0c', fontSize: 13, fontWeight: '800' }, bankingButton: { alignItems: 'center', borderColor: '#45434b', borderRadius: 9, borderWidth: 1, marginTop: 10, paddingVertical: 12 }, transactionHeading: { color: '#f9f7f2', fontSize: 16, fontWeight: '800', marginBottom: 6, marginTop: 26 }, transaction: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 15 }, transactionTitle: { color: '#e9e6ec', fontSize: 13, fontWeight: '700' }, transactionSubtitle: { color: '#77747d', fontSize: 11, marginTop: 3 }, transactionAmount: { color: '#e9e6ec', fontSize: 13, fontWeight: '800' },
  modalRoot: { flex: 1, flexDirection: 'row' }, modalBackdrop: { backgroundColor: 'rgba(0,0,0,0.62)', flex: 1 }, drawer: { backgroundColor: '#151519', borderLeftColor: '#302f35', borderLeftWidth: 1, paddingHorizontal: 18, paddingTop: 54, width: '82%' }, drawerHeader: { alignItems: 'center', borderBottomColor: '#302f35', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 18 }, drawerTitle: { color: '#f9f7f2', fontSize: 21, fontWeight: '800' }, closeIcon: { color: '#aaa6af', fontSize: 30 }, notification: { alignItems: 'center', borderBottomColor: '#302f35', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 12, paddingHorizontal: 4, paddingVertical: 17 }, unreadNotification: { backgroundColor: '#211916' }, readDot: { backgroundColor: '#55525b', borderRadius: 4, height: 8, width: 8 }, unreadDot: { backgroundColor: '#ff5a3d' }, notificationCopy: { flex: 1 }, notificationText: { color: '#e9e6ec', fontSize: 13, lineHeight: 18 }, notificationTime: { color: '#77747d', fontSize: 10, marginTop: 4 }, settingItem: { alignItems: 'center', borderBottomColor: '#302f35', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 12, paddingVertical: 18 }, signOutIcon: { color: '#ff745b', fontSize: 22 }, signOutText: { color: '#ff745b', fontSize: 15, fontWeight: '700' },
});
