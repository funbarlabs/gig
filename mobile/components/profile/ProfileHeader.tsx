import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Drawer = 'notifications' | 'settings' | null;
type Notification = { id: number; message: string; time: string; read: boolean };

type Props = {
  handle: string;
  onSignOut: () => Promise<void>;
};

const initialNotifications: Notification[] = [
  { id: 1, message: 'Your booking request was received.', time: '5m', read: false },
  { id: 2, message: 'You have a new follower.', time: '2h', read: false },
  { id: 3, message: 'Your profile is ready to share.', time: 'Yesterday', read: true },
];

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

export function ProfileHeader({ handle, onSignOut }: Props) {
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [notifications, setNotifications] = useState(initialNotifications);
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const signOut = () => {
    setDrawer(null);
    Alert.alert('Sign out of GiG?', 'You can sign back in at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => void onSignOut() },
    ]);
  };

  return (
    <>
      <View style={styles.topBar}>
        <Text style={styles.topHandle}>@{handle}</Text>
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
    </>
  );
}

const styles = StyleSheet.create({
  topBar: { alignItems: 'center', borderBottomColor: '#29292f', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', height: 58, justifyContent: 'space-between', paddingHorizontal: 20 },
  topHandle: { color: '#f9f7f2', fontSize: 20, fontWeight: '800' },
  headerActions: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  headerButton: { alignItems: 'center', height: 36, justifyContent: 'center', position: 'relative', width: 36 },
  bellIcon: { alignItems: 'center', height: 27, justifyContent: 'center', position: 'relative', width: 25 },
  bellHandle: { borderColor: '#f9f7f2', borderRadius: 4, borderWidth: 2, height: 6, position: 'absolute', top: 1, width: 7 },
  bellBody: { borderColor: '#f9f7f2', borderRadius: 9, borderWidth: 2, height: 17, position: 'absolute', top: 5, width: 18 },
  bellRim: { backgroundColor: '#f9f7f2', borderRadius: 1, bottom: 4, height: 2, position: 'absolute', width: 23 },
  bellClapper: { backgroundColor: '#f9f7f2', borderRadius: 3, bottom: 0, height: 5, position: 'absolute', width: 5 },
  menuIcon: { color: '#f9f7f2', fontSize: 28 },
  notificationBadge: { alignItems: 'center', backgroundColor: '#ff5a3d', borderColor: '#0b0b0d', borderRadius: 9, borderWidth: 2, height: 18, justifyContent: 'center', minWidth: 18, position: 'absolute', right: 0, top: 0 },
  notificationBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  modalRoot: { flex: 1, flexDirection: 'row' },
  modalBackdrop: { backgroundColor: 'rgba(0,0,0,0.62)', flex: 1 },
  drawer: { backgroundColor: '#151519', borderLeftColor: '#302f35', borderLeftWidth: 1, paddingHorizontal: 18, paddingTop: 54, width: '82%' },
  drawerHeader: { alignItems: 'center', borderBottomColor: '#302f35', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 18 },
  drawerTitle: { color: '#f9f7f2', fontSize: 21, fontWeight: '800' },
  closeIcon: { color: '#aaa6af', fontSize: 30 },
  notification: { alignItems: 'center', borderBottomColor: '#302f35', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 12, paddingHorizontal: 4, paddingVertical: 17 },
  unreadNotification: { backgroundColor: '#211916' },
  readDot: { backgroundColor: '#55525b', borderRadius: 4, height: 8, width: 8 },
  unreadDot: { backgroundColor: '#ff5a3d' },
  notificationCopy: { flex: 1 },
  notificationText: { color: '#e9e6ec', fontSize: 13, lineHeight: 18 },
  notificationTime: { color: '#77747d', fontSize: 10, marginTop: 4 },
  settingItem: { alignItems: 'center', borderBottomColor: '#302f35', borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', gap: 12, paddingVertical: 18 },
  signOutIcon: { color: '#ff745b', fontSize: 22 },
  signOutText: { color: '#ff745b', fontSize: 15, fontWeight: '700' },
});
